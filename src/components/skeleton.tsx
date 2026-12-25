export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-4">
      <span className="sr-only">Loading</span>
      <div className="h-10 w-64 rounded-lg bg-sunken" />
      <div className="h-32 rounded-xl bg-sunken" />
      <div className="h-64 rounded-xl bg-sunken" />
    </div>
  );
}
