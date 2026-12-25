import { PortalClient } from "@/components/PortalClient";
import { readDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialState = await readDb();
  return <PortalClient initialState={initialState} />;
}
