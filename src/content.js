import { scanDocument } from "./lib/scanner.js";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "BUZZ_THIS_SCAN") return false;

  sendResponse({
    candidates: scanDocument(document),
    hostname: location.hostname,
    title: document.title,
  });
  return false;
});

