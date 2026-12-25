import LoadError from './LoadError';

interface WaitingProps {
  what: string;
  queries: { error: Error | null; refetch: () => unknown }[];
}

/** Stands in for a page until all its queries have data: loading, or what went wrong. */
const Waiting = ({ what, queries }: WaitingProps) => {
  const failed = queries.filter((q) => q.error);
  if (failed.length === 0) return <p role="status">Loading</p>;
  return (
    <LoadError
      what={what}
      error={failed[0].error!}
      retry={() => failed.forEach((q) => q.refetch())}
    />
  );
};

export default Waiting;
