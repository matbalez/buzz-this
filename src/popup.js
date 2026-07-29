import { authenticateRelay } from "./lib/buzz.js";
import { scanTab } from "./lib/chrome.js";
import {
  DISPATCH_STORAGE_KEY,
  isDispatchPending,
} from "./lib/dispatch.js";
import { findFirstPublicRepository } from "./lib/github.js";
import { validateLogin } from "./lib/identity.js";

const views = [
  "login-view",
  "scanner-view",
  "request-view",
  "empty-view",
  "dispatch-view",
  "success-view",
];

let session = null;
let page = null;
let repository = null;

function byId(id) {
  return document.getElementById(id);
}

function showView(id) {
  for (const view of views) byId(view).hidden = view !== id;
  byId("session-footer").hidden = !session;
  clearError();
}

function clearError() {
  byId("error").hidden = true;
  byId("error").textContent = "";
}

function showError(error) {
  byId("error").textContent =
    error instanceof Error ? error.message : String(error);
  byId("error").hidden = false;
}

function sessionGet(key) {
  return new Promise((resolve) => chrome.storage.session.get(key, resolve));
}

function sessionSet(value) {
  return new Promise((resolve) => chrome.storage.session.set(value, resolve));
}

function sessionRemove(key) {
  return new Promise((resolve) => chrome.storage.session.remove(key, resolve));
}

function runtimeSend(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) return reject(new Error(error.message));
      if (response?.error) return reject(new Error(response.error));
      resolve(response);
    });
  });
}

function activeTab() {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const error = chrome.runtime.lastError;
      if (error) return reject(new Error(error.message));
      if (!tabs[0]?.id) return reject(new Error("No active browser tab."));
      resolve(tabs[0]);
    });
  });
}

async function scan() {
  showView("scanner-view");
  try {
    const tab = await activeTab();
    page = await scanTab(tab.id);
    repository = await findFirstPublicRepository(page.candidates ?? []);

    if (!repository) {
      showView("empty-view");
      return;
    }

    byId("repo-link").href = repository.repositoryUrl;
    byId("repo-name").textContent = repository.fullName;
    byId("repo-description").textContent =
      repository.description || "Public GitHub repository";
    showView("request-view");
    byId("instruction").focus();
  } catch (error) {
    showView("empty-view");
    showError(error);
  }
}

function renderDispatch(dispatch) {
  if (!dispatch) return false;

  if (isDispatchPending(dispatch)) {
    const copy = {
      connecting: [
        "Connecting your agent…",
        "Giving the new channel three seconds to reach your agent.",
      ],
      creating: [
        "Creating build channel…",
        "Opening a public six-hour workspace for this change.",
      ],
      notifying: [
        "Dispatching assignment…",
        "Publishing your request under your Buzz identity.",
      ],
    }[dispatch.status];
    byId("dispatch-title").textContent = copy[0];
    byId("dispatch-copy").textContent = copy[1];
    byId("dispatch-spinner").hidden = false;
    byId("dispatch-reset").hidden = true;
    byId("dispatch-channel-id").hidden = !dispatch.channelId;
    byId("dispatch-channel-id").textContent = dispatch.channelId;
    showView("dispatch-view");
    return true;
  }

  if (dispatch.status === "success") {
    byId("success-copy").textContent =
      `${dispatch.channelName} is live for six hours. Your request was sent once.`;
    byId("channel-id").textContent = dispatch.channelId;
    showView("success-view");
    return true;
  }

  if (dispatch.status === "error") {
    byId("dispatch-title").textContent = "Dispatch failed";
    byId("dispatch-copy").textContent =
      "The build request could not be completed. Use the channel ID below when reporting the error.";
    byId("dispatch-spinner").hidden = true;
    byId("dispatch-reset").hidden = false;
    byId("dispatch-channel-id").hidden = !dispatch.channelId;
    byId("dispatch-channel-id").textContent = dispatch.channelId || "";
    showView("dispatch-view");
    showError(dispatch.error);
    return true;
  }

  return false;
}

byId("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Connecting…";
  clearError();
  try {
    session = validateLogin(byId("nsec").value, byId("agent-npub").value);
    await authenticateRelay(session);
    await sessionSet({ buzzThisSession: session });
    await scan();
  } catch (error) {
    session = null;
    showError(error);
  } finally {
    button.disabled = false;
    button.textContent = "Connect & scan this tab";
  }
});

byId("request-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("launch-button");
  button.disabled = true;
  button.textContent = "Creating build channel…";
  clearError();

  try {
    await runtimeSend({
      request: {
        ...session,
        repositoryUrl: repository.repositoryUrl,
        siteName: page.hostname || page.title || repository.fullName,
        userInstruction: byId("instruction").value,
      },
      type: "BUZZ_THIS_LAUNCH",
    });
    const dispatchStored = await sessionGet(DISPATCH_STORAGE_KEY);
    renderDispatch(dispatchStored[DISPATCH_STORAGE_KEY]);
  } catch (error) {
    showError(error);
  } finally {
    button.disabled = false;
    button.textContent = "Buzz my agent";
  }
});

async function resetAndScan() {
  await sessionRemove(DISPATCH_STORAGE_KEY);
  await scan();
}

byId("scan-again").addEventListener("click", resetAndScan);
byId("dispatch-reset").addEventListener("click", resetAndScan);
byId("new-build").addEventListener("click", resetAndScan);
byId("logout").addEventListener("click", async () => {
  await Promise.all([
    sessionRemove("buzzThisSession"),
    sessionRemove(DISPATCH_STORAGE_KEY),
  ]);
  session = null;
  page = null;
  repository = null;
  byId("login-form").reset();
  showView("login-view");
});

async function initialize() {
  const stored = await sessionGet("buzzThisSession");
  if (stored.buzzThisSession) {
    try {
      session = validateLogin(
        stored.buzzThisSession.nsec,
        stored.buzzThisSession.agentNpub,
      );
      const dispatchStored = await sessionGet(DISPATCH_STORAGE_KEY);
      if (!renderDispatch(dispatchStored[DISPATCH_STORAGE_KEY])) {
        await scan();
      }
    } catch {
      await sessionRemove("buzzThisSession");
      showView("login-view");
    }
  } else {
    showView("login-view");
  }
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "session" || !changes[DISPATCH_STORAGE_KEY]) return;
  renderDispatch(changes[DISPATCH_STORAGE_KEY].newValue);
});

initialize().catch(showError);
