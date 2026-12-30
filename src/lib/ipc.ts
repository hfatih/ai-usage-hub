import { invoke } from "@tauri-apps/api/core";
import { version } from "../../package.json";
import { confirm, open } from "@tauri-apps/plugin-dialog";
import type { AccountSummary, ActivityEvent, AntigravityAccount, AntigravityLiveSession, AppSettings, CliConfigStatus, DashboardSnapshot, ProxyModel, ProxyStatus, SecurityStatus, UsageHistoryPoint, UsageTrend } from "../types";
import { developmentAccounts, developmentAntigravityAccounts, developmentSecurity, developmentSettings, developmentSnapshot, developmentUsageHistory } from "./mock";
import { isMac } from "./platform";

const inTauri = () => "__TAURI_INTERNALS__" in window;

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!inTauri()) throw new Error("Desktop backend is not available in browser preview.");
  return invoke<T>(command, args);
}

// The desktop dialog is asynchronous. Never treat its Promise as consent.
export async function confirmAction(message: string): Promise<boolean> {
  try {
    return inTauri() ? await confirm(message, { title: "AI Usage Hub", kind: "warning" }) : window.confirm(message);
  } catch (error) {
    window.alert(String(error));
    return false;
  }
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  available: boolean;
  releaseUrl: string;
  canInstall: boolean;
}

let previewPool = developmentAntigravityAccounts;
function previewSession(): AntigravityLiveSession {
  const current = previewPool.find((account) => account.isCurrent)!;
  return {
    isRunning: true, email: current.email, name: current.displayName, plan: "Google AI Pro",
    source: "LanguageServer (Mock)", port: 63251, verifiedAt: Math.floor(Date.now() / 1000),
    quotaDetails: current.quotaDetails ?? null, quotaRemainingPercent: current.quotaRemainingPercent,
  };
}

