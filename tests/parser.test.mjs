/*
 * Copyright 2026 Ronny Trommer <ronny@no42.org>
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

// The page is a single file with no build step, so the parser is cut out of
// its inline script rather than imported.
const page = read("index.html");

/**
 * Returns the page's functions and constants `names` as an object. They must
 * sit together in the page, function `names[0]` first, and their source ends
 * where `nextCode` begins.
 */
function pageFunctions(names, nextCode) {
  const start = page.indexOf(`function ${names[0]}(`);
  const end = page.indexOf(nextCode, start);
  assert.ok(start >= 0 && end > start, `${names[0]} not found in index.html`);
  return new Function(`${page.slice(start, end)}; return { ${names.join(", ")} };`)();
}

const { webAddress, parseDemoMarkdown } = pageFunctions(["webAddress", "parseDemoMarkdown"], "function applyMarkdownText(");
const { stageForStep, stepMark, pagePoint, protocolKey, createAudienceBrowser, POINTER_SCRIPT } = pageFunctions(
  ["stageForStep", "stepMark", "pagePoint", "protocolKey", "createAudienceBrowser", "POINTER_SCRIPT"],
  "// Wait for the font",
);
const { ttydSocketUrl } = pageFunctions(["ttydSocketUrl"], "// Wait for the font");
const { timerMinutes, restoredTimer, timerToggled, timerView } = pageFunctions(
  ["timerMinutes", "restoredTimer", "timerElapsedMs", "timerToggled", "timerView"],
  "const TIMER_KEY",
);
const { keystrokeDelays, createTypist } = pageFunctions(["keystrokeDelays", "createTypist"], "// Wait for the font");

const example = read("examples/demo.md");

test("parses the example script", () => {
  const { title, steps } = parseDemoMarkdown(example);

  assert.equal(title, "noslides sample demo");
  assert.equal(steps.length, 4);
  assert.deepEqual(steps[0], {
    topic: "01. Blank Slate",
    title: "Show empty directory",
    cmd: "ls -la",
    url: "",
    pause: "PAUSE 1.5s, calm smile",
    notes: "No slides today. We're starting with an empty directory and building this live.",
  });
});

test("an address without http or https gets http in front", () => {
  assert.equal(webAddress("localhost:3000/dashboard"), "http://localhost:3000/dashboard");
  assert.equal(webAddress("  example.com "), "http://example.com");
  assert.equal(webAddress("https://example.com/a?b=c"), "https://example.com/a?b=c");
  assert.equal(webAddress("HTTP://example.com"), "HTTP://example.com");
  assert.equal(webAddress("javascript:alert(1)"), "http://javascript:alert(1)");
  assert.equal(webAddress("file:///etc/passwd"), "http://file:///etc/passwd");
  assert.equal(webAddress("   "), "");
});

test("a url block sets the step's URL and leaves its command alone", () => {
  const md = "## A | One\n```url\nlocalhost:3000/dashboard\n```\n## B | Two\n```bash\nls\n```\n## C | Three\n```url\n\nhttps://a.example\nhttps://b.example\n```\n```bash\npwd\n```\n## D | Four\n```url\n\n```\ntalk";
  const { steps } = parseDemoMarkdown(md);
  assert.deepEqual(steps.map((s) => [s.url, s.cmd]), [
    ["http://localhost:3000/dashboard", ""],
    ["", "ls"],
    ["https://a.example", "pwd"],
    ["", ""],
  ]);
});

test("the example script still parses with no URLs", () => {
  assert.ok(parseDemoMarkdown(example).steps.every((s) => s.url === ""));
});

test("a step with a URL shows the browser, one with only a command the terminal", () => {
  assert.equal(stageForStep({ url: "http://a", cmd: "ls" }, "terminal"), "browser");
  assert.equal(stageForStep({ url: "", cmd: "ls" }, "browser"), "terminal");
  assert.equal(stageForStep({ url: "", cmd: "" }, "browser"), "browser");
  assert.equal(stageForStep({ cmd: "ls" }, "browser"), "terminal");
  assert.equal(stageForStep({ cmd: "" }, "terminal"), "terminal");
});

