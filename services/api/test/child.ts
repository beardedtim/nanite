import { type ChildProcess, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { onTestFinished } from "vitest";

const lineWaitMs = 20_000;
// The lines `util.inspect` prints under an error, one per stack frame.
const stackLine = /^\s+at /u;

/** Kills `child`'s process group; nothing happens if it is already gone. */
function killGroup(child: ChildProcess): void {
  if (child.pid === undefined) {
    return;
  }
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch (error) {
    if (!(
      error instanceof Error &&
      "code" in error &&
      error.code === "ESRCH"
    )) {
      throw error;
    }
  }
}

/** The `services/api` folder: children run from here, as `pnpm dev:api` does. */
const serviceRoot = fileURLToPath(new URL("..", import.meta.url));

/** The `tsx` command line, as `pnpm start` runs it. */
export const tsxCli = fileURLToPath(import.meta.resolve("tsx/cli"));

/** Environment variables, as `[name, value]` pairs. */
export type Environment = readonly (readonly [string, string])[];

/** A child process, its output so far, and how it ended. */
export interface Child {
  readonly process: ChildProcess;
  /** Everything written to stdout so far. */
  readonly stdout: () => string;
  /** Everything written to stderr so far. */
  readonly stderr: () => string;
  /** Resolves once `line` appears on stdout as a whole line. */
  readonly waitForLine: (line: string) => Promise<void>;
  /** Resolves with the exit code once the child has exited. */
  readonly exited: Promise<number | null>;
  /** Sends `signal` to the child. */
  readonly signal: (signal: NodeJS.Signals) => void;
}

/**
 * Runs `node <args>` from `services/api`, with only `PATH` and `environment`
 * set. When the test ends, kills it and anything it started (`tsx` runs the
 * app in a child of its own), so a failed test leaves no server running.
 */
export function runNode(
  args: readonly string[],
  environment: Environment = [],
): Child {
  const child = spawn(process.execPath, args, {
    cwd: serviceRoot,
    env: Object.fromEntries([["PATH", process.env.PATH ?? ""], ...environment]),
    stdio: ["ignore", "pipe", "pipe"],
    // Its own process group, so the test can kill the whole group.
    detached: true,
  });
  let stdout = "";
  let stderr = "";
  const waiters: { line: string; resolve: () => void }[] = [];
  const hasLine = (line: string): boolean =>
    stdout.split("\n").slice(0, -1).includes(line);

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    stdout += chunk;
    for (const waiter of waiters.filter(({ line }) => hasLine(line))) {
      waiter.resolve();
    }
  });
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });

  const exited = new Promise<number | null>((resolve) => {
    child.on("close", (code) => {
      resolve(code);
    });
  });

  onTestFinished(() => {
    killGroup(child);
  });

  return {
    process: child,
    stdout: () => stdout,
    stderr: () => stderr,
    exited,
    signal: (signal) => {
      child.kill(signal);
    },
    waitForLine: (line) =>
      new Promise<void>((resolve, reject) => {
        if (hasLine(line)) {
          resolve();
          return;
        }
        const timer = setTimeout(() => {
          reject(
            new Error(
              `No line ${JSON.stringify(line)} within ${lineWaitMs} ms.\nstdout:\n${stdout}\nstderr:\n${stderr}`,
            ),
          );
        }, lineWaitMs);
        waiters.push({
          line,
          resolve: () => {
            clearTimeout(timer);
            resolve();
          },
        });
        exited.then(() => {
          reject(
            new Error(
              `Exited before ${JSON.stringify(line)}.\nstdout:\n${stdout}\nstderr:\n${stderr}`,
            ),
          );
        }, reject);
      }),
  };
}

/**
 * The lines of `text`, without the stack lines `util.inspect` prints under an
 * error, so a test can compare the rest exactly.
 */
export function linesOf(text: string): string[] {
  return text
    .split("\n")
    .filter((line) => line !== "" && !stackLine.test(line));
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
