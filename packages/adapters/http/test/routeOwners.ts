// Which client adapter uses each route the API offers. The contract test
// files run apart, so none of them sees every route used; instead each
// adapter's file checks that it used every route it owns here, and
// `routes.contract.test.ts` checks that this map and the API's routes agree.

/** A client adapter with a contract test, by the name its file starts with. */
export type RouteOwner = "notes" | "manifest" | "assistant" | "search";

/** Each route the API offers, as "METHOD /path/:param", and its owner. */
export const routeOwners: Readonly<Record<string, RouteOwner>> = {
  "GET /notes": "notes",
  "GET /notes/:id": "notes",
  "PUT /notes/:id": "notes",
  "DELETE /notes/:id": "notes",
  "GET /v0/manifest": "manifest",
  "POST /v0/conversations/:conversationId/replies": "assistant",
  "POST /v0/search": "search",
  "GET /v0/collections/:collectionId/passages/:id": "search",
};

/** The routes `owner` uses, in the order the map lists them. */
export function routesOwnedBy(owner: RouteOwner): readonly string[] {
  return Object.entries(routeOwners)
    .filter(([, routeOwner]) => routeOwner === owner)
    .map(([route]) => route);
}
