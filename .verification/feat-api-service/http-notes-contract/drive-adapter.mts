// Drives createHttpNotesRepository (the real adapter, through the package's
// public entry) against a running API: `PORT=5203 pnpm dev:api`.
// Run from the repo root: pnpm --dir services/api exec tsx .verification/feat-api-service/http-notes-contract/drive-adapter.mts
import { createHttpNotesRepository, randomIds } from "../../../packages/adapters/index.ts";

const baseUrl = process.env.API_URL ?? "http://localhost:5203";
const notes = createHttpNotesRepository({ baseUrl });
const id = randomIds.next();
const now = new Date().toISOString();
const note = { id, title: "Groceries", body: "- milk", createdAt: now, updatedAt: now, pinned: true };

async function show(label: string, run: () => Promise<unknown>): Promise<void> {
  try {
    console.log(`${label} ->`, JSON.stringify(await run()));
  } catch (error) {
    console.log(`${label} -> rejected: ${(error as Error).message}`);
  }
}

console.log(`API: ${baseUrl}; new ID: ${id}`);
await show("save(note)", () => notes.save(note));
await show("get(id)", () => notes.get(id));
await show("list() holds it", async () => (await notes.list()).some((n) => n.id === id));
await show("get('missing')", () => notes.get("missing"));
await show("save({ id: 'note-1' })", () => notes.save({ ...note, id: "note-1" }));
await show("save({ id: '' })", () => notes.save({ ...note, id: "" }));
await show("delete(id)", () => notes.delete(id));
await show("get(id) after delete", () => notes.get(id));
await show("delete(id) again", () => notes.delete(id));
