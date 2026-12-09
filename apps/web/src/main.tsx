import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useBrowserLocation } from "wouter/use-browser-location";
import { App } from "./App";

const container = document.querySelector("#root");
if (container === null) {
  throw new Error("Missing #root element in index.html");
}

createRoot(container).render(
  <StrictMode>
    <App location={useBrowserLocation} />
  </StrictMode>,
);
