import { OperationsApp } from "@/components/operations/OperationsApp";
import { getOperationsData } from "@/features/operations/server-operations";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const data = await getOperationsData();
  return (
    <OperationsApp
      data={data}
      view="follow-ups"
      openForm={singleValue(params.new) === "1"}
      initialAddForId={singleValue(params.addFor)}
      initialEditId={singleValue(params.edit)}
      initialCompleteId={singleValue(params.complete)}
      initialFilters={{
        owner: singleValue(params.owner),
        status: singleValue(params.status),
        type: singleValue(params.type),
        mode: singleValue(params.mode),
        search: singleValue(params.search),
        subjectId: singleValue(params.subject),
      }}
    />
  );
}

function singleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

