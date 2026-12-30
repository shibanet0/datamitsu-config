import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";

type Worker = {
  base: string;
  phase: "active" | "closed" | "closing" | "opening";
};

const workerNamePattern = /^[a-z][a-z0-9-]{0,47}$/;
const gitIdPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

function checkoutIdentity(gitDirectory: string): string {
  const file = join(gitDirectory, "dm-agent-workspaces-id");
  try {
    symlinkSync(randomUUID(), file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  const id = readlinkSync(file);
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id)) {
    throw new Error(`Invalid checkout identity at ${file}`);
  }
  return id;
}

function commandError(program: string, operation: string, status: null | number | string): Error {
  return new Error(`${program} ${operation} failed (${status})`);
}

// cspell:ignore safecrlf precompose pathspecs
function exportPatch(
  gitDirectory: string,
  worker: string,
  base: string,
  destination: string,
): void {
  const outputDirectory = realpathSync(dirname(destination));
  if (outputDirectory === worker || outputDirectory.startsWith(`${worker}${sep}`)) {
    throw new Error("Write the patch outside the worker directory");
  }
  const outputPath = join(outputDirectory, basename(destination));
  if (existsSync(outputPath)) throw new Error(`Patch already exists: ${outputPath}`);
  const temporary = mkdtempSync(join(outputDirectory, ".agent-workspace-export-"));
  const patch = join(temporary, "patch");
  try {
    const env = { ...process.env, GIT_INDEX_FILE: join(temporary, "index") };
    const git = (args: string[], stdout: "ignore" | "pipe" | number, input?: Buffer) => {
      const result = spawnSync(
        "git",
        [
          "--git-dir",
          gitDirectory,
          "--work-tree",
          worker,
          "-c",
          "core.sparseCheckout=false",
          "-c",
          "core.splitIndex=false",
          "-c",
          "core.ignoreCase=false",
          "-c",
          "core.precomposeUnicode=false",
          "-c",
          `core.hooksPath=${temporary}`,
          "-c",
          "core.fileMode=true",
          "-c",
          "core.symlinks=true",
          "-c",
          "core.safecrlf=false",
          ...args,
        ],
        {
          cwd: worker,
          env,
          input,
          maxBuffer: 64 * 1024 * 1024,
          stdio: [input ? "pipe" : "ignore", stdout, "inherit"],
        },
      );
      if (result.error) throw result.error;
      if (result.status !== 0)
        throw commandError("git", args[0] ?? "", result.signal ?? result.status);
      return result.stdout;
    };
    git(["read-tree", base], "ignore");
    const paths = [".", ":(top,exclude,literal).jj"];
    const tracked = git(["ls-files", "--stage", "-z", "--", ...paths], "pipe");
    const decoded = tracked.toString();
    if (!tracked.equals(Buffer.from(decoded))) throw new Error("Cannot export non-UTF-8 paths");
    const trackedPaths = decoded
      .split("\0")
      .filter(Boolean)
      .map((entry) => {
        const path = entry.slice(entry.indexOf("\t") + 1);
        if (entry.startsWith("160000 ")) {
          const directory = join(worker, path);
          if (
            lstatSync(directory, { throwIfNoEntry: false })?.isDirectory() &&
            readdirSync(directory).length > 0
          ) {
            throw new Error(`Cannot export populated submodule: ${path}`);
          }
        }
        return path;
      });
    const { removed, renamed } = findTrackedPathChanges(worker, trackedPaths);
    // Check attributes after removals so Git cannot fall back to a deleted .gitattributes.
    if (removed.length > 0) {
      git(["update-index", "--force-remove", "-z", "--stdin"], "ignore", nulPaths(removed));
    }
    const candidates = git(
      ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", ...paths],
      "pipe",
    );
    const candidatePaths = candidates.toString();
    if (!candidates.equals(Buffer.from(candidatePaths)))
      throw new Error("Cannot export non-UTF-8 paths");
    const forced: string[] = [];
    if (renamed.length > 0) {
      const visible = new Set(candidatePaths.split("\0"));
      for (const { from, to } of renamed) {
        if (visible.has(to)) continue;
        const oldEntry = lstatSync(join(worker, from), { bigint: true, throwIfNoEntry: false });
        const newEntry = lstatSync(join(worker, to), { bigint: true });
        if (!oldEntry || oldEntry.dev !== newEntry.dev || oldEntry.ino !== newEntry.ino) {
          throw new Error(`Cannot export ambiguous ignored case match: ${from} -> ${to}`);
        }
        forced.push(to);
      }
    }
    const attributes = git(
      ["check-attr", "--all", "-z", "--stdin"],
      "pipe",
      forced.length > 0 ? Buffer.concat([candidates, nulPaths(forced)]) : candidates,
    )
      .toString()
      .split("\0");
    for (let index = 0; index + 2 < attributes.length; index += 3) {
      const attribute = attributes[index + 1];
      if (
        attribute === "working-tree-encoding" ||
        attribute === "filter" ||
        attribute === "ident"
      ) {
        throw new Error(
          `Cannot export ${attributes[index]}: unsupported Git attribute ${attribute}`,
        );
      }
    }
    git(["add", "--all", "--", ...paths], "ignore");
    if (forced.length > 0) {
      git(
        ["--literal-pathspecs", "add", "--force", "--pathspec-from-file=-", "--pathspec-file-nul"],
        "ignore",
        nulPaths(forced),
      );
    }
    const changes = git(
      [
        "diff",
        "--cached",
        "--raw",
        "--no-abbrev",
        "--no-renames",
        "--ignore-submodules=none",
        "-z",
        base,
        "--",
      ],
      "pipe",
    )
      .toString()
      .split("\0");
    const originalNames = new Map<string, string>();
    const restore: string[] = [];
    let caseRename = false;
    for (let index = 0; index + 1 < changes.length; index += 2) {
      const header = changes[index] ?? "";
      const path = changes[index + 1];
      if (!path) throw new Error("Invalid Git diff record");
      const [oldMode, newMode, oldId, , status] = header.slice(1).split(" ");
      if (oldMode === "160000" || newMode === "160000") {
        throw new Error(`Cannot export nested repository or submodule: ${path}`);
      }
      if (status === "D" && oldId) {
        originalNames.set(path.toLowerCase(), oldId);
      }
    }
    for (let index = 0; index + 1 < changes.length; index += 2) {
      const [oldMode, newMode, oldId, newId, status] = (changes[index] ?? "").slice(1).split(" ");
      const path = changes[index + 1];
      if (!path) continue;
      const renamedId = status === "A" ? originalNames.get(path.toLowerCase()) : undefined;
      if (renamedId) caseRename = true;
      if (!newMode || !/^100(?:644|755)$/.test(newMode)) continue;
      const originalId =
        status === "M" && /^100(?:644|755)$/.test(oldMode ?? "") ? oldId : renamedId;
      // Preserve the original blob when Git normalized bytes that the worker did not change.
      if (
        originalId &&
        originalId !== newId &&
        git(["hash-object", "--no-filters", "--", path], "pipe").toString().trim() === originalId
      ) {
        restore.push(`${newMode} ${originalId}\t${path}\0`);
      }
    }
    if (restore.length > 0)
      git(["update-index", "-z", "--index-info"], "ignore", Buffer.from(restore.join("")));
    const output = openSync(patch, "wx", 0o600);
    try {
      git(
        [
          "diff",
          "--cached",
          "--binary",
          "--full-index",
          "--no-ext-diff",
          "--no-textconv", // cspell:disable-line
          "--no-color",
          "--no-renames",
          "--ignore-submodules=none",
          "--unified=3",
          "--src-prefix=a/",
          "--dst-prefix=b/",
          base,
          "--",
        ],
        output,
      );
    } finally {
      closeSync(output);
    }
    linkSync(patch, outputPath);
    if (caseRename) {
      console.error(
        "Patch contains a case-only rename. On a case-insensitive checkout, apply to a clean index and materialize the new spelling explicitly.",
      );
    }
  } finally {
    rmSync(temporary, { force: true, recursive: true });
  }
  console.log(outputPath);
}