test("a point on the picture maps to the page whatever the picture's size", () => {
  const page = { width: 1280, height: 768 };
  assert.deepEqual(pagePoint(150, 100, { left: 50, top: 50, width: 640, height: 384 }, page), { x: 200, y: 100 });
  assert.deepEqual(pagePoint(50, 50, { left: 50, top: 50, width: 640, height: 384 }, page), { x: 0, y: 0 });
});

const keyEvent = (type, key, code, keyCode, mods = {}) =>
  ({ type, key, code, keyCode, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...mods });

test("a printable key carries its text", () => {
  assert.deepEqual(protocolKey(keyEvent("keydown", "a", "KeyA", 65)),
    { type: "keyDown", key: "a", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: 0, text: "a" });
  assert.deepEqual(protocolKey(keyEvent("keydown", "A", "KeyA", 65, { shiftKey: true })),
    { type: "keyDown", key: "A", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: 8, text: "A" });
  assert.deepEqual(protocolKey(keyEvent("keyup", "a", "KeyA", 65)),
    { type: "keyUp", key: "a", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: 0 });
});

test("Enter carries a carriage return, other named keys no text", () => {
  assert.equal(protocolKey(keyEvent("keydown", "Enter", "Enter", 13)).text, "\r");
  assert.deepEqual(protocolKey(keyEvent("keydown", "ArrowLeft", "ArrowLeft", 37)),
    { type: "rawKeyDown", key: "ArrowLeft", code: "ArrowLeft", windowsVirtualKeyCode: 37, modifiers: 0 });
});

test("a key with Ctrl carries no text, and modifiers add up", () => {
  assert.deepEqual(protocolKey(keyEvent("keydown", "a", "KeyA", 65, { ctrlKey: true, altKey: true })),
    { type: "rawKeyDown", key: "a", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: 3 });
});

test("a key with Cmd stays with the cockpit's browser", () => {
  assert.equal(protocolKey(keyEvent("keydown", "r", "KeyR", 82, { metaKey: true })), null);
});

test("numbers a heading without a pipe", () => {
  const [step] = parseDemoMarkdown("## Deploy\n").steps;

  assert.equal(step.topic, "Step 01");
  assert.equal(step.title, "Deploy");
});

test("keeps extra pipes in the step title", () => {
  const [step] = parseDemoMarkdown("## A | B | C\n").steps;

  assert.equal(step.topic, "A");
  assert.equal(step.title, "B | C");
});

test("accepts CRLF line endings", () => {
  const [step] = parseDemoMarkdown("## Deploy\r\n\r\n```bash\r\nmake build\r\nmake deploy\r\n```\r\n").steps;

  assert.equal(step.title, "Deploy");
  assert.equal(step.cmd, "make build\nmake deploy");
});

test("ignores a code block before the first step", () => {
  const [step] = parseDemoMarkdown("# Title\n\n```bash\nrm -rf demo\n```\n\n## Deploy\n\n```bash\nls\n```\n").steps;

  assert.equal(step.cmd, "ls");
});

test("fills in missing speaker notes", () => {
  const [step] = parseDemoMarkdown("## Deploy\n\n```bash\nmake deploy\n```\n").steps;

  assert.equal(step.cmd, "make deploy");
  assert.equal(step.notes, "(No speaker notes for this step)");
});

test("returns no steps without a step heading", () => {
  assert.equal(parseDemoMarkdown("# Title\n\nSome text\n").steps.length, 0);
});

test("connects to the ttyd server that served the page", () => {
  assert.equal(ttydSocketUrl(new URL("http://localhost:7681/3f9c/")), "ws://localhost:7681/3f9c/ws");
});

test("connects without a trailing slash in the page address", () => {
  assert.equal(ttydSocketUrl(new URL("http://localhost:7681/3f9c")), "ws://localhost:7681/3f9c/ws");
});

test("uses a secure socket for a secure page", () => {
  assert.equal(ttydSocketUrl(new URL("https://demo.example/3f9c/")), "wss://demo.example/3f9c/ws");
});

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const START = 1_000_000;
const freshTimer = (minutes = 30) => ({ minutes, startedAt: null, elapsedBeforeMs: 0, mode: "left" });

test("a fresh timer shows its full length", () => {
  assert.deepEqual(timerView(freshTimer(), START), {
    time: "30:00",
    label: "LEFT",
    tone: "normal",
    action: "Start",
  });
});

