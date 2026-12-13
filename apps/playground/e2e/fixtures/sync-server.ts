import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const APP_ROOT = join(import.meta.dirname, "..", "..");
const READY = "agentspace sync server on";
const BASE_PORT = 4101;

export type SyncServer = {
  url: string;
  start(): Promise<void>;
  stop(): Promise<void>;
  dispose(): Promise<void>;
};

export function createSyncServer(slot: number): SyncServer {
  const port = BASE_PORT + slot;
  const dir = mkdtempSync(join(tmpdir(), "agentspace-e2e-"));
  const env = {
    ...process.env,
    AGENTSPACE_PORT: String(port),
    AGENTSPACE_DB: join(dir, "db.sqlite"),
  };
  let child: ChildProcess | null = null;

  const start = () =>
    new Promise<void>((resolve, reject) => {
      const proc = spawn(process.execPath, ["--import", "tsx", "server/dev-server.ts"], {
        cwd: APP_ROOT,
        env,
        stdio: ["ignore", "pipe", "inherit"],
      });
      child = proc;
      const timer = setTimeout(() => reject(new Error("sync server did not start")), 30_000);
      const fail = (code: number | null) => {
        clearTimeout(timer);
        reject(new Error(`sync server exited early (${code})`));
      };
      proc.once("exit", fail);
      proc.stdout?.on("data", (chunk: Buffer) => {
        if (!chunk.toString().includes(READY)) return;
        clearTimeout(timer);
        proc.off("exit", fail);
        resolve();
      });
    });

  const stop = async () => {
    const proc = child;
    child = null;
    if (!proc || proc.exitCode !== null) return;
    const exited = new Promise((resolve) => proc.once("exit", resolve));
    proc.kill("SIGTERM");
    await exited;
  };

  const dispose = async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  };

  return { url: `ws://localhost:${port}`, start, stop, dispose };
}
