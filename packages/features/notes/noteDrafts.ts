import type {
  NoteDraft,
  NoteDraftPatch,
  NoteEditorStatus,
} from "@nanite/widgets";
import type { NoteChanges, NotesContract } from "./NotesContext";

/** One note's draft and the state of getting it stored. */
interface Session {
  readonly id: string;
  /** What the user sees. */
  draft: NoteChanges;
  /** What the store last confirmed it holds. */
  confirmed: NoteChanges;
  /** The debounce, while an edit waits for the user to pause. */
  timer: ReturnType<typeof setTimeout> | undefined;
  /** A save is in flight. */
  sending: boolean;
  /** Edits came due during the save in flight; send once it lands. */
  resend: boolean;
  failed: boolean;
  /** A removal is in flight: edits are kept but not saved. */
  removing: boolean;
  /** Removed for good: never saved again. */
  removed: boolean;
  view: DraftView;
}

function sameContent(a: NoteChanges, b: NoteChanges): boolean {
  return a.title === b.title && a.body === b.body;
}

function unconfirmed(session: Session): boolean {
  return !sameContent(session.draft, session.confirmed);
}

// While a note is being removed its debounce is stopped, so the status falls
// through to what is stored: "Saving…" for edits held back until the removal
// settles (they are saved if it fails), "Saved" if there are none. It does not
// say "Not saved" before anything has failed.
function statusOf(session: Session): NoteEditorStatus {
  if (session.timer !== undefined || session.sending) {
    return "saving";
  }
  if (session.failed) {
    return "error";
  }
  return unconfirmed(session) ? "saving" : "saved";
}

/** Nothing waiting or in flight for the note. */
function idle(session: Session): boolean {
  return session.timer === undefined && !session.sending && !session.removing;
}

function stopTimer(session: Session): void {
  clearTimeout(session.timer);
  session.timer = undefined;
}

function viewOf(session: Session): DraftView {
  return {
    note: { id: session.id, ...session.draft },
    status: statusOf(session),
  };
}

function newSession(id: string, content: NoteChanges): Session {
  return {
    id,
    draft: content,
    confirmed: content,
    timer: undefined,
    sending: false,
    resend: false,
    failed: false,
    removing: false,
    removed: false,
    view: storedView({ id, ...content }),
  };
}

/** Runs `then` with the outcome; a rejection counts as a failure. */
function settle(outcome: Promise<boolean>, then: (ok: boolean) => void) {
  outcome.then(then, () => {
    then(false);
  });
}

/** What the editor shows for one note. Replaced, never mutated. */
export interface DraftView {
  readonly note: NoteDraft;
  readonly status: NoteEditorStatus;
}

/** How a note with no session yet looks: its stored copy, saved. */
export function storedView({ id, title, body }: NoteDraft): DraftView {
  return { note: { id, title, body }, status: "saved" };
}

export type DraftPorts = Pick<NotesContract, "save" | "remove">;

/**
 * The drafts of every note the user has opened, and their autosave. It lives
 * as long as the Notes feature, so a draft outlives its editor: reopening a
 * note shows the draft, and saves and removals that land later still settle
 * it. Not React: the hook subscribes to it.
 *
 * Every save for a note goes through one path: at most one is in flight,
 * and edits that come due meanwhile are sent once it lands, so the store sees
 * them in the order they were typed. A failed save is not retried on its own;
 * the next edit, or leaving the note, tries again.
 */
export class NoteDrafts {
  readonly #sessions = new Map<string, Session>();
  readonly #removed = new Set<string>();
  readonly #listeners = new Set<() => void>();
  readonly #ports: () => DraftPorts;
  readonly #delayMs: () => number;
  #selectedId: string | null = null;

  /**
   * `ports` and `delayMs` are read on every call, so they can return the
   * latest values. `delayMs` is how long an edit waits for the user to pause.
   */
  constructor(ports: () => DraftPorts, delayMs: () => number) {
    this.#ports = ports;
    this.#delayMs = delayMs;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /**
   * The view of a note's session: `undefined` if it has none yet (show the
   * stored copy, as `storedView` does), or `"removed"` once it is gone. Pure,
   * so it is safe to call while rendering.
   */
  snapshot(id: string): DraftView | "removed" | undefined {
    if (this.#removed.has(id)) {
      return "removed";
    }
    return this.#sessions.get(id)?.view;
  }