test("a running timer counts down by the clock", () => {
  const running = timerToggled(freshTimer(), START);
  const view = timerView(running, START + SECOND);

  assert.equal(view.time, "29:59");
  assert.equal(view.action, "Pause");
});

test("a paused timer stands still and resumes where it stopped", () => {
  const running = timerToggled(freshTimer(), START);
  const paused = timerToggled(running, START + 10 * SECOND);
  const later = START + 5 * MINUTE;

  assert.equal(timerView(paused, later).time, "29:50");
  assert.equal(timerView(paused, later).action, "Resume");

  const resumed = timerToggled(paused, later);
  assert.equal(timerView(resumed, later + 5 * SECOND).time, "29:45");
});

test("the last two minutes are a warning", () => {
  const running = timerToggled(freshTimer(), START);

  assert.equal(timerView(running, START + 28 * MINUTE - SECOND).tone, "normal");
  assert.deepEqual(
    { time: "02:00", tone: "warning" },
    (({ time, tone }) => ({ time, tone }))(timerView(running, START + 28 * MINUTE)),
  );
});

test("a timer past its length counts overtime", () => {
  const running = timerToggled(freshTimer(), START);
  const view = timerView(running, START + 31 * MINUTE + 12 * SECOND);

  assert.equal(view.time, "+01:12");
  assert.equal(view.label, "OVER");
  assert.equal(view.tone, "over");
});

test("elapsed mode shows the time used", () => {
  const running = timerToggled({ ...freshTimer(), mode: "elapsed" }, START);
  const view = timerView(running, START + 31 * MINUTE + 12 * SECOND);

  assert.equal(view.time, "31:12");
  assert.equal(view.label, "ELAPSED");
  assert.equal(view.tone, "over");
});

test("minutes run past 59", () => {
  assert.equal(timerView(freshTimer(75), START).time, "75:00");
});

test("reads the talk length from a line under the title", () => {
  assert.equal(parseDemoMarkdown("# Talk\n\nDuration: 30m\n\n## Deploy\n").minutes, 30);
  assert.equal(parseDemoMarkdown("# Talk\nDuration: 45\n## Deploy\n").minutes, 45);
});

test("has no talk length without a usable line", () => {
  assert.equal(parseDemoMarkdown("# Talk\n\n## Deploy\n").minutes, null);
  assert.equal(parseDemoMarkdown("# Talk\nDuration: 0\n## Deploy\n").minutes, null);
});

test("treats a Duration line inside a step as talk track", () => {
  const { minutes, steps } = parseDemoMarkdown("## Deploy\n\nDuration: 5m\n");

  assert.equal(minutes, null);
  assert.equal(steps[0].notes, "Duration: 5m");
});

test("the example script sets a ten minute talk", () => {
  assert.equal(parseDemoMarkdown(example).minutes, 10);
});

test("a clock set back while running never shows negative time", () => {
  const running = timerToggled({ ...freshTimer(), mode: "elapsed" }, START);

  assert.equal(timerView(running, START - 10 * SECOND).time, "00:00");
});

test("a talk length is a whole number of minutes from 1 to 999", () => {
  assert.equal(timerMinutes(1), 1);
  assert.equal(timerMinutes("45"), 45);
  assert.equal(timerMinutes(999), 999);

  for (const invalid of [0, 1000, 2.5, "", "abc", null, undefined, 1e23]) {
    assert.equal(timerMinutes(invalid), null, `${invalid} must not be a talk length`);
  }
});

test("a stored timer is restored as it was", () => {
  const stored = { minutes: 20, startedAt: START, elapsedBeforeMs: 5 * SECOND, mode: "elapsed" };

  assert.deepEqual(restoredTimer(stored), stored);
});

test("an unusable stored timer is replaced by a fresh 30 minute one", () => {
  for (const unusable of [null, [], "x", { minutes: 30 }, { ...freshTimer(), minutes: "30" }, { ...freshTimer(), minutes: 2.5 }, { ...freshTimer(), mode: "up" }]) {
    assert.deepEqual(restoredTimer(unusable), freshTimer(30), JSON.stringify(unusable));
  }
});

/** Returns a repeatable stand-in for Math.random. */
function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

