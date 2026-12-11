#!/usr/bin/env bash
# Copyright 2026 Ronny Trommer <ronny@no42.org>
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

SESSION="demo"
TTYD_PORT=7681
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# ttyd serves a writable shell without a password. A fresh secret path per run
# keeps other web pages in the browser from connecting to it.
TTYD_PATH="/$(openssl rand -hex 16)"

if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != "--browser" ]; }; then
  echo "Usage: $0 [--browser]" >&2
  exit 2
fi
BROWSER=false
[ "${1:-}" = "--browser" ] && BROWSER=true

# Clean up any leftover background processes on exit
cleanup() {
  # When the terminal window is closed, echo fails. The kills must still run.
  set +e
  echo ""
  echo "Stopping the background ttyd server..."
  kill "${TTYD_PID:-}" 2>/dev/null || true
  if [ -n "${CHROME_PID:-}" ]; then
    echo "Stopping the audience browser..."
    kill "$CHROME_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# Set FRONT_PID and FRONT_PATH (bundle path) from the app in front.
# One query serves both, so they always describe the same app.
# Either stays empty when macOS has no value.
look_at_front_app() {
  local info
  info="$(lsappinfo info -only pid -only bundlepath "$(lsappinfo front)")"
  FRONT_PID="$(sed -n 's/^ *pid = \([0-9][0-9]*\).*/\1/p' <<< "$info")"
  FRONT_PATH="$(sed -n 's/^ *bundle path="\(.*\)"$/\1/p' <<< "$info")"
}

# Exit 1 unless $2 is usable inside the tmux key bindings. $1 names the app.
# $3, if given, tells the presenter what to do when the app cannot be told.
# The path goes into a single-quoted tmux command. A quote would end it and
# tmux run-shell expands #{...} formats.
require_bundle_path() {
  case "$2" in
    "") echo "Cannot tell which app is $1.${3:+ $3}" >&2; exit 1 ;;
    *"'"*|*"#"*) echo "The path of $1 has a character the tmux keys cannot carry: $2" >&2; exit 1 ;;
  esac
}

# Bind the cockpit's two view keys in every key table the audience terminal
# may be in. Shell command $1 runs for SHOW_TERMINAL_KEY and $2 for
# RETURN_KEYBOARD_KEY (see index.html). Binding again replaces the commands.
bind_view_keys() {
  for table in root copy-mode copy-mode-vi; do
    tmux bind-key -T "$table" User0 run-shell -b "$1"
    tmux bind-key -T "$table" User1 run-shell -b "$2"
  done
}

if $BROWSER; then
  CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  if [ ! -x "$CHROME" ]; then
    echo "Google Chrome is needed for --browser." >&2
    exit 1
  fi
  # The audience terminal runs this script, so it is the app in front now,
  # before anything else is launched.
  look_at_front_app
  TERMINAL_APP="$FRONT_PATH"
  TERMINAL_PID="$FRONT_PID"
  require_bundle_path "the audience terminal" "$TERMINAL_APP"

  CHROME_PROFILE="$HOME/Library/Application Support/noslides/chrome-profile"
  mkdir -p "$CHROME_PROFILE"
  rm -f "$CHROME_PROFILE/DevToolsActivePort"
  # Port 0 lets Chrome pick a free debugging port. It listens on loopback only.
  "$CHROME" --user-data-dir="$CHROME_PROFILE" --remote-debugging-port=0 \
    --remote-allow-origins="http://localhost:${TTYD_PORT}" \
    --disable-backgrounding-occluded-windows --no-first-run --no-default-browser-check \
    --window-size=1280,800 --app='data:text/html,<title>noslides</title>' > /dev/null 2>&1 &
  CHROME_PID=$!

  # DevToolsActivePort: line 1 is the port, line 2 the browser's socket path.
  for _ in $(seq 50); do
    [ "$(grep -c . "$CHROME_PROFILE/DevToolsActivePort" 2>/dev/null)" = 2 ] && break
    sleep 0.2
  done
  CHROME_DEBUG_PORT="$(sed -n 1p "$CHROME_PROFILE/DevToolsActivePort" 2>/dev/null || true)"
  CHROME_DEBUG_PATH="$(sed -n 2p "$CHROME_PROFILE/DevToolsActivePort" 2>/dev/null || true)"
  if [ -z "$CHROME_DEBUG_PORT" ] || [ -z "$CHROME_DEBUG_PATH" ]; then
    echo "The audience Chrome did not report its debugging port." \
      "A leftover audience Chrome from an earlier run probably still uses the noslides profile." \
      "Quit it, then start again." >&2
    exit 1
  fi
  COCKPIT_FRAGMENT="#browser=ws://127.0.0.1:${CHROME_DEBUG_PORT}${CHROME_DEBUG_PATH}"
fi

# 1. Start or reset the detached audience tmux session with clean formatting
tmux kill-session -t "$SESSION" 2>/dev/null || true
tmux new-session -d -s "$SESSION" -c "$PROJECT_DIR"
tmux set-option -g window-size largest
tmux set-option -g status off

if $BROWSER; then
  # A web page cannot raise another app's window. The cockpit sends these two
  # key sequences over its terminal connection instead (SHOW_TERMINAL_KEY and
  # RETURN_KEYBOARD_KEY in index.html). tmux catches them as user keys and runs
  # the commands unseen, so nothing shows in the audience terminal.
  # They are caught from the start. A switch before the apps are known does
  # nothing then, where an unknown key would type into the shell.
  tmux set-option -s 'user-keys[0]' $'\e[9001~'
  tmux set-option -s 'user-keys[1]' $'\e[9002~'
  bind_view_keys true true
fi

# 2. Start backstage ttyd server attached to the demo session. It also serves
# the cockpit page (-I) and refuses WebSockets from any other origin (-O).
# Loopback only: ttyd -W hands a writable shell to whoever can reach the port.
ttyd -p "$TTYD_PORT" -i 127.0.0.1 -b "$TTYD_PATH" -I "$PROJECT_DIR/index.html" -O -W tmux attach-session -t "$SESSION" > /tmp/ttyd-demo.log 2>&1 &
TTYD_PID=$!

# Open the cockpit in your default browser (comment out if you prefer opening manually)
sleep 0.5
open "http://localhost:${TTYD_PORT}${TTYD_PATH}/${COCKPIT_FRAGMENT:-}"

if $BROWSER; then
  # The cockpit's browser comes to the front. The audience Chrome may share its
  # bundle path, so tell them apart by process id. Activation can take seconds.
  for _ in $(seq 25); do
    look_at_front_app
    [ -n "$FRONT_PID" ] && [ "$FRONT_PID" != "$CHROME_PID" ] && [ "$FRONT_PID" != "$TERMINAL_PID" ] && break
    FRONT_PATH=""
    sleep 0.2
  done
  COCKPIT_APP="$FRONT_PATH"
  # With Chrome as the default browser and no other Chrome running, macOS
  # may open the cockpit in the audience Chrome.
  require_bundle_path "the cockpit's browser" "$COCKPIT_APP" \
    "If Google Chrome is your default browser, start it before the demo."
  bind_view_keys "open -a '$TERMINAL_APP' && open -a '$COCKPIT_APP'" "open -a '$COCKPIT_APP'"
fi

# 3. Clear and attach current Ghostty window as the clean audience-facing terminal
tmux send-keys -t "$SESSION" "clear" C-m
# No exec: the shell has to outlive tmux so the cleanup trap runs.
tmux attach-session -t "$SESSION"
