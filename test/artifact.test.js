import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseHTML } from "linkedom";

const projectRoot = new URL("../", import.meta.url);

function pngSize(buffer) {
  assert.equal(buffer.subarray(1, 4).toString("ascii"), "PNG");
  return {
    height: buffer.readUInt32BE(20),
    width: buffer.readUInt32BE(16),
  };
}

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
  assert.ok(manifest.description.length <= 132);
  assert.equal(manifest.background.service_worker, "service-worker.js");
  assert.equal(manifest.content_scripts, undefined);
  assert.deepEqual(manifest.icons, {
    16: "icons/icon-16.png",
    32: "icons/icon-32.png",
    48: "icons/icon-48.png",
    128: "icons/icon-128.png",
  });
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
    [
      "content.js",
      "icons/icon-16.png",
      "icons/icon-32.png",
      "icons/icon-48.png",
      "icons/icon-128.png",
      "popup.css",
      "popup.js",
      "service-worker.js",
    ].map((name) =>
      readFile(new URL(`dist/${name}`, projectRoot)),
    ),
  );

  await assert.rejects(
    readFile(new URL("dist/popup.js.map", projectRoot)),
    /ENOENT/,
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
  const disclosure =
    document.querySelector("#login-view .security-note").textContent;
  assert.match(
    disclosure,
    /Chrome session storage/,
  );
  assert.match(disclosure, /inspect this tab’s links and\s+nearby text locally/);
  assert.match(disclosure, /ask GitHub to verify/);
  assert.match(disclosure, /public six-hour Buzz channel/);
  assert.equal(
    document.querySelector('#login-form button[type="submit"]').textContent,
    "Connect & scan this tab",
  );
  assert.match(
    document.querySelector(".data-note").textContent,
    /public six-hour Buzz channel/,
  );
  assert.match(
    document.querySelector('a[href*="PRIVACY.md"]').href,
    /github\.com\/matbalez\/buzz-this/,
  );
});

test("provides exact Chrome Web Store graphic dimensions", async () => {
  const assets = [
    ["buzz-this-store-icon-128.png", 128, 128],
    ["buzz-this-screenshot-request-1280x800.png", 1280, 800],
    ["buzz-this-screenshot-success-1280x800.png", 1280, 800],
    ["buzz-this-small-promo-440x280.png", 440, 280],
    ["buzz-this-marquee-promo-1400x560.png", 1400, 560],
  ];

  for (const [name, width, height] of assets) {
    const buffer = await readFile(
      new URL(`store-assets/${name}`, projectRoot),
    );
    assert.deepEqual(pngSize(buffer), { height, width });
  }
});
