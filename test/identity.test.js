import assert from "node:assert/strict";
import test from "node:test";
import { getPublicKey, nip19 } from "nostr-tools";
import {
  decodeNpub,
  decodeNsec,
  validateLogin,
} from "../src/lib/identity.js";

const userSecret = Uint8Array.from({ length: 32 }, (_, index) => index + 1);
const agentSecret = Uint8Array.from({ length: 32 }, (_, index) => index + 33);

test("validates an nsec and agent npub", () => {
  const nsec = nip19.nsecEncode(userSecret);
  const agentPubkey = getPublicKey(agentSecret);
  const agentNpub = nip19.npubEncode(agentPubkey);

  assert.deepEqual(decodeNsec(` ${nsec} `), userSecret);
  assert.deepEqual(decodeNpub(agentNpub), {
    hex: agentPubkey,
    npub: agentNpub,
  });
  assert.deepEqual(validateLogin(nsec, agentNpub), {
    agentNpub,
    agentPubkey,
    nsec,
    userPubkey: getPublicKey(userSecret),
  });
});

test("rejects the wrong bech32 identity types", () => {
  const userNpub = nip19.npubEncode(getPublicKey(userSecret));
  const nsec = nip19.nsecEncode(userSecret);

  assert.throws(() => decodeNsec(userNpub), /valid nsec/);
  assert.throws(() => decodeNpub(nsec), /valid agent npub/);
});

