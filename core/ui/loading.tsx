export type LoadingProps = {
  /** What is coming, said aloud and shown. */
  label: string;
};

/** A page or a part of it on its way. */
function Loading({ label }: LoadingProps) {
  return (
    <div
      role="status"
      data-slot="loading"
      className="m-auto flex flex-col items-center gap-3 p-10 text-muted-foreground"
    >
      <span
        aria-hidden="true"
        className="size-10 animate-spin rounded-full border-4 border-border border-t-primary motion-reduce:animate-pulse"
      />
      <p>{label}</p>
    </div>
  );
}

export { Loading };
