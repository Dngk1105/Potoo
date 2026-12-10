"use client";

import * as React from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/core/ui";
import type { ClusterJob, ClusterMachine, ClusterView } from "../api/cluster/cluster-view";

const REFRESH_MS = 2000;

type Load = { view: ClusterView | null; error: "auth" | "failed" | null };

async function fetchCluster(): Promise<Load> {
  const response = await fetch("/api/cluster", { cache: "no-store" }).catch(() => null);
  if (!response) return { view: null, error: "failed" };
  if (response.status === 401) return { view: null, error: "auth" };
  if (!response.ok) return { view: null, error: "failed" };
  return { view: (await response.json()) as ClusterView, error: null };
}

function JobCodes({ jobs }: { jobs: ClusterJob[] }) {
  if (jobs.length === 0) return <p className="text-sm text-muted-foreground">Chưa có việc</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {jobs.map((job) => (
        <li key={job.code}>
          <Badge variant="outline">{job.code}</Badge>
        </li>
      ))}
    </ul>
  );
}

function MachineCard({ machine }: { machine: ClusterMachine }) {
  return (
    <Card data-testid="cluster-machine">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{machine.name}</CardTitle>
        <Badge variant={machine.online ? "default" : "secondary"}>
          {machine.online ? "Đang bật" : "Tắt"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm">
          {machine.jobCount}/{machine.capacity} việc
        </p>
        <JobCodes jobs={machine.jobs} />
      </CardContent>
    </Card>
  );
}

export function ClusterMonitor() {
  const [load, setLoad] = React.useState<Load>({ view: null, error: null });

  React.useEffect(() => {
    let alive = true;
    const tick = async () => {
      const next = await fetchCluster();
      if (alive) setLoad((previous) => ({ view: next.view ?? previous.view, error: next.error }));
    };
    void tick();
    const timer = setInterval(() => void tick(), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  if (load.error === "auth") {
    return <EmptyState title="Cần đăng nhập" description="Đăng nhập để xem cụm máy." />;
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <h1 className="text-2xl font-bold">Cụm máy xử lý</h1>
      {load.error === "failed" ? (
        <p className="text-sm text-destructive">Không tải được, đang thử lại.</p>
      ) : null}
      {load.view?.machines.length === 0 ? (
        <EmptyState title="Chưa có máy nào" description="Máy đăng ký sẽ hiện ở đây." />
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {load.view?.machines.map((machine) => (
          <MachineCard key={machine.name} machine={machine} />
        ))}
      </div>
      {load.view && load.view.waiting.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">Việc đang chờ máy (chuyển máy)</h2>
          <JobCodes jobs={load.view.waiting} />
        </section>
      ) : null}
    </main>
  );
}
