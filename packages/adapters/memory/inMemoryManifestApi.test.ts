import { err, ok } from "@nanite/lib";
import type { Collection, Manifest, SignedInUser } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createInMemoryManifestApi } from "./inMemoryManifestApi";
import { createInMemorySearch } from "./inMemorySearch";

const alice: SignedInUser = { id: "user-1", name: "alice" };

const onlyTheAssistant: Manifest = {
  user: { id: "user-2", name: "Alice Liddell" },
  sections: ["assistant"],
  collections: [],
};

/** The Collections the in-memory search serves by default. */
const served = createInMemorySearch().collections;

const verses: Collection = {
  id: "verses",
  label: "Verses",
  description: "Some verses.",
  filters: [{ kind: "text", key: "book", label: "Book" }],
};

/** Whether `promise` has settled once pending callbacks have run. */
async function settled(promise: Promise<unknown>): Promise<boolean> {
  let done = false;
  void promise.then(() => {
    done = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return done;
}

describe("createInMemoryManifestApi", () => {
  it("answers a test User with every Section and the in-memory search's Collections by default", async () => {
    const manifest = createInMemoryManifestApi();

    await expect(manifest.load()).resolves.toStrictEqual(
      ok({
        user: { id: "user-test", name: "test" },
        sections: ["notes", "assistant", "search"],
        collections: served,
      }),
    );
    expect(served.map(({ id, label }) => [id, label])).toStrictEqual([
      ["fathers", "Church Fathers"],
      ["desert", "Desert Fathers"],
    ]);
  });

  it("lists the Collections it is given", async () => {
    const manifest = createInMemoryManifestApi({ collections: [verses] });

    await expect(manifest.load()).resolves.toMatchObject({
      ok: true,
      value: { collections: [verses] },
    });
  });

  describe("with currentUser", () => {
    it("answers the current User with every Section", async () => {
      const manifest = createInMemoryManifestApi({ currentUser: () => alice });

      await expect(manifest.load()).resolves.toStrictEqual(
        ok({
          user: alice,
          sections: ["notes", "assistant", "search"],
          collections: served,
        }),
      );
    });

    it("answers unauthorized while no User is signed in, and reads the User at each load", async () => {
      let current: SignedInUser | undefined;
      const manifest = createInMemoryManifestApi({
        currentUser: () => current,
      });

      await expect(manifest.load()).resolves.toStrictEqual(
        err({ kind: "unauthorized", detail: "No User is signed in." }),
      );
      current = alice;
      await expect(manifest.load()).resolves.toStrictEqual(
        ok({
          user: alice,
          sections: ["notes", "assistant", "search"],
          collections: served,
        }),
      );
    });

    it("answers a fixed manifest instead of one for the current User", async () => {
      const manifest = createInMemoryManifestApi({
        currentUser: () => alice,
        manifest: onlyTheAssistant,
      });

      await expect(manifest.load()).resolves.toStrictEqual(
        ok(onlyTheAssistant),
      );
    });
  });

  it.each(["unauthorized", "unavailable", "unreadable"] as const)(
    "answers %s on every load while failing",
    async (kind) => {
      const manifest = createInMemoryManifestApi({ failing: kind });
      const failure = err({
        kind,
        detail: "load failed (in-memory Manifest told to fail)",
      });

      await expect(manifest.load()).resolves.toStrictEqual(failure);
      await expect(manifest.load()).resolves.toStrictEqual(failure);
    },
  );

  it("answers the Manifest after succeed()", async () => {
    const manifest = createInMemoryManifestApi({
      manifest: onlyTheAssistant,
      failing: "unavailable",
    });
    await manifest.load();

    manifest.succeed();

    await expect(manifest.load()).resolves.toStrictEqual(ok(onlyTheAssistant));
  });

  describe("holding", () => {
    it("answers no load until release(), then every waiting one", async () => {
      const manifest = createInMemoryManifestApi({ holding: true });
      const first = manifest.load();
      const second = manifest.load();

      expect(await settled(first)).toBe(false);
      expect(await settled(second)).toBe(false);

      manifest.release();

      await expect(first).resolves.toMatchObject({ ok: true });
      await expect(second).resolves.toMatchObject({ ok: true });
    });

    it("answers later loads at once after release()", async () => {
      const manifest = createInMemoryManifestApi({ holding: true });
      manifest.release();

      expect(await settled(manifest.load())).toBe(true);
    });

    it("holds a load made after hold(), even after an earlier release(), until the next release()", async () => {
      const manifest = createInMemoryManifestApi({ holding: true });
      manifest.release();
      await manifest.load();

      manifest.hold();
      const later = manifest.load();

      expect(await settled(later)).toBe(false);

      manifest.release();

      await expect(later).resolves.toMatchObject({ ok: true });
    });

    it("answers what holds when it is released, not when it was called", async () => {
      const manifest = createInMemoryManifestApi({
        holding: true,
        failing: "unavailable",
        manifest: onlyTheAssistant,
      });
      const load = manifest.load();

      manifest.succeed();
      manifest.release();

      await expect(load).resolves.toStrictEqual(ok(onlyTheAssistant));
    });
  });

  it("counts every load, held and failed ones included", async () => {
    const manifest = createInMemoryManifestApi({
      holding: true,
      failing: "unavailable",
    });
    expect(manifest.calls).toBe(0);

    const held = manifest.load();
    expect(manifest.calls).toBe(1);
    manifest.release();
    await held;
    await manifest.load();

    expect(manifest.calls).toBe(2);
  });

  it("keeps its Manifest when a caller changes one it was given or answered", async () => {
    const given = structuredClone(onlyTheAssistant);
    const manifest = createInMemoryManifestApi({ manifest: given });
    const first = await manifest.load();
    if (!first.ok) {
      expect.unreachable("the first load failed");
      return;
    }

    // The types say readonly; a careless caller can still write.
    (first.value.sections as SectionIdList).push("notes");
    (first.value.user as { name: string }).name = "changed";
    (given.sections as SectionIdList).length = 0;
    (given.collections as Collection[]).push(verses);

    await expect(manifest.load()).resolves.toStrictEqual(ok(onlyTheAssistant));
  });
});

type SectionIdList = Manifest["sections"][number][];
