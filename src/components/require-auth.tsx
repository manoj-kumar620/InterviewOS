import { Suspense } from "react";
import { requireUser } from "@/server/auth/session";
import Skeleton from "./skeleton";

async function Gate({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
