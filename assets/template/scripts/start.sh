#!/usr/bin/env sh
# Start the presentation's local server. Open http://localhost:8000/ (deck)
# and http://localhost:8000/presenter.html (presenter console).
cd "$(dirname "$0")/.." || exit 1
exec node scripts/serve.js "$@"
