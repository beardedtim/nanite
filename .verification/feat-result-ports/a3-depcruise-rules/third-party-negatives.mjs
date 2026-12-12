// Checks what thirdParty() in .dependency-cruiser.mjs matches and must not match.
// The helper is copied verbatim; keep it in step with the config.
const thirdParty = (name) =>
  `(^|^@types/|/node_modules/|/node_modules/@types/|/node_modules/\\.pnpm/[^/]+/node_modules/)(${name})(/|$)`;
const cases = [
  ["react", "node_modules/.pnpm/react@19.3.1/node_modules/react/index.js", true],
  ["react", "react", true],
  ["react", "react/jsx-runtime", true],
  ["react", "node_modules/.pnpm/@types+react@19.3.3/node_modules/@types/react/index.d.ts", true],
  ["react", "@types/react", true],
  ["react-dom", "node_modules/.pnpm/@types+react-dom@19.3.0_@types+react@19.3.3/node_modules/@types/react-dom/client.d.ts", true],
  ["react", "node_modules/.pnpm/@types+react-dom@19.3.0_@types+react@19.3.3/node_modules/@types/react-dom/client.d.ts", false],
  ["react", "@types/react-dom", false],
  ["react", "node_modules/.pnpm/react-markdown@10.1.0_@types+react@19.3.3_react@19.3.1/node_modules/react-markdown/index.js", false],
  ["react", "node_modules/.pnpm/react-dom@19.3.1_react@19.3.1/node_modules/react-dom/client.js", false],
  ["react", "react-dom", false],
  ["postgres", "node_modules/.pnpm/@testcontainers+postgresql@12.2.2/node_modules/@testcontainers/postgresql/build/index.js", false],
  ["hono|@hono/[^/]+", "node_modules/.pnpm/@hono+node-server@2.1.11_hono@5.0.0/node_modules/@hono/node-server/dist/index.mjs", true],
  ["hono|@hono/[^/]+", "honorific", false],
];
let bad = 0;
for (const [name, path, expected] of cases) {
  const got = new RegExp(thirdParty(name)).test(path);
  if (got !== expected) bad++;
  console.log(`${got === expected ? "ok  " : "FAIL"} thirdParty(${JSON.stringify(name)}) ${got ? "matches" : "does not match"} ${path}`);
}
console.log(bad === 0 ? "all cases as expected" : `${bad} cases wrong`);
process.exitCode = bad === 0 ? 0 : 1;
