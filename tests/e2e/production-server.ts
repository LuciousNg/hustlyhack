import { spawn, type ChildProcessByStdio } from "node:child_process";
import { access } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type { Readable } from "node:stream";
import type { TestContext } from "node:test";

const LOOPBACK = "127.0.0.1";
const START_TIMEOUT_MS = 20_000;
const REQUEST_TIMEOUT_MS = 5_000;
const STOP_TIMEOUT_MS = 5_000;

function waitForAddress(child: ChildProcessByStdio<null, Readable, Readable>): Promise<string> {
  const lines = createInterface({ input: child.stdout });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error("Timed out waiting for next start to announce a loopback port.")), START_TIMEOUT_MS);
    const exited = (code: number | null, signal: NodeJS.Signals | null) => {
      fail(new Error(`next start exited before serving requests (${code ?? signal}).`));
    };

    function cleanup() {
      clearTimeout(timer);
      child.off("error", fail);
      child.off("exit", exited);
      lines.close();
      child.stdout.resume();
    }

    function fail(error: Error) {
      cleanup();
      reject(error);
    }

    child.once("error", fail);
    child.once("exit", exited);
    lines.on("line", (line) => {
      const local = /^\s*- Local:\s+(http:\/\/127\.0\.0\.1:[1-9]\d*)\s*$/.exec(line);
      if (!local) return;
      cleanup();
      resolve(local[1]);
    });
  });
}

export async function startMockServer(t: TestContext, requestsPerWindow = 60) {
  const root = process.cwd();
  await access(join(root, ".next", "BUILD_ID")).catch(() => {
    throw new Error("Production build missing. Run npm run build before npm run test:e2e.");
  });

  const child = spawn(process.execPath, [join(root, "node_modules", "next", "dist", "bin", "next"),
    "start", "--hostname", LOOPBACK, "--port", "0"], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      WINDIR: process.env.WINDIR,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      TMPDIR: process.env.TMPDIR,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      NO_COLOR: "1",
      AI_MODE: "mock",
      AI_API_KEY: "",
      AI_RATE_MAX_REQUESTS: String(requestsPerWindow),
      AI_RATE_WINDOW_SECONDS: "60",
      AI_MAX_CONCURRENT_REQUESTS: "2",
      AI_MAX_GENERATIONS_PER_HOUR: "120",
      AI_DUPLICATE_TTL_SECONDS: "30",
    },
  });
  child.stderr.resume();
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));

  t.after(async () => {
    if (child.pid && child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        closed,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Timed out waiting for the test server to exit.")), STOP_TIMEOUT_MS);
        }),
      ]);
    } finally {
      clearTimeout(timer);
      child.stdout.destroy();
      child.stderr.destroy();
      child.unref();
    }
  });

  const origin = await waitForAddress(child);
  const request = (path: string, options: RequestInit = {}) => fetch(`${origin}${path}`, {
    ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), redirect: "error",
  });

  // The listener can be announced while Next.js finishes loading. An HTTP response confirms readiness.
  const ready = await request("/api/challenges");
  if (!ready.ok) throw new Error(`Production server readiness check returned HTTP ${ready.status}.`);
  await ready.arrayBuffer();
  return request;
}
