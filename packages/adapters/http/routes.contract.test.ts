import { describe, expect, it } from "vitest";
import { offered } from "./test/contract";
import { routeOwners } from "./test/routeOwners";

// Each adapter's own contract test checks that it uses every route it owns.
// These close the loop: no route the API offers goes unowned, so none goes
// unused, and no owner claims a route the API does not offer.
describe("the API and its clients", () => {
  it("offers no route that no client adapter owns", () => {
    expect(
      [...offered].filter((route) => !Object.hasOwn(routeOwners, route)),
    ).toStrictEqual([]);
  });

  it("offers every route a client adapter owns", () => {
    expect(
      Object.keys(routeOwners).filter((route) => !offered.has(route)),
    ).toStrictEqual([]);
  });
});
