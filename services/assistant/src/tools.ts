// The tools a Reply offers the Model, built per Reply.
import type { Collection } from "./collections";
import type { LibraryNow } from "./library/library";
import { libraryTools } from "./library/libraryTools";
import { openSearchTool } from "./openSearch";
import type { ReplyTool } from "./replyTool";

/** What a Reply's tools are built from. */
export interface ToolsInput {
  /** The Collections Search can open, as the API sent them. */
  readonly collections: readonly Collection[];
  /** The library as this Reply found it; undefined when the service has none. */
  readonly library: LibraryNow | undefined;
}

/**
 * The tools of one Reply: `open_search`, over the Reply's Collections, then
 * Soren's tools when the library could be read.
 */
export function replyTools({
  collections,
  library,
}: ToolsInput): readonly ReplyTool[] {
  return [
    openSearchTool(collections),
    ...(library?.kind === "ready"
      ? libraryTools(library.tools, library.call, collections)
      : []),
  ];
}
