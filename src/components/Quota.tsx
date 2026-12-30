import { Clock3 } from "lucide-react";
import { useHub } from "../stores/hub";
import { useTranslation } from "../i18n";
import { formatPercent, resetTime, shortResetTime } from "../lib/format";
import type { AntigravityAccount } from "../types";

export function QuotaTrack({ percent }: { percent: number }) {
  const settings = useHub(state => state.settings);
  const level = percent <= (settings?.notifyCriticalPercent ?? 10) ? "critical"
    : percent <= (settings?.notifyWarningPercent ?? 20) ? "low" : "normal";
  return (
    <div className="usage-track quota-track" data-level={level} aria-hidden="true">
      <span style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </div>
  );
}

function Window({ value, reset, label }: { value?: number; reset?: number; label: string }) {
  const { t } = useTranslation();
  const pending = reset != null && reset <= Date.now() / 1000;
  const title = value == null ? t("Reading unavailable") : resetTime(reset ?? null);
  return (
    <div className="quota-window" title={title} aria-label={label}>
      <strong>{formatPercent(value)}</strong>
      {value != null ? <QuotaTrack percent={value} /> : <div className="quota-empty" />}
      {reset != null && value != null && (
        <small className={pending ? "is-pending" : ""}><Clock3 size={10} />{shortResetTime(reset)}</small>
      )}
    </div>
  );
}

export function PoolQuota({ account }: { account: AntigravityAccount }) {
  const { t } = useTranslation();
  const q = account.quotaDetails;
  const groups = [
    { name: "Gemini", rolling: q?.gemini5h, weekly: q?.geminiWeekly, rollingReset: q?.geminiResetAt, weeklyReset: q?.geminiWeeklyResetAt },
    { name: "Claude", rolling: q?.claude5h, weekly: q?.claudeWeekly, rollingReset: q?.claudeResetAt, weeklyReset: q?.claudeWeeklyResetAt },
  ].filter(group => group.rolling != null || group.weekly != null);
  if (!groups.length) {
    return <div className="quota-fallback">{account.quotaRemainingPercent == null
      ? t("Reading unavailable")
      : <>{t("Quota remaining")} <strong>{formatPercent(account.quotaRemainingPercent)}</strong></>}</div>;
  }
  return (
    <div className="pool-quota">
      <div className="quota-grid quota-head">
        <span>{t("Remaining")}</span><span>{t("5 hours")}</span><span>{t("Weekly")}</span>
      </div>
      {groups.map(group => (
        <div key={group.name} className="quota-grid quota-group" data-family={group.name}>
          <span>{group.name}</span>
          <Window label={`${group.name} · ${t("5 hours")}`} value={group.rolling} reset={group.rollingReset} />
          <Window label={`${group.name} · ${t("Weekly")}`} value={group.weekly} reset={group.weeklyReset} />
        </div>
      ))}
    </div>
  );
}
