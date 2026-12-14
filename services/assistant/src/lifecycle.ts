// Runs a server process from start to exit: setup steps, the step that starts
// the app, then one shutdown handler for every way the process can be told to
// stop or can crash. It owns the exit code and the shutdown timeout.
//
// A copy of the API's `services/api/src/lifecycle.ts` (a service imports no
// other service); keep the two alike. This copy is covered by
// `test/entry.test.ts` (start, a failed start, SIGTERM); the API's own tests
// cover the rest of its behaviour.
import { inspect } from "node:util";

type StopSignal = "SIGINT" | "SIGTERM";
type CrashOrigin = "uncaughtException" | "unhandledRejection";

/** What `lifecycle().start(...)` returns. */
interface StartedLifecycle<Running> {
  /**
   * Sets the shutdown handler and runs the lifecycle. Resolves once the app has started.
   * The process then runs until a shutdown trigger (the lifecycle keeps it alive), and always ends with `process.exit`.
   */
  readonly onShutdown: (
    handler: (running: Running, reason: ShutdownReason) => Promise<void> | void,
  ) => Promise<void>;
}

const defaultShutdownTimeoutMs = 10_000;
// One Ctrl-C under `tsx watch` reaches the app twice, a few milliseconds
// apart: once from the terminal and once relayed by tsx. Only a signal later
// than this, after the first trigger, means "stop now".
const repeatSignalWindowMs = 1000;
// The longest delay a timer accepts; the keep-alive timer never needs to fire.
const longestTimerMs = 2_147_483_647;

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

function complain(line: string): void {
  process.stderr.write(`${line}\n`);
}

// A closed stdout or stderr (EPIPE) is not a crash. Unheard, its error would
// be an uncaught exception, and reporting that would fail the same way.
function ignoreOutputError(): void {
  // Nothing to do: the lines are lost either way.
}

function stayAlive(): void {
  // Nothing to do: the timer only keeps the event loop alive.
}

interface Run<Running> {
  readonly steps: readonly (() => Promise<void> | void)[];
  readonly start: () => Promise<Running>;
  readonly handler: (
    running: Running,
    reason: ShutdownReason,
  ) => Promise<void> | void;
  readonly timeoutMs: number;
}

