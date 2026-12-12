# Signed-in pages sit in an Authed Shell that waits for the Manifest, and public pages in a Public Shell that never waits

The web app had one shell around every page, and no page needed sign-in: a signed-out **User** could open Notes and the **Assistant**. Now the route table picks one of two shells for each route, and the URLs stay the same. Home, About, Not found and the sign-in callback sit in the **Public Shell** (`src/shell/PublicShell.tsx`), which never waits. Notes and the Assistant are **Sections**, and sit in the **Authed Shell** (`src/shell/AuthedShell.tsx`). It shows a full-page loading screen, with no header, while the **Session** is being checked. A signed-out User sees "Sign in to continue" and a button, not an automatic redirect. Once signed in, the User sees the loading screen again until the **Manifest** has loaded, then the page. If the Manifest fails, the User sees the header, the error and "Try again". A Section the Manifest does not list shows Not found. The sign-in prompt and the loading screen are app components in `src/shell/`, not a feature, as `PageErrorBoundary` is.

The **Manifest** is what the API tells the app about the signed-in User: their name, and the Sections they can open (`GET /v0/manifest`). It is app state, like Notes (`src/state/ManifestStateProvider.tsx`). It loads once each time a User becomes signed in, on whatever page they are on, and is dropped at **Sign out**. The header (`src/shell/Header.tsx`) uses it in both shells. Its links are Home, then the Manifest's Sections in order, then About (`src/sections.ts` maps each Section to its link). Section links come only from a loaded Manifest: while it loads or after it fails, the header shows only Home and About. The Account shows the Manifest's name once it has loaded, and the Session's before that.

The Manifest is the first API call the web app makes with the User's access token. The token reaches the HTTP adapter as an `AccessTokenSource`, a function the app builds from the OIDC manager (`createOidcAccessToken`), not through the `Identity` port. The use-cases never need a token, so tokens stay out of the domain.

In development the browser reaches the API through a Vite proxy, set by two variables, documented in `apps/web/.env.example`:

- `VITE_API_BASE_URL` (default `/api`, read in `src/config.ts`): where the browser sends API requests.
- `API_PROXY_TARGET` (default `http://localhost:8787`, read in `vite.config.ts`): where the dev server forwards `/api`, with `/api` stripped. So `/api/v0/manifest` reaches `GET /v0/manifest`.

They are two because they change for different reasons. The first changes when the app is hosted somewhere else. The second changes when the API runs somewhere else on a developer's machine.

## Considered Options

- **One shell that changes with the Session, plus a guard on each signed-in page.** We rejected it: the same URL would look different signed in and out, and each new page would have to remember its guard. The route table already decides which page goes where, so it picks the shell too.
- **Signed-in pages under a URL prefix** (`/app/notes`). We rejected it: it changes every URL and link, and buys nothing that a server enforces today.
- **CORS on the API instead of a dev proxy.** Rejected for now: it changes the API, and the proxy needs no API change. `VITE_API_BASE_URL` can point at another server later, and that server then needs CORS.
- **Loading the Manifest only on signed-in pages.** We rejected it: a User who signs in from Home would have no link to Notes until they typed its URL.

## Consequences

- The header remounts when the User moves between a public and a signed-in page, because each shell renders its own. So keyboard focus returns to the start of the page.
- `pnpm dev` alone no longer reaches a Section. It needs the API running too: the compose stack (`services/api/compose.yaml`) and `pnpm dev:api`.
- A token that expires between the check and the request gets a 401, and the User sees "Your Session has ended. Sign out, then sign in again." Token renewal makes this rare.
- A signed-in User on a public page whose Manifest failed sees no error and no Section links. They get the links back by reloading, or by opening a Section's URL, whose Authed Shell shows the error and "Try again".
- A `VITE_API_BASE_URL` on another origin needs CORS on that server.
