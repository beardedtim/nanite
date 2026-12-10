set -u
W=.verification/feat-api-service/whole
echo "# setup"; docker compose -f services/api/compose.yaml down -v 2>&1 | grep -E "Removed" || true
echo "# step 1"; docker compose -f services/api/compose.yaml up -d --wait 2>&1 | grep Healthy
python3 $W/with-api.py $W/b-steps-2-8.sh
echo "# step 8: pnpm dev:api again"
python3 $W/with-api.py $W/b-steps-8-9.sh
echo "# step 10"; docker compose -f services/api/compose.yaml down -v 2>&1 | grep -E "Removed"
