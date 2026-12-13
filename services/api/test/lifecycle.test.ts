// The lifecycle module, tested at its seam: a real process (the stand-in app in
// `lifecycle/app.ts`), its exit code and the exact lines it prints. Each test
// waits for a line from the child before signalling it, so none races its
// start-up.
// Start-up is in `lifecycle-start-up.test.ts`.
import { describe, expect, it } from "vitest";
import { sleep } from "./child";
import { outcome, runApp } from "./lifecycle/run";

const pastRepeatWindowMs = 1100;
const stillRunningMs = 1500;

describe("a signal while running", () => {
  it("SIGTERM runs the handler with the signal and what start returned, then exits 0", async () => {
    const app = runApp();
    await app.waitForLine("ready");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 0,
      stdout: [
        "start",
        "ready",
        "Stopping: received SIGTERM.",
        "handler: signal SIGTERM, running the app",
        "Stopped.",
      ],
      stderr: [],
    });
  });

  it("SIGINT does the same", async () => {
    const app = runApp();
    await app.waitForLine("ready");
    app.signal("SIGINT");
    expect(await outcome(app)).toEqual({
      code: 0,
      stdout: [
        "start",
        "ready",
        "Stopping: received SIGINT.",
        "handler: signal SIGINT, running the app",
        "Stopped.",
      ],
      stderr: [],
    });
  });

  it("a start that leaves nothing open still waits for a signal", async () => {
    const app = runApp();
    await app.waitForLine("ready");
    await sleep(stillRunningMs);
    expect(app.process.exitCode).toBeNull();
    app.signal("SIGTERM");
    expect((await outcome(app)).code).toBe(0);
  });
});

describe("closed output", () => {
  it("a signal still stops it cleanly, with exit 0, after its stdout and stderr are closed", async () => {
    const app = runApp();
    await app.waitForLine("ready");
    app.process.stdout?.destroy();
    app.process.stderr?.destroy();
    app.signal("SIGTERM");
    expect(await app.exited).toBe(0);
  });
});

describe("a crash while running", () => {
  it("an uncaught exception runs the handler with the error, then exits 1", async () => {
    const app = runApp([["FIXTURE_RUN", "throw"]]);
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: [
        "start",
        "ready",
        "handler: crash uncaughtException crashed while running, running the app",
        "Stopped.",
      ],
      stderr: ["Stopping: uncaughtException: Error: crashed while running"],
    });
  });

  it("an unhandled rejection runs the handler with the reason, then exits 1", async () => {
    const app = runApp([["FIXTURE_RUN", "reject"]]);
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: [
        "start",
        "ready",
        "handler: crash unhandledRejection crashed while running, running the app",
        "Stopped.",
      ],
      stderr: ["Stopping: unhandledRejection: Error: crashed while running"],
    });
  });
});

describe("shutting down", () => {
  it("a handler that rejects exits 1 without Stopped.", async () => {
    const app = runApp([["FIXTURE_HANDLER", "reject"]]);
    await app.waitForLine("ready");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: [
        "start",
        "ready",
        "Stopping: received SIGTERM.",
        "handler: signal SIGTERM, running the app",
      ],
      stderr: ["Shutdown failed: Error: handler failed"],
    });
  });

  it("a shutdown that outlasts the timeout exits 1", async () => {
    const app = runApp([
      ["FIXTURE_HANDLER", "hang"],
      ["FIXTURE_TIMEOUT_MS", "500"],
    ]);
    await app.waitForLine("ready");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: [
        "start",
        "ready",
        "Stopping: received SIGTERM.",
        "handler: signal SIGTERM, running the app",
      ],
      stderr: ["Shutdown took longer than 500 ms; exiting."],
    });
  });

  it("a repeat signal within 1000 ms is ignored, and the handler runs once", async () => {
    const app = runApp([["FIXTURE_HANDLER", "slow"]]);
    await app.waitForLine("ready");
    app.signal("SIGINT");
    app.signal("SIGINT");
    expect(await outcome(app)).toEqual({
      code: 0,
      stdout: [
        "start",
        "ready",
        "Stopping: received SIGINT.",
        "handler: signal SIGINT, running the app",
        "Stopped.",
      ],
      stderr: [],
    });
  });

  it("a repeat signal after 1000 ms or more forces exit 1", async () => {
    const app = runApp([["FIXTURE_HANDLER", "slow"]]);
    await app.waitForLine("ready");
    app.signal("SIGTERM");
    await app.waitForLine("handler: signal SIGTERM, running the app");
    await sleep(pastRepeatWindowMs);
    app.signal("SIGINT");
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: [
        "start",
        "ready",
        "Stopping: received SIGTERM.",
        "handler: signal SIGTERM, running the app",
      ],
      stderr: ["Received SIGINT while stopping; exiting now."],
    });
  });

  it("a crash during shutdown is reported, shutdown carries on, and the exit is 1", async () => {
    const app = runApp([["FIXTURE_HANDLER", "crash"]]);
    await app.waitForLine("ready");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: [
        "start",
        "ready",
        "Stopping: received SIGTERM.",
        "handler: signal SIGTERM, running the app",
        "Stopped.",
      ],
      stderr: [
        "Crashed while stopping: uncaughtException: Error: crashed while stopping",
      ],
    });
  });
});
