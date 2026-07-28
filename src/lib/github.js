export function parseGitHubRepository(repositoryUrl) {
  const url = new URL(repositoryUrl);
  const [owner, repo] = url.pathname.split("/").filter(Boolean);
  if (url.hostname !== "github.com" || !owner || !repo) {
    throw new Error("Invalid GitHub repository URL.");
  }
  return { owner, repo };
}

export async function verifyPublicRepository(repositoryUrl, fetchImpl = fetch) {
  const { owner, repo } = parseGitHubRepository(repositoryUrl);
  const response = await fetchImpl(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );

  if (response.status === 404) return null;
  if (!response.ok) {
    if (response.status === 403) {
      throw new Error(
        "GitHub rate-limited repository checks. Please try again later.",
      );
    }
    throw new Error(`GitHub repository check failed (${response.status}).`);
  }

  const repository = await response.json();
  if (
    repository.private === true ||
    repository.disabled === true ||
    repository.archived === true
  ) {
    return null;
  }

  return {
    archived: repository.archived === true,
    defaultBranch: repository.default_branch,
    description: repository.description,
    fullName: repository.full_name,
    homepage: repository.homepage,
    repositoryUrl: repository.html_url,
  };
}

export async function findFirstPublicRepository(
  candidates,
  fetchImpl = fetch,
) {
  for (const candidate of candidates.slice(0, 8)) {
    const repository = await verifyPublicRepository(
      candidate.repositoryUrl,
      fetchImpl,
    );
    if (repository) return repository;
  }
  return null;
}
