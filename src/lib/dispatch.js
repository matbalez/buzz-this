import {
  AGENT_SETTLE_MS,
  buildChannelName,
  createBuildChannel,
  notifyBuildAgent,
  validateBuildInstruction,
} from "./buzz.js";

export const DISPATCH_STORAGE_KEY = "buzzThisDispatch";

const PENDING_STATUSES = new Set(["creating", "connecting", "notifying"]);

export function isDispatchPending(dispatch) {
  return PENDING_STATUSES.has(dispatch?.status);
}

export function createDispatchController({
  storage,
  createChannel = createBuildChannel,
  notifyAgent = notifyBuildAgent,
  now = Date.now,
  randomUUID = () => crypto.randomUUID(),
  wait = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
}) {
  let activeRun = null;

  async function save(dispatch) {
    await storage.set(dispatch);
    return dispatch;
  }

  async function isCurrent(dispatch) {
    return (await storage.get())?.id === dispatch.id;
  }

  async function execute(initialDispatch) {
    let dispatch = initialDispatch;
    try {
      if (dispatch.status === "creating") {
        await createChannel({
          ...dispatch.request,
          channelId: dispatch.channelId,
          channelName: dispatch.channelName,
          createdAt: dispatch.channelCreatedAt,
        });
        if (!(await isCurrent(dispatch))) return null;
        dispatch = await save({
          ...dispatch,
          notifyAt: now() + AGENT_SETTLE_MS,
          status: "connecting",
        });
      }

      if (dispatch.status === "connecting") {
        await wait(Math.max(0, dispatch.notifyAt - now()));
        if (!(await isCurrent(dispatch))) return null;
        dispatch = await save({
          ...dispatch,
          messageCreatedAt: Math.floor(now() / 1_000),
          status: "notifying",
        });
      }

      if (dispatch.status === "notifying") {
        if (!(await isCurrent(dispatch))) return null;
        const result = await notifyAgent({
          ...dispatch.request,
          channelId: dispatch.channelId,
          channelName: dispatch.channelName,
          createdAt: dispatch.messageCreatedAt,
        });
        if (!(await isCurrent(dispatch))) return null;
        dispatch = await save({
          ...dispatch,
          completedAt: now(),
          result,
          status: "success",
        });
      }
    } catch (error) {
      if (!(await isCurrent(dispatch))) return null;
      dispatch = await save({
        ...dispatch,
        completedAt: now(),
        error: error instanceof Error ? error.message : String(error),
        status: "error",
      });
    }
    return dispatch;
  }

  function run(dispatch) {
    if (!activeRun) {
      activeRun = execute(dispatch).finally(() => {
        activeRun = null;
      });
    }
    return activeRun;
  }

  async function start(request) {
    validateBuildInstruction(request.userInstruction);
    if (activeRun) await activeRun;
    const existing = await storage.get();
    if (isDispatchPending(existing)) return existing;

    const dispatch = await save({
      channelCreatedAt: Math.floor(now() / 1_000),
      channelId: randomUUID(),
      channelName: buildChannelName(request.siteName),
      id: randomUUID(),
      request,
      startedAt: now(),
      status: "creating",
    });
    void run(dispatch);
    return dispatch;
  }

  async function resume() {
    const dispatch = await storage.get();
    if (isDispatchPending(dispatch)) void run(dispatch);
    return dispatch;
  }

  async function whenIdle() {
    return activeRun ? activeRun : storage.get();
  }

  return { resume, start, whenIdle };
}
