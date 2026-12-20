#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export NEXT_TELEMETRY_DISABLED=1 EXPO_NO_TELEMETRY=1
git diff --check
git diff --cached --check
npm test
npm run typecheck
npm run build:web
npm run build:mobile
npm run test:web
