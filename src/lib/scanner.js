const OPEN_SOURCE_TERMS =
  /\b(open[\s-]?source|source code|view source|foss|oss|fork us|find us on github)\b/i;
const GITHUB_LABEL =
  /^(?:github(?:\s+(?:repo|repository|source))?|(?:find|view|visit)\s+(?:us\s+)?on\s+github)$/i;

const NON_REPO_ROOTS = new Set([
  "about",
  "apps",
  "collections",
  "customer-stories",
  "enterprise",
  "events",
  "explore",
  "features",
  "login",
  "marketplace",
  "new",
  "notifications",
  "orgs",
  "pricing",
  "pulls",
  "search",
  "security",
  "settings",
  "signup",
  "site",
  "sponsors",
  "topics",
  "trending",
]);

export function normalizeGitHubRepoUrl(value) {
  try {
    const url = new URL(value);

    if (url.hostname.toLowerCase() !== "github.com") {
      return null;
    }

    const parts = url.pathname
      .split("/")
      .filter(Boolean)
      .map((part) => decodeURIComponent(part));

    if (
      parts.length < 2 ||
      NON_REPO_ROOTS.has(parts[0].toLowerCase()) ||
      parts[0].startsWith(".")
    ) {
      return null;
    }

    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");
    if (!owner || !repo || repo.startsWith(".")) {
      return null;
    }

    return `https://github.com/${owner}/${repo}`;
  } catch {
    return null;
  }
}

function scoreLink(anchor, repositoryUrl) {
  const text = anchor.textContent?.trim() ?? "";
  const aria = anchor.getAttribute("aria-label") ?? "";
  const title = anchor.getAttribute("title") ?? "";
  const parent = anchor.parentElement;
  const context =
    parent && !["BODY", "HTML"].includes(parent.tagName)
      ? parent.textContent?.trim().slice(0, 240) ?? ""
      : "";
  const ownSite = new URL(repositoryUrl).pathname.toLowerCase();
  const label = text || aria || title || repositoryUrl;
  const explicitSourceSignal =
    OPEN_SOURCE_TERMS.test(text) ||
    OPEN_SOURCE_TERMS.test(aria) ||
    OPEN_SOURCE_TERMS.test(title) ||
    OPEN_SOURCE_TERMS.test(context) ||
    GITHUB_LABEL.test(text) ||
    GITHUB_LABEL.test(aria) ||
    GITHUB_LABEL.test(title);
  let score = 1;

  if (OPEN_SOURCE_TERMS.test(text)) score += 8;
  if (OPEN_SOURCE_TERMS.test(aria) || OPEN_SOURCE_TERMS.test(title)) score += 6;
  if (OPEN_SOURCE_TERMS.test(context)) score += 4;
  if (GITHUB_LABEL.test(text + aria + title)) score += 2;
  if (/\/(issues|pulls|discussions|releases)(?:\/|$)/i.test(anchor.href)) {
    score -= 2;
  }
  if (/github\.com\/[^/]+\/[^/]+\/?$/i.test(anchor.href)) score += 1;
  if (ownSite.includes("github")) score -= 1;

  return { context, explicitSourceSignal, label, score };
}

export function scanDocument(document) {
  const byRepository = new Map();

  for (const anchor of document.querySelectorAll("a[href]")) {
    const repositoryUrl = normalizeGitHubRepoUrl(anchor.href);
    if (!repositoryUrl) continue;

    const { explicitSourceSignal, ...scored } = scoreLink(
      anchor,
      repositoryUrl,
    );
    if (!explicitSourceSignal) continue;
    const current = byRepository.get(repositoryUrl);
    if (!current || scored.score > current.score) {
      byRepository.set(repositoryUrl, {
        ...scored,
        repositoryUrl,
      });
    }
  }

  for (const link of document.querySelectorAll('link[rel~="repository"][href]')) {
    const repositoryUrl = normalizeGitHubRepoUrl(link.href);
    if (!repositoryUrl) continue;
    const current = byRepository.get(repositoryUrl);
    if (!current || current.score < 12) {
      byRepository.set(repositoryUrl, {
        context: "Repository metadata",
        label: "Repository",
        repositoryUrl,
        score: 12,
      });
    }
  }

  return [...byRepository.values()].sort(
    (left, right) =>
      right.score - left.score ||
      left.repositoryUrl.localeCompare(right.repositoryUrl),
  );
}
