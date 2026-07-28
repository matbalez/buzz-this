import assert from "node:assert/strict";
import test from "node:test";
import { scanTab } from "../src/lib/chrome.js";

function chromeApiWithMissingReceiver() {
  let listenerReady = false;
  const calls = [];

  const api = {
    calls,
    runtime: { lastError: null },
    scripting: {
      executeScript(options, callback) {
        calls.push(["executeScript", options]);
        listenerReady = true;
        callback();
      },
    },
    tabs: {
      sendMessage(tabId, message, callback) {
        calls.push(["sendMessage", tabId, message]);
        if (!listenerReady) {
          api.runtime.lastError = { message: "Receiving end does not exist." };
          callback();
          api.runtime.lastError = null;
          return;
        }
        callback({ candidates: [], hostname: "example.com", title: "Example" });
      },
    },
  };

  return api;
}

test("injects the content script when an existing tab has no receiver", async () => {
  const api = chromeApiWithMissingReceiver();

  assert.deepEqual(await scanTab(42, api), {
    candidates: [],
    hostname: "example.com",
    title: "Example",
  });
  assert.deepEqual(api.calls, [
    ["sendMessage", 42, { type: "BUZZ_THIS_SCAN" }],
    [
      "executeScript",
      { files: ["content.js"], target: { tabId: 42 } },
    ],
    ["sendMessage", 42, { type: "BUZZ_THIS_SCAN" }],
  ]);
});

test("does not inject when the content script is already listening", async () => {
  const api = chromeApiWithMissingReceiver();
  await new Promise((resolve) => {
    api.scripting.executeScript(
      { files: ["content.js"], target: { tabId: 7 } },
      resolve,
    );
  });
  api.calls.length = 0;

  await scanTab(7, api);

  assert.deepEqual(api.calls, [
    ["sendMessage", 7, { type: "BUZZ_THIS_SCAN" }],
  ]);
});
