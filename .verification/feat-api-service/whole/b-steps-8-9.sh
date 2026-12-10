echo "# step 8: after the restart"; curl -s localhost:8787/notes; echo
echo "# step 9"; API_URL=http://localhost:8787 pnpm --dir services/api exec tsx "$PWD/.verification/feat-api-service/http-notes-contract/drive-adapter.mts"; echo "exit=$?"
