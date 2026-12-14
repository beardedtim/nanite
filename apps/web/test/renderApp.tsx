import {
  createFeaturedPassages,
  createInMemoryAppearance,
  createInMemoryIdentity,
  createInMemoryManifestApi,
  createInMemoryNotesRepository,
  createInMemorySearch,
  createScriptedAssistant,
  type InMemoryAppearance,
  type InMemoryIdentity,
  type InMemoryManifestApi,
  type InMemorySearch,
} from "@nanite/adapters";
import type {
  AssistantApi,
  Clock,
  FeaturedPassages,
  IdGenerator,
  NotesRepository,
} from "@nanite/use-cases";
import { StrictMode } from "react";
import { render } from "vitest-browser-react";
import { memoryLocation } from "wouter/memory-location";
import { App } from "../src/App";

/** Every note created in a test is stamped with this time. */
const testNow = "2026-12-09T09:00:00.000Z";

const fixedClock: Clock = { now: () => testNow };

/**
 * `note-1`, `note-2`, …, counted per repository: predictable in each test,
 * and opening the app again on the same repository carries on the count, so
 * a new note never takes an ID already stored. Seed IDs must not follow
 * this pattern.
 */
const idsByRepository = new WeakMap<NotesRepository, IdGenerator>();

function sequentialIds(notes: NotesRepository): IdGenerator {
  const existing = idsByRepository.get(notes);
  if (existing !== undefined) {
    return existing;
  }
  let count = 0;
  const ids: IdGenerator = {
    next: () => {
      count += 1;
      return `note-${count}`;
    },
  };
  idsByRepository.set(notes, ids);
  return ids;
}

interface RenderAppOptions {
  /** The URL the user opens. */
  path?: string;
  /**
   * Where notes are stored. Pass the one from an earlier render to open the
   * app again on the same data. Defaults to a fresh, empty one.
   */
  notes?: NotesRepository;
  /**
   * The Assistant service. Defaults to one that replies at once with
   * `defaultReplyText`.
   */
  assistant?: AssistantApi;
  /**
   * Where Search finds Passages. Pass one to fail, hold or release its
   * answers, or to check what reached it. Defaults to one over the whole
   * corpus that answers at once.
   */
  search?: InMemorySearch;
  /**
   * Chooses Home's featured passage. Defaults to the first featured
   * Passage, `tertullian-blood-is-seed`, every time.
   */
  featured?: FeaturedPassages;
  /** Where IDs come from. Defaults to `note-1`, `note-2`, … per repository. */
  ids?: IdGenerator;
  /**
   * The sign-in provider. Pass one to set who is signed in, what the sign-in
   * callback holds, and to check what reached it. Defaults to signed in as
   * `testUser`; pass `createInMemoryIdentity()` to start signed out.
   */
  identity?: InMemoryIdentity;
  /**
   * The API's Manifest. Pass one to hold or fail its load, fix what it
   * holds, or count its calls. Defaults to one naming whoever `identity` has
   * signed in, with every Section.
   */
  manifest?: InMemoryManifestApi;
  /**
   * The User's stored Color Scheme and their system's preference. Pass one
   * to start with a choice or a dark system, or to change the system's
   * preference mid-test. Defaults to no choice on a light system.
   */
  appearance?: InMemoryAppearance;
}

/** Who is signed in when a test does not pass its own `identity`. */
export const testUser = { id: "user-test", name: "test" };

/** Home's `<h1>`. */
export const homeHeading = "Read the early Church in its own words";

/** What the default Assistant says, at once, to every Message. */
export const defaultReplyText = "Hello from the Assistant.";

/**
 * Renders the whole app, as a user would open it, at `path`.
 * Only the edge is faked: the URL lives in memory instead of the address
 * bar, notes live in memory instead of localStorage, the Assistant is
 * scripted, the sign-in provider, the API's Manifest, the Color Scheme and
 * Search's corpus live in memory, the featured passage is fixed, and the
 * clock and IDs are predictable.
 */
export async function renderApp({
  path = "/",
  notes = createInMemoryNotesRepository(),
  assistant = createScriptedAssistant(() => [{ say: defaultReplyText }]),
  search = createInMemorySearch(),
  featured = createFeaturedPassages({ random: () => 0 }),
  ids = sequentialIds(notes),
  identity = createInMemoryIdentity({ user: testUser }),
  manifest = createInMemoryManifestApi({ currentUser: identity.currentUser }),
  appearance = createInMemoryAppearance(),
}: RenderAppOptions = {}) {
  const location = memoryLocation({ path, record: true });
  const adapters = {
    notes,
    assistant,
    search,
    featured,
    clock: fixedClock,
    ids,
    identity,
    manifest,
    appearance: appearance.preferences,
    systemAppearance: appearance.system,
  };
  const screen = await render(
    <StrictMode>
      <App adapters={adapters} location={location.hook} />
    </StrictMode>,
  );

  return {
    screen,
    /** The repository the app stores notes in, to check what reached it. */
    notes,
    /**
     * Where Search finds Passages, to fail, hold or release it and check what
     * reached it. Read `search.requests` when asserting: it is a getter.
     */
    search,
    /** The sign-in provider, to check what reached it and bring the page back. */
    identity,
    /**
     * The API's Manifest, to release or fix its loads and count its calls.
     * Read `manifest.calls` when asserting: it is a getter.
     */
    manifest,
    /** The stored Color Scheme and the system's preference, to check or change. */
    appearance,
    /** The URL the user would see in the address bar right now. */
    url: (): string | undefined => location.history.at(-1),
    /** Moves to `to` inside the app, as a link would. */
    goTo: (to: string): void => {
      location.navigate(to);
    },
    /** Every URL in this tab's history, oldest first. */
    history: (): readonly string[] => [...location.history],
  };
}
