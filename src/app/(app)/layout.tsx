import { AppShell } from "@/components/client";
import { RequireAuth } from "@/components/require-auth";

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      <RequireAuth>{children}</RequireAuth>
    </AppShell>
  );
}
