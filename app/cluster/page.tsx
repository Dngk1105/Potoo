import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { workerEnabled } from "../api/worker-machine";
import { ClusterMonitor } from "./cluster-monitor";

export const metadata: Metadata = {
  title: "Cụm máy xử lý · Phô tô bút",
  description: "Máy nào đang bật và đang lo mấy việc.",
};

export default function ClusterPage() {
  if (!workerEnabled()) notFound();
  return <ClusterMonitor />;
}
