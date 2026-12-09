import {
  createLocalStorageNotesRepository,
  randomIds,
  systemClock,
} from "@nanite/adapters";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useBrowserLocation } from "wouter/use-browser-location";
import { App, type AppAdapters } from "./App";

const container = document.querySelector("#root");
if (container === null) {
  throw new Error("Missing #root element in index.html");
}

const adapters: AppAdapters = {
  notes: createLocalStorageNotesRepository(),
  clock: systemClock,
  ids: randomIds,
};

createRoot(container).render(
  <StrictMode>
    <App adapters={adapters} location={useBrowserLocation} />
  </StrictMode>,
);
