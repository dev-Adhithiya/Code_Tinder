import { describe, expect, it } from "vitest";
import { isMarkdownDocument, previewDocument } from "./preview";

describe("preview README/markdown rendering", () => {
  it("detects README and markdown files while ignoring diffs", () => {
    expect(isMarkdownDocument("# Hello", "README.md")).toBe(true);
    expect(isMarkdownDocument("# Guide", "docs/GUIDE.markdown")).toBe(true);
    expect(isMarkdownDocument("Intro", "README")).toBe(true);
    expect(isMarkdownDocument("Intro", "notes.txt", "markdown")).toBe(true);
    expect(
      isMarkdownDocument(
        "diff --git a/README.md b/README.md\n@@ -1 +1 @@\n-# Old\n+# New",
        "README.md",
      ),
    ).toBe(false);
    expect(isMarkdownDocument("# Hello", "README.md", "diff")).toBe(false);
    expect(isMarkdownDocument("export const x = 1;", "index.ts", "tsx")).toBe(false);
  });

  it("renders headings, lists, tasks, code blocks, tables, and safe links", () => {
    const md = [
      "# Code Tinder",
      "",
      "A **fast** tool with `inline` code and [docs](https://example.com).",
      "",
      "- [x] Render README",
      "- [ ] Celebrate",
      "",
      "```ts",
      "const ok = true;",
      "```",
      "",
      "| Feature | Status |",
      "| :--- | ---: |",
      "| Markdown | Done |",
      "",
      "> Quoted note",
      "",
      "[bad](javascript:alert(1))",
    ].join("\n");

    const html = previewDocument(md, "README.md");
    expect(html).not.toBeNull();
    expect(html).toContain('<article class="readme">');
    expect(html).toContain("<h1>Code Tinder</h1>");
    expect(html).toContain("<strong>fast</strong>");
    expect(html).toContain("<code>inline</code>");
    expect(html).toContain('<a href="https://example.com" target="_blank" rel="noreferrer">docs</a>');
    expect(html).toContain('type="checkbox" disabled checked');
    expect(html).toContain('<div class="code-lang">ts</div>');
    expect(html).toContain("const ok = true;");
    expect(html).toContain("<table>");
    expect(html).toContain("<blockquote>");
    expect(html).not.toContain("javascript:");
  });

  it("escapes raw HTML in markdown to prevent script injection", () => {
    const html = previewDocument("# Title\n\n<script>alert('xss')</script>", "README.md");
    expect(html).not.toBeNull();
    expect(html).not.toContain("<script>alert('xss')</script>");
    expect(html).toContain("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;");
  });
});

describe("preview New Project UI rendering", () => {
  it("renders React/TSX components with trailing exports and preserves JSX string literals", () => {
    const code = `
      import React from "react";
      export function HabitTracker() {
        const count = 3;
        return (
          <main className="p-6">
            <h1>{"Habit Tracker"}</h1>
            <button onClick={() => setCount(count + 1)}>Add habit</button>
          </main>
        );
      }
      export default HabitTracker;
    `;
    const html = previewDocument(code, "HabitTracker.tsx", "tsx");
    expect(html).not.toBeNull();
    expect(html).toContain("<h1>Habit Tracker</h1>");
    expect(html).toContain('<main class="p-6">');
    expect(html).toContain("<button>Add habit</button>");
    expect(html).not.toContain("onClick=");
  });

  it("renders implicit arrow function JSX returns", () => {
    const code = `const Card = () => (\n  <section><h2>Dashboard</h2><p>Overview</p></section>\n);\nexport default Card;`;
    const html = previewDocument(code, "Card.tsx", "tsx");
    expect(html).not.toBeNull();
    expect(html).toContain("<h2>Dashboard</h2>");
  });

  it("renders Vue SFC templates", () => {
    const code = `<script setup>\nconst title = "Todo";\n</script>\n<template><main><h1>Todo App</h1></main></template>`;
    const html = previewDocument(code, "App.vue", "tsx");
    expect(html).not.toBeNull();
    expect(html).toContain("<h1>Todo App</h1>");
  });

  it("does not corrupt plain JavaScript objects or ternaries in HTML scripts", () => {
    const code = `<!doctype html><html><body><script>const cfg = { label: "ok", mode: true ? "a" : "b" };</script></body></html>`;
    const html = previewDocument(code, "index.html", "html");
    expect(html).not.toBeNull();
    expect(html).toContain('{ label: "ok", mode: true ? "a" : "b" }');
  });

  it("extracts embedded HTML documents from Python/Flask single-file samples", () => {
    const code = `from flask import Flask\napp = Flask(__name__)\nINDEX_HTML = """\n<!doctype html><html><body><h1>Todo with Tags</h1></body></html>\n"""\n`;
    const html = previewDocument(code, "app_single.py", "tsx");
    expect(html).not.toBeNull();
    expect(html).toContain("<h1>Todo with Tags</h1>");
    expect(html).not.toContain("from flask");
  });
});