test("every character of a command gets its own delay", () => {
  assert.equal(keystrokeDelays("ls -la", seededRandom(1)).length, 6);
  assert.equal(keystrokeDelays("echo 😀", seededRandom(1)).length, 6);
  assert.deepEqual(keystrokeDelays("", seededRandom(1)), []);
});

test("a key takes 30 to 110 ms, and up to 150 ms more after a space, |, ; or &", () => {
  const text = "cat a.yaml | grep -v x; ls && pwd";
  const chars = [...text];
  keystrokeDelays(text, seededRandom(7)).forEach((delay, i) => {
    const afterBreak = i > 0 && " |;&".includes(chars[i - 1]);
    assert.ok(delay >= 30 && delay <= (afterBreak ? 260 : 110), `delay ${delay} at ${i}`);
  });
  assert.deepEqual(keystrokeDelays("ab", () => 0), [30, 30]);
});

test("a long command is typed in 3 seconds", () => {
  const delays = keystrokeDelays("x".repeat(500), seededRandom(3));
  assert.ok(Math.abs(sum(delays) - 3000) < 1e-6);
});

test("two runs of one command do not look the same", () => {
  assert.notDeepEqual(keystrokeDelays("ls -la", seededRandom(1)), keystrokeDelays("ls -la", seededRandom(2)));
});

/**
 * Returns a typist on mock timers, the list of what it forwarded, and
 * `elapse(ms)` to let time pass.
 */
function typistOnMockTimers(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sent = [];
  // One tick does not fire a timer set during that tick, and the typist sets
  // each key's timer when the key before it is sent. So time passes in steps.
  const elapse = (ms) => {
    for (let passed = 0; passed < ms; passed += 10) t.mock.timers.tick(10);
  };
  return { sent, elapse, typist: createTypist((data) => sent.push(data), seededRandom(1)) };
}

test("a command is typed one character at a time", (t) => {
  const { sent, elapse, typist } = typistOnMockTimers(t);
  typist.type("ls 😀");
  assert.deepEqual(sent, []);
  elapse(3000);
  assert.deepEqual(sent, ["l", "s", " ", "😀"]);
});

test("other input completes the command first", (t) => {
  const { sent, elapse, typist } = typistOnMockTimers(t);
  typist.type("acme deploy -f config.yaml");
  elapse(200);
  const typed = sent.length;
  assert.ok(typed > 0 && typed < 26);
  typist.send("\r");
  assert.equal(sent.length, typed + 2);
  assert.equal(sent.join(""), "acme deploy -f config.yaml\r");
  elapse(3000);
  assert.equal(sent.length, typed + 2);
});

test("a second command completes the first before it is typed", (t) => {
  const { sent, elapse, typist } = typistOnMockTimers(t);
  typist.type("first");
  typist.type("second");
  assert.deepEqual(sent, ["first"]);
  elapse(3000);
  assert.equal(sent.join(""), "firstsecond");
});

test("an empty command sends nothing", (t) => {
  const { sent, elapse, typist } = typistOnMockTimers(t);
  typist.type("");
  elapse(3000);
  typist.send("x");
  assert.deepEqual(sent, ["x"]);
});

/**
 * Returns a module wired to a stand-in for Chrome's debugging socket, not yet
 * open: `sent` lists the messages the module sent, `chrome(message)` delivers
 * one from Chrome, `answer(method, result)` replies to the module's latest
 * `method`, and `seen` records the module's callbacks.
 */
function audienceBrowserOnFakeSocket() {
  const sent = [];
  const seen = { frames: [], addresses: [], gone: 0 };
  const socket = { send: (text) => sent.push(JSON.parse(text)) };
  const browser = createAudienceBrowser(socket, {
    onFrame: (data, page) => seen.frames.push([data, page]),
    onAddress: (url) => seen.addresses.push(url),
    onGone: () => seen.gone++,
  });
  const chrome = (message) => socket.onmessage({ data: JSON.stringify(message) });
  const answer = (method, result) => chrome({ id: sent.findLast((m) => m.method === method).id, result });
  return { sent, seen, socket, browser, chrome, answer };
}

// Opens the socket and answers the module's two attach requests.
function attach(t) {
  t.socket.onopen();
  t.answer("Target.getTargets", { targetInfos: [{ type: "service_worker", targetId: "W" }, { type: "page", targetId: "P", url: "about:blank" }] });
  t.answer("Target.attachToTarget", { sessionId: "S" });
}

