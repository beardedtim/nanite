# Tempered theme (Sage), light and dark

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-tempered-theme/evidence.tar.xz -C .verification/feat-tempered-theme`.

Run `task dev`, open http://localhost:5173 and sign in as `alice` / `alice`.

## The look

1. Every page has the header: the `nanite` wordmark, the links, a moon button, the User's name and
   Sign out, over an ink line. The current link is filled pale sage with an ink border.
2. Open **Assistant**. The page title is large Bricolage Grotesque. The message box is a white card
   with an ink border and a hard ink shadow down and to the right; Send sits inside it, on the right.
   Send a Message: it appears in a white box with an ink border on the right; the Reply runs as
   plain text on the left.
3. Open **Notes** and press **New note** (an outline button). The open note's row is filled sage.
   The title field is large and bold; the body is a white panel with an ink border.
4. Press **Delete**. The dialog has an ink border and the same hard shadow. Cancel closes it.

Screenshots: `desktop-light-*.png`, `phone-light-*.png`.

## Dark

5. Press the moon button (named "Dark theme"). The page turns near-black green, text turns pale,
   lines turn grey-green, and the button shows a sun. The hard shadow under the message box and the
   dialog is now pale sage, and Send is a sage button with dark text.
6. Reload: the app opens dark. Press the sun button: it goes back to light, and stays light after a
   reload.
7. Clear the choice (in DevTools, delete the `nanite:appearance` key from localStorage) and switch
   the operating system's appearance between light and dark: the app follows it without a reload.

Screenshots: `desktop-dark-*.png`, `phone-dark-*.png` (opened with a dark system), and
`*-home-toggled.png` (after the toggle and a reload).

## Phone width

8. At 390 px wide the links wrap onto their own row below the wordmark, toggle and Account. Nothing
   scrolls sideways (the screenshot script checks `scrollWidth`).
