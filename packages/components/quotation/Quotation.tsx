import { Box, Text } from "@chakra-ui/react";

export interface QuotationProps {
  /** The quoted words. */
  readonly text: string;
  /** Who said it, and where: shown under the text. */
  readonly attribution: string;
  /** A finer reference, such as a volume and chapter: shown under the attribution, smaller. */
  readonly source?: string;
}

/**
 * A quoted text on display, with who said it. A `<figure>` holding the text
 * in a `<blockquote>` and a `<figcaption>`, so the figure is named by its
 * caption: the attribution, then the source when given. The text is set
 * large in the heading face, the caption muted under it.
 */
export function Quotation({ text, attribution, source }: QuotationProps) {
  return (
    <Box as="figure" margin="0">
      <Box
        as="blockquote"
        borderStartColor="sage.solid"
        borderStartWidth="4px"
        fontFamily="heading"
        fontSize={{ base: "xl", md: "2xl" }}
        fontWeight="medium"
        letterSpacing="-0.01em"
        lineHeight="1.35"
        margin="0"
        paddingInlineStart={{ base: "4", md: "5" }}
      >
        {text}
      </Box>
      <Box
        as="figcaption"
        color="fg.muted"
        marginTop="4"
        paddingInlineStart={{ base: "5", md: "6" }}
      >
        <Text fontWeight="semibold">{attribution}</Text>
        {source === undefined ? null : <Text fontSize="sm">{source}</Text>}
      </Box>
    </Box>
  );
}
