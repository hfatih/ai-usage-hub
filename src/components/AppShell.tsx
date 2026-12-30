import { useEffect, type ReactNode } from "react";
import { api } from "../lib/ipc";
import {
  Activity,
  Bell,
  Boxes,
  ChartNoAxesCombined,
  CircleUserRound,
  Gauge,
  Globe2,
  LayoutGrid,
  RefreshCw,
  Server,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserRoundCog,
  X,
} from "lucide-react";
import { useHub } from "../stores/hub";
import { localizeValue, useTranslation } from "../i18n";
import { UpdateButton } from "./UpdateButton";

export type PageId = "dashboard" | "google" | "accounts" | "proxy" | "apps" | "usage" | "activity" | "notifications" | "integrations" | "security" | "settings";

const navItems: Array<{ id: PageId; label: string; icon: typeof Gauge }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
  { id: "google", label: "Google & Antigravity", icon: Globe2 },
  { id: "accounts", label: "Accounts", icon: UserRoundCog },
  { id: "proxy", label: "API Proxy", icon: Server },
  { id: "apps", label: "Apps", icon: Boxes },
  { id: "usage", label: "Usage", icon: ChartNoAxesCombined },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "integrations", label: "Integrations", icon: SlidersHorizontal },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "settings", label: "Settings", icon: Settings },
];

interface Props {
  page: PageId;
  onPageChange: (page: PageId) => void;
  children: ReactNode;
}

function AccountNotice() {
  const notice = useHub((state) => state.accountNotice);
  const { t } = useTranslation();
  const dismiss = () => useHub.setState({ accountNotice: null });
  useEffect(() => {
    if (!notice || "error" in notice) return;
    const timer = window.setTimeout(dismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  const error = "error" in notice ? notice.error.replace(/^operation failed: /, "") : null;
  const full = error?.startsWith("Credential write failed: Windows Credential Manager is full.")
    && !error.includes("Could not restore");
  return (
    <div className="account-notice" role={error ? "alert" : "status"}>
      <div>
        {"email" in notice ? t("Selected {email} for Antigravity.", { email: notice.email })
          : full ? t("Windows Credential Manager is full. Free space under Windows Credentials and try again.")
          : t(error || notice.error)}
        {full && (
          <button className="secondary-button" onClick={() => void api.openCredentialManager().catch((reason) =>
            useHub.setState({ accountNotice: { error: String(reason) } }))}>
            {t("Open Credential Manager")}
          </button>
        )}
      </div>
      <button className="icon-button" onClick={dismiss} aria-label={t("Dismiss notification")}><X size={16} /></button>
    </div>
  );
}

export function AppShell({ page, onPageChange, children }: Props) {
  const { language, t } = useTranslation();
  const { refresh, refreshing, error, snapshot } = useHub();
  const running = snapshot?.applications.filter((app) => app.state === "running").length ?? 0;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <nav aria-label={t("Control center")}>
          {navItems.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item${page === id ? " is-active" : ""}`} onClick={() => onPageChange(id)}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{t(label)}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-status">
          <span className={`pulse-dot${snapshot?.monitoringPaused ? " is-paused" : ""}`} />
          <div><strong>{t(snapshot?.monitoringPaused ? "Monitoring paused" : "Monitoring active")}</strong><small>{t(running === 1 ? "{count} app running" : "{count} apps running", { count: running })}</small></div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-title">
            <span className="eyebrow">{t("Control center")}</span>
            <span>{t(navItems.find((item) => item.id === page)?.label ?? "Dashboard")}</span>
          </div>
          <div className="topbar-actions">
            <UpdateButton />
            <button className="icon-button" aria-label={t("Refresh all")} title={t("Refresh all")} onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw size={18} className={refreshing ? "spin" : ""} />
            </button>
            <button className="icon-button" aria-label={t("Notifications")} title={t("Notifications")} onClick={() => onPageChange("notifications")}><Bell size={18} /></button>
            <button className="icon-button" aria-label={t("Settings")} title={t("Settings")} onClick={() => onPageChange("settings")}><Settings size={18} /></button>
            <button className="avatar-button" aria-label={t("Local profile")}><CircleUserRound size={19} /><span>{t("Local")}</span></button>
          </div>
        </header>
        {error && <div className="error-banner" role="alert">{localizeValue(error, language)}</div>}
        <div className="page-content">{children}</div>
        <AccountNotice />
      </main>
    </div>
  );
}
