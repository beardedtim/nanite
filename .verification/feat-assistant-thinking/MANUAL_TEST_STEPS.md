# Manual test steps: the Assistant's Thinking

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-assistant-thinking/evidence.tar.xz -C .verification/feat-assistant-thinking`.

1. `TOGETHER_API_KEY= task dev` (the fake Model), then sign in and open the Assistant.
2. Send `think about grace`.
   - While the Assistant reasons, a toggle named "Thinking…" shows its Thinking, open, word by word,
     with no typing cursor.
   - Once it starts its text, the group closes to "Thinking", and the cursor follows the text.
3. Click "Thinking" (or Tab to it and press Enter or Space): the Thinking opens, set apart in muted
   text. Click again: it closes.
4. Send `hello`: the echo has no Thinking toggle.
5. With a Together AI key in `services/assistant/.env`, ask a question the model reasons about:
   its reasoning shows as Thinking before the answer.
6. Without signing in: `task api:reply -- "think about grace"` prints `partStarted` with
   `kind: "thinking"`, its deltas, then a text Part.
