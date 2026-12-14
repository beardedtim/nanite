// What a tool the Model is offered looks like to the loop. Each is offered
// with a JSON Schema, and runs on the arguments the Model wrote: what it gives
// back is the result the Model reads, and any chunks it adds to the Reply.
import type { ModelTool } from "./model/model";
import type { ReplyChunk } from "./replies/wire";

/** What running one tool call gives. */
export interface ToolOutcome {
  /** What the Model reads as the call's result. */
  readonly result: string;
  /** What the call adds to the Reply, in order, such as a Feature Call. */
  readonly chunks: readonly ReplyChunk[];
}

/** A tool the Model is offered in one Reply. */
export interface ReplyTool {
  /** Its name, description and arguments' JSON Schema, as the Model is offered them. */
  readonly offer: ModelTool;
  /**
   * Runs one call. `args` is the Model's arguments as JSON, not yet checked.
   * An expected failure is a result the Model reads, never a rejection.
   */
  readonly run: (args: unknown, signal: AbortSignal) => Promise<ToolOutcome>;
}
