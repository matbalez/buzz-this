import {
  DISPATCH_STORAGE_KEY,
  createDispatchController,
} from "./lib/dispatch.js";

const storage = {
  async get() {
    const stored = await chrome.storage.session.get(DISPATCH_STORAGE_KEY);
    return stored[DISPATCH_STORAGE_KEY] ?? null;
  },
  async set(dispatch) {
    await chrome.storage.session.set({ [DISPATCH_STORAGE_KEY]: dispatch });
  },
};

const dispatchController = createDispatchController({ storage });

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "BUZZ_THIS_LAUNCH") return false;

  dispatchController.start(message.request).then(
    (dispatch) => sendResponse({ dispatch }),
    (error) => {
      sendResponse({
        error: error instanceof Error ? error.message : String(error),
      });
    },
  );
  return true;
});

dispatchController.resume().catch((error) => {
  console.error("Buzz This could not resume dispatch state.", error);
});
