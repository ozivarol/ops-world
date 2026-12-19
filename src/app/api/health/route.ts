import { connection } from "next/server";
import { GALAXY_PROJECTS } from "@/lib/server/galaxyCatalog";
import { getServiceHealth } from "@/lib/server/mockMetrics";
import type { ServicesHealthResponse } from "@/types/metrics";

export async function GET() {
  await connection();
  const now = Date.now();
  const body: ServicesHealthResponse = {
    services: GALAXY_PROJECTS.flatMap((p) => p.services).map((s) => getServiceHealth(s, now)),
  };
  return Response.json(body);
}
