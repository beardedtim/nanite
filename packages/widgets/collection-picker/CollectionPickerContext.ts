import type { Collection } from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the CollectionPicker widget reads from its parent. */
export interface CollectionPickerContract {
  /** Every Collection the User can search, in the order to list them. */
  readonly collections: readonly Collection[];
  /** The IDs of the Collections the Search covers; at least one. */
  readonly chosen: readonly string[];
}

/** What the CollectionPicker widget asks its parent to do. */
export interface CollectionPickerActions {
  /** Searches this Collection too. */
  readonly add: (collectionId: string) => void;
  /** Stops searching this Collection. Never called for the last one chosen. */
  readonly remove: (collectionId: string) => void;
}

export const CollectionPickerContext =
  createContext<CollectionPickerContract | null>(null);

export const CollectionPickerActionsContext =
  createContext<CollectionPickerActions | null>(null);

export function useCollectionPicker(): CollectionPickerContract {
  const value = use(CollectionPickerContext);
  if (value === null) {
    throw new Error(
      "useCollectionPicker must be used inside a <CollectionPickerContext> provider",
    );
  }
  return value;
}

export function useCollectionPickerActions(): CollectionPickerActions {
  const value = use(CollectionPickerActionsContext);
  if (value === null) {
    throw new Error(
      "useCollectionPickerActions must be used inside a <CollectionPickerActionsContext> provider",
    );
  }
  return value;
}
