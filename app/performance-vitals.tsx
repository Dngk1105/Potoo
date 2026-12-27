"use client";

import { useReportWebVitals } from "next/web-vitals";
import { reportPerformance } from "@/core/adapters";

type Callback = Parameters<typeof useReportWebVitals>[0];

const report: Callback = (metric) => {
  if (metric.name === "LCP") reportPerformance("web_lcp", metric.value);
  if (metric.name === "INP") reportPerformance("web_inp", metric.value);
  if (metric.name === "CLS") reportPerformance("web_cls", metric.value);
};

export function PerformanceVitals() {
  useReportWebVitals(report);
  return null;
}
