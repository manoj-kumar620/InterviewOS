import { RequireAuth } from "@/components/require-auth";

export default function Layout({ children }: LayoutProps<"/">) {
  return <RequireAuth>{children}</RequireAuth>;
}
