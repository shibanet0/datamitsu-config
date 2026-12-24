import type { Readable } from "node:stream";

import { spawn } from "node:child_process";
import { createGunzip, createZstdDecompress } from "node:zlib";

import { TarNameParser } from "./tar-name-parser.ts";

export interface BlobProcess {
  abort: () => void;
  completion: Promise<Error | null>;
  stream: Readable;
}

/**
 * Streams tar entry NAMES from a compressed layer blob. Stops the moment the caller returns true
 * from onEntry — the HTTP download is aborted, so only the first kilobytes of the blob are ever
 * fetched.
 */
export async function scanBlobEntries(
  blob: BlobProcess,
  maxEntries: number,
  onEntry: (name: string) => boolean,
): Promise<void> {
  const { abort, completion, stream } = blob;
  const { promise, reject, resolve } = Promise.withResolvers<Buffer>();
  stream.once("readable", () => resolve(stream.read(4) ?? Buffer.alloc(0)));
  stream.once("error", reject);
  const head = await promise;
  if (head.length > 0) stream.unshift(head);

  let decompressed: Readable;
  if (head[0] === 0x1f && head[1] === 0x8b) {
    decompressed = stream.pipe(createGunzip());
  } else if (head[0] === 0x28 && head[1] === 0xb5 && head[2] === 0x2f && head[3] === 0xfd) {
    decompressed = stream.pipe(createZstdDecompress());
  } else {
    decompressed = stream; // uncompressed tar
  }

  // Aborting the download mid-stream surfaces as async 'error' events on both
  // streams; without handlers Node treats them as crashes.
  stream.on("error", () => {});
  decompressed.on("error", () => {});

  let seen = 0;
  const parser = new TarNameParser((name) => {
    seen += 1;
    return onEntry(name) || seen >= maxEntries;
  });
  try {
    for await (const chunk of decompressed) {
      if (parser.push(chunk as Buffer)) return;
    }
    const failure = await completion;
    if (failure) throw failure;
  } finally {
    abort();
    stream.destroy();
    decompressed.destroy();
    await completion;
  }
}

export function startBlobProcess(command: string, args: string[]): BlobProcess {
  const child = spawn(command, args, { stdio: ["ignore", "pipe", "inherit"] });
  const { promise: completion, resolve } = Promise.withResolvers<Error | null>();
  child.once("error", resolve);
  child.once("close", (code, signal) => {
    resolve(code === 0 ? null : new Error(`OCI blob transport failed (${signal ?? code})`));
  });
  return {
    abort: () => {
      child.kill();
    },
    completion,
    stream: child.stdout,
  };
}
