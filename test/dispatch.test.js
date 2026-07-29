import assert from "node:assert/strict";
import test from "node:test";
import {
  createDispatchController,
  isDispatchPending,
} from "../src/lib/dispatch.js";

function memoryStorage(initial = null) {
  let value = initial;
  const writes = [];
  return {
    async get() {
      return value;
    },
    async set(next) {
      value = structuredClone(next);
      writes.push(value);
    },
    value() {
      return value;
    },
    writes,
  };
}

const request = {
  agentNpub: "npub1agent",
  agentPubkey: "a".repeat(64),
  nsec: "nsec1test",
  repositoryUrl: "https://github.com/example/site",
  siteName: "www.example.com",
  userInstruction: "Improve contrast",
};

test("dispatches once after a three-second service-worker settle window", async () => {
  const storage = memoryStorage();
  const calls = [];
  let clock = 10_000;
  let uuid = 0;
  const controller = createDispatchController({
    storage,
    createChannel: async (input) => {
      calls.push(["create", input.channelId, input.createdAt]);
    },
    notifyAgent: async (input) => {
      calls.push(["notify", input.channelId, input.createdAt]);
      return {
        channelId: input.channelId,
        channelName: input.channelName,
        messageEventId: "message-id",
      };
    },
    now: () => clock,
    randomUUID: () => `uuid-${++uuid}`,
    wait: async (milliseconds) => {
      calls.push(["wait", milliseconds]);
      clock += milliseconds;
    },
  });

  const started = await controller.start(request);
  assert.equal(started.status, "creating");
  assert.equal(started.channelId, "uuid-1");
  assert.equal(started.id, "uuid-2");

  const completed = await controller.whenIdle();
  assert.deepEqual(calls, [
    ["create", "uuid-1", 10],
    ["wait", 3_000],
    ["notify", "uuid-1", 13],
  ]);
  assert.equal(completed.status, "success");
  assert.equal(completed.result.messageEventId, "message-id");
  assert.deepEqual(
    storage.writes.map(({ status }) => status),
    ["creating", "connecting", "notifying", "success"],
  );
});

test("resumes a persisted connecting job without creating another channel", async () => {
  const storage = memoryStorage({
    channelCreatedAt: 10,
    channelId: "channel-1",
    channelName: "build-example-com",
    id: "dispatch-1",
    notifyAt: 13_000,
    request,
    startedAt: 10_000,
    status: "connecting",
  });
  const calls = [];
  let clock = 12_250;
  const controller = createDispatchController({
    storage,
    createChannel: async () => calls.push(["create"]),
    notifyAgent: async (input) => {
      calls.push(["notify", input.createdAt]);
      return { messageEventId: "message-id" };
    },
    now: () => clock,
    wait: async (milliseconds) => {
      calls.push(["wait", milliseconds]);
      clock += milliseconds;
    },
  });

  await controller.resume();
  const completed = await controller.whenIdle();

  assert.deepEqual(calls, [
    ["wait", 750],
    ["notify", 13],
  ]);
  assert.equal(completed.status, "success");
});

test("persists a terminal error and does not automatically retry", async () => {
  const storage = memoryStorage();
  let clock = 10_000;
  let notifications = 0;
  const controller = createDispatchController({
    storage,
    createChannel: async () => {},
    notifyAgent: async () => {
      notifications += 1;
      throw new Error("relay unavailable");
    },
    now: () => clock,
    randomUUID: () => crypto.randomUUID(),
    wait: async (milliseconds) => {
      clock += milliseconds;
    },
  });

  await controller.start(request);
  const completed = await controller.whenIdle();
  await controller.resume();

  assert.equal(completed.status, "error");
  assert.equal(completed.error, "relay unavailable");
  assert.equal(notifications, 1);
  assert.equal(isDispatchPending(completed), false);
});

test("stops a pending dispatch when session state is cleared", async () => {
  const storage = memoryStorage();
  let releaseWait;
  const waitStarted = new Promise((resolve) => {
    releaseWait = resolve;
  });
  let continueWait;
  const waitUntilReleased = new Promise((resolve) => {
    continueWait = resolve;
  });
  let notifications = 0;
  const controller = createDispatchController({
    storage,
    createChannel: async () => {},
    notifyAgent: async () => {
      notifications += 1;
    },
    randomUUID: () => crypto.randomUUID(),
    wait: async () => {
      releaseWait();
      await waitUntilReleased;
    },
  });

  await controller.start(request);
  await waitStarted;
  await storage.set(null);
  continueWait();
  const completed = await controller.whenIdle();

  assert.equal(completed, null);
  assert.equal(storage.value(), null);
  assert.equal(notifications, 0);
});