function run<Running>({
  steps,
  start,
  handler,
  timeoutMs,
}: Run<Running>): Promise<void> {
  let phase: "starting" | "running" | "stopping" = "starting";
  let running: { readonly value: Running } | undefined;
  // Set by the first shutdown trigger.
  let firstTriggerAt: number | undefined;
  let stopReason: ShutdownReason | undefined;
  let failed = false;
  let exiting = false;

  const keepAlive = setInterval(stayAlive, longestTimerMs);

  function exit(code: number): void {
    if (exiting) {
      return;
    }
    exiting = true;
    clearInterval(keepAlive);
    // Let both streams flush first: they may be pipes, which Node writes
    // asynchronously on some platforms.
    process.stdout.write("", () => {
      process.stderr.write("", () => {
        process.exit(code);
      });
    });
  }

  function startTimer(): void {
    setTimeout(() => {
      complain(`Shutdown took longer than ${timeoutMs} ms; exiting.`);
      exit(1);
    }, timeoutMs);
  }

  // Runs the handler once; the exit code is 1 if anything failed on the way.
  function shutDown(value: Running, reason: ShutdownReason): void {
    phase = "stopping";
    Promise.resolve()
      .then(() => handler(value, reason))
      .then(
        () => {
          say("Stopped.");
          exit(failed ? 1 : 0);
        },
        (error: unknown) => {
          complain(`Shutdown failed: ${inspect(error)}`);
          exit(1);
        },
      );
  }

  function onSignal(signal: StopSignal): void {
    if (exiting) {
      return;
    }
    if (firstTriggerAt !== undefined) {
      if (Date.now() - firstTriggerAt >= repeatSignalWindowMs) {
        complain(`Received ${signal} while stopping; exiting now.`);
        exit(1);
      }
      return;
    }
    firstTriggerAt = Date.now();
    stopReason = { kind: "signal", signal };
    say(`Stopping: received ${signal}.`);
    startTimer();
    if (phase === "running" && running !== undefined) {
      shutDown(running.value, stopReason);
    }
    // While starting, the start-up sequence sees `stopReason` and stops.
  }

  function onCrash(origin: CrashOrigin, error: unknown): void {
    if (exiting) {
      return;
    }
    if (phase === "starting") {
      complain(`Failed to start: ${origin}: ${inspect(error)}`);
      exit(1);
      return;
    }
    failed = true;
    if (phase === "stopping") {
      complain(`Crashed while stopping: ${origin}: ${inspect(error)}`);
      return;
    }
    firstTriggerAt = Date.now();
    stopReason = { kind: "crash", origin, error };
    complain(`Stopping: ${origin}: ${inspect(error)}`);
    startTimer();
    if (running !== undefined) {
      shutDown(running.value, stopReason);
    }
  }

  process.stdout.on("error", ignoreOutputError);
  process.stderr.on("error", ignoreOutputError);
  process.on("SIGINT", () => {
    onSignal("SIGINT");
  });
  process.on("SIGTERM", () => {
    onSignal("SIGTERM");
  });
  process.on("uncaughtException", (error) => {
    onCrash("uncaughtException", error);
  });
  process.on("unhandledRejection", (reason) => {
    onCrash("unhandledRejection", reason);
  });

  function failToStart(error: unknown): void {
    complain(`Failed to start: ${inspect(error)}`);
    exit(1);
  }

  // Runs the setup steps from `index` in order. False when a signal arrived
  // during one: the steps not yet begun, and `start`, are skipped.
  async function runSteps(index: number): Promise<boolean> {
    const step = steps[index];
    if (step === undefined) {
      return true;
    }
    await step();
    return stopReason === undefined ? await runSteps(index + 1) : false;
  }

  return new Promise<void>((resolve) => {
    async function startUp(): Promise<void> {
      if (!(await runSteps(0))) {
        // Nothing is running, so there is nothing for the handler to stop.
        say("Stopped.");
        exit(0);
        return;
      }
      const value = await start();
      running = { value };
      resolve();
      if (stopReason === undefined) {
        phase = "running";
      } else {
        shutDown(value, stopReason);
      }
    }
    startUp().catch(failToStart);
  });
}

/** Why the process is stopping. */
type ShutdownReason =
  | { readonly kind: "signal"; readonly signal: StopSignal }
  | {
      readonly kind: "crash";
      readonly origin: CrashOrigin;
      readonly error: unknown;
    };

export interface LifecycleOptions {
  /** How long shutdown may take, from the first trigger, before the process exits with 1. Default 10_000. */
  readonly shutdownTimeoutMs?: number;
}

export interface Lifecycle {
  /** Adds a setup step. Steps run in the order added, before `start`. */
  readonly init: (step: () => Promise<void> | void) => Lifecycle;
  /** Sets the step that starts the app; what it resolves to is passed to the shutdown handler. */
  readonly start: <Running>(
    step: () => Promise<Running>,
  ) => StartedLifecycle<Running>;
}

/** Builds a lifecycle: `lifecycle().init(...).start(...).onShutdown(...)`. */
export function lifecycle(options: LifecycleOptions = {}): Lifecycle {
  const timeoutMs = options.shutdownTimeoutMs ?? defaultShutdownTimeoutMs;
  const steps: (() => Promise<void> | void)[] = [];
  const builder: Lifecycle = {
    init(step) {
      steps.push(step);
      return builder;
    },
    start(start) {
      return {
        onShutdown: (handler) => run({ steps, start, handler, timeoutMs }),
      };
    },
  };
  return builder;
}
