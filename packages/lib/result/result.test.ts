import { describe, expect, expectTypeOf, it } from "vitest";
import { err, ok, type Result } from "../index";

interface Failure {
  kind: "unavailable";
  detail: string;
}

const unavailable: Failure = { kind: "unavailable", detail: "offline" };

describe("ok", () => {
  it("holds the value it is given", () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 });
  });

  it("holds no value when it is given none", () => {
    expect(ok()).toEqual({ ok: true, value: undefined });
    expectTypeOf(ok()).toEqualTypeOf<Result<void, never>>();
  });
});

describe("err", () => {
  it("holds the error it is given", () => {
    expect(err(unavailable)).toEqual({ ok: false, error: unavailable });
  });
});

describe("Result", () => {
  function parse(input: string): Result<number, Failure> {
    const parsed = Number(input);
    if (Number.isNaN(parsed)) {
      return err(unavailable);
    }
    return ok(parsed);
  }

  async function load(input: string): Promise<Result<number, Failure>> {
    await Promise.resolve();
    if (input === "") {
      return err(unavailable);
    }
    return ok(input.length);
  }

  function save(): Result<void, Failure> {
    return ok();
  }

  // Reads a Result the way callers will: check `ok`, then read one side. It
  // compiles only if checking `ok` narrows to that side.
  function describeResult(result: Result<number, Failure>): string {
    if (result.ok) {
      const value: number = result.value;
      return `value ${value}`;
    }
    const error: Failure = result.error;
    return `error ${error.kind}`;
  }

  it("narrows to the value or the error on `ok`", () => {
    expect(describeResult(parse("2"))).toBe("value 2");
    expect(describeResult(parse("two"))).toBe("error unavailable");
    expectTypeOf<
      Extract<Result<number, Failure>, { ok: true }>["value"]
    >().toEqualTypeOf<number>();
    expectTypeOf<
      Extract<Result<number, Failure>, { ok: false }>["error"]
    >().toEqualTypeOf<Failure>();
  });

  it("accepts ok and err as a declared return, sync or async", async () => {
    expect(parse("2")).toEqual({ ok: true, value: 2 });
    expect(parse("two")).toEqual({ ok: false, error: unavailable });
    expect(await load("abc")).toEqual({ ok: true, value: 3 });
    expect(await load("")).toEqual({ ok: false, error: unavailable });
    expect(save()).toEqual({ ok: true, value: undefined });
  });

  it("cannot be read without narrowing first", () => {
    const result = parse("2");
    // @ts-expect-error `value` exists only once `ok` is known to be true.
    const value: unknown = result.value;
    // @ts-expect-error `error` exists only once `ok` is known to be false.
    const error: unknown = result.error;
    expect({ value, error }).toEqual({ value: 2, error: undefined });
  });
});
