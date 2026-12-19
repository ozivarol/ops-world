import { connection } from "next/server";
import { GALAXY_PROJECTS } from "@/lib/server/galaxyCatalog";
import { getMethodHealth } from "@/lib/server/mockMetrics";
import type { ApiError } from "@/types/api";
import type { ServiceMethodsHealthRequest, ServiceMethodsHealthResponse } from "@/types/metrics";

export async function GET(_request: Request, context: { params: Promise<ServiceMethodsHealthRequest> }) {
  await connection();
  const { serviceId } = await context.params;
  const service = GALAXY_PROJECTS.flatMap((p) => p.services).find((s) => s.id === serviceId);

  if (!service) {
    const error: ApiError = { code: "SERVICE_NOT_FOUND", message: "Servis bulunamadı." };
    return Response.json(error, { status: 404 });
  }
  const now = Date.now();
  const body: ServiceMethodsHealthResponse = {
    serviceId,
    methods: service.methods.map((m) => getMethodHealth(m.id, now)),
  };
  return Response.json(body);
}
