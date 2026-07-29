import { finalizeEvent, nip19 } from "nostr-tools";
import { decodeNsec } from "./identity.js";

export const RELAY_HTTP_URL = "https://flint.communities.buzz.xyz";
export const RELAY_WS_URL = "wss://flint.communities.buzz.xyz";
export const CHANNEL_TTL_SECONDS = 6 * 60 * 60;
export const AGENT_SETTLE_MS = 3_000;

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return bytesToHex(new Uint8Array(digest));
}

function toAuthorizationHeader(event) {
  const json = JSON.stringify(event);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `Nostr ${btoa(binary)}`;
}

export function signEvent({ content = "", createdAt, kind, tags }, secretKey) {
  return finalizeEvent(
    {
      content,
      created_at: createdAt ?? Math.floor(Date.now() / 1000),
      kind,
      tags,
    },
    secretKey,
  );
}

export async function buildNip98Header(url, body, secretKey) {
  const event = signEvent(
    {
      kind: 27235,
      tags: [
        ["u", url],
        ["method", "POST"],
        ["payload", await sha256Hex(body)],
        ["nonce", crypto.randomUUID()],
      ],
    },
    secretKey,
  );
  return toAuthorizationHeader(event);
}

async function relayPost(path, value, secretKey, fetchImpl) {
  const url = `${RELAY_HTTP_URL}${path}`;
  const body = JSON.stringify(value);
  const response = await fetchImpl(url, {
    body,
    headers: {
      Authorization: await buildNip98Header(url, body, secretKey),
      "Content-Type": "application/json",
    },
    method: "POST",
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      result.error || result.message || `Relay error ${response.status}.`,
    );
    error.status = response.status;
    throw error;
  }
  return result;
}

async function queryEvents(filter, secretKey, fetchImpl) {
  const result = await relayPost(
    "/query",
    [filter],
    secretKey,
    fetchImpl,
  );
  if (!Array.isArray(result)) {
    throw new Error("The relay returned an invalid query response.");
  }
  return result;
}

export async function authenticateRelay(
  { nsec, userPubkey },
  fetchImpl = fetch,
) {
  const secretKey = decodeNsec(nsec);
  const result = await relayPost(
    "/query",
    [{ authors: [userPubkey], kinds: [0], limit: 1 }],
    secretKey,
    fetchImpl,
  );
  if (!Array.isArray(result)) {
    throw new Error("The relay returned an invalid login response.");
  }
  return result[0] ?? null;
}

export async function submitEvent(event, secretKey, fetchImpl = fetch) {
  const result = await relayPost("/events", event, secretKey, fetchImpl);
  if (result.accepted !== true) {
    throw new Error(result.message || "The relay rejected the event.");
  }
  return result;
}

async function ensureEvent(event, secretKey, fetchImpl) {
  try {
    return await submitEvent(event, secretKey, fetchImpl);
  } catch (error) {
    if (error?.status && error.status < 500) throw error;
    try {
      const existing = await queryEvents(
        { ids: [event.id], limit: 1 },
        secretKey,
        fetchImpl,
      );
      if (existing.some(({ id }) => id === event.id)) {
        return { accepted: true, event_id: event.id, message: "already stored" };
      }
    } catch {
      // Preserve the original publication error when confirmation also fails.
    }
    throw error;
  }
}

export function buildChannelName(siteName) {
  const slug = siteName
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `build-${slug || "website"}`;
}

export function buildInstruction(repositoryUrl, userInstruction, agentNpub) {
  return [
    `Please fork and clone the repo at: ${repositoryUrl}. I would like to make the following change: ${userInstruction}. When you are done please open a pull request against the public repo.`,
    "",
    `nostr:${agentNpub}`,
  ].join("\n");
}

export function validateBuildInstruction(userInstruction) {
  const instruction = userInstruction.trim();
  if (!instruction) throw new Error("Describe the change you want.");
  if (instruction.length > 8_000) {
    throw new Error("Keep the change request under 8,000 characters.");
  }
  return instruction;
}

export async function createBuildChannel({
  agentPubkey,
  channelId = crypto.randomUUID(),
  channelName,
  createdAt = Math.floor(Date.now() / 1000),
  nsec,
  siteName,
  fetchImpl = fetch,
}) {
  const secretKey = decodeNsec(nsec);
  const resolvedChannelName = channelName || buildChannelName(siteName);

  const createEvent = signEvent(
    {
      createdAt,
      kind: 9007,
      tags: [
        ["h", channelId],
        ["name", resolvedChannelName],
        ["visibility", "open"],
        ["channel_type", "stream"],
        ["about", `One-shot improvement for ${siteName}`],
        ["ttl", String(CHANNEL_TTL_SECONDS)],
      ],
    },
    secretKey,
  );
  await ensureEvent(createEvent, secretKey, fetchImpl);

  try {
    const addAgentEvent = signEvent(
      {
        createdAt,
        kind: 9000,
        tags: [
          ["h", channelId],
          ["p", agentPubkey],
          ["role", "bot"],
        ],
      },
      secretKey,
    );
    await ensureEvent(addAgentEvent, secretKey, fetchImpl);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${resolvedChannelName} (${channelId}) was created, but the agent could not be added: ${detail}`,
    );
  }

  return { channelId, channelName: resolvedChannelName };
}

export async function notifyBuildAgent({
  agentNpub,
  agentPubkey,
  channelId,
  channelName,
  createdAt = Math.floor(Date.now() / 1000),
  nsec,
  repositoryUrl,
  userInstruction,
  fetchImpl = fetch,
}) {
  const instruction = validateBuildInstruction(userInstruction);
  const secretKey = decodeNsec(nsec);
  const messageEvent = signEvent(
    {
      content: buildInstruction(repositoryUrl, instruction, agentNpub),
      createdAt,
      kind: 9,
      tags: [
        ["h", channelId],
        ["p", agentPubkey],
      ],
    },
    secretKey,
  );
  try {
    await ensureEvent(messageEvent, secretKey, fetchImpl);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${channelName} (${channelId}) was created, but the agent could not be notified: ${detail}`,
    );
  }

  return {
    channelId,
    channelName,
    messageEventId: messageEvent.id,
    userNpub: nip19.npubEncode(messageEvent.pubkey),
  };
}

export async function launchBuild({
  agentNpub,
  agentPubkey,
  channelId = crypto.randomUUID(),
  channelName,
  createdAt = Math.floor(Date.now() / 1000),
  messageCreatedAt,
  nsec,
  repositoryUrl,
  siteName,
  userInstruction,
  fetchImpl = fetch,
  settle = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  settleMs = AGENT_SETTLE_MS,
}) {
  validateBuildInstruction(userInstruction);
  const channel = await createBuildChannel({
    agentPubkey,
    channelId,
    channelName,
    createdAt,
    fetchImpl,
    nsec,
    siteName,
  });
  await settle(settleMs);
  return notifyBuildAgent({
    agentNpub,
    agentPubkey,
    channelId: channel.channelId,
    channelName: channel.channelName,
    createdAt: messageCreatedAt,
    fetchImpl,
    nsec,
    repositoryUrl,
    userInstruction,
  });
}
