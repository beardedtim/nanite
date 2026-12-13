import { Hono } from "hono";
import type { Pool } from "pg";
import { z } from "zod";
import { deleteNote, getNote, listNotes, upsertNote } from "./store";
import { lookupIdSchema, putNoteSchema, toSent, toStored } from "./wire";

const ok = 200;
const noContent = 204;
const badRequest = 400;
const notFound = 404;

const noSuchNote = { error: "No such note." };

/** The notes resource: `GET /`, `GET /:id`, `PUT /:id` and `DELETE /:id`. */
export function notesRoutes(pool: Pool): Hono {
  const routes = new Hono();

  routes.get("/", async (context) => {
    const notes = await listNotes(pool);
    return context.json(notes.map(toSent), ok);
  });

  routes.get("/:id", async (context) => {
    const id = lookupIdSchema.safeParse(context.req.param("id"));
    if (!id.success) {
      return context.json(noSuchNote, notFound);
    }
    const note = await getNote(pool, id.data);
    return note === undefined
      ? context.json(noSuchNote, notFound)
      : context.json(toSent(note), ok);
  });

  routes.put("/:id", async (context) => {
    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json({ error: "The body is not JSON." }, badRequest);
    }
    const note = putNoteSchema.safeParse(body);
    if (!note.success) {
      return context.json({ error: z.prettifyError(note.error) }, badRequest);
    }
    // The body's ID has been checked, so a path that matches it is checked too.
    if (note.data.id !== context.req.param("id")) {
      return context.json(
        { error: "The note's ID does not match the ID in the path." },
        badRequest,
      );
    }
    await upsertNote(pool, toStored(note.data));
    return context.body(null, noContent);
  });

  routes.delete("/:id", async (context) => {
    const id = lookupIdSchema.safeParse(context.req.param("id"));
    if (id.success) {
      await deleteNote(pool, id.data);
    }
    return context.body(null, noContent);
  });

  return routes;
}
