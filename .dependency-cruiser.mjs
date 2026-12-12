// Checks imports between packages. Run by `pnpm check:deps`, part of `pnpm code-check`.
/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [],
  options: {
    // Without this, `import type` is dropped instead of counted as `type-only`.
    tsPreCompilationDeps: true,
    // Without these, `not-to-unresolvable` reports subpath exports such as `vitest/browser`.
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(node_modules|dist|\\.verification)/" },
  },
};
