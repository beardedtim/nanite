// A stand-in app for `lifecycle.test.ts`, run as its own process with
// `node --import tsx test/lifecycle/app.ts`. Environment variables choose how
// each step behaves, and every step prints a line, so the test can see what
// ran, in what order, and with what the handler was called:
//
// - FIXTURE_INIT: init steps, comma-separated: ok, slow, slow-reject, reject,
//   crash, check-app.
// - FIXTURE_START: ok (default), slow, slow-crash, reject, crash, app-module.
// - FIXTURE_RUN: what happens once running: idle (default), throw, reject.
// - FIXTURE_HANDLER: ok (default), slow, reject, crash, hang.
// - FIXTURE_TIMEOUT_MS: the shutdown timeout, if not the default.
import {
  type LifecycleOptions,
  lifecycle,
  type ShutdownReason,
} from "../../src/lifecycle";
import { evaluated } from "./evaluated";

interface Running {
  readonly name: string;
}

const slowMs = 1500;
const slowHandlerMs = 2500;
const crashDelayMs = 10;
const runCrashDelayMs = 100;
const handlerAfterCrashMs = 300;

const initKinds = (process.env.FIXTURE_INIT ?? "")
  .split(",")
  .filter((kind) => kind !== "");
const startKind = process.env.FIXTURE_START ?? "ok";
const runKind = process.env.FIXTURE_RUN ?? "idle";
const handlerKind = process.env.FIXTURE_HANDLER ?? "ok";
const timeoutMs = process.env.FIXTURE_TIMEOUT_MS;

// Rejected promises nobody handles, kept so they are not floating.
const abandoned: Promise<never>[] = [];

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** A promise that never settles and holds nothing open. */
function never(): Promise<void> {
  return new Promise(() => {
    // Never settles.
  });
}

function throwLater(message: string, ms: number): void {
  setTimeout(() => {
    throw new Error(message);
  }, ms);
}

function rejectLater(message: string, ms: number): void {
  setTimeout(() => {
    abandoned.push(Promise.reject(new Error(message)));
  }, ms);
}

function describe(reason: ShutdownReason): string {
  if (reason.kind === "signal") {
    return `signal ${reason.signal}`;
  }
  const message =
    reason.error instanceof Error ? reason.error.message : String(reason.error);
  return `crash ${reason.origin} ${message}`;
}

function initStep(kind: string, position: number): () => Promise<void> {
  return async () => {
    switch (kind) {
      case "ok":
        say(`init ${position}`);
        return;
      case "slow":
      case "slow-reject":
        say(`init ${position} begins`);
        await sleep(slowMs);
        if (kind === "slow-reject") {
          throw new Error(`init ${position} failed`);
        }
        say(`init ${position} ends`);
        return;
      case "reject":
        throw new Error(`init ${position} failed`);
      case "crash":
        say(`init ${position} begins`);
        throwLater(`init ${position} crashed`, crashDelayMs);
        await never();
        return;
      case "check-app":
        say(
          `init ${position}: app module evaluated: ${String(evaluated.appModule)}`,
        );
        return;
      default:
        throw new Error(`Unknown init step: ${kind}`);
    }
  };
}

async function start(): Promise<Running> {
  switch (startKind) {
    case "ok":
      say("start");
      return { name: "the app" };
    case "slow":
      say("start begins");
      await sleep(slowMs);
      say("start ends");
      return { name: "the app" };
    case "reject":
      throw new Error("start failed");
    case "crash":
    case "slow-crash":
      say("start begins");
      rejectLater(
        "start crashed",
        startKind === "slow-crash" ? slowMs : crashDelayMs,
      );
      await never();
      return { name: "never" };
    case "app-module": {
      const { appName } = await import("./appModule");
      say("start");
      return { name: appName };
    }
    default:
      throw new Error(`Unknown start step: ${startKind}`);
  }
}

async function onShutdown(
  running: Running,
  reason: ShutdownReason,
): Promise<void> {
  say(`handler: ${describe(reason)}, running ${running.name}`);
  switch (handlerKind) {
    case "ok":
      return;
    case "slow":
      await sleep(slowHandlerMs);
      return;
    case "reject":
      throw new Error("handler failed");
    case "crash":
      throwLater("crashed while stopping", crashDelayMs);
      await sleep(handlerAfterCrashMs);
      return;
    case "hang":
      await never();
      return;
    default:
      throw new Error(`Unknown handler: ${handlerKind}`);
  }
}

const options: LifecycleOptions =
  timeoutMs === undefined ? {} : { shutdownTimeoutMs: Number(timeoutMs) };

await initKinds
  .reduce(
    (built, kind, index) => built.init(initStep(kind, index + 1)),
    lifecycle(options),
  )
  .start(start)
  .onShutdown(onShutdown);
say("ready");

if (runKind === "throw") {
  throwLater("crashed while running", runCrashDelayMs);
} else if (runKind === "reject") {
  rejectLater("crashed while running", runCrashDelayMs);
}
