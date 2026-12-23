import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { auth, operationsAuthEnabled } from "@/auth";

export default async function OperationsLayout({ children }: { children: ReactNode }) {
  if (operationsAuthEnabled()) {
    const session = await auth();
    if (!session?.user?.email) redirect("/sign-in");
  }
  return children;
}
