import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const APP_ROOT = join(import.meta.dirname, "..", "..");
const READY = "agentspace sync server on";
const BASE_PORT = 4101;
const KILL_AFTER_MS = 5_000;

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

  const killNow = () => child?.kill("SIGKILL");
  process.on("exit", killNow);

  const stop = async () => {
    const proc = child;
    child = null;
    if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
    const exited = new Promise<void>((resolve) => proc.once("exit", () => resolve()));
    proc.kill("SIGTERM");
    const timer = setTimeout(() => proc.kill("SIGKILL"), KILL_AFTER_MS);
    await exited;
    clearTimeout(timer);
  };

  const dispose = async () => {
    try {
      await stop();
    } finally {
      process.off("exit", killNow);
      rmSync(dir, { recursive: true, force: true });
    }
  };

  return { url: `ws://localhost:${port}`, start, stop, dispose };
}
