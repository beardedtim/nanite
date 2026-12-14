import { Box, chakra, Link } from "@chakra-ui/react";
import {
  type ComponentProps,
  createContext,
  memo,
  use,
  useId,
  useMemo,
} from "react";
import { AnswerLink, type MarkdownLinks } from "./AnswerLink";
import { linkUnderline } from "./linkUnderline";
import ReactMarkdown, {
  type Components,
  defaultUrlTransform,
  type ExtraProps,
  type Options,
  type UrlTransform,
} from "react-markdown";
import remarkGfm from "remark-gfm";

// Stable across renders, so react-markdown does not rebuild its processor.
const remarkPlugins = [remarkGfm];

/** Typography for the plain elements react-markdown renders. */
const markdownCss = {
  lineHeight: "1.65",
  overflowWrap: "anywhere",
  "& > * + *": { marginTop: "3" },
  "& h1": { fontSize: "2xl", fontWeight: "bold" },
  "& h2": { fontSize: "xl", fontWeight: "bold" },
  "& h3": { fontSize: "lg", fontWeight: "semibold" },
  "& h4, & h5, & h6": { fontSize: "md", fontWeight: "semibold" },
  "& ul": { listStyleType: "disc", paddingInlineStart: "6" },
  "& ol": { listStyleType: "decimal", paddingInlineStart: "6" },
  "& li > ul, & li > ol": { marginTop: "1" },
  "& ul.contains-task-list": { listStyleType: "none", paddingInlineStart: "0" },
  "& blockquote": {
    borderInlineStartWidth: "3px",
    borderColor: "border.emphasized",
    paddingInlineStart: "3",
    color: "fg.muted",
  },
  "& code": {
    fontFamily: "mono",
    fontSize: "0.9em",
    bg: "bg.muted",
    borderRadius: "l1",
    paddingInline: "1",
  },
  "& pre": {
    fontFamily: "mono",
    bg: "bg.muted",
    borderRadius: "l2",
    padding: "3",
    overflowX: "auto",
  },
  "& pre code": { bg: "transparent", padding: "0" },
  "& hr": { borderColor: "border.muted" },
  "& table": { borderCollapse: "collapse" },
  "& th, & td": {
    borderWidth: "1px",
    borderColor: "border.muted",
    paddingInline: "2",
    paddingBlock: "1",
  },
  "& th": { fontWeight: "semibold", bg: "bg.subtle" },
  // GFM footnotes label their list with a heading meant for screen readers.
  "& .sr-only": {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clip: "rect(0, 0, 0, 0)",
    whiteSpace: "nowrap",
  },
} as const;

/**
 * A link from the source. react-markdown has already emptied any unsafe URL
 * (such as `javascript:` or `data:`), and a link with nowhere to go is shown
 * as plain text. Every link opens in a new tab, since loading any page in
 * this tab (even one of the app's own) would lose the app's state. Only
 * in-page links (`#…`, such as footnotes) stay in this tab. Other
 * attributes (a title, a footnote's id and label) pass through.
 *
 * With `links`, a href it answers for is an `AnswerLink` instead: it runs
 * the answer's `activate` and stays in this tab. A href that only
 * `links` lets through (such as `passage:`) and that it does not answer for
 * is shown as plain text.
 */
function MarkdownLink({
  href,
  node: _node,
  children,
  links,
  ...rest
}: ComponentProps<"a"> &
  ExtraProps & { readonly links?: MarkdownLinks | undefined }) {
  if (href === undefined || href === "") {
    return <span>{children}</span>;
  }
  const action = links?.(href);
  if (action !== undefined) {
    return (
      <AnswerLink action={action} href={href}>
        {children}
      </AnswerLink>
    );
  }
  if (defaultUrlTransform(href) === "") {
    return <span>{children}</span>;
  }
  const external = href.startsWith("#")
    ? {}
    : { rel: "noopener noreferrer", target: "_blank" };
  return (
    <Link {...linkUnderline} {...rest} {...external} href={href}>
      {children}
    </Link>
  );
}

/**
 * An image from the source, shown as its alt text and never loaded. Loading
 * it would send a request to any URL the text names, with no click: an
 * Assistant led astray could put the Conversation into such a URL.
 */
function MarkdownImage({ alt }: ComponentProps<"img">) {
  return alt === undefined || alt === "" ? null : <span>{alt}</span>;
}

/** A table, scrolling sideways when it is wider than the text. */
function MarkdownTable({ children }: ComponentProps<"table">) {
  return (
    <Box overflowX="auto">
      <table>{children}</table>
    </Box>
  );
}

/**
 * A GFM table has header cells in its first row only, so each heads a column.
 * Its alignment, if the source set one, arrives as an inline style.
 */
