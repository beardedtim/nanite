import { type MouseEvent, useCallback } from "react";
import { useNavigation } from "./NavigationContext";

/** Lets the browser handle new-tab, new-window and non-primary clicks. */
function isPlainLeftClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
  );
}

/** Primary navigation: a list of links, with the current one marked. */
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
    <nav aria-label="Primary">
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <a
              aria-current={link.href === currentPath ? "page" : undefined}
              href={link.href}
              onClick={handleClick}
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
