# noslides

Present live terminal demos with a runbook and talk track. No slides.

The name is a nod to Kelsey Hightower's [nocode](https://github.com/kelseyhightower/nocode) and to his talks, which run in a terminal and need no deck.

- **Audience screen:** a clean, full-size terminal.
- **Your screen:** a cockpit page in the browser with the same live terminal, the demo steps and what to say at each one.
- **Web steps:** with **`--browser`** the cockpit also shows a live picture of a second, audience-facing browser and drives it.

![](./presenter-screen.png)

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

### Start with an audience browser

Run **`./start-demo.sh --browser`** when a step needs a web page.
This needs Google Chrome in `/Applications`.
A demo without web steps needs no Chrome and starts none.

```sh
./start-demo.sh --browser
```

On top of the result above:

- A small Chrome window opens on a blank start page, without tabs and address bar. Move it to the projector once and size it as you like.
- The cockpit shows a **Terminal | Browser** toggle in its header.
- The cockpit can run in any browser. The script finds your cockpit browser by watching which app comes to the front after `open`.
- If Google Chrome is your default browser, start it before the demo. With no other Chrome running, macOS may open the cockpit in the audience Chrome, and the start fails.
- The audience Chrome keeps its own profile in `~/Library/Application Support/noslides/chrome-profile`. Sign-ins made there survive between demos. It does not share the sign-ins of your normal Chrome.
- If the audience Chrome of an earlier run is still open, the start fails with a message that says to quit it.
- The script exits before it starts anything if Chrome is missing.

Stopping the demo also closes the audience Chrome.

Detach from tmux or exit its shell to stop the demo.
The script then stops its background ttyd server.
After a detach the tmux session `demo` keeps running until the next start replaces it.

Tested on macOS.
`--browser` was run end to end on one display with Safari as the default browser.
Chrome as the default browser has not been tested with `--browser`.
The audience browser has not been run on two displays yet.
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

A step can open a web page in the audience browser.
Put the address in a fenced block with the language `url`:

````markdown
## Live UI | Verify the dashboard

```url
http://localhost:3000/dashboard
```

> PAUSE 2s, click and scroll live

Now we switch to the live dashboard.
````

| Element | Becomes | Required |
| --- | --- | --- |
| `# Heading` | Session title in the header | no, defaults to `Live Demo Cockpit` |
| `Duration: 30m` above the first step | The talk length for the timer, in whole minutes from 1 to 999. The `m` is optional. | no |
| `## Topic \| Step title` | One step in the runbook | yes, at least one |
| `## Step title` | A step with the topic `Step 01`, `Step 02` and so on | |
| Fenced code block | The step's command | no |
| Fenced code block with the language `url` | The step's web address. An address without `http://` or `https://` gets `http://` in front. A step may have both a URL and a command. | no |
| `> Quote line` | The pause cue next to the talk track. The last one in a step wins. | no |
| Any other text in a step | The talk track | no |

A fenced code block above the first step is ignored.
[`examples/demo.md`](examples/demo.md) has no web step, so the sample runs without Chrome.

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

With an audience browser, the header toggle and **`Alt`** + **`B`** switch the main pane between the terminal and the browser.
The projector follows: the matching window comes to the front.
After each switch the keyboard stays with the cockpit, so **`Alt`** + arrows keep working.

| Step has | Moving to it shows |
| --- | --- |
| A URL | The browser, with the URL opened. The URL wins when the step has a command too. |
| A command only | The terminal |
| Neither | The view you were in |

The clipboard icon always shows the terminal and does not open the step's URL again, so a page you worked in is not reloaded.
A step with a URL shows the address on its card.
The whole card of such a step is teal, so you see in the runbook where the view changes.
The **Browser** button in the header toggle is teal too while the browser view shows.
Without an audience browser nothing switches.
The card is grey then, with a red warning that the step needs **`--browser`**.
The cockpit shows the terminal when it loads.
A reload of the cockpit tab keeps the view you were in and leaves the projector alone.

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

## Drive the audience browser

In the browser view, a bar above the picture has back, reload and an address field.
The field follows the audience browser's address.
Press `Enter` to open what you typed.
It opens `http` and `https` addresses only.

The picture is a live view of the audience browser, scaled to fit.
Mouse moves, clicks and the scroll wheel on the picture act at the matching place in the audience page.
The audience browser shows a pointer where your mouse is, also over embedded frames.
It appears after the first mouse event on each new page.
When your mouse leaves the picture, the pointer stays at its last spot.
The pointer can have a red glow, so the audience finds it faster.
The **Glow** switch next to the address field sets when:

| Mode | The glow shows |
| --- | --- |
| **Off** | Never. |
| **On** | Always. |
| **Auto** | While your mouse moves or clicks. It goes away after one second without either. This is the start setting. |

