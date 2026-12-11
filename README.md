# noslides

Present live terminal demos with a runbook and talk track. No slides.

The name is a nod to Kelsey Hightower's [nocode](https://github.com/kelseyhightower/nocode) and to his talks, which run in a terminal and need no deck.

- **Audience screen:** a clean, full-size terminal.
- **Your screen:** a cockpit page in the browser with the same live terminal, the demo steps and what to say at each one.

## Start a demo

Install tmux, ttyd and Python 3, then run **`./start-demo.sh`** from a clone of this repository.
The cockpit runs in any current browser.

```sh
brew install tmux ttyd python
git clone https://github.com/no42-org/noslides.git
cd noslides
./start-demo.sh
```

Expected result:

- The terminal you started it in becomes the audience terminal. Put this window on the projector.
- The browser opens the cockpit at `http://localhost:8000/`, followed by a `#` and a secret path. Keep it on your own screen.
- The status pill in the cockpit header reads `Synced (Nerd Font Active)`.
- Typing in either terminal shows up in both.

Detach from tmux or exit its shell to stop the demo.
The script then stops its two background servers.
After a detach the tmux session `demo` keeps running until the next start replaces it.

Tested on macOS.
The script calls **`open`** to launch the browser, so on Linux change that line to `xdg-open`.

## Write a demo script

A demo script is one Markdown file.
[`examples/demo.md`](examples/demo.md) is a complete sample.

````markdown
# Title shown in the cockpit header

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

Moving to a step copies its command to the clipboard.
Paste it into the terminal when you are ready to run it.
The step shown when the page loads is not copied until you select it.

## How it works

**`start-demo.sh`** starts three things:

| Part | Detail |
| --- | --- |
| tmux session `demo` | The shared shell. An existing session with that name is replaced. The script also sets the global tmux options `status off` and `window-size largest`. |
| ttyd on port `7681` | Serves the tmux session to the cockpit over a WebSocket, under a secret path that changes on every start. |
| `python3 -m http.server` on port `8000` | Serves **`index.html`** and the font. |

**`index.html`** is the whole cockpit: one file, no build step.
It loads xterm.js and the Inter font from public CDNs, so the cockpit needs an internet connection.

> **Warning:** The cockpit terminal is a writable shell with no password.
> Two things protect it: both servers listen on the loopback interface only, and ttyd answers only under the secret path in the cockpit URL.
> Do not share that URL, and do not change the binding on a shared network.

## Run the tests

The tests cover the Markdown parser and need Node.js.
They are tested with Node.js 26.

```sh
node --test tests/
```

Expected output includes:

```
ℹ pass 9
ℹ fail 0
```

## Licence

noslides is licensed under the [Apache License 2.0](LICENSE).

The bundled font is JetBrains Mono, licensed under the [SIL Open Font License 1.1](fonts/LICENSE).
It was patched by [Nerd Fonts](https://github.com/ryanoasis/nerd-fonts).
The glyphs Nerd Fonts adds carry the licences listed in that project.
