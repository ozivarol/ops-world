import { describe, expect, it } from "vitest";
import { PROJECTS } from "@/lib/server/catalog";
import { getMethodHealth, getMethodPoints, getServiceHealth } from "@/lib/server/mockMetrics";
import { niceMax } from "./chartScale";
import { statusFromErrorRate, worstStatus } from "./health";

const NOW = Date.UTC(2026, 11, 19, 12, 0, 30);
const services = PROJECTS.flatMap((p) => p.services);

describe("mock metrics", () => {
  it("returns complete, ordered minutes and is stable for the same minute", () => {
    const points = getMethodPoints("order-service-1", NOW);
    expect(points).toHaveLength(30);
    expect(points.at(-1)?.timestamp).toBe(Date.UTC(2026, 11, 19, 11, 59));
    expect(points).toEqual(getMethodPoints("order-service-1", NOW + 10_000));
  });

  it("keeps rates complementary and errors within requests", () => {
    for (const service of services) {
      const health = getServiceHealth(service, NOW);
      expect(health.successRate + health.errorRate).toBeCloseTo(100);
      for (const p of service.methods.flatMap((m) => getMethodPoints(m.id, NOW))) {
        expect(p.errors).toBeLessThanOrEqual(p.requests);
      }
    }
  });

  it("never reports a service as healthy while one of its methods is critical", () => {
    const broken = services.filter((s) => s.methods.some((m) => getMethodHealth(m.id, NOW).status === "critical"));
    expect(broken.length).toBeGreaterThan(0);
    for (const service of broken) expect(getServiceHealth(service, NOW).status).not.toBe("healthy");
  });
});

describe("health status", () => {
  it("maps error rate thresholds", () => {
    expect([0, 1.99, 2, 4.99, 5].map(statusFromErrorRate)).toEqual([
      "healthy", "healthy", "warning", "warning", "critical",
    ]);
  });

  it("picks the worst status", () => {
    expect(worstStatus(["healthy", "critical", "warning"])).toBe("critical");
    expect(worstStatus([])).toBeNull();
  });
});

describe("niceMax", () => {
  it("rounds up to a clean number", () => {
    expect([0, 0.8, 14, 320, 1000].map(niceMax)).toEqual([1, 1, 20, 500, 1000]);
  });
});
