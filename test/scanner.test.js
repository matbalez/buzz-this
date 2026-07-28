import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import {
  normalizeGitHubRepoUrl,
  scanDocument,
} from "../src/lib/scanner.js";

test("normalizes repository subpaths and rejects non-repository GitHub links", () => {
  assert.equal(
    normalizeGitHubRepoUrl("https://github.com/block/buzz/issues/123?x=1"),
    "https://github.com/block/buzz",
  );
  assert.equal(
    normalizeGitHubRepoUrl("https://github.com/block/buzz.git"),
    "https://github.com/block/buzz",
  );
  assert.equal(normalizeGitHubRepoUrl("https://github.com/block"), null);
  assert.equal(normalizeGitHubRepoUrl("https://github.com/topics/nostr"), null);
  assert.equal(normalizeGitHubRepoUrl("https://gitlab.com/block/buzz"), null);
});

test("ranks links with explicit open-source language above incidental links", () => {
  const { document } = parseHTML(`
    <html>
      <body>
        <a href="https://github.com/example/docs/issues/1">Report docs issue</a>
        <footer>
          Proudly open source.
          <a href="https://github.com/example/site">Find us on GitHub</a>
        </footer>
      </body>
    </html>
  `);

  const candidates = scanDocument(document);
  assert.equal(candidates[0].repositoryUrl, "https://github.com/example/site");
  assert.equal(candidates[1].repositoryUrl, "https://github.com/example/docs");
  assert.ok(candidates[0].score > candidates[1].score);
});

test("honors repository link metadata", () => {
  const { document } = parseHTML(`
    <html>
      <head>
        <link rel="repository" href="https://github.com/example/product">
      </head>
      <body></body>
    </html>
  `);

  assert.deepEqual(scanDocument(document), [
    {
      context: "Repository metadata",
      label: "Repository",
      repositoryUrl: "https://github.com/example/product",
      score: 12,
    },
  ]);
});

