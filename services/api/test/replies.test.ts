import { describe, expect, it } from "vitest";
import { assistantNeverCalled } from "./assistant";
import { collections } from "./collections";
import {
  apiWith,
  finished,
  message,
  ndjsonResponse,
  post,
  previous,
  recordingAssistant,
  replyRequest,
  started,
} from "./replies";
import { signToken, userId } from "./tokens";

const badRequest = 400;

// The claim the user's name is read from, named outside the object literals
// because it is not camelCase.
const username = "preferred_username";
const unauthorized = 401;

// What the route checks before it reaches the Assistant service, and what it sends.
describe("POST /v0/conversations/:conversationId/replies", () => {
  it.each<[string, string | undefined]>([
    ["no token", undefined],
    ["a malformed token", "not.a.token"],
  ])(
    "answers 401 to %s, and never reaches the Assistant",
    async (_case, token) => {
      const api = apiWith(assistantNeverCalled());

      const response = await post(api, JSON.stringify(replyRequest), {
        token,
      });

      expect(response.status).toBe(unauthorized);
      expect(await response.json()).toStrictEqual({
        error: "Sign in to use the API.",
      });
    },
  );

  it.each<[string, unknown]>([
    ["an empty object", {}],
    ["a JSON array", [replyRequest]],
    ["an empty replyId", { ...replyRequest, replyId: "" }],
    ["a replyId that is not text", { ...replyRequest, replyId: 1 }],
    ["no message", { replyId: "reply-1", previous: null }],
    ["a message that is text", { ...replyRequest, message: "hi" }],
    ["a message that is an array", { ...replyRequest, message: [message] }],
    ["a message that is null", { ...replyRequest, message: null }],
    ["no previous", { replyId: "reply-1", message }],
    ["a previous that is an array", { ...replyRequest, previous: [] }],
    ["a previous that is text", { ...replyRequest, previous: "hi" }],
  ])(
    "answers 400 to %s, and never reaches the Assistant",
    async (_case, body) => {
      const api = apiWith(assistantNeverCalled());

      const response = await post(api, JSON.stringify(body));

      expect(response.status).toBe(badRequest);
      expect(await response.json()).toStrictEqual({
        error: "This is not a valid Reply request.",
      });
    },
  );

  it("answers 400 to a body that is not JSON, and never reaches the Assistant", async () => {
    const api = apiWith(assistantNeverCalled());

    const response = await post(api, "{");

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: "This is not a valid Reply request.",
    });
  });

  it("sends the Assistant the envelope, with the token's User ID and the path's Conversation ID, as JSON", async () => {
    const { assistant, received } = recordingAssistant(() =>
      ndjsonResponse(started + finished),
    );

    await post(
      apiWith(assistant),
      // A User ID in the body is not the User's: only the token says who it
      // is. Nor are Collections in it what Search can open.
      JSON.stringify({
        ...replyRequest,
        previous,
        userId: "someone-else",
        collections: [],
      }),
      {
        // A name unlike the `sub`, so the User's name cannot pass for their ID.
        token: await signToken({ claims: { [username]: "ada" } }),
        conversationId: "a%20conversation",
      },
    );

    expect(received).toStrictEqual([
      {
        method: "POST",
        path: "/v0/replies",
        contentType: "application/json",
        body: {
          userId,
          conversationId: "a conversation",
          replyId: "reply-1",
          message,
          previous,
          collections,
        },
        signal: expect.any(AbortSignal),
      },
    ]);
  });

  it("sends previous as null in a new Conversation", async () => {
    const { assistant, received } = recordingAssistant(() =>
      ndjsonResponse(started + finished),
    );

    await post(apiWith(assistant), JSON.stringify(replyRequest));

    expect(received.map((request) => request.body)).toStrictEqual([
      { userId, conversationId: "c1", ...replyRequest, collections },
    ]);
  });
});
