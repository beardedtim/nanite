// Support for the library tests: the service with Soren's library on a fake
// Soren MCP server (`sorenMcp.ts`), the Collections they send (one per fake
// source), and helpers to read the Lookups and the results the Model read.
import type { Pool } from "pg";
import { onTestFinished } from "vitest";
import { createAssistant } from "../src/assistant";
import { sorenLibrary } from "../src/library/library";
import type { Model, ModelEvent, ModelInput } from "../src/model/model";
import { freshDatabase } from "./database";
import {
  type FakeSoren,
  type FakeSorenOptions,
  startFakeSoren,
} from "./sorenMcp";
import {
  type App,
  calls,
  chunksOf,
  envelope,
  postReply,
  quiet,
  recordingModel,
  says,
} from "./support";

/** The fake Soren's two sources as Collections; `ccel` is labelled `Writings`. */
export const libraryCollections = [
  {
    id: "ccel",
    label: "Writings",
    description: "The Church Fathers and later Christian writers.",
    filters: [
      { kind: "choice", key: "author", label: "Author" },
      {
        kind: "choice",
        key: "era",
        label: "Era",
        options: [
          { value: "ante-nicene", label: "Ante-Nicene", count: null },
          { value: "nicene", label: "Nicene and Post-Nicene", count: null },
        ],
      },
    ],
  },
  {
    id: "bible",
    label: "Bible translations",
    description: "CEB, NET, NIV and NRSVUE, one passage per verse.",
    filters: [{ kind: "choice", key: "translation", label: "Translation" }],
  },
];

/** A fake Soren MCP server, stopped when the test ends. */
export async function fakeSoren(
  options: FakeSorenOptions = {},
): Promise<FakeSoren> {
  const soren = await startFakeSoren(options);
  onTestFinished(async () => {
    await soren.stop();
  });
  return soren;
}

export interface LibraryOptions {
  /** How long a read or a tool call has; 10 seconds unless set. */
  readonly timeLimitMs?: number;
  /** The library's clock; `Date.now` unless set. */
  readonly now?: () => number;
  /** How long a Reply waits for the first good read; 2 seconds unless set. */
  readonly firstReadWaitMs?: number;
}

/** The service on `pool` with `model`, and Soren's library at `url`. */
export function assistantWithLibrary(
  pool: Pool,
  model: Model,
  url: string,
  options: LibraryOptions = {},
): App {
  return createAssistant({
    pool,
    model,
    library: sorenLibrary({ url, log: quiet, ...options }),
    log: quiet,
  });
}

/** The `lookup` chunks among `chunks`. */
export function lookups(chunks: readonly unknown[]): unknown[] {
  return chunks.filter(
    (chunk) =>
      typeof chunk === "object" &&
      chunk !== null &&
      "type" in chunk &&
      chunk.type === "lookup",
  );
}

/** The text of the last tool result a Model call read. */
export function toolResult(input: ModelInput | undefined): string | undefined {
  const last = input?.messages.at(-1);
  return last?.role === "tool" ? last.text : undefined;
}

/** The names of the tools a Model call was offered. */
export function offeredNames(input: ModelInput | undefined): string[] {
  return input?.tools.map(({ name }) => name) ?? [];
}

/**
 * A Reply, with the library at `url`, whose Model calls `name` with `args`
 * once, then says "Done."; `collections` are the envelope's.
 */
export async function callOnce(
  url: string,
  name: string,
  args: unknown,
  collections: unknown = libraryCollections,
) {
  const pool = await freshDatabase();
  const { model, inputs } = recordingModel((_input, call): ModelEvent[] =>
    call === 0 ? calls(name, JSON.stringify(args)) : says("Done."),
  );
  const response = await postReply(
    assistantWithLibrary(pool, model, url),
    envelope("Look", { collections }),
  );
  const chunks = await chunksOf(response);
  return { inputs, chunks, response };
}