const methods = (sent) => sent.map((m) => m.method);

test("the module attaches to the page and starts the picture", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  assert.deepEqual(methods(t.sent), [
    "Target.getTargets", "Target.attachToTarget", "Page.enable", "Page.startScreencast",
    "Page.addScriptToEvaluateOnNewDocument", "Runtime.evaluate", "Target.setDiscoverTargets",
  ]);
  assert.deepEqual(t.sent[1].params, { targetId: "P", flatten: true });
  assert.deepEqual(t.sent[3].params, { format: "jpeg", quality: 80 });
  assert.ok(t.sent.slice(2, 4).every((m) => m.sessionId === "S"));
});

test("a page that is not on the web is reported without an address", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Page.frameNavigated", sessionId: "S", params: { frame: { id: "F", url: "data:text/html,<title>noslides</title>" } } });
  assert.deepEqual(t.seen.addresses, ["", ""]);
});

test("a page that could not be reached is reported with the address that was tried", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Page.frameNavigated", sessionId: "S", params: { frame: { id: "F", url: "chrome-error://chromewebdata/", unreachableUrl: "http://127.0.0.1:9/dashboard" } } });
  assert.equal(t.seen.addresses.at(-1), "http://127.0.0.1:9/dashboard");
});

test("an address change without a page load is reported", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Page.navigatedWithinDocument", sessionId: "S", params: { frameId: "P", url: "https://a.example/app#/dashboard", navigationType: "historyApi" } });
  assert.equal(t.seen.addresses.at(-1), "https://a.example/app#/dashboard");
});

test("an address change without a page load in an embedded frame is ignored", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  const before = t.seen.addresses.length;
  t.chrome({ method: "Page.navigatedWithinDocument", sessionId: "S", params: { frameId: "G", url: "https://ad.example/#x", navigationType: "fragment" } });
  assert.equal(t.seen.addresses.length, before);
});

test("the fragment of a loaded page is part of its address", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Page.frameNavigated", sessionId: "S", params: { frame: { id: "P", url: "https://a.example/", urlFragment: "#top" } } });
  assert.equal(t.seen.addresses.at(-1), "https://a.example/#top");
});

test("the module attaches to the audience page, not to a window Chrome opened by itself", () => {
  const t = audienceBrowserOnFakeSocket();
  t.socket.onopen();
  t.answer("Target.getTargets", { targetInfos: [{ type: "page", targetId: "N", url: "chrome://newtab/" }, { type: "page", targetId: "P", url: "https://a.example/" }] });
  assert.deepEqual(t.sent.at(-1).params, { targetId: "P", flatten: true });
});

test("every other page in the audience browser is closed", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  assert.deepEqual(t.sent.at(-1), { id: t.sent.at(-1).id, method: "Target.setDiscoverTargets", params: { discover: true } });
  const from = t.sent.length;
  t.chrome({ method: "Target.targetCreated", params: { targetInfo: { type: "page", targetId: "P", url: "about:blank" } } });
  t.chrome({ method: "Target.targetCreated", params: { targetInfo: { type: "service_worker", targetId: "W" } } });
  t.chrome({ method: "Target.targetCreated", params: { targetInfo: { type: "page", targetId: "N", url: "chrome://newtab/" } } });
  const messages = t.sent.slice(from);
  assert.deepEqual(methods(messages), ["Target.closeTarget"]);
  assert.deepEqual(messages[0].params, { targetId: "N" });
  assert.equal(messages[0].sessionId, undefined);
});

test("the pointer script is put into the current page and every later one", () => {
  const t = audienceBrowserOnFakeSocket();
  t.browser.back();
  attach(t);
  const added = t.sent.find((m) => m.method === "Page.addScriptToEvaluateOnNewDocument");
  assert.deepEqual(added.params, { source: POINTER_SCRIPT });
  assert.equal(added.sessionId, "S");
  // The pointer goes into the open page before the calls held back for it.
  const evaluations = t.sent.filter((m) => m.method === "Runtime.evaluate");
  assert.deepEqual(evaluations.map((m) => m.params.expression), [POINTER_SCRIPT, "history.back()"]);
  assert.ok(evaluations.every((m) => m.sessionId === "S"));
});

