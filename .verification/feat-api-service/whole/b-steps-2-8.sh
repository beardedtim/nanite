ID=019b0a3e-6f1c-7a2b-8c3d-4e5f60718293
NOTE='{"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z","pinned":true}'
echo "# step 2"; curl -s -i -X PUT localhost:8787/notes/$ID -H 'content-type: application/json' -d "$NOTE"; echo
echo "# step 3"; curl -s localhost:8787/notes; echo
echo "# step 4"; curl -s -i -X PUT localhost:8787/notes/abc -H 'content-type: application/json' -d '{"id":"abc","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z","pinned":true}' | sed -n '1p;$p'; echo
echo "# step 5"; curl -s -i -X PUT localhost:8787/notes/$ID -H 'content-type: application/json' -d '{"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"a\u0000b","body":"","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z"}' | sed -n '1p;$p'; echo
echo "# step 6"; curl -s -i -X DELETE localhost:8787/notes/$ID | head -1; curl -s -i -X DELETE localhost:8787/notes/$ID | head -1; curl -s -i localhost:8787/notes/$ID | sed -n '1p;$p'; echo
echo "# step 7"; curl -s -i localhost:8787/nowhere | sed -n '1p;$p'; echo
echo "# step 8: put again, then Ctrl-C in terminal A"; curl -s -i -X PUT localhost:8787/notes/$ID -H 'content-type: application/json' -d "$NOTE" | head -1
