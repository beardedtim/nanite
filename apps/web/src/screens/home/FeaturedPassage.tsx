import { Stack, Text } from "@chakra-ui/react";
import { Quotation } from "@nanite/components";
import { useFeaturedPassageStore } from "../../state/featuredPassageStoreContext";

/** The passage picked for this page load, under a small label. */
export function FeaturedPassage() {
  const { passage } = useFeaturedPassageStore();
  return (
    <Stack gap="4">
      <Text
        color="fg.muted"
        fontSize="xs"
        fontWeight="semibold"
        letterSpacing="0.08em"
        textTransform="uppercase"
      >
        From the library
      </Text>
      <Quotation
        attribution={`${passage.author}, ${passage.work}`}
        source={passage.source}
        text={passage.text}
      />
    </Stack>
  );
}
