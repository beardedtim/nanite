// Checks imports between packages. Run by `pnpm check:deps`, part of `pnpm code-check`.
// The rules follow .docs/ARCHITECTURE.md: the import matrix, deep imports, then
// third-party packages by layer.
//
// A forbidden import usually doesn't resolve (the package isn't in the
// importer's package.json), so dependency-cruiser keeps its bare name. Every
// `to.path` therefore matches both the resolved path and the bare name.

// Workspace packages, resolved (packages/use-cases/…) or not (@nanite/use-cases).
const workspace = (...names) => {
  const name = names.join("|");
  return `^(packages/(${name})/|@nanite/(${name})(/|$))`;
};
// A third-party package, resolved through pnpm's store or not, or its
// @types/<name> package (a type import resolves there when only the types are
// listed). `name` may be an alternation, such as "react|react-dom". (No `(…)?`
// around the pnpm part: dependency-cruiser rejects nested repetition as unsafe.)
const thirdParty = (name) =>
  `(^|^@types/|/node_modules/|/node_modules/@types/|/node_modules/\\.pnpm/[^/]+/node_modules/)(${name})(/|$)`;

const anApp = "^(apps/|@nanite/app-)";
const aService = "^(services/|@nanite/service-)";
// The client adapters' contract tests run the API in-process.
const contractTests =
  "^packages/adapters/(.+\\.contract\\.test\\.ts$|http/test/)";
