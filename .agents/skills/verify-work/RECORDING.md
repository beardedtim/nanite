# Recording visible changes

How to capture evidence for step 6 of [`verify-work`](SKILL.md). Everything goes in the change's evidence folder, `.verification/<branch>/` (slashes in the branch name become `-`).

## Visual changes: Playwright

Record a video of the whole flow, plus a screenshot at each moment a reviewer must see.

1. Start the app's dev server on a free port, in its own process group, and wait until it answers. Use 5173 unless something holds it; in a worktree, use the port you were given.

   ```sh
   PORT=5173
   setsid pnpm --filter @nanite/app-web exec vite --port $PORT > dev.log 2>&1 < /dev/null & PID=$!
   timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
   ```

2. Write the flow as a script, `.verification/<branch>/record.mjs`, driving the page by role and accessible name, as a user would:

   ```js
   import { chromium } from "playwright";

   // Absolute: the script runs from a package directory, not the repo root.
   const dir = "/abs/path/to/repo/.verification/<branch>";
   const browser = await chromium.launch();
   const context = await browser.newContext({
     viewport: { width: 1280, height: 720 },
     recordVideo: { dir, size: { width: 1280, height: 720 } },
   });
   const page = await context.newPage();

   await page.goto("http://localhost:5173/notes"); // your PORT
   await page.getByRole("button", { name: "New note" }).click();
   await page.getByText("Saved").waitFor();
   await page.screenshot({ path: `${dir}/01-new-note-saved.png` });

   const video = page.video();
   await context.close(); // the video is written on close
   await video.saveAs(`${dir}/flow.webm`);
   await video.delete(); // drop Playwright's hash-named copy
   await browser.close();
   ```

   - Wait for the page's own content after every navigation, not just the URL: some screens load lazily and show "Loading…" first.
   - Playwright refuses to click a button marked `aria-disabled`; a person can. When a step clicks one on purpose, pass `{ force: true }`.

3. Run it from a package that depends on `playwright`, feeding the script on stdin so `playwright` resolves from that package: `cd <package> && node --input-type=module < <abs path>/record.mjs`.
4. Read every screenshot you took and confirm it shows the change. The video is for humans; the screenshots are what you check.
5. Stop the dev server by its process group, `kill -- -$PID`. Killing only the `pnpm` PID leaves Vite running. _Done when_ `curl` on the port fails.

Name screenshots in order, by what they show: `01-before.png`, `02-after-save.png`.

## Terminal-only changes: asciinema

Record the command whose output changed:

```sh
asciinema rec --overwrite -q -c "<command>" .verification/<branch>/<name>.cast < /dev/null
```

Then run `asciinema cat .verification/<branch>/<name>.cast` and confirm the output shows the change. A reviewer replays it with `asciinema play <file>`.
