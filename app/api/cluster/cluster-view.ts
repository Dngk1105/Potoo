export const ONLINE_WINDOW_MS = 15_000;

export type MachineRow = {
  id: string;
  name: string;
  last_seen_at: string | null;
  capacity: number;
  revoked_at: string | null;
};
export type JobRow = { id: string; machine_id: string | null; lease_expires_at: string | null };

export type ClusterJob = { code: string; waiting: boolean };
export type ClusterMachine = {
  name: string;
  online: boolean;
  capacity: number;
  jobCount: number;
  jobs: ClusterJob[];
};
export type ClusterView = { machines: ClusterMachine[]; waiting: ClusterJob[] };

const jobCode = (id: string) => id.replaceAll("-", "").slice(0, 4);

/** Builds the public view: names, counts and 4-character job codes only, never ids or key hashes. */
export function buildClusterView(
  machines: MachineRow[],
  jobs: JobRow[],
  now: number = Date.now(),
): ClusterView {
  const seen = (row: MachineRow) => (row.last_seen_at ? Date.parse(row.last_seen_at) : Number.NaN);
  const online = new Map(
    machines.map((row) => [row.id, !row.revoked_at && now - seen(row) <= ONLINE_WINDOW_MS]),
  );
  const leaseLive = (job: JobRow) =>
    job.lease_expires_at !== null && Date.parse(job.lease_expires_at) > now;
  const owned = (job: JobRow) =>
    job.machine_id !== null && online.get(job.machine_id) === true && leaseLive(job);
  const waiting = jobs
    .filter((job) => !owned(job))
    .map((job) => ({ code: jobCode(job.id), waiting: true }));
  return {
    machines: machines
      .filter((row) => !row.revoked_at)
      .map((row) => {
        const own = jobs
          .filter((job) => job.machine_id === row.id && owned(job))
          .map((job) => ({ code: jobCode(job.id), waiting: false }));
        return {
          name: row.name,
          online: online.get(row.id) === true,
          capacity: row.capacity,
          jobCount: own.length,
          jobs: own,
        };
      }),
    waiting,
  };
}