// A service's slow tests, and its vitest config that starts them.
const serviceSlowTests = "^services/[^/]+/(test/|vitest\\.config\\.ts$)";
const uiLibraries = "react|react-dom|@chakra-ui/[^/]+|@emotion/[^/]+";

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    // Import matrix
    {
      name: "lib-not-to-other-packages",
      comment:
        "lib sits below every layer: it imports no other @nanite/* package, app or service.",
      severity: "error",
      from: { path: "^packages/lib/" },
      to: {
        path: "^(packages/|apps/|services/|@nanite/)",
        pathNot: workspace("lib"),
      },
    },
    {
      name: "components-not-to-use-cases",
      comment:
        "Components are domain-agnostic. Take plain props instead of domain types.",
      severity: "error",
      from: { path: "^packages/components/" },
      to: { path: workspace("use-cases") },
    },
    {
      name: "components-not-to-higher-layers",
      comment:
        "Components import only lib and other components. Adapters, widgets and features sit above them.",
      severity: "error",
      from: { path: "^packages/components/" },
      to: { path: workspace("adapters", "widgets", "features") },
    },
    {
      name: "use-cases-not-to-other-layers",
      comment:
        "use-cases import only lib and other use-cases. The domain knows nothing about UI or adapters.",
      severity: "error",
      from: { path: "^packages/use-cases/" },
      to: { path: workspace("components", "adapters", "widgets", "features") },
    },
    {
      name: "use-cases-type-only",
      comment:
        "Only `import type` from @nanite/use-cases here. Apps run use-cases and hand you the results through your contract.",
      severity: "error",
      from: { path: "^packages/(adapters|widgets|features)/" },
      to: { path: workspace("use-cases"), dependencyTypesNot: ["type-only"] },
    },
    {
      name: "adapters-not-to-ui-layers",
      comment:
        "Adapters import only lib, other adapters and types from use-cases. Components, widgets and features are UI.",
      severity: "error",
      from: { path: "^packages/adapters/" },
      to: { path: workspace("components", "widgets", "features") },
    },
    {
      name: "widgets-not-to-higher-layers",
      comment:
        "Widgets import only lib, components and types from use-cases. Adapters and features sit above them.",
      severity: "error",
      from: { path: "^packages/widgets/" },
      to: { path: workspace("adapters", "features") },
    },
    {
      name: "widget-not-to-other-widget",
      comment:
        "A widget imports no other widget. Composing widgets is a feature's job.",
      severity: "error",
      from: { path: "^packages/widgets/([^/]+)/" },
      to: {
        path: workspace("widgets"),
        pathNot: "^packages/widgets/$1/",
      },
    },
    {
      name: "features-not-to-adapters",
      comment:
        "Features import only lib, components, widgets and types from use-cases. Apps connect adapters.",
      severity: "error",
      from: { path: "^packages/features/" },
      to: { path: workspace("adapters") },
    },
    {
      name: "feature-not-to-other-feature",
      comment:
        "A feature imports no other feature. Composing features is an app's job.",
      severity: "error",
      from: { path: "^packages/features/([^/]+)/" },
      to: {
        path: workspace("features"),
        pathNot: "^packages/features/$1/",
      },
    },
    {
      name: "not-to-apps",
      comment: "Nothing imports an app. Apps sit at the top and wire the rest.",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: anApp },
    },
    {
      name: "app-not-to-other-app",
      comment: "An app never imports another app.",
      severity: "error",
      from: { path: "^apps/([^/]+)/" },
      to: { path: anApp, pathNot: "^(apps/$1/|@nanite/app-$1(/|$))" },
    },
    {
      name: "not-to-services",
      comment:
        "Nothing imports a service at runtime. Reach it over HTTP through an adapter in @nanite/adapters.",
      severity: "error",
      from: { path: "^(apps|packages)/", pathNot: contractTests },
      to: { path: aService },
    },
    {
      name: "service-standalone",
      comment:
        "a service is standalone: it imports no @nanite/* package, not even lib. Copy what it needs.",
      severity: "error",
      from: { path: "^services/([^/]+)/" },
      to: {
        path: "^(packages/|apps/|services/|@nanite/)",
        pathNot: "^services/$1/",
      },
    },
    {
      name: "entry-loads-the-app-late",
      comment:
        "The API's entry.ts and lifecycle.ts import only Node built-ins and the lifecycle module statically, so telemetry can load in `init` before any app library. Load the app with `await import(...)`.",
      severity: "error",
      from: { path: "^services/api/src/(entry|lifecycle)\\.ts$" },
      to: {
        dependencyTypesNot: ["core", "dynamic-import", "type-only"],
        pathNot: "^services/api/src/lifecycle\\.ts$",
      },
    },

    // Deep imports
    {
      name: "no-deep-imports",
      comment:
        "Import from the package entry (@nanite/<layer>), not a path inside it.",
      severity: "error",
      from: { path: "^(apps|packages|services)/([^/]+)/" },
      to: {
        path: "^((apps|packages|services)/[^/]+/|@nanite/[^/]+/)",
        // A package's entry, or a file in the importer's own package.
        // biome-ignore lint/security/noSecrets: a path regex, not a secret.
        pathNot: ["^(packages|services)/[^/]+/index\\.ts$", "^$1/$2/"],
      },
    },

    // Third-party packages by layer
    {
      name: "ui-libraries-not-in-ui-free-layers",
      comment:
        "lib, use-cases and adapters are UI-free. React and UI libraries belong to components and above.",
      severity: "error",
      from: { path: "^packages/(lib|use-cases|adapters)/" },
      to: { path: thirdParty(uiLibraries) },
    },
    {
      name: "service-no-ui",
      comment:
        "a service is standalone and has no UI. React and UI libraries belong to components and above.",
      severity: "error",
      from: { path: "^services/" },
      to: {
        path: thirdParty(
          `${uiLibraries}|wouter|@tiptap/[^/]+|react-markdown|remark-gfm`,
        ),
      },
    },
    {
      name: "router-only-in-apps",
      comment:
        "Routing belongs to apps. Widgets and features take navigate(to) through their contract; components take navigation callbacks as props.",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: thirdParty("wouter") },
    },
    {
      name: "tanstack-query-only-in-apps",
      comment:
        "Server-state caching is app state. Features and widgets get data through their contract; services hold no client cache.",
      severity: "error",
      // biome-ignore lint/security/noSecrets: a path regex, not a secret.
      from: { path: "^(packages|services)/" },
      to: { path: thirdParty("@tanstack/[^/]+") },
    },
    {
      name: "tiptap-only-in-components",
      comment:
        "TipTap stays inside @nanite/components. Use its editor component instead.",
      severity: "error",
      from: { path: "^(apps|packages)/", pathNot: "^packages/components/" },
      to: { path: thirdParty("@tiptap/[^/]+") },
    },
    {
      name: "markdown-only-in-components",
      comment:
        "The Markdown renderer stays inside @nanite/components. Use its Markdown component instead.",
      severity: "error",
      from: { path: "^(apps|packages)/", pathNot: "^packages/components/" },
      to: { path: thirdParty("react-markdown|remark-gfm") },
    },
    {
      name: "oidc-only-in-adapters",
      comment: "The OIDC client belongs to @nanite/adapters.",
      severity: "error",
      from: { path: "^(apps|packages)/", pathNot: "^packages/adapters/" },
      to: { path: thirdParty("oidc-client-ts") },
    },
    {
      name: "hono-only-in-services",
      comment:
        "Serving HTTP belongs to services. Reach a service through an adapter in @nanite/adapters; a contract test reaches the API through createApi from @nanite/service-api.",
      severity: "error",
      from: { path: "^(apps|packages)/" },
      to: { path: thirdParty("hono|@hono/[^/]+") },
    },
    {
      name: "openai-only-in-services",
      comment:
        "Calling a model provider belongs to services: the key stays on the server. Reach the Assistant through an adapter in @nanite/adapters.",
      severity: "error",
      from: { path: "^(apps|packages)/" },
      to: { path: thirdParty("openai") },
    },
    {
      name: "mcp-sdk-only-in-services",
      comment:
        "MCP clients and servers belong to services: the Assistant service reads Soren's library over MCP. Reach the Assistant through an adapter in @nanite/adapters.",
      severity: "error",
      from: { path: "^(apps|packages)/" },
      to: { path: thirdParty("@modelcontextprotocol/[^/]+") },
    },
    {
      name: "postgres-only-in-services",
      comment:
        "Talking to Postgres belongs to services. Reach a service through an adapter in @nanite/adapters.",
      severity: "error",
      from: { path: "^(apps|packages)/", pathNot: contractTests },
      to: { path: thirdParty("pg") },
    },
    {
      name: "testcontainers-only-in-slow-tests",
      comment:
        "Testcontainers is for a service's slow tests, under test/, and the client adapters' contract tests.",
      severity: "error",
      from: {
        path: "^(apps|packages|services)/",
        pathNot: `${serviceSlowTests}|${contractTests}`,
      },
      to: { path: thirdParty("testcontainers|@testcontainers/[^/]+") },
    },

    // Beyond ARCHITECTURE.md's rules
    {
      name: "no-circular",
      comment: "Modules must not import each other in a cycle.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "not-to-unresolvable",
      comment:
        "This import does not resolve. A package may import only what its package.json lists.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    // Without this, `import type` is dropped instead of counted as `type-only`.
    tsPreCompilationDeps: true,
    // Without these, `not-to-unresolvable` reports subpath exports such as `vitest/browser`.
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
    doNotFollow: { path: "node_modules" },
    // Anchored to our own folders: excluding node_modules or dist anywhere in
    // the path would drop every resolved third-party import (hono resolves to
    // node_modules/.pnpm/…/hono/dist/…), and the third-party rules would never
    // see it.
    exclude: {
      path: "^(apps|packages|services)/[^/]+/(node_modules|dist)/|(^|/)\\.verification/",
    },
  },
};
