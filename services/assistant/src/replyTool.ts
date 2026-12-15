// What a tool the Model is offered looks like to the loop. Each is offered
// with a JSON Schema, and runs on the arguments the Model wrote: what it gives
// back is the result the Model reads, and any chunks it adds to the Reply.
import type { ModelTool } from "./model/model";
import type { Part, ReplyChunk } from "./replies/wire";

/** A Feature Call Part, as a past Reply stored it. */
export type FeatureCallPart = Extract<Part, { kind: "featureCall" }>;

/** A past call, as the Model reads it again: the arguments it wrote, and the result it read. */
export interface ReplayedCall {
  /** The arguments, as JSON text in the tool's own shape. */
  readonly arguments: string;
  readonly result: string;
}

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
  /**
   * The call that made a past Feature Call Part, when this tool made it, so
   * the Model reads it as a call it made rather than as text it could copy.
   * Undefined when the tool made no such Part.
   */
  readonly replay?: (part: FeatureCallPart) => ReplayedCall | undefined;
}
