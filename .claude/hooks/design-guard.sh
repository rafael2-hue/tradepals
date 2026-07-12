#!/usr/bin/env bash
# design-guard.sh — PostToolUse guard (WEB repo).
# Warns when an edit introduces a reliably-detectable CLAUDE.md design-rule
# violation, so the model self-corrects. Non-blocking: on PostToolUse a
# decision:"block" feeds the reason back to Claude and the turn continues.
set -uo pipefail

input=$(cat)
file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_response.filePath // empty' 2>/dev/null)

# Only source files that can carry these violations.
case "$file" in
  *.tsx|*.ts|*.jsx|*.js|*.css) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0

violations=""

# Rule #8 — near-square radius: no fully-rounded / pill / large radii.
r8=$(grep -nE 'rounded-(full|xl|2xl|3xl)' "$file" 2>/dev/null | head -5 || true)
if [ -n "$r8" ]; then
  violations="${violations}Rule #8 (near-square radius) — replace rounded-full/xl/2xl with the shared near-square radius token:
${r8}

"
fi

# Rule #13 — bg-ink must pair with text-paper, never text-white (same className).
r13=$(grep -nE 'bg-ink[^"]*text-white|text-white[^"]*bg-ink' "$file" 2>/dev/null | head -5 || true)
if [ -n "$r13" ]; then
  violations="${violations}Rule #13 (buttons) — bg-ink must pair with text-paper, not text-white (both invert by theme):
${r13}

"
fi

if [ -n "$violations" ]; then
  msg="⚠️ CLAUDE.md design-rule check on ${file}:

${violations}Fix these to match the design system (see CLAUDE.md §Design principles / .claude/design-rules-digest.md)."
  jq -n --arg r "$msg" '{decision:"block", reason:$r}'
fi
exit 0
