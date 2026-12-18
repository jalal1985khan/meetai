import { WorkspacePage } from "@/lib/workspace"
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; meeting?: string }>
}) {
  const { view, meeting } = await searchParams
  return <WorkspacePage view={view || "overview"} meeting={meeting} />
}
