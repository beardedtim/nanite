import { afterEach, describe, expect, it } from "vitest";
import { createLocalStorageAppearance } from "./localStorageAppearance";

const key = "test:appearance";

afterEach(() => {
  localStorage.removeItem(key);
});

/** A Storage whose every call fails, as a blocked localStorage does. */
const blockedStorage = new Proxy({} as Storage, {
  get: () => () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  },
});

describe("createLocalStorageAppearance", () => {
  it("loads no choice before one is saved", () => {
    const appearance = createLocalStorageAppearance({ key });

    expect(appearance.load()).toEqual({ ok: true, value: undefined });
  });

  it("loads the Color Scheme it saved, in a fresh instance too", () => {
    expect(createLocalStorageAppearance({ key }).save("dark")).toEqual({
      ok: true,
      value: undefined,
    });

    expect(createLocalStorageAppearance({ key }).load()).toEqual({
      ok: true,
      value: "dark",
    });
  });

  it("loads an entry it cannot read as no choice", () => {
    const appearance = createLocalStorageAppearance({ key });
    for (const raw of [
      "not json",
      '{"version":2,"colorScheme":"dark"}',
      '{"version":1,"colorScheme":"sepia"}',
    ]) {
      localStorage.setItem(key, raw);

      expect(appearance.load()).toEqual({ ok: true, value: undefined });
    }
  });

  it("reports blocked storage as unavailable, on load and on save", () => {
    const appearance = createLocalStorageAppearance({
      key,
      storage: blockedStorage,
    });

    expect(appearance.load()).toMatchObject({
      ok: false,
      error: { kind: "unavailable" },
    });
    expect(appearance.save("light")).toMatchObject({
      ok: false,
      error: { kind: "unavailable" },
    });
  });
});
