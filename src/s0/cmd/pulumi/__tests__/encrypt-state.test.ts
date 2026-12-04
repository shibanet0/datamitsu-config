import type { Mock } from "vitest";

import { createHash } from "node:crypto";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pulumiEncrypt } from "../encrypt-state.js";
import { readPairCache, writePairCache } from "../state-cache.js";

// Mock dependencies
vi.mock("fast-glob");
vi.mock("node:fs/promises");
vi.mock("../state-cache.js", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readPairCache: vi.fn(),
  withCheckpointLock: (_file: string, action: () => Promise<unknown>) => action(),
  writePairCache: vi.fn(),
}));
vi.mock("../../../../lib/index.js");
vi.mock("../../../utils/tty.js");
vi.mock("../../../utils/encryption.js");

describe("encryptState", () => {
  let mockGlob: any;
  let mockFs: any;
  let mockCiphertext: Mock;
  let mockDatamitsu: any;
  let mockGetGPGTTY: any;
  let consoleSpy: any;
  let consoleErrorSpy: any;
  let processExitSpy: any;

  beforeEach(async () => {
    // Setup console spies
    consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    processExitSpy = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);

    // Setup fast-glob mock
    const fastGlob = await import("fast-glob");
    mockGlob = vi.fn().mockResolvedValue([]);
    vi.mocked(fastGlob).default = { glob: mockGlob } as any;

    // Setup fs mock
    mockFs = {
      link: vi.fn(),
      mkdir: vi.fn(),
      readFile: vi.fn(),
      realpath: vi.fn(async (file: string) => file),
      rename: vi.fn(),
      rm: vi.fn().mockResolvedValue(undefined),
      stat: vi.fn().mockRejectedValue(Object.assign(new Error("ENOENT"), { code: "ENOENT" })),
      writeFile: vi.fn(),
    };
    const fs = await import("node:fs/promises");
    mockCiphertext = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("Missing file"), { code: "ENOENT" }));
    Object.assign(fs.default, mockFs, {
      readFile: (file: string) =>
        !path.isAbsolute(file) && file.endsWith(".enc")
          ? mockCiphertext(file)
          : mockFs.readFile(file),
    });
    vi.mocked(readPairCache).mockReset();
    vi.mocked(writePairCache).mockReset();

    // Setup Datamitsu mock
    const libModule = await import("../../../../lib/index.js");
    mockDatamitsu = {
      exec: vi.fn().mockResolvedValue({ exitCode: 0, stderr: "", stdout: "" }),
    };
    vi.mocked(libModule.Datamitsu).mockImplementation(function () {
      return mockDatamitsu;
    } as any);

    // Setup getGPGTTY mock
    const ttyModule = await import("../../../utils/tty.js");
    mockGetGPGTTY = vi.fn().mockResolvedValue("/dev/ttys001");
    vi.mocked(ttyModule.getGPGTTY).mockImplementation(mockGetGPGTTY);

    // Setup Encryptor mock
    const encryptionModule = await import("../../../utils/encryption.js");
    vi.mocked(encryptionModule.Encryptor).mockImplementation(function () {
      return {
        decrypt: vi.fn(),
        encrypt: vi.fn().mockResolvedValue(Buffer.alloc(64)),
        generateKey: vi.fn().mockReturnValue(Buffer.alloc(32)),
      };
    } as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("pulumiEncrypt", () => {
    it("should process files successfully", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      expect(mockGlob).toHaveBeenCalled();
      expect(mockGetGPGTTY).toHaveBeenCalled();
      expect(mockDatamitsu.exec).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("1/1 succeeded"));
    });

    it("keeps ciphertext that appears at first publication", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("{}"));
      let destination: Buffer | undefined;
      mockFs.link.mockImplementation(async () => {
        destination = Buffer.from("concurrent ciphertext");
        throw Object.assign(new Error("Already exists"), { code: "EEXIST" });
      });
      mockFs.rename.mockImplementation(async () => {
        destination = Buffer.from("replacement ciphertext");
      });

      await pulumiEncrypt();

      expect(destination?.toString()).toBe("concurrent ciphertext");
      expect(processExitSpy).toHaveBeenCalledWith(1);
      expect(writePairCache).not.toHaveBeenCalled();
    });

    it("reports unsupported hard links without replacing the destination", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("{}"));
      mockFs.link.mockRejectedValue(
        Object.assign(new Error("Operation not supported"), { code: "ENOTSUP" }),
      );

      await pulumiEncrypt();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining("Error during encryption"),
        expect.objectContaining({
          message: expect.stringContaining("must support and permit hard links"),
        }),
      );
      expect(processExitSpy).toHaveBeenCalledWith(1);
      expect(mockFs.rename).not.toHaveBeenCalled();
      expect(writePairCache).not.toHaveBeenCalled();
    });

    it.each([
      { baseline: "missing", decrypted: '{"stacks":2}', expected: "conflict" },
      { baseline: "changed", decrypted: '{"stacks":2}', expected: "conflict" },
      { baseline: "changed", decrypted: '{"stacks":1}', expected: "verified" },
      { baseline: "missing", decrypted: '{"stacks":1}', expected: "verified" },
      { baseline: "local-only", decrypted: "", expected: "encrypt" },
      { baseline: "exact", decrypted: "", expected: "skip" },
    ])(
      "handles $baseline baseline as $expected ($decrypted)",
      async ({ baseline, decrypted, expected }) => {
        const local = Buffer.from('{"stacks":1}');
        const ciphertext = Buffer.from("original ciphertext");
        const digest = (value: Buffer | string) => createHash("sha256").update(value).digest("hex");
        mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
        mockFs.readFile.mockResolvedValue(local);
        mockCiphertext.mockResolvedValue(ciphertext);
        mockDatamitsu.exec.mockResolvedValue({ stdout: decrypted });
        if (baseline !== "missing") {
          vi.mocked(readPairCache).mockResolvedValue({
            ciphertextSha256: digest(baseline === "changed" ? "older ciphertext" : ciphertext),
            plaintextSha256: digest(baseline === "exact" ? local : "older local state"),
            version: 2,
          });
        }

        await pulumiEncrypt();

        if (expected === "conflict") {
          expect(processExitSpy).toHaveBeenCalledWith(1);
          expect(mockFs.writeFile).toHaveBeenCalledWith(
            expect.stringContaining("conflicts"),
            expect.any(String),
            { mode: 0o600 },
          );
          expect(mockFs.rename).not.toHaveBeenCalled();
          expect(writePairCache).not.toHaveBeenCalled();
        } else {
          expect(processExitSpy).not.toHaveBeenCalled();
          expect(mockDatamitsu.exec).toHaveBeenCalledTimes(
            expected === "skip" ? 0 : expected === "encrypt" ? 1 : 2,
          );
          if (expected === "skip") {
            expect(mockFs.rename).not.toHaveBeenCalled();
          } else {
            expect(mockFs.rename).toHaveBeenCalledWith(
              expect.any(String),
              expect.stringMatching(/dev\.json\.enc$/),
            );
          }
        }
      },
    );

    it("should handle no files found", async () => {
      mockGlob.mockResolvedValue([]);

      await pulumiEncrypt();

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("0 Pulumi state file(s)"));
      expect(mockDatamitsu.exec).not.toHaveBeenCalled();
    });

    it("should process files in batches of 5", async () => {
      const files = Array.from({ length: 12 }, (_, i) => `/repo/.pulumi/stacks/stack${i}.json`);
      mockGlob.mockResolvedValue(files);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("12 Pulumi state file(s)"));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("12/12 succeeded"));
      expect(mockDatamitsu.exec).toHaveBeenCalledTimes(12);
    });

    it("should handle SOPS exit code 200 (file unchanged)", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      const error: any = new Error("SOPS error");
      error.exitCode = 1;
      error.stderr = "exit status 200";
      error.stdout = "File has not changed";
      mockDatamitsu.exec.mockRejectedValue(error);

      await pulumiEncrypt();

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("Skipped"));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("no changes"));
    });

    it("should aggregate errors from multiple files", async () => {
      const files = ["/repo/.pulumi/stacks/dev.json", "/repo/.pulumi/stacks/prod.json"];
      mockGlob.mockResolvedValue(files);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      mockDatamitsu.exec.mockRejectedValue(new Error("Encryption failed"));

      await pulumiEncrypt();

      expect(consoleErrorSpy).toHaveBeenCalledTimes(2);
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("0/2 succeeded"));
      expect(processExitSpy).toHaveBeenCalledWith(1);
    });

    it("should handle partial batch failures", async () => {
      const files = [
        "/repo/.pulumi/stacks/dev.json",
        "/repo/.pulumi/stacks/prod.json",
        "/repo/.pulumi/stacks/staging.json",
      ];
      mockGlob.mockResolvedValue(files);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      // First call succeeds, second fails, third succeeds
      mockDatamitsu.exec
        .mockResolvedValueOnce({ exitCode: 0, stderr: "", stdout: "" })
        .mockRejectedValueOnce(new Error("Failed"))
        .mockResolvedValueOnce({ exitCode: 0, stderr: "", stdout: "" });

      await pulumiEncrypt();

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("2/3 succeeded"));
      expect(processExitSpy).toHaveBeenCalledWith(1);
    });

    it("should detect JSON file type correctly", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("{}"));

      await pulumiEncrypt();

      const execCall = mockDatamitsu.exec.mock.calls[0];
      expect(execCall[1]).toContain("--input-type");
      expect(execCall[1]).toContain("json");
    });

    it("should detect YAML file type correctly", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/meta.yaml"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("version: 1"));

      await pulumiEncrypt();

      const execCall = mockDatamitsu.exec.mock.calls[0];
      expect(execCall[1]).toContain("--input-type");
      expect(execCall[1]).toContain("yaml");
    });

    it("should cleanup temporary directories on success", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      expect(mockFs.rm).toHaveBeenCalledWith(expect.stringContaining("pulumi-sops"), {
        recursive: true,
      });
    });

    it("should cleanup temporary directories on failure", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));
      mockDatamitsu.exec.mockRejectedValue(new Error("Failed"));

      await pulumiEncrypt();

      expect(mockFs.rm).toHaveBeenCalledWith(expect.stringContaining("pulumi-sops"), {
        recursive: true,
      });
    });

    it("should create editor script with correct permissions", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      expect(mockFs.writeFile).toHaveBeenCalledWith(
        expect.stringContaining("editor.mjs"),
        expect.stringContaining("#!/usr/bin/env node"),
        { mode: 0o700 },
      );
    });

    it("should pass GPG_TTY to SOPS environment", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));
      mockGetGPGTTY.mockResolvedValue("/dev/ttys002");

      await pulumiEncrypt();

      const execCall = mockDatamitsu.exec.mock.calls[0];
      const options = execCall[2];
      expect(options.env.GPG_TTY).toBe("/dev/ttys002");
    });

    it("should pass EDITOR environment variable", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      const execCall = mockDatamitsu.exec.mock.calls[0];
      const options = execCall[2];
      expect(options.env.EDITOR).toContain("editor.mjs");
    });

    it("should generate encrypted output path correctly", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      const execCall = mockDatamitsu.exec.mock.calls[0];
      const args = execCall[1];

      // Check that the args contain the .enc output path
      expect(args.join(" ")).toContain(".json.enc");
    });

    it("should handle exactly one batch size of files", async () => {
      const files = Array.from({ length: 5 }, (_, i) => `/repo/stack${i}.json`);
      mockGlob.mockResolvedValue(files);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      expect(mockDatamitsu.exec).toHaveBeenCalledTimes(5);
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("5/5 succeeded"));
    });

    it("should handle single file", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/meta.yaml"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("version: 1"));

      await pulumiEncrypt();

      expect(mockDatamitsu.exec).toHaveBeenCalledTimes(1);
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("1/1 succeeded"));
    });

    it("should not exit with error code if all succeeded", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      expect(processExitSpy).not.toHaveBeenCalled();
    });

    it("should ignore already encrypted files", async () => {
      // Glob should not return .enc files due to exclude patterns
      mockGlob.mockResolvedValue([
        "/repo/.pulumi/stacks/dev.json",
        "/repo/.pulumi/stacks/prod.yaml",
      ]);
      mockFs.readFile.mockResolvedValue(Buffer.from("test"));

      await pulumiEncrypt();

      expect(mockDatamitsu.exec).toHaveBeenCalledTimes(2);
    });

    it("should refuse files whose last decryption was refused", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.stat.mockResolvedValue({});

      await pulumiEncrypt();

      expect(mockDatamitsu.exec).not.toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining("Error during encryption"),
        expect.objectContaining({ message: expect.stringContaining("is blocked") }),
      );
      expect(processExitSpy).toHaveBeenCalledWith(1);
    });

    it("should encrypt a blocked file with force and clear its conflict marker", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.stat.mockResolvedValue({});
      mockFs.readFile.mockResolvedValue(Buffer.from("{}"));

      await pulumiEncrypt({ force: true });

      expect(mockDatamitsu.exec).toHaveBeenCalledTimes(1);
      expect(mockFs.rm).toHaveBeenCalledWith(expect.stringContaining("conflicts"), { force: true });
      expect(processExitSpy).not.toHaveBeenCalled();
    });

    it("should set SOPS_EDITOR to the generated editor", async () => {
      mockGlob.mockResolvedValue(["/repo/.pulumi/stacks/dev.json"]);
      mockFs.readFile.mockResolvedValue(Buffer.from("{}"));

      await pulumiEncrypt();

      const env = mockDatamitsu.exec.mock.calls[0][2].env;
      expect(env.SOPS_EDITOR).toBe(env.EDITOR);
      expect(env.SOPS_EDITOR).toMatch(/editor\.mjs$/);
    });
  });
});
