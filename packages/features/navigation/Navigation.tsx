import { Box, Link, List } from "@chakra-ui/react";
import { type MouseEvent, useCallback } from "react";
import { useNavigation } from "./NavigationContext";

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
 * Primary navigation: a bar of links, with the current one marked. Styled
 * with Chakra, so it must render inside `UiProvider` from @nanite/components.
 */
export function Navigation() {
  const { links, currentPath, navigate } = useNavigation();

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
    <Box aria-label="Primary" as="nav" borderBottomWidth="1px" px="4" py="3">
      {/* Safari drops list semantics from unstyled lists, so restate the role. */}
      <List.Root
        flexDirection="row"
        flexWrap="wrap"
        gap="4"
        role="list"
        variant="plain"
      >
        {links.map((link) => (
          <List.Item key={link.href}>
            <Link
              _currentPage={{
                color: "fg",
                fontWeight: "semibold",
                textDecoration: "underline",
                textUnderlineOffset: "4px",
              }}
              aria-current={
                isCurrent(link.href, currentPath) ? "page" : undefined
              }
              color="fg.muted"
              href={link.href}
              onClick={handleClick}
            >
              {link.label}
            </Link>
          </List.Item>
        ))}
      </List.Root>
    </Box>
  );
}
