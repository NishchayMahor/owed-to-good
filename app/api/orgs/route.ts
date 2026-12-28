import { getDataSource, toOrgIndex } from "@/app/lib/data";

export const dynamic = "force-dynamic";

/** The lean org index the client-side search works over. */
export async function GET() {
  const orgs = await getDataSource().listOrgs();
  return Response.json(toOrgIndex(orgs), {
    headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
