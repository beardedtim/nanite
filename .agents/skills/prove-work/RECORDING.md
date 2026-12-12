# Recording visible changes

How to capture evidence for step 6 of [`prove-work`](SKILL.md). Everything goes in the change's evidence folder.

## Web UI: Playwright

Record a video of the whole flow, plus a screenshot at each moment a reviewer must see.

1. Find the repo's dev server command (its `dev`/`start` script, README, or `AGENTS.md`). Start it on a free port, in its own process group, and wait until it answers. If you were given a port, use it.

   ```sh
   PORT=5173
   setsid <dev server command, with its port flag set to $PORT> > dev.log 2>&1 < /dev/null & PID=$!
   timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
   ```

2. Write the flow as a script, `record.mjs` in the evidence folder, driving the page by role and accessible name, as a user would:

   ```js
   import { chromium } from "playwright";

   // Absolute: the script may run from a package directory, not the repo root.
   const dir = "/abs/path/to/evidence-folder";
   const browser = await chromium.launch();
   const context = await browser.newContext({
     viewport: { width: 1280, height: 720 },
     recordVideo: { dir, size: { width: 1280, height: 720 } },
   });
   const page = await context.newPage();

   await page.goto(`http://localhost:${process.env.PORT}/notes`);
   await page.getByRole("button", { name: "New note" }).click();
   await page.getByText("Saved").waitFor();
   await page.screenshot({ path: `${dir}/01-new-note-saved.png` });

   const video = page.video();
   await context.close(); // the video is written on close
   await video.saveAs(`${dir}/flow.webm`);
   await video.delete(); // drop Playwright's hash-named copy
   await browser.close();
   ```

   - Wait for the page's own content after every navigation, not just the URL: some screens load lazily and show a spinner first.
   - Playwright refuses to click an element marked `aria-disabled`; a person can. When a step clicks one on purpose, pass `{ force: true }`.

3. Run it from a directory where `playwright` resolves (a package that depends on it, or after `npx playwright install chromium` in a scratch folder): `cd <that dir> && PORT=$PORT node --input-type=module < <abs path>/record.mjs`.
4. Open every screenshot you took and confirm it shows the change. The video is for humans; the screenshots are what you check.
5. Stop the dev server by its process group, `kill -- -$PID`. _Done when_ `curl` on the port fails.

Name screenshots in order, by what they show: `01-before.png`, `02-after-save.png`.

## Terminal output: asciinema or a log

Record the command whose output changed:

```sh
asciinema rec --overwrite -q -c "<command>" <evidence folder>/<name>.cast < /dev/null
```

Then run `asciinema cat <file>` and confirm the output shows the change. Without asciinema, save the command, its output and its exit code to `<name>.log`:

```sh
{ echo "\$ <command>"; <command>; echo "exit=$?"; } > <evidence folder>/<name>.log 2>&1
```

## APIs and services

Save each request and response as a script plus its log: the `curl` commands in `<name>.sh`, and their output with status codes in `<name>.log`. A reviewer reruns the script to see the same thing.
