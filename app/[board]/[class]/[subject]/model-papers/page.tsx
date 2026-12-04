import SubjectResourceList from "@/components/SubjectResourceList";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ board: string; class: string; subject: string }>;
  searchParams: Promise<{ view?: string; after?: string; source?: string; practice?: string }>;
}) {
  return (
    <SubjectResourceList
      params={await params}
      type="model_paper"
      guide={(await searchParams).view === "guide"}
      after={(await searchParams).after}
      source={(await searchParams).source}
      practice={(await searchParams).practice}
    />
  );
}
