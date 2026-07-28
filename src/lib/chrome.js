function sendScanMessage(tabId, chromeApi) {
  return new Promise((resolve, reject) => {
    chromeApi.tabs.sendMessage(
      tabId,
      { type: "BUZZ_THIS_SCAN" },
      (response) => {
        const error = chromeApi.runtime.lastError;
        if (error) return reject(new Error(error.message));
        resolve(response);
      },
    );
  });
}

function injectContentScript(tabId, chromeApi) {
  return new Promise((resolve, reject) => {
    chromeApi.scripting.executeScript(
      { files: ["content.js"], target: { tabId } },
      () => {
        const error = chromeApi.runtime.lastError;
        if (error) return reject(new Error(error.message));
        resolve();
      },
    );
  });
}

export async function scanTab(tabId, chromeApi = chrome) {
  try {
    return await sendScanMessage(tabId, chromeApi);
  } catch {
    try {
      await injectContentScript(tabId, chromeApi);
      return await sendScanMessage(tabId, chromeApi);
    } catch {
      throw new Error(
        "Buzz This cannot scan this browser page. Open a website and try again.",
      );
    }
  }
}
