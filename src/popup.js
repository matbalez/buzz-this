import { authenticateRelay, launchBuild } from "./lib/buzz.js";
import { findFirstPublicRepository } from "./lib/github.js";
import { validateLogin } from "./lib/identity.js";

const views = [
  "login-view",
  "scanner-view",
  "request-view",
  "empty-view",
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

function scanTab(tabId) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, { type: "BUZZ_THIS_SCAN" }, (response) => {
      const error = chrome.runtime.lastError;
      if (error) {
        return reject(
          new Error(
            "Buzz This cannot scan this browser page. Open a website and try again.",
          ),
        );
      }
      resolve(response);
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
    button.textContent = "Connect";
  }
});

byId("request-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("launch-button");
  button.disabled = true;
  button.textContent = "Creating build channel…";
  clearError();

  try {
    const result = await launchBuild({
      ...session,
      repositoryUrl: repository.repositoryUrl,
      siteName: page.hostname || page.title || repository.fullName,
      userInstruction: byId("instruction").value,
    });
    byId("success-copy").textContent =
      `${result.channelName} is live for six hours. Your agent has the assignment.`;
    byId("channel-id").textContent = result.channelId;
    showView("success-view");
  } catch (error) {
    showError(error);
  } finally {
    button.disabled = false;
    button.textContent = "Buzz my agent";
  }
});

byId("scan-again").addEventListener("click", scan);
byId("logout").addEventListener("click", async () => {
  await sessionRemove("buzzThisSession");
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
      await scan();
    } catch {
      await sessionRemove("buzzThisSession");
      showView("login-view");
    }
  } else {
    showView("login-view");
  }
}

initialize().catch(showError);
