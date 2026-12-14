import { ok } from "@nanite/lib";
import { describe, expect, it } from "vitest";
import { createHttpManifestApi } from "./httpManifestApi";

// How the Manifest adapter reads the Collections the API lists, on a
// stand-in `fetch`: the API sends only what Soren declares, so it cannot show
// most of these. The contract test runs the adapter on the API.

const alice = { id: "user-1", name: "alice" };

/** The Manifest the adapter reads when the API lists `collections`. */
async function manifestListing(collections: unknown) {
  const manifest = createHttpManifestApi({
    baseUrl: "http://api.test",
    accessToken: () => Promise.resolve("a-token"),
    fetch: () =>
      Promise.resolve(
        Response.json({ user: alice, sections: [], collections }),
      ),
  });
  return await manifest.load();
}

/** A Collection with `filters`, unless `fields` change it. */
function collection(
  filters: readonly unknown[],
  fields: Readonly<Record<string, unknown>> = {},
) {
  return {
    id: "ccel",
    label: "Christian Classics Ethereal Library",
    description: "The Church Fathers.",
    filters,
    ...fields,
  };
}

const tradition = {
  kind: "choice",
  key: "tradition",
  label: "Tradition",
  description: "Editorial sections are left out.",
  options: [
    { value: "protestant", label: "Protestant", count: null },
    { value: "anglican", label: "Anglican", count: null, parent: "protestant" },
  ],
};

describe("httpManifestApi: the Collections", () => {
  it("reads no Collections as a valid Manifest", async () => {
    await expect(manifestListing([])).resolves.toStrictEqual(
      ok({ user: alice, sections: [], collections: [] }),
    );
  });

  it("keeps a Collection it has never heard of, with each kind of Filter and fixed options with parents", async () => {
    const filters = [
      tradition,
      { kind: "choice", key: "author", label: "Author" },
      {
        kind: "range",
        key: "year",
        label: "Year",
        min: 100,
        max: 2000,
        step: 1,
      },
      { kind: "text", key: "work", label: "Work", placeholder: "Confessions" },
    ];

    await expect(
      manifestListing([collection(filters, { id: "talmud", extra: 1 })]),
    ).resolves.toStrictEqual(
      ok({
        user: alice,
        sections: [],
        collections: [collection(filters, { id: "talmud" })],
      }),
    );
  });

  it("drops a Filter of a kind it does not know, or one it cannot read, alone", async () => {
    const filters = [
      { kind: "map", key: "near", label: "Near" },
      { kind: "choice", key: "broken" },
      { kind: "range", key: "year", label: "Year", min: "100" },
      tradition,
    ];

    await expect(manifestListing([collection(filters)])).resolves.toStrictEqual(
      ok({ user: alice, sections: [], collections: [collection([tradition])] }),
    );
  });

  it("drops a Collection it cannot read, alone", async () => {
    await expect(
      manifestListing([{ id: "broken" }, collection([])]),
    ).resolves.toStrictEqual(
      ok({ user: alice, sections: [], collections: [collection([])] }),
    );
  });

  it("keeps the first of a repeated Collection ID, and of a repeated Filter key", async () => {
    const again = { kind: "text", key: "tradition", label: "Again" };

    await expect(
      manifestListing([
        collection([tradition, again]),
        collection([], { label: "Again" }),
      ]),
    ).resolves.toStrictEqual(
      ok({ user: alice, sections: [], collections: [collection([tradition])] }),
    );
  });
});