function findTrackedPathChanges(
  root: string,
  paths: string[],
): { removed: string[]; renamed: Array<{ from: string; to: string }> } {
  const directories = new Map<string, Map<string, boolean>>();
  const resolveSpelling = (path: string): string | undefined => {
    const parts = path.split("/");
    const actual: string[] = [];
    let directory = root;
    for (const [index, part] of parts.entries()) {
      let entries = directories.get(directory);
      if (!entries) {
        entries = new Map(
          readdirSync(directory, { withFileTypes: true }).map((entry) => [
            entry.name,
            entry.isDirectory(),
          ]),
        );
        directories.set(directory, entries);
      }
      let name = part;
      if (!entries.has(part)) {
        const folded = part.normalize("NFC").toLowerCase();
        const matches = [...entries.keys()].filter(
          (candidate) => candidate.normalize("NFC").toLowerCase() === folded,
        );
        if (matches.length === 0) return undefined;
        if (matches.length !== 1 || matches[0]?.toLowerCase() !== part.toLowerCase()) {
          throw new Error(`Cannot export ambiguous or Unicode-normalized path: ${path}`);
        }
        name = matches[0];
      }
      if (index + 1 < parts.length && !entries.get(name)) return undefined;
      actual.push(name);
      directory = join(directory, name);
    }
    return actual.join("/");
  };
  const removed: string[] = [];
  const renamed: Array<{ from: string; to: string }> = [];
  for (const path of paths) {
    const actual = resolveSpelling(path);
    if (actual === path) continue;
    removed.push(path);
    if (actual) {
      if (lstatSync(join(root, actual)).isDirectory()) {
        throw new Error(`Cannot export ${path}: a case-matching path is a directory`);
      }
      renamed.push({ from: path, to: actual });
    }
  }
  return { removed, renamed };
}

