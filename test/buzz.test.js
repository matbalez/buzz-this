import assert from "node:assert/strict";
import test from "node:test";
import {
  getPublicKey,
  nip19,
  verifyEvent,
} from "nostr-tools";
import {
  AGENT_SETTLE_MS,
  CHANNEL_TTL_SECONDS,
  RELAY_HTTP_URL,
  authenticateRelay,
  buildChannelName,
  buildInstruction,
  launchBuild,
} from "../src/lib/buzz.js";

const userSecret = Uint8Array.from({ length: 32 }, (_, index) => index + 1);
const agentSecret = Uint8Array.from({ length: 32 }, (_, index) => index + 33);

function tagValue(event, name) {
  return event.tags.find((tag) => tag[0] === name)?.[1];
}

test("builds stable channel names and instructions", () => {
  assert.equal(buildChannelName("www.Example.com"), "build-example-com");
  assert.equal(buildChannelName("!!!"), "build-website");
  assert.equal(
    buildInstruction(
      "https://github.com/example/site",
      "Improve contrast",
      "npub1agent",
    ),
    "Please fork and clone the repo at: https://github.com/example/site. I would like to make the following change: Improve contrast. When you are done please open a pull request against the public repo.\n\nnostr:npub1agent",
  );
});

test("authenticates the user against the relay before storing a session", async () => {
  const userPubkey = getPublicKey(userSecret);
  const requests = [];
  const profile = {
    content: JSON.stringify({ display_name: "User" }),
    kind: 0,
    pubkey: userPubkey,
  };
  const result = await authenticateRelay(
    {
      nsec: nip19.nsecEncode(userSecret),
      userPubkey,
    },
    async (url, init) => {
      requests.push({ init, url });
      return {
        json: async () => [profile],
        ok: true,
        status: 200,
      };
    },
  );

  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, `${RELAY_HTTP_URL}/query`);
  assert.deepEqual(JSON.parse(requests[0].init.body), [
    { authors: [userPubkey], kinds: [0], limit: 1 },
  ]);
  assert.deepEqual(result, profile);
});

test("creates, staffs, and briefs a six-hour public build channel", async () => {
  const agentPubkey = getPublicKey(agentSecret);
  const agentNpub = nip19.npubEncode(agentPubkey);
  const requests = [];
  const settleCalls = [];
  const fetchImpl = async (url, init) => {
    requests.push({ init, url });
    return {
      json: async () => ({
        accepted: true,
        event_id: JSON.parse(init.body).id,
        message: "",
      }),
      ok: true,
      status: 200,
    };
  };

  const result = await launchBuild({
    agentNpub,
    agentPubkey,
    fetchImpl,
    nsec: nip19.nsecEncode(userSecret),
    repositoryUrl: "https://github.com/example/site",
    settle: async (milliseconds) => settleCalls.push(milliseconds),
    siteName: "www.example.com",
    userInstruction: "Improve the homepage contrast",
  });

  assert.equal(result.channelName, "build-example-com");
  assert.equal(requests.length, 3);
  assert.deepEqual(settleCalls, [AGENT_SETTLE_MS]);

  const [created, added, message] = requests.map(({ init }) =>
    JSON.parse(init.body),
  );
  assert.ok(requests.every(({ url }) => url === `${RELAY_HTTP_URL}/events`));
  assert.ok([created, added, message].every(verifyEvent));
  assert.ok(
    [created, added, message].every(
      (event) => event.pubkey === getPublicKey(userSecret),
    ),
  );

  assert.equal(created.kind, 9007);
  assert.equal(tagValue(created, "h"), result.channelId);
  assert.equal(tagValue(created, "name"), "build-example-com");
  assert.equal(tagValue(created, "visibility"), "open");
  assert.equal(tagValue(created, "channel_type"), "stream");
  assert.equal(tagValue(created, "ttl"), String(CHANNEL_TTL_SECONDS));

  assert.equal(added.kind, 9000);
  assert.equal(tagValue(added, "h"), result.channelId);
  assert.equal(tagValue(added, "p"), agentPubkey);
  assert.equal(tagValue(added, "role"), "bot");

  assert.equal(message.kind, 9);
  assert.equal(tagValue(message, "h"), result.channelId);
  assert.equal(tagValue(message, "p"), agentPubkey);
  assert.match(message.content, /Improve the homepage contrast/);
  assert.match(message.content, new RegExp(`nostr:${agentNpub}$`));

  for (const request of requests) {
    const authJson = Buffer.from(
      request.init.headers.Authorization.replace(/^Nostr /, ""),
      "base64",
    ).toString("utf8");
    const authEvent = JSON.parse(authJson);
    assert.ok(verifyEvent(authEvent));
    assert.equal(authEvent.kind, 27235);
    assert.equal(tagValue(authEvent, "u"), `${RELAY_HTTP_URL}/events`);
    assert.equal(tagValue(authEvent, "method"), "POST");

    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(request.init.body),
    );
    assert.equal(
      tagValue(authEvent, "payload"),
      Buffer.from(digest).toString("hex"),
    );
  }
});

test("does not create a channel for an empty instruction", async () => {
  let calls = 0;
  await assert.rejects(
    launchBuild({
      agentNpub: nip19.npubEncode(getPublicKey(agentSecret)),
      agentPubkey: getPublicKey(agentSecret),
      fetchImpl: async () => {
        calls += 1;
      },
      nsec: nip19.nsecEncode(userSecret),
      repositoryUrl: "https://github.com/example/site",
      settle: async () => {},
      siteName: "example.com",
      userInstruction: " ",
    }),
    /Describe the change/,
  );
  assert.equal(calls, 0);
});

test("reports the recoverable channel when agent notification fails", async () => {
  let calls = 0;
  await assert.rejects(
    launchBuild({
      agentNpub: nip19.npubEncode(getPublicKey(agentSecret)),
      agentPubkey: getPublicKey(agentSecret),
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return {
            json: async () => ({ accepted: true }),
            ok: true,
            status: 200,
          };
        }
        return {
          json: async () => ({ message: "agent policy blocked the add" }),
          ok: false,
          status: 403,
        };
      },
      nsec: nip19.nsecEncode(userSecret),
      repositoryUrl: "https://github.com/example/site",
      settle: async () => {},
      siteName: "example.com",
      userInstruction: "Improve contrast",
    }),
    /build-example-com \([0-9a-f-]{36}\) was created.*agent policy blocked/s,
  );
  assert.equal(calls, 2);
});
