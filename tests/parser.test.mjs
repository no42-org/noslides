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
const parserSource = page.slice(
  page.indexOf("function parseDemoMarkdown("),
  page.indexOf("function applyMarkdownText("),
);
const parseDemoMarkdown = new Function(`${parserSource}; return parseDemoMarkdown;`)();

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
  assert.deepEqual(
    parseDemoMarkdown(example.replaceAll("\n", "\r\n")),
    parseDemoMarkdown(example),
  );
});

test("fills in missing speaker notes", () => {
  const [step] = parseDemoMarkdown("## Deploy\n\n```bash\nmake deploy\n```\n").steps;

  assert.equal(step.cmd, "make deploy");
  assert.equal(step.notes, "(No speaker notes for this step)");
});

test("returns no steps without a step heading", () => {
  assert.equal(parseDemoMarkdown("# Title\n\nSome text\n").steps.length, 0);
});
