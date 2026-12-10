# Shell layout change: other screens unchanged

The Shell became a flex column (`minHeight="100dvh"`, `<main>` a flex column with `flex="1"`).
To check it changes nothing on the other screens, `/notes`, `/` and an unknown URL were screenshotted
(1280x720, full page) in the dev server with the new Shell and again with `Shell.tsx` from `HEAD`
(restored afterwards; `git diff` shows only the intended change).

Pixel difference below the navigation bar (y >= 50; the bar differs only by the new "Assistant" link),
via PIL `ImageChops.difference(...).getbbox()`:

```
notes (1280, 720) (1280, 720) None
home (1280, 720) (1280, 720) None
notfound (1280, 720) (1280, 720) None
```

`None` means no pixel differs. Screenshots were temporary (scratchpad), not kept.
