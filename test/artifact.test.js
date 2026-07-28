import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseHTML } from "linkedom";

const projectRoot = new URL("../", import.meta.url);

test("builds a self-contained Manifest V3 extension artifact", async () => {
  const manifest = JSON.parse(
    await readFile(new URL("dist/manifest.json", projectRoot), "utf8"),
  );
  const popupHtml = await readFile(
    new URL("dist/popup.html", projectRoot),
    "utf8",
  );
  const { document } = parseHTML(popupHtml);

  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.sort(), [
    "activeTab",
    "scripting",
    "storage",
  ]);
  assert.ok(
    manifest.host_permissions.includes("https://api.github.com/*"),
  );
  assert.ok(
    manifest.host_permissions.includes(
      "https://flint.communities.buzz.xyz/*",
    ),
  );
  assert.equal(document.querySelectorAll("script").length, 1);
  assert.equal(document.querySelector("script").getAttribute("src"), "popup.js");
  assert.equal(document.querySelectorAll("script:not([src])").length, 0);

  await Promise.all(
    ["content.js", "popup.css", "popup.js"].map((name) =>
      readFile(new URL(`dist/${name}`, projectRoot)),
    ),
  );
});

test("keeps the credential input out of persistent autocomplete", async () => {
  const popupHtml = await readFile(
    new URL("src/popup.html", projectRoot),
    "utf8",
  );
  const { document } = parseHTML(popupHtml);
  const nsec = document.querySelector("#nsec");

  assert.equal(nsec.getAttribute("type"), "password");
  assert.equal(nsec.getAttribute("autocomplete"), "off");
});
