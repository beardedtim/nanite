import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppRoutes } from "./routes";
import { Shell } from "./shell/Shell";

const container = document.querySelector("#root");
if (container === null) {
  throw new Error("Missing #root element in index.html");
}

createRoot(container).render(
  <StrictMode>
    <Shell>
      <AppRoutes />
    </Shell>
  </StrictMode>,
);
