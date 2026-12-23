import { notFound } from "next/navigation";

import { OperationsApp } from "@/components/operations/OperationsApp";
import { getOperationsData } from "@/features/operations/server-operations";
import type { WorkbookViewKey } from "@/features/operations/types";

export const dynamic = "force-dynamic";

const allowedViews = new Set<WorkbookViewKey>(["clients", "applicants", "ready", "active", "serving", "archive"]);

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ view: string }>;
  searchParams: SearchParams;
}) {
  const { view } = await params;
  const query = await searchParams;
  if (!allowedViews.has(view as WorkbookViewKey)) notFound();
  const data = await getOperationsData();
  return (
    <OperationsApp
      data={data}
      view="records"
      recordView={view as WorkbookViewKey}
      initialRecordFilters={{
        owner: singleValue(query.owner),
        status: singleValue(query.status),
        quality: singleValue(query.quality),
        search: singleValue(query.search),
      }}
    />
  );
}

function singleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