export const api = {
  openCredentialManager: (): Promise<void> => call("open_credential_manager"),
  checkForUpdate: (): Promise<UpdateInfo> =>
    inTauri()
      ? call("check_for_update")
      : Promise.resolve({ currentVersion: version, latestVersion: version, available: false, releaseUrl: "", canInstall: false }),
  installUpdate: (expectedVersion: string): Promise<void> => call("install_update", { expectedVersion }),
  openUpdateReleases: (): Promise<void> => call("open_update_releases"),
  dashboard: (): Promise<DashboardSnapshot> =>
    inTauri() ? call("get_dashboard") : Promise.resolve(structuredClone(developmentSnapshot)),
  refresh: (): Promise<DashboardSnapshot> =>
    inTauri() ? call("refresh_processes") : Promise.resolve(structuredClone(developmentSnapshot)),
  activity: (): Promise<ActivityEvent[]> =>
    inTauri() ? call("get_activity") : Promise.resolve([]),
  accounts: (): Promise<AccountSummary[]> =>
    inTauri() ? call("get_accounts") : Promise.resolve(structuredClone(developmentAccounts)),
  deleteAccount: (accountId: string): Promise<boolean> =>
    inTauri() ? call("delete_account", { accountId }) : Promise.resolve(true),
  usageHistory: (): Promise<UsageHistoryPoint[]> =>
    inTauri() ? call("get_usage_history") : Promise.resolve(structuredClone(developmentUsageHistory)),
  notifications: (): Promise<ActivityEvent[]> =>
    inTauri() ? call("get_notifications") : Promise.resolve([]),
  security: (): Promise<SecurityStatus> =>
    inTauri() ? call("get_security_status") : Promise.resolve({ ...developmentSecurity }),
  clearUsageHistory: (): Promise<number> =>
    inTauri() ? call("clear_usage_history") : Promise.resolve(0),
  settings: (): Promise<AppSettings> =>
    inTauri() ? call("get_settings") : Promise.resolve({ ...developmentSettings }),
  saveSettings: (settings: AppSettings): Promise<AppSettings> =>
    inTauri() ? call("update_settings", { settings }) : Promise.resolve(settings),
  launchApp: (appId: string): Promise<void> => call("launch_app", { appId }),
  setMonitoringPaused: (paused: boolean): Promise<boolean> =>
    inTauri() ? call("set_monitoring_paused", { paused }) : Promise.resolve(paused),
  chooseExecutable: async (filterName: string): Promise<string | null> => {
    if (!inTauri()) return null;
    const result = await open(isMac
      ? { multiple: false, defaultPath: "/Applications", filters: [{ name: filterName, extensions: ["app"] }] }
      : { multiple: false, filters: [{ name: filterName, extensions: ["exe"] }] });
    return typeof result === "string" ? result : null;
  },
  setExecutable: (appId: string, executablePath: string): Promise<void> =>
    call("set_app_executable", { appId, executablePath }),
  antigravityAccounts: (): Promise<AntigravityAccount[]> =>
    inTauri() ? call("get_antigravity_accounts") : Promise.resolve(structuredClone(previewPool)),
  captureAntigravityAccount: (): Promise<AntigravityAccount> =>
    inTauri() ? call("capture_current_antigravity_account") : Promise.resolve(developmentAntigravityAccounts[0]),
  addAntigravityAccount: (email: string, refreshToken: string): Promise<AntigravityAccount> =>
    inTauri() ? call("add_antigravity_account", { email, refreshToken }) : Promise.resolve({
      id: `antigravity:${email}`,
      email,
      displayName: null,
      accessToken: "mock",
      refreshToken,
      idToken: null,
      projectId: null,
      expiryTimestamp: Math.floor(Date.now() / 1000) + 3600,
      status: "active",
      isCurrent: false,
      lastUsed: Math.floor(Date.now() / 1000),
      quotaRemainingPercent: 100,
    }),
  deleteAntigravityAccount: (accountId: string): Promise<boolean> =>
    inTauri() ? call("delete_antigravity_account", { accountId }) : Promise.resolve(true),
  switchAntigravityAccount: async (accountId: string): Promise<AntigravityAccount> => {
    if (inTauri()) return call("switch_antigravity_account", { accountId });
    if (!previewPool.some((account) => account.id === accountId)) throw new Error("Unknown account");
    previewPool = previewPool.map((account) => ({ ...account, isCurrent: account.id === accountId }));
    return previewPool.find((account) => account.isCurrent)!;
  },
  toggleAntigravityAutoSwitch: (enabled: boolean): Promise<boolean> =>
    inTauri() ? call("toggle_antigravity_auto_switch", { enabled }) : Promise.resolve(enabled),
  getAntigravityOAuthUrl: (): Promise<string> =>
    inTauri() ? call("get_antigravity_oauth_url") : Promise.resolve("https://accounts.google.com/mock"),
  startAntigravityOAuthLogin: (openBrowser = true): Promise<AntigravityAccount> =>
    inTauri() ? call("start_antigravity_oauth_login", { openBrowser }) :Promise.resolve(developmentAntigravityAccounts[0]),
  completeAntigravityOAuthCode: (code: string): Promise<AntigravityAccount> =>
    inTauri() ? call("complete_antigravity_oauth_code", { code }) : Promise.resolve(developmentAntigravityAccounts[0]),
  exportAntigravityAccounts: (): Promise<string> =>
    inTauri() ? call("export_antigravity_accounts") : Promise.resolve("[]"),
  importAntigravityAccounts: (jsonData: string): Promise<number> =>
    inTauri() ? call("import_antigravity_accounts", { jsonData }) : Promise.resolve(0),
  refreshAllAntigravityAccounts: (): Promise<AntigravityAccount[]> =>
    inTauri() ? call("refresh_all_antigravity_accounts") : Promise.resolve(structuredClone(previewPool)),
  scanLocalAntigravityAccounts: (): Promise<AntigravityAccount[]> =>
    inTauri() ? call("scan_local_antigravity_accounts") : Promise.resolve(structuredClone(previewPool)),
  getAntigravityLiveSession: (): Promise<AntigravityLiveSession> =>
    inTauri() ? call("get_antigravity_live_session") : Promise.resolve(previewSession()),
  syncAntigravitySession: (): Promise<AntigravityLiveSession> =>
    inTauri() ? call("sync_antigravity_session") : Promise.resolve(previewSession()),
  proxyStatus: (): Promise<ProxyStatus> =>
    inTauri()
      ? call("get_proxy_status")
      : Promise.resolve({
          running: true,
          port: 8046,
          totalRequests: 0,
          successRequests: 0,
          failedRequests: 0,
          lastLatencyMs: 0,
          activeAccountEmail: "mock@example.com",
        }),
  regenerateProxyApiKey: (): Promise<AppSettings> =>
    inTauri() ? call("regenerate_proxy_api_key") : Promise.resolve({ ...developmentSettings, proxyApiKey: "sk-hub-preview-" + Date.now().toString(16) }),
  proxyModels: (): Promise<ProxyModel[]> =>
    inTauri() ? call("get_proxy_models") : Promise.resolve([]),
  testProxyPrompt: (prompt: string, model?: string): Promise<{ text: string; latencyMs: number }> =>
    inTauri()
      ? call("test_proxy_prompt", { prompt, model })
      : Promise.resolve({ text: "Simulated response from mock proxy.", latencyMs: 280 }),
  clearProxyLogs: (): Promise<boolean> =>
    inTauri() ? call("clear_proxy_logs") : Promise.resolve(true),
  setAntigravityAccountProxy: (accountId: string, proxyUrl: string): Promise<string | null> =>
    inTauri() ? call("set_antigravity_account_proxy", { accountId, proxyUrl }) : Promise.resolve(proxyUrl || null),
  resetAntigravityAccountStatus: (accountId: string): Promise<boolean> =>
    inTauri() ? call("reset_antigravity_account_status", { accountId }) : Promise.resolve(true),
  usageTrends: (hours = 24): Promise<UsageTrend[]> =>
    inTauri() ? call("get_usage_trends", { hours }) : Promise.resolve([]),
  closeAntigravity: (force: boolean): Promise<boolean> =>
    inTauri() ? call("close_antigravity", { force }) : Promise.resolve(true),
  acknowledgeProxyRisk: (): Promise<AppSettings> =>
    inTauri() ? call("acknowledge_proxy_risk") : Promise.resolve({ ...developmentSettings, proxyRiskAcknowledged: true }),
  setProviderKey: (providerId: string, key: string): Promise<DashboardSnapshot> =>
    inTauri() ? call("set_provider_key", { providerId, key }) : Promise.resolve(structuredClone(developmentSnapshot)),
  cliConfigStatus: (): Promise<CliConfigStatus> =>
    inTauri() ? call("get_cli_config_status") : Promise.resolve({ claude: false, opencode: false }),
  applyCliConfig: (tool: string): Promise<CliConfigStatus> =>
    inTauri() ? call("apply_cli_config", { tool }) : Promise.resolve({ claude: tool === "claude", opencode: tool === "opencode" }),
  removeCliConfig: (tool: string): Promise<CliConfigStatus> =>
    inTauri() ? call("remove_cli_config", { tool }) : Promise.resolve({ claude: false, opencode: false }),
};
