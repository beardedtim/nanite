// Stand-ins for the API's `assistant` dependency.
import { onTestFinished } from "vitest";
import type { ApiDependencies } from "../src/api";

type Assistant = ApiDependencies["assistant"];

/**
 * An `assistant` for a test that must never reach the Assistant service. A
 * call fails the test when it ends, naming the request. (The API turns a
 * rejected call into a 502, so rejecting alone could pass unnoticed.)
 */
export function assistantNeverCalled(): Assistant {
  const calls: string[] = [];
  onTestFinished(() => {
    if (calls.length > 0) {
      throw new Error(`the API reached the Assistant: ${calls.join(", ")}`);
    }
  });
  return (request) => {
    calls.push(`${request.method} ${request.url}`);
    return Promise.reject(new Error("This test never reaches the Assistant."));
  };
}
