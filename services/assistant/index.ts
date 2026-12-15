// The service's public entry. Nothing imports it at runtime: only the client
// adapters' contract tests do, to run the Assistant service in-process with
// the fake Model, and its library on the fake Soren MCP server.
export type { AssistantDependencies, Log } from "./src/assistant";
export { createAssistant } from "./src/assistant";
export { sorenLibrary } from "./src/library/library";
export { migrate } from "./src/migrate";
export { createFakeModel, type FakeModelOptions } from "./src/model/fakeModel";
export type {
  Model,
  ModelEvent,
  ModelInput,
  ModelMessage,
  ModelTool,
  ModelToolCall,
} from "./src/model/model";
export { startFakeSoren } from "./test/sorenMcp";
export { fakeSorenPassages } from "./test/sorenMcpCorpus";
