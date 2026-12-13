# Feature Calls are named `<namespace>:<verb>` and carry a JSON object of args

A **Feature Call** asks the app to bring one of its features into the **Workspace** ([ADR 0001](0001-service-owns-tools-app-handles-feature-calls.md)). It is a **Part** of the **Assistant**'s **Message**, `{ kind: "featureCall", name, args }`, and it arrives whole, as one chunk and one event, never streamed.

- **The name is `<namespace>:<verb>`**, matching `^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$`. The namespace names the feature that owns the call, and the verb says what it should do: `search:start` starts a Search. We say "verb", not "action": the glossary avoids "action" for Feature Calls.
- **The args are a JSON object**, whose keys and values the named call defines. `search:start` takes `{ query }`.
- **The domain of the feature that owns the namespace checks a call's args**, not the Chat domain. Chat checks only the shape every Feature Call shares: the name pattern, and that the args are a JSON object. `sendMessage` skips a call that fails that check, without giving it a Part index, so the Parts after it stay in step.
- **Unknown keys in args are ignored**, so a newer Assistant can add args without breaking an older app.
- **A call no screen can carry out shows "Not available here"** on its Part: a well-formed call this screen does not handle, or one whose args its feature's domain refuses. Nothing goes back to the Assistant (a **Launch**, per ADR 0001).

## Considered Options

- **A fixed enum of feature names** (`"search"`, `"notes"`). We rejected it: it leaves no room to ask one feature for different things (start a Search, open one Passage), and every new call would widen a shared enum in the Chat domain, which should not know each feature.
- **Free-form string args**, such as `search:start` with the args `"grace"`. We rejected it: one string cannot carry more than one input (a query and a Filter), each feature would need its own parser, and a newer Assistant could not add an input without breaking older apps.

## Consequences

- A new Feature Call needs no change to the Chat domain: the owning feature's domain defines its name and reads its args, and the screen that composes that feature describes it in the Transcript.
- The Chat domain stores any well-formed call, even one no screen handles yet, so a Conversation keeps it if a later version learns to carry it out.
- An Assistant that sends a malformed call (a bad name, args that are not a JSON object) loses only that call. The rest of its Reply is kept.
- Adding args to a call is backward compatible; renaming or removing one is not, and needs a new verb.
