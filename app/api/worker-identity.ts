/** Identity prefix of a worker machine in a room: `worker:{jobId}`. Never a person. */
export const WORKER_IDENTITY_PREFIX = "worker:";

export const isWorkerIdentity = (identity: string) => identity.startsWith(WORKER_IDENTITY_PREFIX);
