import { connection } from "next/server";
import { GALAXY_PROJECTS } from "@/lib/server/galaxyCatalog";
import { getMethodPoints } from "@/lib/server/mockMetrics";
import type { ApiError } from "@/types/api";
import type { MethodMetricsRequest, MethodMetricsResponse } from "@/types/metrics";

export async function GET(_request: Request, context: { params: Promise<MethodMetricsRequest> }) {
  await connection();
  const { serviceId, methodId } = await context.params;
  const method = GALAXY_PROJECTS.flatMap((p) => p.services)
    .find((s) => s.id === serviceId)
    ?.methods.find((m) => m.id === methodId);

  if (!method) {
    const error: ApiError = { code: "METHOD_NOT_FOUND", message: "Method bulunamadı." };
    return Response.json(error, { status: 404 });
  }
  const body: MethodMetricsResponse = { methodId, points: getMethodPoints(methodId, Date.now()) };
  return Response.json(body);
}
