import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-3xl">Page not found</h1>
      <p className="my-3 text-muted">That page does not exist.</p>
      <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
    </main>
  );
}
