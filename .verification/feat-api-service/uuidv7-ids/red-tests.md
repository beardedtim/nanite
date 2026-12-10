# Red tests: `randomIds`

Each break was made in `packages/adapters/system/ids.ts`, from a backup copy. After each, the file
was restored from the backup and `cmp` against the backup printed nothing (byte-identical). Each
run: `cd packages/adapters && timeout 300 pnpm exec vitest run system/ids.test.ts`, exit 1. Full
output in the `red-*.log` files next to this one.

1. **Version nibble is 7.** Bug: `const VERSION = "7";` → `const VERSION = "4";`. Red: "gives a
   different lowercase UUIDv7 every time":
   `expected '01a25e50-69fa-4b3d-a1d3-8b232621fcde' to match /^[0-9a-f]{8}-[0-9a-f]{4}-7…/u`
   (`red-1-version.log`, `Tests  1 failed | 2 passed (3)`).
2. **Timestamp is `Date.now()`, so IDs sort by the millisecond they were drawn in.** Bug:
   `Date.now().toString(HEX)` → `Math.floor(Math.random() * 2 ** 48).toString(HEX)`. Red: "starts
   with the millisecond it was drawn in" (`expected 71402174367109 to be 1796819696789`) and "sorts
   IDs drawn in later milliseconds after earlier ones" (`expected [ …(50) ] to deeply equal [ …(50) ]`)
   (`red-2-timestamp.log`, `Tests  2 failed | 1 passed (3)`).
3. **Variant bits are `10`.** Bug: `const VARIANT_DIGITS = "89ab";` → `"cdef"`. Red: "gives a
   different lowercase UUIDv7 every time":
   `expected '01a25e50-723b-715c-ed31-5942beb0b90d' to match …`
   (`red-3-variant.log`, `Tests  1 failed | 2 passed (3)`).
