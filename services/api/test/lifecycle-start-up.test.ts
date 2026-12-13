// The lifecycle module during start-up, tested at its seam: a real process (the stand-in app in
// `lifecycle/app.ts`), its exit code and the exact lines it prints. Each test
// waits for a line from the child before signalling it, so none races its
// start-up.
import { describe, expect, it } from "vitest";
import { outcome, runApp } from "./lifecycle/run";

describe("start-up", () => {
  it("init steps run in order, and the app's modules load only after the last one", async () => {
    const app = runApp([
      ["FIXTURE_INIT", "ok,check-app,ok"],
      ["FIXTURE_START", "app-module"],
    ]);
    await app.waitForLine("ready");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 0,
      stdout: [
        "init 1",
        "init 2: app module evaluated: false",
        "init 3",
        "app module evaluated",
        "start",
        "ready",
        "Stopping: received SIGTERM.",
        "handler: signal SIGTERM, running the app",
        "Stopped.",
      ],
      stderr: [],
    });
  });

  it("an init step that rejects stops start-up: later steps and start do not run", async () => {
    const app = runApp([["FIXTURE_INIT", "ok,reject,ok"]]);
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: ["init 1"],
      stderr: ["Failed to start: Error: init 2 failed"],
    });
  });

  it("a start that rejects exits 1 without running the handler", async () => {
    const app = runApp([["FIXTURE_START", "reject"]]);
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: [],
      stderr: ["Failed to start: Error: start failed"],
    });
  });

  it("a crash during init exits 1 at once", async () => {
    const app = runApp([["FIXTURE_INIT", "crash,ok"]]);
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: ["init 1 begins"],
      stderr: ["Failed to start: uncaughtException: Error: init 1 crashed"],
    });
  });

  it("a crash during start exits 1 at once, without waiting for start", async () => {
    const app = runApp([["FIXTURE_START", "crash"]]);
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: ["start begins"],
      stderr: ["Failed to start: unhandledRejection: Error: start crashed"],
    });
  });
});

describe("a signal during start-up", () => {
  it("during init, the running step finishes and later steps and start are skipped", async () => {
    const app = runApp([["FIXTURE_INIT", "slow,ok"]]);
    await app.waitForLine("init 1 begins");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 0,
      stdout: [
        "init 1 begins",
        "Stopping: received SIGTERM.",
        "init 1 ends",
        "Stopped.",
      ],
      stderr: [],
    });
  });

  it("during init, an init step that then rejects is a failed start", async () => {
    const app = runApp([["FIXTURE_INIT", "slow-reject"]]);
    await app.waitForLine("init 1 begins");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: ["init 1 begins", "Stopping: received SIGTERM."],
      stderr: ["Failed to start: Error: init 1 failed"],
    });
  });

  it("during start, start finishes and then the handler runs", async () => {
    const app = runApp([["FIXTURE_START", "slow"]]);
    await app.waitForLine("start begins");
    app.signal("SIGINT");
    expect(await outcome(app)).toEqual({
      code: 0,
      stdout: [
        "start begins",
        "Stopping: received SIGINT.",
        "start ends",
        "ready",
        "handler: signal SIGINT, running the app",
        "Stopped.",
      ],
      stderr: [],
    });
  });

  it("during start, a crash still exits 1 at once", async () => {
    const app = runApp([["FIXTURE_START", "slow-crash"]]);
    await app.waitForLine("start begins");
    app.signal("SIGTERM");
    expect(await outcome(app)).toEqual({
      code: 1,
      stdout: ["start begins", "Stopping: received SIGTERM."],
      stderr: ["Failed to start: unhandledRejection: Error: start crashed"],
    });
  });
});
