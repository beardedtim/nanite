import { describe, expect, it } from "vitest";
import {
  archiveConversation,
  unarchiveConversation,
} from "./archiveConversation";

describe("archiveConversation", () => {
  it("reports the Conversation as Archived", () => {
    expect(archiveConversation({ conversationId: "c-1" })).toStrictEqual({
      type: "conversationArchived",
      conversationId: "c-1",
    });
  });
});

describe("unarchiveConversation", () => {
  it("reports the Conversation as active again", () => {
    expect(unarchiveConversation({ conversationId: "c-1" })).toStrictEqual({
      type: "conversationUnarchived",
      conversationId: "c-1",
    });
  });
});
