import { fileURLToPath } from "node:url";
import { type Child, type Environment, linesOf, runNode } from "../child";

const app = fileURLToPath(import.meta.resolve("./app.ts"));

/** How a run of the stand-in app ended: its exit code and its lines, stacks left out. */
export interface Outcome {
  readonly code: number | null;
  readonly stdout: readonly string[];
  readonly stderr: readonly string[];
}

/** Runs the stand-in app (`app.ts`) under `node --import tsx`, as the plan requires. */
export function runApp(environment: Environment = []): Child {
  return runNode(["--import", "tsx", app], environment);
}

/** Waits for the app to exit, and returns how it ended. */
export async function outcome(child: Child): Promise<Outcome> {
  const code = await child.exited;
  return {
    code,
    stdout: linesOf(child.stdout()),
    stderr: linesOf(child.stderr()),
  };
}