test("every frame is reported with the page size and acknowledged", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Page.screencastFrame", sessionId: "S", params: { data: "JPEG", sessionId: 7, metadata: { deviceWidth: 1280, deviceHeight: 768 } } });
  assert.deepEqual(t.seen.frames, [["JPEG", { width: 1280, height: 768 }]]);
  assert.deepEqual(t.sent.at(-1).params, { sessionId: 7 });
  assert.equal(t.sent.at(-1).method, "Page.screencastFrameAck");
});

test("the address follows the top frame only", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Page.frameNavigated", sessionId: "S", params: { frame: { id: "F", url: "https://a.example/" } } });
  t.chrome({ method: "Page.frameNavigated", sessionId: "S", params: { frame: { id: "G", parentId: "F", url: "https://ad.example/" } } });
  assert.deepEqual(t.seen.addresses, ["", "https://a.example/"]);
});

test("navigation and input become protocol messages on the page's session", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  const from = t.sent.length;
  t.browser.open("https://a.example/");
  t.browser.back();
  t.browser.reload();
  t.browser.mouse({ type: "mousePressed", x: 200, y: 100, button: "left", clickCount: 1 });
  t.browser.key({ type: "keyDown", key: "a", text: "a" });
  const messages = t.sent.slice(from);
  assert.deepEqual(methods(messages), [
    "Page.navigate", "Runtime.evaluate", "Page.reload", "Input.dispatchMouseEvent", "Runtime.evaluate", "Input.dispatchKeyEvent",
  ]);
  assert.deepEqual(messages[0].params, { url: "https://a.example/" });
  assert.deepEqual(messages[1].params, { expression: "history.back()" });
  assert.deepEqual(messages[3].params, { type: "mousePressed", x: 200, y: 100, button: "left", clickCount: 1 });
  assert.ok(messages.every((m) => m.sessionId === "S"));
});

// Sends `params` through `mouse` on an attached module and returns the
// messages that call sent.
function mouseMessages(params) {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  const from = t.sent.length;
  t.browser.mouse(params);
  return t.sent.slice(from);
}

test("every mouse event also places the pointer at its point", () => {
  for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
    const params = { type, x: 300, y: 200, button: "left", clickCount: 1 };
    const [input, pointer, ...rest] = mouseMessages(params);
    assert.equal(input.method, "Input.dispatchMouseEvent", type);
    assert.deepEqual(input.params, params);
    assert.equal(pointer.method, "Runtime.evaluate", type);
    assert.equal(pointer.sessionId, "S");
    assert.match(pointer.params.expression, /\b300\b.*\b200\b/);
    assert.deepEqual(rest, []);
  }
});

test("only the two coordinates vary in the pointer's expression", () => {
  const expression = (params) => mouseMessages(params)[1].params.expression;
  const a = expression({ type: "mouseMoved", x: 300, y: 200 });
  const b = expression({ type: "mouseMoved", x: 7, y: 9, button: "right", clickCount: 2, modifiers: 8 });
  assert.equal(a.replace("300", "X").replace("200", "Y"), b.replace("7", "X").replace("9", "Y"));
  assert.equal(a, "void (window.__noslidesPointer?.(300, 200, false, false))");
});

// The pointer expressions sent by `calls(browser)` on an attached module.
function pointerExpressions(calls) {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  const from = t.sent.length;
  calls(t.browser);
  return t.sent.slice(from).filter((m) => m.method === "Runtime.evaluate").map((m) => m.params.expression);
}

test("a highlighted pointer is placed as highlighted until that is turned off", () => {
  const expressions = pointerExpressions((browser) => {
    browser.highlightPointer("on");
    browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
    browser.highlightPointer("off");
    browser.mouse({ type: "mouseMoved", x: 301, y: 200 });
  });
  assert.deepEqual(expressions, [
    "void (window.__noslidesPointer?.(300, 200, true, false))",
    "void (window.__noslidesPointer?.(300, 200, false, false))",
    "void (window.__noslidesPointer?.(301, 200, false, false))",
  ]);
});

