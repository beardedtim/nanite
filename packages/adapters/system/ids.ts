import type { IdGenerator } from "@nanite/use-cases";

/**
 * Random UUIDs: unique without coordinating with other tabs or devices.
 * Needs a secure context (HTTPS or localhost), as `crypto.randomUUID` does.
 */
export const randomIds: IdGenerator = {
  next: () => crypto.randomUUID(),
};