function main(): void {
  const [action, name, ...extra] = process.argv.slice(2);
  if (action === "--version") {
    console.log("agent-workspace 1.0.0");
    return;
  }
  const { DATAMITSU_AGENT_WORKSPACE_JJ: jjPath, DATAMITSU_AGENT_WORKSPACE_WT: wtPath } =
    process.env;
  if (!jjPath || !wtPath || !isAbsolute(jjPath) || !isAbsolute(wtPath))
    throw new Error("Run through Datamitsu exec agent-workspace");
  if (process.getuid === undefined)
    throw new Error("Agent workspaces require POSIX ownership checks");
  const starting = action === "start";
  const resuming = action === "open" && extra.length === 1 && extra[0] === "--resume";
  const opening = action === "open" || starting;
  const workerName = starting ? extra[0] : name;
  if (
    !workerName ||
    (action !== "recover-lock" &&
      (workerName === "default" || !workerNamePattern.test(workerName))) ||
    (starting || action === "patch"
      ? extra.length !== 1
      : (action !== "open" && action !== "close" && action !== "recover-lock") ||
        (extra.length !== 0 && !resuming))
  ) {
    throw new Error(
      "Usage: agent-workspace start BRANCH NAME | open NAME [--resume] | patch NAME OUTPUT | close NAME | recover-lock PID",
    );
  }
  for (const key of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_COMMON_DIR",
    "GIT_INDEX_FILE",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
    "GIT_CONFIG_COUNT",
    "GIT_CONFIG_PARAMETERS",
  ]) {
    if (key in process.env) throw new Error(`Unset ${key} before running workspace commands`);
  }
  let root = realpathSync(process.cwd());
  if (starting) {
    if (!name || !/^[a-z][a-z0-9/-]{0,79}$/.test(name))
      throw new Error("Supply a task branch: lowercase letters, digits, hyphens and slashes");
    root = start(root, wtPath, name);
  }
  const git = (...args: string[]) => run(root, "git", args).replace(/\n$/, "");
  if (realpathSync(git("rev-parse", "--show-toplevel")) !== root)
    throw new Error("Run from the coordinator checkout root");
  const gitDirectory = realpathSync(git("rev-parse", "--absolute-git-dir"));
  if (gitDirectory === realpathSync(git("rev-parse", "--path-format=absolute", "--git-common-dir")))
    throw new Error("Use a linked Worktrunk checkout, not the primary checkout");
  const jj = (cwd: string, ...args: string[]) =>
    run(cwd, jjPath, [
      "--no-pager",
      "--color=never",
      "--config",
      "git.abandon-unreachable-commits=false",
      "--config",
      'working-copy.eol-conversion="none"',
      "--config",
      'working-copy.exec-bit-change="respect"',
      ...args,
    ]);
  const key = createHash("sha256")
    .update(root)
    .update("\0")
    .update(gitDirectory)
    .update("\0")
    .update(checkoutIdentity(gitDirectory))
    .digest("hex")
    .slice(0, 20);
  const state = join(dirname(root), `.dm-agent-workspaces-${key}`);
  mkdirSync(state, { mode: 0o700, recursive: true });
  privateDirectory(state);
  const lock = join(state, "owner");
  if (existsSync(join(state, "lock")))
    throw new Error(
      `Previous-version lock present at ${state}; stop previous commands before migrating`,
    );
  if (action === "recover-lock") {
    recoverLock(root, lock, workerName);
    return;
  }
  try {
    symlinkSync(`${process.pid}|${processStart(root, String(process.pid))}`, lock);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    throw new Error(
      `Task locked by PID ${readlinkSync(lock).split("|")[0]} at ${lock}. Use recover-lock only after all task commands and their children have stopped.`,
      { cause: error },
    );
  }
  try {
    const anchor = join(state, "anchor");
    const ready = join(state, "ready");
    if (!existsSync(ready)) {
      if (!opening) throw new Error(`No initialized workspace registry at ${state}`);
      if (existsSync(anchor)) {
        const retained = mkdtempSync(join(state, "partial-anchor-"));
        renameSync(anchor, join(retained, "files"));
        console.error(`Partial anchor retained at ${retained}`);
      }
      jj(state, "git", "init", "--git-repo", gitDirectory, anchor);
      writeFileSync(`${ready}.next`, `${root}\n${gitDirectory}\n`, { mode: 0o600 });
      renameSync(`${ready}.next`, ready);
    }
    if (readFileSync(ready, "utf8") !== `${root}\n${gitDirectory}\n`)
      throw new Error("Workspace state belongs to another checkout");
    const worker = join(state, `worker-${workerName}`);
    const record = join(state, `worker-${workerName}.json`);
    const retired = join(state, `closed-${workerName}`);
    const registered = () =>
      jj(anchor, "--ignore-working-copy", "workspace", "list", "--template", 'name ++ "\\n"')
        .split("\n")
        .includes(workerName);
    if (existsSync(join(state, `base-${workerName}`)))
      throw new Error(
        `Worker ${workerName} uses the previous state format; preserve its directory before migrating`,
      );
    let entry = existsSync(record)
      ? (JSON.parse(readFileSync(record, "utf8")) as Worker)
      : undefined;
    if (
      entry &&
      (!gitIdPattern.test(entry.base) ||
        !["active", "closed", "closing", "opening"].includes(entry.phase))
    )
      throw new Error(`Invalid worker record: ${record}`);
    if (opening) {
      if (entry && entry.phase !== "opening") {
        if (entry.phase === "active") {
          if (resuming && lstatSync(worker).isDirectory() && registered()) {
            console.log(worker);
            return;
          }
          throw new Error(
            `Worker already active at ${worker}; use --resume only after the previous worker has stopped`,
          );
        }
        throw new Error(`Worker name already used: ${workerName}`);
      }
      if (!entry) {
        const branch = spawnSync("git", ["symbolic-ref", "--quiet", "HEAD"], {
          cwd: root,
          stdio: "ignore",
        });
        if (branch.error) throw branch.error;
        if (branch.status === 1)
          throw new Error("Attach the coordinator to a task branch before opening a new worker");
        if (branch.status !== 0)
          throw commandError("git", "symbolic-ref", branch.signal ?? branch.status);
      }
      const base = entry?.base ?? git("rev-parse", "--verify", "HEAD");
      if (!entry && (existsSync(worker) || registered()))
        throw new Error(`Unmanaged workspace already exists: ${workerName}`);
      jj(anchor, "git", "import");
      if (
        jj(
          anchor,
          "--ignore-working-copy",
          "log",
          "--no-graph",
          "-r",
          base,
          "-T",
          "commit_id",
        ).trim() !== base
      ) {
        throw new Error(`Cannot resolve the recorded worker base: ${base}`);
      }
      entry ??= updateWorker(record, base, "opening");
      if (existsSync(worker)) {
        const retained = mkdtempSync(join(state, `partial-${workerName}-`));
        renameSync(worker, join(retained, "files"));
        console.error(`Partial worker retained at ${retained}`);
      }
      if (registered()) jj(anchor, "workspace", "forget", workerName);
      jj(
        anchor,
        "workspace",
        "add",
        "--no-colocate",
        "--sparse-patterns=full",
        "--revision",
        entry.base,
        "--name",
        workerName,
        worker,
      );
      updateWorker(record, entry.base, "active");
      console.log(worker);
      return;
    }
    if (!entry) throw new Error(`Unknown worker: ${workerName}`);
    if (action === "patch") {
      if (entry.phase !== "active" || !lstatSync(worker).isDirectory())
        throw new Error(`No active worker: ${workerName}`);
      if (!extra[0]) throw new Error("Specify an output patch path");
      if (jj(worker, "--ignore-working-copy", "sparse", "list") !== ".\n") {
        throw new Error(
          "Cannot export a sparse worker; restore its full working copy before exporting",
        );
      }
      exportPatch(gitDirectory, worker, entry.base, resolve(extra[0]));
      return;
    }
    if (entry.phase === "active" && !existsSync(worker))
      throw new Error(`Active worker directory is missing: ${worker}`);
    if (entry.phase !== "closed") {
      updateWorker(record, entry.base, "closing");
      if (existsSync(worker)) renameSync(worker, retired);
      if (registered()) jj(anchor, "workspace", "forget", workerName);
      updateWorker(record, entry.base, "closed");
    }
    if (existsSync(retired)) console.log(retired);
    else console.error(`No retained files for closed worker: ${workerName}`);
  } finally {
    unlinkSync(lock);
  }
}

