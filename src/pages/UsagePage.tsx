import { ChartNoAxesCombined, Clock3 } from "lucide-react";
import { useTranslation } from "../i18n";
import { formatUsageValue, isPercentageUsage, relativeTime, sourceLabel, usageLabel, usageProgress, usageTiming } from "../lib/format";
import { useHub } from "../stores/hub";
import { Sparkline } from "../components/Sparkline";
import { QuotaTrack } from "../components/Quota";
import { PROVIDER_INITIALS } from "../lib/providers";

export function UsagePage() {
  const { t } = useTranslation();
  const { snapshot, accounts, usageHistory, usageTrends } = useHub();
  const groups = [
    ...accounts,
    ...(snapshot?.providers.map(provider => ({
      id: `device:${provider.id}`, providerId: provider.id, providerName: provider.name,
      email: t("This device · all accounts"),
      usage: provider.usage.filter(item => item.source === "local_logs" && item.value != null),
    })) ?? []),
  ].filter(group => group.usage.length);
  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">{t("Verified usage")}</span>
          <h1>{t("Usage")}</h1>
          <p>{t("Remaining quota and balances by account.")}</p>
        </div>
      </div>
      <div className="usage-summary-grid">
        {groups.map(({ id, providerId, providerName, email, usage }) => (
          <article className="glass-panel usage-summary-card" key={id}>
            <header>
              <span className={`provider-logo provider-logo--${providerId}`}>{PROVIDER_INITIALS[providerId] ?? providerName[0]}</span>
              <div><strong>{providerName}</strong><small>{email}</small></div>
            </header>
            {[...usage].sort((a, b) => Number(isPercentageUsage(b)) - Number(isPercentageUsage(a)) || a.metric.localeCompare(b.metric, "en", { numeric: true })).map(item => {
              const percent = usageProgress(item);
              const isQuota = isPercentageUsage(item);
              const trend = usageTrends.find(row => row.accountId === id && row.metric === item.metric);
              return (
                <div className="usage-reading" key={item.metric}>
                  <div className="reading-line">
                    <span>{usageLabel(item)}</span>
                    {trend && <Sparkline trend={trend} current={item.value} percent={isQuota} label={t("Last 24 hours")} />}
                    <strong>{formatUsageValue(item)}{isQuota && item.value != null && <small>{t("remaining")}</small>}</strong>
                  </div>
                  {percent != null && <QuotaTrack percent={percent} />}
                  <footer>
                    <span title={t("Last reading") + " · " + relativeTime(item.retrievedAt)}>{sourceLabel(item.source)} · {relativeTime(item.retrievedAt)}</span>
                    {isQuota || item.resetAt ? <span><Clock3 size={11} />{usageTiming(item)}</span> : null}
                  </footer>
                </div>
              );
            })}
          </article>
        ))}
      </div>
      <div className="section-heading"><div><span className="eyebrow">{t("History")}</span><h2>{t("Recent samples")}</h2></div><span className="section-count">{t(usageHistory.length === 1 ? "{count} sample" : "{count} samples", { count: usageHistory.length })}</span></div>
      <div className="glass-panel usage-history">
        {usageHistory.length === 0 ? <div className="empty-state"><ChartNoAxesCombined size={28} /><strong>{t("No usage samples yet")}</strong><span>{t("Refresh a connected provider to record a verified sample.")}</span></div> : usageHistory.map((point) => <div className="usage-history-row" key={point.id}><span className={`provider-logo provider-logo--${point.providerId}`}>{point.providerName.slice(0, 1)}</span><div><strong>{usageLabel(point.usage)}</strong><small>{point.accountLabel} · {point.providerName}</small></div><span>{formatUsageValue(point.usage)}</span><time><Clock3 size={11} />{relativeTime(point.usage.retrievedAt)}</time></div>)}
      </div>
    </section>
  );
}
