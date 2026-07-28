import assert from "node:assert/strict";
import test from "node:test";
import {
  findFirstPublicRepository,
  parseGitHubRepository,
  verifyPublicRepository,
} from "../src/lib/github.js";

function response(status, body = {}) {
  return {
    json: async () => body,
    ok: status >= 200 && status < 300,
    status,
  };
}

test("parses GitHub repository coordinates", () => {
  assert.deepEqual(
    parseGitHubRepository("https://github.com/block/buzz"),
    { owner: "block", repo: "buzz" },
  );
});

test("returns verified public repository metadata", async () => {
  const repository = await verifyPublicRepository(
    "https://github.com/block/buzz",
    async () =>
      response(200, {
        archived: false,
        default_branch: "main",
        description: "Buzz",
        disabled: false,
        full_name: "block/buzz",
        homepage: "https://buzz.example",
        html_url: "https://github.com/block/buzz",
        private: false,
      }),
  );

  assert.deepEqual(repository, {
    archived: false,
    defaultBranch: "main",
    description: "Buzz",
    fullName: "block/buzz",
    homepage: "https://buzz.example",
    repositoryUrl: "https://github.com/block/buzz",
  });
});

test("skips missing candidates and selects the first public repository", async () => {
  const requested = [];
  const repository = await findFirstPublicRepository(
    [
      { repositoryUrl: "https://github.com/example/missing" },
      { repositoryUrl: "https://github.com/example/site" },
    ],
    async (url) => {
      requested.push(url);
      if (url.endsWith("/missing")) return response(404);
      return response(200, {
        full_name: "example/site",
        html_url: "https://github.com/example/site",
        private: false,
      });
    },
  );

  assert.equal(repository.fullName, "example/site");
  assert.equal(requested.length, 2);
});

test("skips archived candidates and selects an active repository", async () => {
  const repository = await findFirstPublicRepository(
    [
      { repositoryUrl: "https://github.com/example/archived" },
      { repositoryUrl: "https://github.com/example/active" },
    ],
    async (url) =>
      response(200, {
        archived: url.endsWith("/archived"),
        full_name: url.endsWith("/archived")
          ? "example/archived"
          : "example/active",
        html_url: url,
        private: false,
      }),
  );

  assert.equal(repository.fullName, "example/active");
});

test("reports GitHub rate limiting", async () => {
  await assert.rejects(
    verifyPublicRepository(
      "https://github.com/block/buzz",
      async () => response(403),
    ),
    /rate-limited/,
  );
});