function MarkdownColumnHeader({ children, style }: ComponentProps<"th">) {
  return (
    <chakra.th scope="col" textAlign={style?.textAlign ?? "start"}>
      {children}
    </chakra.th>
  );
}

/** The parts of a HAST node this file reads; enough to walk the tree. */
interface HastNode {
  readonly type: string;
  properties?: Record<string, unknown>;
  readonly children?: readonly HastNode[];
}

/** The one footnote id remark-rehype does not prefix. */
const footnoteLabelId = "footnote-label";

/**
 * GFM footnotes give their elements ids, and a page can show many Markdown
 * texts (a Transcript shows one per Message). `clobberPrefix` makes the
 * footnote and reference ids unique; remark-rehype always calls the
 * footnotes heading `footnote-label`, so this rehype plugin renames it and
 * the references that point at it.
 */
function prefixFootnoteLabel(prefix: string) {
  const id = `${prefix}${footnoteLabelId}`;
  const visit = (node: HastNode) => {
    const { properties } = node;
    if (properties !== undefined) {
      if (properties.id === footnoteLabelId) {
        properties.id = id;
      }
      const describedBy = properties.ariaDescribedBy;
      if (Array.isArray(describedBy)) {
        properties.ariaDescribedBy = describedBy.map((each) =>
          each === footnoteLabelId ? id : each,
        );
      }
    }
    for (const child of node.children ?? []) {
      visit(child);
    }
  };
  return () => visit;
}

const components: Components = {
  a: MarkdownLink,
  img: MarkdownImage,
  table: MarkdownTable,
  th: MarkdownColumnHeader,
};

/** The scheme only `links` may answer for; unsafe to leave as a link. */
const passageScheme = "passage:";

/** The default transform, keeping `passage:` hrefs for `links` to answer. */
const keepingPassageLinks: UrlTransform = (url, key) =>
  key === "href" && url.startsWith(passageScheme)
    ? url
    : defaultUrlTransform(url);

/**
 * The `links` of the Markdown being rendered. Private to this file: it lets
 * a new `links` reach the links in the text without changing their
 * component, so they are updated in place and keep focus.
 */
const MarkdownLinksContext = createContext<MarkdownLinks | undefined>(
  undefined,
);

/** A link from the source, answered by the `links` around it. */
function AnsweredLink(props: ComponentProps<"a"> & ExtraProps) {
  return <MarkdownLink {...props} links={use(MarkdownLinksContext)} />;
}

/** The components and URL transform for a text with `links`. */
const withLinks: Pick<Options, "components" | "urlTransform"> = {
  components: { ...components, a: AnsweredLink },
  urlTransform: keepingPassageLinks,
};

/** The components and URL transform for a text without `links`. */
const withoutLinks: Pick<Options, "components" | "urlTransform"> = {
  components,
};

export interface MarkdownProps {
  /** The Markdown to show. GitHub Flavored Markdown is supported. */
  source: string;
  /**
   * True while `source` is still arriving. Shows a cursor after the text, and
   * changes nothing else: partial Markdown is rendered as it stands.
   */
  streaming?: boolean;
  /**
   * Handles links in the app instead of a new tab: a href it answers stays a
   * link in the text, but following it runs `activate`. It is also what lets
   * `passage:` links through; with no `links`, they are plain text. A new
   * `links` may come with each render (as new citations resolve): the links
   * already shown are updated in place, and keep focus.
   */
  links?: MarkdownLinks;
}

/**
 * Renders Markdown as formatted text. HTML in the source is shown as the text
 * it is, never turned into elements. Images are shown as their alt text. The
 * Markdown library stays inside this component.
 */
export const Markdown = memo(function MarkdownBody({
  source,
  streaming = false,
  links,
}: MarkdownProps) {
  // Unique per instance, so ids inside one text never clash with another's.
  const prefix = `${useId()}-`;
  const idOptions = useMemo<
    Pick<Options, "rehypePlugins" | "remarkRehypeOptions">
  >(
    () => ({
      rehypePlugins: [prefixFootnoteLabel(prefix)],
      remarkRehypeOptions: { clobberPrefix: prefix },
    }),
    [prefix],
  );
  const linking = links === undefined ? withoutLinks : withLinks;
  return (
    <Box css={markdownCss}>
      <MarkdownLinksContext value={links}>
        <ReactMarkdown
          remarkPlugins={remarkPlugins}
          {...idOptions}
          {...linking}
        >
          {source}
        </ReactMarkdown>
      </MarkdownLinksContext>
      {streaming ? (
        <Box
          animation="pulse"
          aria-hidden="true"
          as="span"
          color="fg.muted"
          display="inline-block"
          _motionReduce={{ animation: "none" }}
        >
          ▍
        </Box>
      ) : null}
    </Box>
  );
});
