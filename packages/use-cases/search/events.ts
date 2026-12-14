import type {
  CollectionSearch,
  Passage,
  PassageRef,
  SearchPage,
} from "./search";

/** What every event of one request carries. */
interface Request {
  /** The Search it belongs to, chosen by the app. */
  readonly searchId: string;
  /**
   * Tells this request from others of its kind on the same Search. The
   * reducer ignores an event whose `requestId` is not the latest it started.
   */
  readonly requestId: string;
}

/**
 * Everything the Search use-cases report. Each request starts with its own
 * event (`searchStarted`, `moreStarted`, `passageOpening`) and ends with one
 * outcome, unless its signal aborts first, when it ends with nothing more.
 * `passageClosed` and `searchForgotten` come from pure use-cases.
 */
export type SearchEvent =
  | (Request & {
      readonly type: "searchStarted";
      readonly query: string;
      readonly collections: readonly CollectionSearch[];
    })
  | (Request & { readonly type: "searchLoaded"; readonly page: SearchPage })
  | (Request & { readonly type: "searchFailed"; readonly message: string })
  | (Request & { readonly type: "moreStarted" })
  | (Request & { readonly type: "moreLoaded"; readonly page: SearchPage })
  | (Request & { readonly type: "moreFailed"; readonly message: string })
  | (Request & { readonly type: "passageOpening"; readonly ref: PassageRef })
  | (Request & { readonly type: "passageOpened"; readonly passage: Passage })
  | (Request & { readonly type: "passageMissing"; readonly ref: PassageRef })
  | (Request & {
      readonly type: "passageFailed";
      readonly ref: PassageRef;
      readonly message: string;
    })
  | { readonly type: "passageClosed"; readonly searchId: string }
  | { readonly type: "searchForgotten"; readonly searchId: string };
