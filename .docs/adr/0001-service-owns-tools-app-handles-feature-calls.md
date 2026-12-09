# The Assistant service owns the model and its Tools; the app only shows Tool Calls and carries out Feature Calls

The **Assistant** is a separate service that wraps the LLM and runs its own **Tools**. The app reaches it through one edge (the `AssistantApi` port), and an adapter maps what the service streams into our domain events. The app never runs a Tool and never drives a model loop. It only shows **Tool Calls** (from `toolStarted` / `toolFinished`) and carries out **Feature Calls**, where the service asks the app to bring one of its own features (Search, say) into the **Workspace**. So the chat domain has no tool runner, no loop and no step limit: how the Assistant reasons, and how many steps it takes, is the service's business.

## Considered Options

- **The domain owns the loop and runs screen-provided Tools.** `sendMessage` would call the model, run Tools through use-cases, feed results back and cap the number of steps. We rejected it: it puts model orchestration in the browser and ties the domain to how one LLM does tool use.
- **The Assistant owns the loop, but the app runs the Tools.** The service would pause mid-Reply for browser-run Tools. We rejected it: in-app work is a separate idea from the service's Tools. A Search Feature Call opens our Search feature for the User, and is unrelated to any search Tool the service has.
- **Everything is remote and screens offer nothing.** We rejected it: it drops the point of nanite, which is that agents drive the app through the same features and events as a User.

## Consequences

- A **Feature Call** reaches the screen through the Chat contract. The screen composes the named feature, because a feature may not import another feature. A screen that does not handle a Feature Call shows "Not available here" on its **Part**. The service is not told what a screen can handle.
- The first Feature Call variant is **Launch**, which is one-way. A variant that sends a result back to the service would be a new, separately named variant.
