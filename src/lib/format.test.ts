import { describe, expect, it } from "vitest";
import { formatDateTime, formatPercent, formatUsageValue, resetTime, usageLabel, usageProgress } from "./format";
import type { UsageValue } from "../types";

function usage(value: number, unit: string, maxValue: number | null = null): UsageValue {
  return {
    metric: "test",
    label: "Test",
    value,
    maxValue,
    unit,
    source: "official_api",
    confidence: "high",
    retrievedAt: 0,
    resetAt: null,
  };
}

describe("usage formatting", () => {
  it("never invents a refill when the reset time has elapsed", () => {
    const sample = { ...usage(0, "% remaining", 100), resetAt: 1 };
    expect(formatUsageValue(sample)).toBe("0%");
    expect(usageProgress(sample)).toBe(0);
    expect(resetTime(1)).toContain("Awaiting update");
  });

  it("distinguishes unknown, low and full quotas", () => {
    expect(formatPercent(undefined)).toBe("—");
    expect(formatPercent(0.2)).toBe("<1%");
    expect(formatPercent(99.9)).toBe(">99%");
    expect(formatPercent(100)).toBe("100%");
  });

  it("shows Claude for both legacy and current Antigravity readings", () => {
    expect(usageLabel({ ...usage(40, "%"), metric: "antigravity_3p-weekly_remaining", label: "Claude and GPT models" })).toBe("Claude · Weekly");
    expect(usageLabel({ ...usage(40, "%"), metric: "antigravity_claude-5h_remaining" })).toBe("Claude · 5 hours");
    expect(usageLabel(usage(3, "credits"))).toBe("Test");
  });

  it("does not present RPM, model counts, or tokens as percentages", () => {
    expect(formatUsageValue(usage(40, "RPM"))).toBe("40 RPM");
    expect(formatUsageValue(usage(7, "models"))).toBe("7 models");
    expect(formatUsageValue(usage(104_284, "tokens"))).toContain("token");
    expect(usageProgress(usage(40, "RPM"))).toBeNull();
  });

  it("shows the exact local date and time beside the reset countdown", () => {
    const resetAt = Math.floor(Date.now() / 1000) + 3_600;
    expect(resetTime(resetAt)).toContain(formatDateTime(resetAt));
  });
});
