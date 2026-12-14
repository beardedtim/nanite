# The Assistant service stores each Conversation, and the app sends one Reply request per Reply

The **Assistant** is its own service, `services/assistant`, as [ADR 0001](0001-service-owns-tools-app-handles-feature-calls.md) and [ADR 0002](0002-services-are-a-layer-beside-apps.md) foresaw. It stores each User's **Conversations** in its own Postgres and runs the model loop. The app never sends a whole Conversation. For each **Reply** it sends a **Reply request**: the Conversation's ID, the User's new **Message**, the Message before it as the User saw it (or `null` in a new Conversation), and the ID the app drew for the Reply's Message. That earlier Message is sent whole so the service can store a **Stopped** Reply as the User saw it, not as far as the service got.

- **The browser reaches the Assistant only through the API.** `POST /v0/conversations/:conversationId/replies` on the API checks the sign-in, adds the User's ID from the verified token, and sends the request on to the Assistant service's `POST /v0/replies`, at `ASSISTANT_URL`. The service trusts that User ID, so it listens on `127.0.0.1` only and refuses any body that is not JSON (415), which a web page cannot post cross-site without a preflight.
- **Both hops stream NDJSON.** Each line is one `ReplyChunk` as JSON (`started`, `partStarted`, `textDelta`, `partFinished`, `featureCall`, `finished`, `failed`). The API passes the status, content type and body through untouched, and the browser adapter (`createHttpAssistantApi`) checks each line with its own schema. A failure before the stream starts is JSON `{ "error" }` with a status; the API answers 502 `The Assistant is unavailable.` when the service cannot be reached.
- **The model sits behind an interface inside the service.** `Model` has two implementations: a fake that echoes and calls the `search` tool for `search for <query>` (the default, with no network), and Together AI's chat completions, chosen when `TOGETHER_API_KEY` is set in `services/assistant/.env` or the environment. The loop, storage and routes are the same for both, so the fake exercises everything but the Together client. The service turns the model's `search` tool call into a `search:start` **Feature Call**.

## Considered Options

- **A Together route inside the API, with the browser sending the whole Conversation.** We rejected it: it puts the model and its tools in the API, against ADR 0001, leaves the history in the browser instead of the service, and would have to be moved out later.
- **The browser calls Together AI directly.** We rejected it: the API key would be in the browser.
- **The browser calls the Assistant service directly.** We rejected it: the service would have to verify tokens itself. The API is the one gateway that checks the sign-in and sets the User ID.
- **Server-sent events, or a chunk format of the service's own.** We rejected both: NDJSON of the port's own `ReplyChunk` needs no parser beyond splitting lines, and the API forwards it without reading it.

## Consequences

- The browser draws a new Conversation ID per page load (on the first send), so each visit is a new Conversation in the service, as the app shows it today. Resuming a stored Conversation, and a "New Conversation" action that draws a new ID, are later work.
- `task dev` starts the Assistant service and its database (Postgres on :9998) beside the API. Without it, every Reply fails with the app's usual failed-Reply text.
- The service owns its storage and orders requests to one Conversation with a row lock, so a Stop followed quickly by a new Message keeps the right order and the text the User saw.
- There is no authentication between the API and the Assistant service yet. Anyone who can reach port 8788 can act as any User, which is acceptable only while it runs on a developer's machine. It must be added before the service runs anywhere shared.
- A new model provider is a new `Model` implementation, chosen in the service's config. The app, the API and the wire do not change.
