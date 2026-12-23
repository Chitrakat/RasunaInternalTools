import { AssignmentHistoryPage } from "@/components/AssignmentHistoryPage";
import { getOperationsData } from "@/features/operations/server-operations";

export const dynamic = "force-dynamic";

export default async function Page() {
  const data = await getOperationsData();
  return <AssignmentHistoryPage data={data} />;
}
