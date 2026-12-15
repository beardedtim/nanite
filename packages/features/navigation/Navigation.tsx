import { Box, Link, List } from "@chakra-ui/react";
import { type MouseEvent, useCallback } from "react";
import { useNavigation, useNavigationActions } from "./NavigationContext";

/** Lets the browser handle new-tab, new-window and non-primary clicks. */
function isPlainLeftClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
  );
}

/**
 * A link is current on its own page and, except Home, on any page below it:
 * Notes stays current while a note is open.
 */
function isCurrent(href: string, currentPath: string): boolean {
  return (
    currentPath === href || (href !== "/" && currentPath.startsWith(`${href}/`))
  );
}

/**
 * Primary navigation: a row of links, with the current one filled in the
 * accent. It sets no padding or border of its own, so its parent decides
 * where it sits. Styled with Chakra, so it must render inside `UiProvider`
 * from @nanite/components.
 */
export function Navigation() {
  const { links, currentPath } = useNavigation();
  const { navigate } = useNavigationActions();

  const handleClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      const href = event.currentTarget.getAttribute("href");
      if (href === null || !isPlainLeftClick(event)) {
        return;
      }
      event.preventDefault();
      navigate(href);
    },
    [navigate],
  );

  return (
    <Box aria-label="Primary" as="nav">
      {/* Safari drops list semantics from unstyled lists, so restate the role. */}
      <List.Root
        flexDirection="row"
        flexWrap="wrap"
        gap="1"
        role="list"
        variant="plain"
      >
        {links.map((link) => (
          <List.Item key={link.href}>
            <Link
              _currentPage={{
                bg: "sage.solid",
                borderColor: "sage.border",
                color: "sage.contrast",
                fontWeight: "semibold",
              }}
              _hover={{ color: "fg", bg: "bg.muted", textDecoration: "none" }}
              aria-current={
                isCurrent(link.href, currentPath) ? "page" : undefined
              }
              borderColor="transparent"
              borderRadius="l2"
              borderWidth="1.5px"
              color="fg.muted"
              fontWeight="medium"
              href={link.href}
              minHeight="10"
              onClick={handleClick}
              paddingInline="3"
            >
              {link.label}
            </Link>
          </List.Item>
        ))}
      </List.Root>
    </Box>
  );
}
