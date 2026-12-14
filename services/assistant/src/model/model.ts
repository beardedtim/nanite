// What the service calls to produce text and tool calls: a fake, or Together
// AI. The model loop, storage and routes are the same for both.

/** A tool the Model may call, described to it with a JSON Schema. */
export interface ModelTool {
  readonly name: string;
  /** What the tool does, for the Model to read. */
  readonly description: string;
  /** A JSON Schema of the tool's arguments: an object schema. */
  readonly parameters: Readonly<Record<string, unknown>>;
}

/** A call the Model made to one of its tools. */
export interface ModelToolCall {
  /** The Model's ID for the call; the tool's result names it. */
  readonly id: string;
  readonly name: string;
  /** The arguments as the Model wrote them: JSON text, not yet checked. */
  readonly arguments: string;
}

/**
 * One message of what the Model reads, in order. `assistant` carries the
 * Model's earlier text and the tool calls it made in that turn; each `tool`
 * message answers one of those calls.
 */
export type ModelMessage =
  | { readonly role: "user"; readonly text: string }
  | {
      readonly role: "assistant";
      readonly text: string;
      readonly toolCalls: readonly ModelToolCall[];
    }
  | {
      readonly role: "tool";
      readonly toolCallId: string;
      readonly text: string;
    };

/** Everything one Model call reads. */
export interface ModelInput {
  readonly systemPrompt: string;
  readonly messages: readonly ModelMessage[];
  readonly tools: readonly ModelTool[];
}

/**
 * What a Model call streams: its reasoning and text as they come, each tool
 * call whole, then `done`, or `failed` with a short cause that holds no
 * secret.
 */
export type ModelEvent =
  | { readonly type: "text"; readonly text: string }
  /** The Model's reasoning, which the User sees as the Assistant's Thinking. */
  | { readonly type: "reasoning"; readonly text: string }
  | {
      readonly type: "toolCall";
      readonly id: string;
      readonly name: string;
      readonly arguments: string;
    }
  | { readonly type: "done" }
  | { readonly type: "failed"; readonly detail: string };

export interface Model {
  /** The startup line's text after `Model: `. Never holds a key. */
  readonly describe: string;
  /**
   * Streams one call's events. When `signal` aborts, the stream ends soon,
   * quietly or by rejecting; the caller ignores what comes after the abort.
   */
  readonly complete: (
    input: ModelInput,
    signal: AbortSignal,
  ) => AsyncIterable<ModelEvent>;
}
