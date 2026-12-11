# noslides

Present live terminal demos with a runbook and talk track. No slides.

The name is a nod to Kelsey Hightower's [nocode](https://github.com/kelseyhightower/nocode) and to his talks, which run in a terminal and need no deck.

- **Audience screen:** a clean, full-size terminal.
- **Your screen:** a cockpit page in the browser with the same live terminal, the demo steps and what to say at each one.

## Start a demo

Install tmux and ttyd, then run **`./start-demo.sh`** from a clone of this repository.
The cockpit runs in any current browser.

```sh
brew install tmux ttyd
git clone https://github.com/no42-org/noslides.git
cd noslides
./start-demo.sh
```

Expected result:

- The terminal you started it in becomes the audience terminal. Put this window on the projector.
- The browser opens the cockpit at `http://localhost:7681/`, followed by a secret path. Keep it on your own screen.
- The status pill in the cockpit header reads `Synced (Nerd Font Active)`.
- Typing in either terminal shows up in both.

Detach from tmux or exit its shell to stop the demo.
The script then stops its background ttyd server.
After a detach the tmux session `demo` keeps running until the next start replaces it.

Tested on macOS.
The script calls **`open`** to launch the browser, so on Linux change that line to `xdg-open`.

## Write a demo script

A demo script is one Markdown file.
[`examples/demo.md`](examples/demo.md) is a complete sample.

````markdown
# Title shown in the cockpit header

Duration: 30m

## Topic | Step title

```bash
command to run in this step
```

> PAUSE 2s, let the audience read

What you say while the command runs.
Every paragraph line of the step is joined into one talk track.
````

| Element | Becomes | Required |
| --- | --- | --- |
| `# Heading` | Session title in the header | no, defaults to `Live Demo Cockpit` |
| `Duration: 30m` above the first step | The talk length for the timer, in whole minutes from 1 to 999. The `m` is optional. | no |
| `## Topic \| Step title` | One step in the runbook | yes, at least one |
| `## Step title` | A step with the topic `Step 01`, `Step 02` and so on | |
| Fenced code block | The step's command | no |
| `> Quote line` | The pause cue next to the talk track. The last one in a step wins. | no |
| Any other text in a step | The talk track | no |

A fenced code block above the first step is ignored.

## Load a demo script

Drag the Markdown file onto the cockpit, or select **Load .md** in the header.

The cockpit keeps the loaded script in the browser's local storage, so it survives a reload.

## Step through the demo

| Key | Action |
| --- | --- |
| `Alt` + `↓` or `Alt` + `→` | Next step |
| `Alt` + `↑` or `Alt` + `←` | Previous step |
| Click a step | Jump to that step |
| Click the clipboard icon in front of a command | Jump to that step and type its command into the terminal |

Moving to a step copies its command to the clipboard.
Paste it into the terminal when you are ready to run it, or let the clipboard icon do it.
The clipboard icon types a one-line command key by key.
Pressing a key while it types completes the command first.
A command with several lines or a tab is pasted in one go.
The command waits on the command line until you press `Enter`.
A command with several lines needs a shell with bracketed paste for that: zsh, fish, or bash from 5.1.
The bash 3.2 that ships with macOS runs every line but the last at once.
The `$` in the runbook is decoration and is not sent.
The step shown when the page loads is not copied until you select it.

## Keep time

The timer sits above the runbook.

| Control | Action |
| --- | --- |
| Length selector | Sets the talk length: 5, 10, 15, 20, 30, 45 or 60 minutes. **Custom** shows a field for 1 to 999 minutes. Changing the length resets the timer. |
| Time display | Click to switch between time left and time elapsed. |
| **Start** / **Pause** / **Resume** | Starts and stops the clock. |
| Reset button | Returns to the full length, stopped. |

The display turns amber for the last two minutes.
At zero it turns red and counts the overtime, for example `+01:12 OVER`.
With time elapsed showing, it stays on the elapsed time and turns red.

A demo script with a `Duration:` line sets the length when you load it.
Loading a script with the length already set leaves a running timer alone.
The timer survives a page reload, also while it runs.

After each click on a timer control the keyboard goes back to the terminal.

## How it works

**`start-demo.sh`** starts two things:

| Part | Detail |
| --- | --- |
| tmux session `demo` | The shared shell. An existing session with that name is replaced. The script also sets the global tmux options `status off` and `window-size largest`. |
| ttyd on port `7681` | Serves **`index.html`** and, over a WebSocket, the tmux session. Both sit under a secret path that changes on every start. |

**`index.html`** is the whole cockpit: one file, no build step.
It loads xterm.js and the Inter and JetBrains Mono fonts from public CDNs, so the cockpit needs an internet connection.

The terminal font is JetBrains Mono Nerd Font Mono.
The cockpit uses your installed copy when the browser lets web pages see installed fonts.
Otherwise it downloads the font from a CDN, 2.4 MB.
Install it to skip the download where the browser allows it:

```sh
brew install --cask font-jetbrains-mono-nerd-font
```

> **Warning:** The cockpit terminal is a writable shell with no password.
> Three things protect it: ttyd listens on the loopback interface only, it answers only under the secret path in the cockpit URL, and it refuses connections from other web pages.
> Do not share that URL, and do not change the binding on a shared network.

## Run the tests

The tests cover the Markdown parser, the timer and the terminal address, and need Node.js.
They are tested with Node.js 26.

```sh
node --test tests/
```

Expected output includes:

```
ℹ pass 25
ℹ fail 0
```

## Licence

noslides is licensed under the [Apache License 2.0](LICENSE).

The terminal font is not part of this repository.
It is JetBrains Mono as patched by [Nerd Fonts](https://github.com/ryanoasis/nerd-fonts), under the licences listed in that project.
