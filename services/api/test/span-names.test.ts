// What the API's request spans are called, at the HTTP seam. A global tracer
// provider with an in-memory exporter stands in for the SDK `telemetry.ts`
// starts, so no collector is needed. Vitest's `forks` pool runs each test file
// in its own process, so the global provider does not reach other files; it is
// reset at the end anyway.
import { trace } from "@opentelemetry/api";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { noteId, runningApi } from "./notes";

const exporter = new InMemorySpanExporter();
const provider = new TracerProvider({
  spanProcessors: [new SimpleSpanProcessor({ exporter })],
});

interface NamedSpan {
  readonly name: string;
  readonly route: unknown;
}

/** The spans finished so far, by name and `http.route`. */
async function finishedSpans(): Promise<NamedSpan[]> {
  // The processor exports asynchronously.
  await provider.forceFlush();
  return exporter.getFinishedSpans().map((span) => ({
    name: span.name,
    route: span.attributes["http.route"],
  }));
}

beforeAll(() => {
  trace.setGlobalTracerProvider(provider);
});

beforeEach(() => {
  exporter.reset();
});

afterAll(async () => {
  trace.disable();
  await provider.shutdown();
});

describe("the API's request spans", () => {
  it("name GET /notes after its route", async () => {
    const { api } = await runningApi();

    await api.request("/notes");

    expect(await finishedSpans()).toStrictEqual([
      { name: "GET /notes", route: "/notes" },
    ]);
  });

  it("name a parameterised route by its pattern, not its path", async () => {
    const { api } = await runningApi();

    await api.request(`/notes/${noteId}`);

    expect(await finishedSpans()).toStrictEqual([
      { name: "GET /notes/:id", route: "/notes/:id" },
    ]);
  });
});
