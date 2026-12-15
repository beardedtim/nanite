import {
  type CollectionSearch,
  type Message,
  readSearchStart,
} from "@nanite/use-cases";

/** A `search:start` Feature Call the Workspace can carry out. */
export interface Launch {
  /** `<messageId>:<index>`: which Part of which Message asked for it. */
  readonly key: string;
  readonly query: string;
  /**
   * The Collections it names, each with its Filters, not yet checked against
   * the Manifest; absent when it names none, to search every Collection.
   */
  readonly collections?: readonly CollectionSearch[];
}

/**
 * The current Launch: the last Part in the Conversation that reads as a valid
 * `search:start`, or `undefined` when there is none. Other Feature Calls,
 * and invalid ones, are passed over.
 */
export function currentLaunch(
  messages: readonly Message[],
): Launch | undefined {
  for (const message of messages.toReversed()) {
    for (const [index, part] of [...message.parts.entries()].toReversed()) {
      const start =
        part.kind === "featureCall" ? readSearchStart(part) : undefined;
      if (start !== undefined) {
        return { key: `${message.id}:${index}`, ...start };
      }
    }
  }
  return undefined;
}
