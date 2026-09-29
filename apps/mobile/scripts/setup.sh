#!/bin/sh
# One-time post-clone setup for sitepilot-mobile.
# Wires tracked git hooks (so commits auto-push to origin) and anything
# else this repo needs configured per checkout.
set -e

cd "$(dirname "$0")/.."

# Point git at the tracked hooks dir instead of .git/hooks/ (which isn't versioned).
git config core.hooksPath .githooks

# Make sure every hook is executable.
chmod +x .githooks/*

echo "✓ git hooks wired to .githooks/ — commits will auto-push to origin."
echo "  Try a commit; you should see it on GitHub within seconds."