  /**
   * Shows `selectedId`, as rendered. Leaving a note saves its waiting edits.
   * Opens a session for `stored` the first time, and while the session holds
   * no unsaved edits, takes in changes made to the stored copy elsewhere.
   * Unsaved edits always win over the stored copy.
   */
  show(selectedId: string | null, stored: NoteDraft | undefined): void {
    const previous = this.#selectedId;
    this.#selectedId = selectedId;
    if (previous !== null && previous !== selectedId) {
      this.#leave(previous);
    }
    if (
      stored === undefined ||
      stored.id !== selectedId ||
      this.#removed.has(stored.id)
    ) {
      return;
    }
    const content = { title: stored.title, body: stored.body };
    const session = this.#sessions.get(stored.id);
    if (session === undefined) {
      this.#sessions.set(stored.id, newSession(stored.id, content));
      this.#notify();
    } else if (
      idle(session) &&
      !unconfirmed(session) &&
      !sameContent(content, session.confirmed)
    ) {
      session.draft = content;
      session.confirmed = content;
      session.failed = false;
      this.#update(session);
    }
  }

  change(id: string, patch: NoteDraftPatch): void {
    const session = this.#sessions.get(id);
    if (session === undefined) {
      return;
    }
    session.draft = { ...session.draft, ...patch };
    if (!session.removing) {
      clearTimeout(session.timer);
      session.timer = setTimeout(() => {
        session.timer = undefined;
        this.#send(session);
      }, this.#delayMs());
    }
    this.#update(session);
  }

  remove(id: string): void {
    const session = this.#sessions.get(id);
    if (session === undefined || session.removing) {
      return;
    }
    session.removing = true;
    stopTimer(session);
    this.#update(session);
    settle(this.#ports().remove(id), (removed) => {
      session.removing = false;
      if (removed) {
        session.removed = true;
        this.#removed.add(id);
        this.#sessions.delete(id);
        this.#notify();
        return;
      }
      this.#send(session);
    });
  }

  /**
   * Saves every waiting or unconfirmed draft at once, as the feature or the
   * page goes away. Drafts stay open, so editing can carry on afterwards.
   */
  flushAll(): void {
    for (const id of [...this.#sessions.keys()]) {
      this.#leave(id);
    }
  }

  #leave(id: string): void {
    const session = this.#sessions.get(id);
    if (session !== undefined) {
      stopTimer(session);
      this.#send(session);
    }
  }

  #send(session: Session): void {
    if (session.removed || session.removing) {
      this.#update(session);
      return;
    }
    if (session.sending) {
      session.resend = true;
      return;
    }
    if (!unconfirmed(session)) {
      // Typing back to what is stored clears a failure: nothing is unsaved.
      session.failed = false;
      this.#update(session);
      return;
    }
    const changes = session.draft;
    session.sending = true;
    this.#update(session);
    settle(this.#ports().save(session.id, changes), (saved) => {
      session.sending = false;
      session.failed = !saved;
      if (saved) {
        session.confirmed = changes;
      }
      const again = session.resend;
      session.resend = false;
      if (again) {
        this.#send(session);
      } else {
        this.#update(session);
      }
    });
  }

  /**
   * Publishes a session's new view, or forgets the session once nothing is
   * left to do for it and it is not on screen.
   */
  #update(session: Session): void {
    if (this.#sessions.get(session.id) !== session) {
      return;
    }
    if (
      idle(session) &&
      session.id !== this.#selectedId &&
      !unconfirmed(session)
    ) {
      this.#sessions.delete(session.id);
    } else {
      session.view = viewOf(session);
    }
    this.#notify();
  }

  #notify(): void {
    for (const listener of this.#listeners) {
      listener();
    }
  }
}
