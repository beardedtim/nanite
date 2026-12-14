# Manual test: Search Collections

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-search-collections/evidence.tar.xz -C .verification/feat-search-collections`.

Needs Soren at `7c9b02e` or later (stable passage IDs), migrated and indexed, and `task dev`.

1. In Soren's repo: `task up`, then `uv run --env-file .env.dev soren-api --host 127.0.0.1`.
2. In nanite: `task dev`, sign in, open **Search**.
3. Before searching: the Collection picker shows all four of Soren's sources, all chosen, and the
   page reads "Search Christian Classics Ethereal Library, Bible translations, Sefaria and Old
   Testament Pseudepigrapha."
4. Search "grace": one list, each Passage naming its Collection. Load more adds passages with no
   repeats.
5. Untick Sefaria and Old Testament Pseudepigrapha: the results reload with only CCEL and Bible
   passages. The last chosen Collection cannot be unticked (it says why to a screen reader).
6. Open **Filters**: one section per chosen Collection. Choose Author "Augustine" under CCEL: the
   results reload at once; a chip "Christian Classics Ethereal Library · Author: …" shows, and the
   Bible passages stay. Remove the chip: the Filter clears.
7. Tradition lists families indented under their tradition (Protestant › Anglican).
8. Search "prayer": the Collections stay chosen, the Filters clear.
9. Open a Passage: its full text shows, with its Collection named.
10. In the Assistant, ask "search for grace": the Workspace searches every Collection.
11. Stop Soren and restart nanite's API: Search reads "Search is unavailable right now."; Notes and
    the Assistant work. Start Soren again: within 30 seconds a reload offers the Collections again.
