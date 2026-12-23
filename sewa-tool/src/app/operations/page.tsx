import { OperationsApp } from "@/components/operations/OperationsApp";
import { getOperationsData } from "@/features/operations/server-operations";

export const dynamic = "force-dynamic";

export default async function Page() {
  const data = await getOperationsData();
  return <OperationsApp data={data} view="dashboard" />;
}

