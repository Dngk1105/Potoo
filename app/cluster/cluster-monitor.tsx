"use client";

import * as React from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/core/ui";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("shell.cluster");
  if (jobs.length === 0) return <p className="text-sm text-muted-foreground">{t("noJobs")}</p>;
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
  const t = useTranslations("shell.cluster");
  return (
    <Card data-testid="cluster-machine">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{machine.name}</CardTitle>
        <Badge variant={machine.online ? "default" : "secondary"}>
          {machine.online ? t("online") : t("offline")}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm">
          {t("machineJobs", { jobCount: machine.jobCount, capacity: machine.capacity })}
        </p>
        <JobCodes jobs={machine.jobs} />
      </CardContent>
    </Card>
  );
}

export function ClusterMonitor() {
  const t = useTranslations("shell.cluster");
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
    return <EmptyState title={t("authTitle")} description={t("authDescription")} />;
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {load.error === "failed" ? (
        <p className="text-sm text-destructive">{t("loadFailed")}</p>
      ) : null}
      {load.view?.machines.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {load.view?.machines.map((machine) => (
          <MachineCard key={machine.name} machine={machine} />
        ))}
      </div>
      {load.view && load.view.waiting.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">{t("waiting")}</h2>
          <JobCodes jobs={load.view.waiting} />
        </section>
      ) : null}
    </main>
  );
}
