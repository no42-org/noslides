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

/** Returns the page's function `name`, whose source ends where `nextCode` begins. */
function pageFunction(name, nextCode) {
  const start = page.indexOf(`function ${name}(`);
  const end = page.indexOf(nextCode, start);
  assert.ok(start >= 0 && end > start, `${name} not found in index.html`);
  return new Function(`${page.slice(start, end)}; return ${name};`)();
}

const parseDemoMarkdown = pageFunction("parseDemoMarkdown", "function applyMarkdownText(");
const ttydSocketUrl = pageFunction("ttydSocketUrl", "document.fonts.load(");

const example = read("examples/demo.md");

test("parses the example script", () => {
  const { title, steps } = parseDemoMarkdown(example);

  assert.equal(title, "noslides sample demo");
  assert.equal(steps.length, 4);
  assert.deepEqual(steps[0], {
    topic: "01. Blank Slate",
    title: "Show empty directory",
    cmd: "ls -la",
    pause: "PAUSE 1.5s, calm smile",
    notes: "No slides today. We're starting with an empty directory and building this live.",
  });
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