**`Alt`** + **`H`** in the browser view steps through the three modes.
The glow is faint. It turns strong while you hold a mouse button down and stays strong for a moment after you let go.
The cockpit adds two things to each page: the pointer and one global function that places it.
With the picture focused, key presses go to the page as well.
Keys with **`Alt`** that the cockpit uses for itself stay with the cockpit.
A key pressed with **`Cmd`** stays with the cockpit's own browser and does not reach the audience browser.
If the audience browser quits, its window closes or its page crashes, the picture stays in place and the cockpit says `Audience browser disconnected`.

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

With **`--browser`**, `start-demo.sh` also starts Google Chrome as a background child.
Three more parts work together:

| Part | Detail |
| --- | --- |
| Audience Chrome | Started with its own profile, a debugging port that Chrome picks, and `--disable-backgrounding-occluded-windows`. That flag keeps the picture live while the cockpit covers the audience window on a single display. |
| Debugging connection | The cockpit page talks to Chrome's DevTools Protocol itself. The script puts the debugging address in the cockpit URL after a `#`, and a browser sends that part to no server. The page asks Chrome for a screencast and sends mouse and key events back. |
| Two tmux keys | A web page cannot raise another app's window. So the cockpit sends two key sequences down its terminal connection. tmux catches them and runs `open -a` unseen, so nothing shows in the audience terminal. One key brings the audience terminal to the front and then the cockpit's browser. The other gives the keyboard back to the cockpit's browser. |

To show the browser, the cockpit asks Chrome to bring the page to the front, then sends the key that gives the keyboard back.
To show the terminal, it sends the key that raises the audience terminal.
Both go through the same typist as typed commands, so they never land inside a command that is being typed.

There is no bridge process between the cockpit and Chrome.
The page needs only Chrome's own protocol and the terminal connection it already has.

> **Warning:** The cockpit terminal is a writable shell with no password.
> Three things protect it: ttyd listens on the loopback interface only, it answers only under the secret path in the cockpit URL, and it refuses connections from other web pages.
> Do not share that URL, and do not change the binding on a shared network.

> **Warning:** With **`--browser`**, Chrome opens a debugging port that can drive the audience browser, and that browser can hold your sign-ins.
> The port listens on the loopback interface only, and that must stay.
> Web pages cannot use it, because Chrome accepts only the cockpit's origin, `http://localhost:7681`.
> Any local process on your Mac can use it, because the protocol has no password.
> That is weaker than the terminal, which sits behind a secret path.
> Do not run `--browser` on a Mac where you do not trust the other local processes.
> The debugging address is part of the cockpit URL in your address bar.
> Do not show or share that URL either.

## Run the tests

The tests cover the Markdown parser including `url` blocks, the URL rule, the timer, the terminal address, the typing of commands, the choice of view for a step, the mark on a step with a URL, the mapping from a point on the picture to a point in the page, the translation of key presses, and the audience browser module against a fake socket.
They need Node.js.
They are tested with Node.js 26.

```sh
node --test tests/
```

Expected output includes:

```
ℹ pass 76
ℹ fail 0
```

## Limits

- macOS only. The window raising uses `open -a` and `lsappinfo`.
- Google Chrome only for the audience browser. Chromium, Brave, Edge, Firefox and Safari are not supported.
- One page. The cockpit closes every other window or tab that opens in the audience browser. That covers pop-ups, links that open a new window, and the new-tab window Chrome opens when you click its Dock icon.
- The audience terminal cannot be in native full screen. macOS keeps a full-screen window in its own Space, and the audience browser cannot be raised over it. Use a normal or maximised window.
- The audience sees a pointer that the cockpit draws in the page, not the macOS cursor.
- The page being shown can see where the pointer is placed, because the function that places it lives in the page. This holds while the mouse is over content embedded from another site, too.
- The pointer is hidden behind content the page puts in the browser's top layer, such as a modal dialog, a popover or a full-screen video.
- A page that hydrates the whole document with React 18 reports a hydration error if the mouse moves before hydration. React then renders the page again and it keeps working. React 19 is not affected.
- Native dialogs are not mirrored: file pickers, print and `alert()`.
- The clipboard between the cockpit and the audience browser, composed text input and audio do not work.
- `--browser` has not been run on two displays by anyone yet.

## Support noslides

noslides is free and stays free.
Every feature works without a donation.
If it saves you a slide deck, you can chip in toward its upkeep:

- [GitHub Sponsors](https://github.com/sponsors/indigo423)
- [Ko-fi](https://ko-fi.com/indigo423)

A donation buys nothing extra.
It helps pay for the time spent on fixes and releases.
Supporters who agree to be named are thanked in [SPONSORS.md](SPONSORS.md).
Bug reports and pull requests help just as much.

## Licence

noslides is licensed under the [Apache License 2.0](LICENSE).

The terminal font is not part of this repository.
It is JetBrains Mono as patched by [Nerd Fonts](https://github.com/ryanoasis/nerd-fonts), under the licences listed in that project.
