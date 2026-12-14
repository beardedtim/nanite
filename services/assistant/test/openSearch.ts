// Support for the `open_search` tests: the Collections they send in a Reply
// request's envelope, as the API sends them (`GET /v0/manifest`'s
// Collections), and helpers to read what the Model was offered and what a
// call gave.
import type { ModelEvent, ModelTool } from "../src/model/model";
import { freshDatabase } from "./database";
import {
  assistantOn,
  calls,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
} from "./support";

/** Writings, with a Filter of each kind, and the Bible, with a fixed choice. */
export const collections = [
  {
    id: "writings",
    label: "Writings",
    description: "The Church Fathers and later Christian writers.",
    filters: [
      {
        kind: "choice",
        key: "author",
        label: "Author",
        description: "Books credited to one person.",
      },
      {
        kind: "choice",
        key: "era",
        label: "Era",
        options: [
          { value: "ante-nicene", label: "Before Nicaea", count: null },
          { value: "nicene", label: "After Nicaea", count: null },
        ],
      },
      { kind: "range", key: "year", label: "Year", min: 1, max: 1930, step: 1 },
      { kind: "text", key: "work", label: "Work", placeholder: "Title" },
    ],
  },
  {
    id: "bible",
    label: "Bible translations",
    description: "CEB, NET, NIV and NRSVUE, one passage per verse.",
    filters: [
      {
        kind: "choice",
        key: "translation",
        label: "Translation",
        options: [
          { value: "niv", label: "NIV", count: null },
          { value: "nrsvue", label: "NRSVUE", count: null },
        ],
      },
    ],
  },
];

/** The `featureCall` chunks among `chunks`. */
export function featureCalls(chunks: readonly unknown[]): unknown[] {
  return chunks.filter(
    (chunk) =>
      typeof chunk === "object" &&
      chunk !== null &&
      "type" in chunk &&
      chunk.type === "featureCall",
  );
}

/** A value at `path` inside `value`, or `undefined`. */
export function at(
  value: unknown,
  ...path: readonly (string | number)[]
): unknown {
  return path.reduce<unknown>(
    (inner, key) =>
      typeof inner === "object" && inner !== null
        ? (inner as Record<string | number, unknown>)[key]
        : undefined,
    value,
  );
}

/** The one tool the Model was offered, or a throw when it was offered another number of them. */
export function offeredTool(
  tools: readonly ModelTool[] | undefined,
): ModelTool {
  const [tool] = tools ?? [];
  if (tool === undefined || tools?.length !== 1) {
    throw new Error(
      `The Model was offered ${tools?.length ?? 0} tools, not 1.`,
    );
  }
  return tool;
}

/** A Reply whose Model calls `open_search` with `args` once, then says "Done.". */
export async function openSearchWith(
  args: unknown,
  sent: unknown = collections,
) {
  const pool = await freshDatabase();
  const { model, inputs } = recordingModel((_input, call): ModelEvent[] =>
    call === 0 ? calls("open_search", JSON.stringify(args)) : says("Done."),
  );
  const request = envelope("Find", { collections: sent });
  const response = await postReply(assistantOn(pool, model), request);
  const chunks = await chunksOf(response);
  return { pool, inputs, request, response, chunks };
}
