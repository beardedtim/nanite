/** The current time, as a UTC ISO 8601 string. A port so tests can fix it. */
export interface Clock {
  readonly now: () => string;
}

/** Fresh, unique IDs. A port so tests get predictable ones. */
export interface IdGenerator {
  readonly next: () => string;
}
