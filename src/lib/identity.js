import { getPublicKey, nip19 } from "nostr-tools";

export function decodeNsec(value) {
  const trimmed = value.trim();
  const decoded = nip19.decode(trimmed);

  if (decoded.type !== "nsec" || !(decoded.data instanceof Uint8Array)) {
    throw new Error("Enter a valid nsec.");
  }

  return decoded.data;
}

export function decodeNpub(value) {
  const trimmed = value.trim();
  const decoded = nip19.decode(trimmed);

  if (decoded.type !== "npub" || typeof decoded.data !== "string") {
    throw new Error("Enter a valid agent npub.");
  }

  return { hex: decoded.data.toLowerCase(), npub: trimmed.toLowerCase() };
}

export function validateLogin(nsec, agentNpub) {
  const secretKey = decodeNsec(nsec);
  const agent = decodeNpub(agentNpub);

  return {
    agentNpub: agent.npub,
    agentPubkey: agent.hex,
    nsec: nsec.trim(),
    userPubkey: getPublicKey(secretKey),
  };
}

