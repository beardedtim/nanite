import { Box, chakra, Stack, VisuallyHidden } from "@chakra-ui/react";
import { Markdown } from "@nanite/components";
import type { LookupPart } from "@nanite/use-cases";
import { type ReactNode, useCallback, useId, useState } from "react";

/** The Thinking toggle's name, settled and while the Assistant is still at it. */
const thinkingName = "Thinking";
const thinkingLiveName = "Thinking…";

/** The Lookups toggle's name while the Assistant is still at it. */
const lookupsLiveName = "Looking in the library…";

/** The Lookups toggle's name once settled: `Looked in the library · 3 steps`. */
function lookupsName(count: number): string {
  return `Looked in the library · ${count} ${count === 1 ? "step" : "steps"}`;
}

/**
 * A group of Parts the User can open and close, behind a toggle named
 * `name`. It is open while the Assistant is still at it (`live`), and closed
 * once it has moved on, unless the User has chosen otherwise.
 */
function PartGroup({
  name,
  live,
  children,
}: {
  readonly name: string;
  readonly live: boolean;
  readonly children: ReactNode;
}) {
  const contentId = useId();
  const [chosen, setChosen] = useState<boolean | undefined>(undefined);
  const open = chosen ?? live;
  const toggle = useCallback(() => setChosen(!open), [open]);

  return (
    <Box>
      <chakra.button
        alignItems="center"
        aria-controls={contentId}
        aria-expanded={open}
        borderRadius="l1"
        color="fg.muted"
        cursor="pointer"
        display="inline-flex"
        fontSize="sm"
        gap="1.5"
        _focusVisible={{
          outline: "2px solid",
          outlineColor: "colorPalette.focusRing",
          outlineOffset: "2px",
        }}
        _hover={{ color: "fg", textDecoration: "underline" }}
        minHeight="11"
        onClick={toggle}
        type="button"
      >
        <chakra.span
          aria-hidden="true"
          display="inline-block"
          transform={open ? "rotate(90deg)" : undefined}
        >
          ▸
        </chakra.span>
        {name}
      </chakra.button>
      {/* Set apart like a quotation: it is the Assistant's aside, not its answer. */}
      <Box
        borderColor="border.emphasized"
        borderInlineStartWidth="2px"
        color="fg.muted"
        fontSize="sm"
        hidden={!open}
        id={contentId}
        paddingInlineStart="3"
      >
        {children}
      </Box>
    </Box>
  );
}

/** A Thinking Part's text, with the Part's index in the Message, which never changes. */
export interface IndexedThinking {
  readonly index: number;
  readonly text: string;
}

/** Thinking Parts that sit next to each other, as one group. */
export function ThinkingGroup({
  texts,
  live,
}: {
  readonly texts: readonly IndexedThinking[];
  readonly live: boolean;
}) {
  return (
    <PartGroup live={live} name={live ? thinkingLiveName : thinkingName}>
      <Stack gap="2">
        {texts.map(({ index, text }) => (
          <Markdown key={index} source={text} streaming={false} />
        ))}
      </Stack>
    </PartGroup>
  );
}

/** A Lookup Part, with its index in the Message, which never changes. */
export interface IndexedLookup {
  readonly index: number;
  readonly lookup: LookupPart;
}

/**
 * Lookups that sit next to each other, as one group listing each Lookup's
 * label, as the Assistant service wrote it. A failed Lookup is marked so.
 */
export function LookupsGroup({
  lookups,
  live,
}: {
  readonly lookups: readonly IndexedLookup[];
  readonly live: boolean;
}) {
  return (
    <PartGroup
      live={live}
      name={live ? lookupsLiveName : lookupsName(lookups.length)}
    >
      {/* `list-style: none` drops list semantics in Safari; the role keeps them. */}
      <chakra.ul
        display="flex"
        flexDirection="column"
        gap="1"
        listStyle="none"
        role="list"
      >
        {lookups.map(({ index, lookup }) => (
          <chakra.li display="flex" gap="1.5" key={index}>
            <chakra.span
              aria-hidden="true"
              color={lookup.ok ? undefined : "fg.error"}
            >
              {lookup.ok ? "•" : "✕"}
            </chakra.span>
            <chakra.span>
              {lookup.ok ? null : <VisuallyHidden>Failed: </VisuallyHidden>}
              {lookup.label}
            </chakra.span>
          </chakra.li>
        ))}
      </chakra.ul>
    </PartGroup>
  );
}