test("highlighting shows at once at the pointer's last point", () => {
  const expressions = pointerExpressions((browser) => {
    browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
    browser.highlightPointer("on");
  });
  assert.equal(expressions.at(-1), "void (window.__noslidesPointer?.(300, 200, true, false))");
  assert.equal(expressions.length, 2);
});

test("the pointer is placed as pressed from a button press to its release", () => {
  const expressions = pointerExpressions((browser) => {
    browser.mouse({ type: "mouseMoved", x: 1, y: 2 });
    browser.mouse({ type: "mousePressed", x: 1, y: 2, button: "left", clickCount: 1 });
    browser.mouse({ type: "mouseMoved", x: 3, y: 2 });
    browser.mouse({ type: "mouseReleased", x: 3, y: 2, button: "left", clickCount: 1 });
    browser.mouse({ type: "mouseMoved", x: 4, y: 2 });
  });
  assert.deepEqual(expressions.map((e) => e.endsWith(", true))")), [false, true, true, false, false]);
});

// Whether each pointer placement sent by `calls(browser, elapse)` was
// highlighted. `elapse(ms)` lets time pass on mock timers.
function highlightsOverTime(t, calls) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const elapse = (ms) => {
    for (let passed = 0; passed < ms; passed += 10) t.mock.timers.tick(10);
  };
  return pointerExpressions((browser) => calls(browser, elapse)).map((e) => e.includes(", true, "));
}

test("in auto mode the glow shows with a mouse event and goes after one second of stillness", (t) => {
  const moved = (browser) => browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
  assert.deepEqual(highlightsOverTime(t, (browser, elapse) => {
    browser.highlightPointer("auto");
    moved(browser);
    elapse(990);
  }), [true]);
  t.mock.timers.reset();
  assert.deepEqual(highlightsOverTime(t, (browser, elapse) => {
    browser.highlightPointer("auto");
    moved(browser);
    elapse(1000);
    elapse(5000);
  }), [true, false]);
});

test("in auto mode every mouse event starts the second again", (t) => {
  assert.deepEqual(highlightsOverTime(t, (browser, elapse) => {
    browser.highlightPointer("auto");
    browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
    elapse(600);
    browser.mouse({ type: "mousePressed", x: 300, y: 200, button: "left", clickCount: 1 });
    elapse(600);
    browser.mouse({ type: "mouseReleased", x: 300, y: 200, button: "left", clickCount: 1 });
    elapse(990);
  }), [true, true, true]);
});

test("auto mode chosen over a still pointer shows no glow, over a moving one it does", (t) => {
  assert.deepEqual(highlightsOverTime(t, (browser, elapse) => {
    browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
    elapse(2000);
    browser.highlightPointer("auto");
  }), [false, false]);
  t.mock.timers.reset();
  assert.deepEqual(highlightsOverTime(t, (browser, elapse) => {
    browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
    elapse(500);
    browser.highlightPointer("auto");
    elapse(500);
  }), [false, true, false]);
});

test("in on mode the glow stays over a still pointer", (t) => {
  assert.deepEqual(highlightsOverTime(t, (browser, elapse) => {
    browser.highlightPointer("on");
    browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
    elapse(5000);
  }), [true]);
});

test("highlighting a pointer that was never placed sends nothing yet", () => {
  assert.deepEqual(pointerExpressions((browser) => browser.highlightPointer("on")), []);
});

test("only the modes on and auto highlight the pointer", () => {
  for (const on of ["true); alert(1", 1, {}, "yes", true]) {
    const expressions = pointerExpressions((browser) => {
      browser.highlightPointer(on);
      browser.mouse({ type: "mouseMoved", x: 300, y: 200 });
    });
    assert.deepEqual(expressions, ["void (window.__noslidesPointer?.(300, 200, false, false))"], String(on));
  }
});

test("a mouse event without a finite number for its point places no pointer", () => {
  for (const x of [NaN, Infinity, "1); alert(1", "300", "", null, true, [], Symbol("x"), undefined]) {
    assert.deepEqual(methods(mouseMessages({ type: "mouseMoved", x, y: 200 })), ["Input.dispatchMouseEvent"], String(x));
  }
});

test("a URL opened before the page is attached opens once it is", () => {
  const t = audienceBrowserOnFakeSocket();
  t.browser.open("https://a.example/");
  assert.deepEqual(t.sent, []);
  attach(t);
  assert.deepEqual(t.sent.at(-1).params, { url: "https://a.example/" });
});

