import { afterEach, expect, it, vi } from "vitest";
import { api, confirmAction } from "../lib/ipc";
import { developmentAntigravityAccounts } from "../lib/mock";
import { useHub } from "./hub";

const [first, second] = developmentAntigravityAccounts;
const initial = useHub.getState();

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useHub.setState(initial, true);
});

it("locks all switch buttons and shows the backend result without waiting for the dashboard", async () => {
  let finish!: (account: typeof second) => void;
  const switchCommand = vi.spyOn(api, "switchAntigravityAccount").mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  useHub.setState({ antigravityAccounts: [first, second], refresh: vi.fn().mockResolvedValue(undefined) });
  const command = useHub.getState().switchAntigravityAccount;
  const pending = command(second.id);
  expect(useHub.getState().switchingId).toBe(second.id);
  expect(await command(first.id)).toBe(false);
  expect(switchCommand).toHaveBeenCalledTimes(1);
  finish({ ...second, isCurrent: true });
  expect(await pending).toBe(true);
  expect(useHub.getState().antigravityAccounts.map((a) => a.isCurrent)).toEqual([false, true]);
  expect(useHub.getState().switchingId).toBeNull();
  expect(useHub.getState().accountNotice).toEqual({ email: second.email });
});

it("keeps the previous account and the error message on a refused write", async () => {
  const error = "operation failed: Credential write failed: Windows Credential Manager is full.";
  vi.spyOn(api, "switchAntigravityAccount").mockRejectedValue(error);
  useHub.setState({ antigravityAccounts: [first, second] });
  expect(await useHub.getState().switchAntigravityAccount(second.id)).toBe(false);
  expect(useHub.getState().switchingId).toBeNull();
  expect(useHub.getState().antigravityAccounts[0].isCurrent).toBe(true);
  expect(useHub.getState().accountNotice).toEqual({ error });
});

it("a late dashboard response cannot undo a completed switch", async () => {
  vi.stubGlobal("window", {});
  let reply!: (accounts: typeof developmentAntigravityAccounts) => void;
  vi.spyOn(api, "antigravityAccounts").mockReturnValue(new Promise((resolve) => { reply = resolve; }));
  vi.spyOn(api, "switchAntigravityAccount").mockResolvedValue({ ...second, isCurrent: true });
  useHub.setState({ antigravityAccounts: [first, second], refresh: vi.fn().mockResolvedValue(undefined) });
  const pending = useHub.getState().load();
  await useHub.getState().switchAntigravityAccount(second.id);
  reply([first, second]);
  await pending;
  expect(useHub.getState().error).toBeNull();
  expect(useHub.getState().antigravityAccounts[1].isCurrent).toBe(true);
});

it("accepts only positive desktop dialog replies", async () => {
  const invoke = vi.fn().mockResolvedValueOnce("Cancel").mockResolvedValueOnce("Ok").mockRejectedValueOnce("denied");
  const alert = vi.fn();
  vi.stubGlobal("window", { __TAURI_INTERNALS__: { invoke }, alert });
  expect(await confirmAction("remove?")).toBe(false);
  expect(invoke).toHaveBeenCalledWith("plugin:dialog|message", expect.objectContaining({ buttons: "OkCancel" }), undefined);
  expect(await confirmAction("remove?")).toBe(true);
  expect(await confirmAction("remove?")).toBe(false);
  expect(alert).toHaveBeenCalledWith("denied");
});
