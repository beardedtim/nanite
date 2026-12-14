// The tools a Reply offers the Model, built per Reply.
import type { Collection } from "./collections";
import { openSearchTool } from "./openSearch";
import type { ReplyTool } from "./replyTool";

/** What a Reply's tools are built from. */
export interface ToolsInput {
  /** The Collections Search can open, as the API sent them. */
  readonly collections: readonly Collection[];
}

/** The tools of one Reply: `open_search`, over the Reply's Collections. */
export function replyTools({ collections }: ToolsInput): readonly ReplyTool[] {
  return [openSearchTool(collections)];
}
