import { describe, expect, it } from "vitest";
import {
  clock,
  collections,
  collectionsIn,
  listing,
  sourcesInTurn,
} from "./collections";
import { apiOnSoren, fakeSoren, get } from "./soren";

const fiveMinutes = 300_000;
const thirtySeconds = 30_000;

describe("GET /v0/manifest: the Collections cache", () => {
  it("asks Soren again only once the list is 5 minutes old", async () => {
    const time = clock();
    const { soren, calls } = fakeSoren();
    const api = apiOnSoren(soren, { now: time.now });

    await get(api, "/v0/manifest");
    time.pass(fiveMinutes - 1);
    await get(api, "/v0/manifest");
    expect(calls).toHaveLength(1);

    time.pass(1);
    await get(api, "/v0/manifest");
    expect(calls).toHaveLength(2);
  });

  it("keeps the last good list when Soren fails", async () => {
    const time = clock();
    const { soren } = fakeSoren({ sources: sourcesInTurn(true, false) });
    const api = apiOnSoren(soren, { now: time.now });
    await get(api, "/v0/manifest");
    time.pass(fiveMinutes);

    const response = await get(api, "/v0/manifest");

    expect(await collectionsIn(response)).toStrictEqual(listing(collections));
  });

  it("asks a Soren that failed again 30 seconds later, not sooner", async () => {
    const time = clock();
    const { soren, calls } = fakeSoren({ sources: sourcesInTurn(false, true) });
    const api = apiOnSoren(soren, { now: time.now });
    await get(api, "/v0/manifest");
    time.pass(thirtySeconds - 1);

    expect(await collectionsIn(await get(api, "/v0/manifest"))).toStrictEqual(
      listing([]),
    );
    time.pass(1);
    expect(await collectionsIn(await get(api, "/v0/manifest"))).toStrictEqual(
      listing(collections),
    );
    expect(calls).toHaveLength(2);
  });

  it("asks Soren once for requests that come at the same time", async () => {
    const { soren, calls } = fakeSoren();
    const api = apiOnSoren(soren);

    await Promise.all([get(api, "/v0/manifest"), get(api, "/v0/manifest")]);

    expect(calls).toHaveLength(1);
  });
});
