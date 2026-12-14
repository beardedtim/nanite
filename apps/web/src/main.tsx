import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource-variable/instrument-sans";
import {
  createFeaturedPassages,
  createHttpAssistantApi,
  createHttpManifestApi,
  createHttpSearchApi,
  createLocalStorageAppearance,
  createLocalStorageNotesRepository,
  createOidcAccessToken,
  createOidcIdentity,
  createOidcManager,
  randomIds,
  systemAppearance,
  systemClock,
} from "@nanite/adapters";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useBrowserLocation } from "wouter/use-browser-location";
import { App, type AppAdapters } from "./App";
import { apiBaseUrl } from "./config";

const container = document.querySelector("#root");
if (container === null) {
  throw new Error("Missing #root element in index.html");
}

// Must match the `nanite-web` client in services/api/compose.yaml's Keycloak.
// Overrides per environment come with production hosting.
const signInAuthority = "http://localhost:8180/realms/nanite";
const signInClientId = "nanite-web";

// Built once, outside React: the identity keeps the sign-in callback's
// result for StrictMode's second effect run, and the manager starts its
// token-renewal timer when it is created. The identity and the API's access
// tokens share the one manager, so they read the same stored User.
const signInManager = createOidcManager({
  authority: signInAuthority,
  clientId: signInClientId,
  origin: globalThis.location.origin,
});
const identity = createOidcIdentity(signInManager);

const adapters: AppAdapters = {
  notes: createLocalStorageNotesRepository(),
  // The Assistant service (services/assistant), reached through the API.
  assistant: createHttpAssistantApi({
    baseUrl: apiBaseUrl,
    accessToken: createOidcAccessToken(signInManager),
  }),
  // Search goes through the API to Soren, the theology service, which the
  // API reaches at SOREN_URL.
  search: createHttpSearchApi({
    baseUrl: apiBaseUrl,
    accessToken: createOidcAccessToken(signInManager),
  }),
  featured: createFeaturedPassages(),
  clock: systemClock,
  ids: randomIds,
  identity,
  manifest: createHttpManifestApi({
    baseUrl: apiBaseUrl,
    accessToken: createOidcAccessToken(signInManager),
  }),
  appearance: createLocalStorageAppearance(),
  systemAppearance,
};

createRoot(container).render(
  <StrictMode>
    <App adapters={adapters} location={useBrowserLocation} />
  </StrictMode>,
);
