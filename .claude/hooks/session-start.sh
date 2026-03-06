#!/bin/bash
set -euo pipefail

# Only run in remote (Claude Code on the web) environments
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

echo "Installing root dependencies..."
npm install

echo "Installing frontend dependencies..."
npm install --prefix frontend

echo "All dependencies installed successfully."