function nulPaths(paths: string[]): Buffer {
  return Buffer.from(paths.length > 0 ? `${paths.join("\0")}\0` : "");
}

function privateDirectory(path: string): void {
  const stat = lstatSync(path);
  if (!stat.isDirectory() || (stat.mode & 0o077) !== 0 || stat.uid !== process.getuid?.()) {
    throw new Error(`Not an owner-only directory: ${path}`);
  }
}

function processStart(cwd: string, pid: string): string {
  if (process.platform === "linux") {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    // Field 22 follows the parenthesized process name, which can contain spaces and parentheses.
    const startTicks = stat.slice(stat.lastIndexOf(") ") + 2).split(" ")[19];
    if (!startTicks || !/^\d+$/.test(startTicks)) throw new Error(`Cannot identify process ${pid}`);
    const boot = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();
    return `linux:${boot}:${startTicks}`;
  }
  // cspell:ignore lstart
  const result = spawnSync("ps", ["-p", pid, "-o", "lstart="], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C", TZ: "UTC" },
  });
  if (result.error) throw result.error;
  const started = result.stdout.trim();
  if (result.status !== 0 || !started)
    throw new Error(`Cannot identify process ${pid}; retry after it exits`);
  return started;
}

function recoverLock(root: string, lock: string, owner: string): void {
  const recovery = `${lock}.recovery`;
  try {
    mkdirSync(recovery, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    throw new Error(
      `Recovery already in progress at ${recovery}; if interrupted, remove the empty recovery directory only after all recovery processes have stopped`,
      { cause: error },
    );
  }
  try {
    removeDeadOwner(root, lock, owner);
  } finally {
    rmdirSync(recovery);
  }
}

function removeDeadOwner(root: string, lock: string, owner: string): void {
  const [pid, started] = readlinkSync(lock).split("|");
  if (!/^[1-9]\d{0,8}$/.test(owner) || pid !== owner) {
    throw new Error("Specify the current lock owner's PID from the reported lock path");
  }
  try {
    process.kill(Number(owner), 0);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
    unlinkSync(lock);
    return;
  }
  const comparable = started && (process.platform !== "linux" || started.startsWith("linux:"));
  if (comparable && processStart(root, owner) !== started) {
    unlinkSync(lock);
    return;
  }
  throw new Error(`Lock owner ${owner} is still running`);
}

function run(cwd: string, program: string, args: string[]): string {
  const result = spawnSync(program, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw commandError(program, args[0] ?? "", result.signal ?? result.status);
  return result.stdout;
}

function start(root: string, wtPath: string, branch: string): string {
  const result = spawnSync(wtPath, ["switch", "--create", branch, "--no-cd", "--format=json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["inherit", "pipe", "inherit"],
  });
  if (result.error) throw result.error;
  const checkout = result.stdout.trim()
    ? (JSON.parse(result.stdout) as { path?: string })
    : undefined;
  if (typeof checkout?.path === "string" && isAbsolute(checkout.path)) {
    console.error(`Coordinator checkout: ${checkout.path}`);
  }
  if (result.status !== 0) throw commandError(wtPath, "switch", result.signal ?? result.status);
  if (!checkout?.path || !isAbsolute(checkout.path))
    throw new Error("Worktrunk did not return a checkout path");
  return realpathSync(checkout.path);
}

function updateWorker(record: string, base: string, phase: Worker["phase"]): Worker {
  const worker = { base, phase };
  writeFileSync(`${record}.next`, JSON.stringify(worker), { mode: 0o600 });
  renameSync(`${record}.next`, record);
  return worker;
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
