#!/usr/bin/env bash
# Copyright 2026 Ronny Trommer <ronny@no42.org>
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

SESSION="demo"
TTYD_PORT=7681
HTTP_PORT=8000
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# ttyd serves a writable shell without a password. A fresh secret path per run
# keeps other web pages in the browser from connecting to it.
TTYD_PATH="/$(openssl rand -hex 16)"

# Clean up any leftover background processes on exit
cleanup() {
  echo ""
  echo "Stopping background ttyd and HTTP servers..."
  kill "${TTYD_PID:-}" "${HTTP_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# 1. Start or reset the detached audience tmux session with clean formatting
tmux kill-session -t "$SESSION" 2>/dev/null || true
tmux new-session -d -s "$SESSION" -c "$PROJECT_DIR"
tmux set-option -g window-size largest
tmux set-option -g status off

# 2. Start backstage ttyd server attached to the demo session.
# Loopback only: ttyd -W hands a writable shell to whoever can reach the port.
ttyd -p "$TTYD_PORT" -i 127.0.0.1 -b "$TTYD_PATH" -W tmux attach-session -t "$SESSION" > /tmp/ttyd-demo.log 2>&1 &
TTYD_PID=$!

# 3. Start local HTTP server so @font-face loads JetBrainsMonoNerdFontMono-Regular.ttf
python3 -m http.server "$HTTP_PORT" --bind 127.0.0.1 --directory "$PROJECT_DIR" > /tmp/http-demo.log 2>&1 &
HTTP_PID=$!

# Open the cockpit in your default browser (comment out if you prefer opening manually)
sleep 0.5
open "http://localhost:${HTTP_PORT}/#${TTYD_PATH}"

# 4. Clear and attach current Ghostty window as the clean audience-facing terminal
tmux send-keys -t "$SESSION" "clear" C-m
# No exec: the shell has to outlive tmux so the cleanup trap runs.
tmux attach-session -t "$SESSION"