test("raising resolves when Chrome has answered", async () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  let raised = false;
  const done = t.browser.raise().then(() => { raised = true; });
  await Promise.resolve();
  assert.equal(raised, false);
  t.answer("Page.bringToFront", {});
  await done;
  assert.equal(raised, true);
});

test("a closed audience browser is reported once and then ignored", async () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.socket.onclose();
  assert.equal(t.seen.gone, 1);
  const from = t.sent.length;
  t.browser.open("https://a.example/");
  t.browser.mouse({ type: "mouseMoved", x: 1, y: 1 });
  await t.browser.raise();
  assert.equal(t.sent.length, from);
});

test("a closed page is reported once and then ignored", async () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  const raised = t.browser.raise();
  t.chrome({ method: "Target.detachedFromTarget", params: { sessionId: "S", targetId: "P" } });
  await raised;
  assert.equal(t.seen.gone, 1);
  const from = t.sent.length;
  t.browser.open("https://a.example/");
  await t.browser.raise();
  assert.equal(t.sent.length, from);
  t.socket.onclose();
  assert.equal(t.seen.gone, 1);
});

test("another session's detach leaves the page alone", () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Target.detachedFromTarget", params: { sessionId: "OTHER", targetId: "Q" } });
  assert.equal(t.seen.gone, 0);
});

test("a crashed page is reported as gone", async () => {
  const t = audienceBrowserOnFakeSocket();
  attach(t);
  t.chrome({ method: "Inspector.targetCrashed", sessionId: "S", params: {} });
  assert.equal(t.seen.gone, 1);
  const from = t.sent.length;
  await t.browser.raise();
  assert.equal(t.sent.length, from);
});

test("a browser without a page to attach to is reported as gone", async () => {
  const t = audienceBrowserOnFakeSocket();
  t.socket.onopen();
  const raised = t.browser.raise();
  t.answer("Target.getTargets", { targetInfos: [{ type: "service_worker", targetId: "W" }] });
  await raised;
  assert.equal(t.seen.gone, 1);
  assert.deepEqual(methods(t.sent), ["Target.getTargets"]);
});

test("a failed attachment is reported as gone", async () => {
  for (const reply of ["Target.getTargets", "Target.attachToTarget"]) {
    const t = audienceBrowserOnFakeSocket();
    t.socket.onopen();
    const raised = t.browser.raise();
    if (reply === "Target.attachToTarget") {
      t.answer("Target.getTargets", { targetInfos: [{ type: "page", targetId: "P", url: "about:blank" }] });
    }
    t.chrome({ id: t.sent.at(-1).id, error: { code: -32602, message: "No target with given id found" } });
    await raised;
    assert.equal(t.seen.gone, 1, reply);
    assert.equal(t.sent.at(-1).method, reply);
  }
});

test("a call made before attachment resolves when the socket closes first", async () => {
  const t = audienceBrowserOnFakeSocket();
  t.socket.onopen();
  const raised = t.browser.raise();
  t.browser.open("https://a.example/");
  t.socket.onclose();
  await raised;
  assert.equal(t.seen.gone, 1);
  assert.deepEqual(methods(t.sent), ["Target.getTargets"]);
});

test("a step with a URL is marked as a browser step when there is an audience browser", () => {
  assert.equal(stepMark({ url: "http://a.example/", cmd: "" }, true), "browser");
});

test("a step with a URL and a command gets the browser mark only", () => {
  assert.equal(stepMark({ url: "http://a.example/", cmd: "ls" }, true), "browser");
});

test("a step with a URL is marked as not working without an audience browser", () => {
  assert.equal(stepMark({ url: "http://a.example/", cmd: "" }, false), "no-browser");
  assert.equal(stepMark({ url: "http://a.example/", cmd: "ls" }, false), "no-browser");
});

test("a step without a URL has no mark", () => {
  for (const hasAudienceBrowser of [true, false]) {
    assert.equal(stepMark({ url: "", cmd: "ls" }, hasAudienceBrowser), "");
    assert.equal(stepMark({ url: "", cmd: "" }, hasAudienceBrowser), "");
  }
});
