import { Button, chakra, Field, Flex, Input } from "@chakra-ui/react";
import {
  type ChangeEvent,
  type SubmitEvent,
  useCallback,
  useState,
} from "react";
import { useSearchBox, useSearchBoxActions } from "./SearchBoxContext";

/**
 * Where the User types what to look for in the writings of the Fathers: a
 * `search` landmark with one text field and a Search button. Enter searches
 * too. The box keeps the User's draft, and takes up the query whenever its
 * parent's changes. Blank text is never searched for.
 */
export function SearchBox() {
  const { query } = useSearchBox();
  const { search } = useSearchBoxActions();
  const [draft, setDraft] = useState(query);
  // The query the draft last took up: a new one replaces the draft, while a
  // re-render with the same query leaves the User's typing alone.
  const [shownQuery, setShownQuery] = useState(query);
  if (query !== shownQuery) {
    setShownQuery(query);
    setDraft(query);
  }

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setDraft(event.currentTarget.value);
  }, []);
  const handleSubmit = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const text = draft.trim();
      if (text !== "") {
        search(text);
      }
    },
    [draft, search],
  );

  return (
    // A form with the search role, since not every browser maps <search>.
    <chakra.form onSubmit={handleSubmit} role="search">
      <Field.Root gap="2">
        <Field.Label color="fg.muted" fontSize="sm" fontWeight="semibold">
          Search passages
        </Field.Label>
        <Flex gap="3" width="full">
          <Input
            autoComplete="off"
            flex="1"
            onChange={handleChange}
            value={draft}
          />
          <Button type="submit">Search</Button>
        </Flex>
      </Field.Root>
    </chakra.form>
  );
}
