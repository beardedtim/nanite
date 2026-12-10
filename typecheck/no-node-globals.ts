// Each browser package's tsconfig.source.json includes this file, and no other
// tsconfig does. Node's globals do not exist in the browser, so they must not
// type-check in browser code: if one does, its `@ts-expect-error` goes unused
// and the type check fails.

// @ts-expect-error `process` is a Node global.
export type NodeProcess = typeof process;

// @ts-expect-error `Buffer` is a Node global.
export type NodeBuffer = typeof Buffer;
