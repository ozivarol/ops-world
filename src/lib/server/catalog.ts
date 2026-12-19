import type { HttpVerb, MethodSummary, ProjectSummary, ServiceSummary } from "@/types/catalog";

export type Endpoint = [HttpVerb, string];

export const get = (path: string): Endpoint => ["GET", path];
export const post = (path: string): Endpoint => ["POST", path];

export function crud(path: string): Endpoint[] {
  return [get(path), post(path), get(`${path}/{id}`), ["PUT", `${path}/{id}`], ["DELETE", `${path}/{id}`]];
}

export function service(name: string, ...endpoints: Endpoint[]): ServiceSummary {
  return {
    id: name,
    name,
    methods: endpoints.map(([verb, path], i): MethodSummary => ({ id: `${name}-${i + 1}`, verb, path })),
  };
}

function project(id: string, name: string, ...services: ServiceSummary[]): ProjectSummary {
  return { id, name, services };
}

/** Placeholder catalog. Replace with the real project/service registry. */
export const PROJECTS: ProjectSummary[] = [
  project(
    "e-commerce",
    "E-Ticaret",
    service("catalog-service", ...crud("/products"), ...crud("/categories"), ...crud("/brands"), get("/products/{id}/similar")),
    service("cart-service", get("/cart"), ...crud("/cart/items"), post("/cart/coupon"), post("/cart/merge")),
    service(
      "order-service",
      ...crud("/orders"),
      ...crud("/returns"),
      ...crud("/exchanges"),
      post("/orders/{id}/cancel"),
      post("/orders/{id}/approve"),
      get("/orders/{id}/history"),
      get("/orders/{id}/invoice"),
      get("/orders/export"),
    ),
    service("search-service", get("/search"), get("/suggestions"), get("/filters"), post("/index/rebuild")),
  ),
  project(
    "payments",
    "Ödeme",
    service("payment-service", ...crud("/payments"), ...crud("/refunds"), post("/payments/{id}/capture"), post("/3ds/verify")),
    service("wallet-service", get("/wallet"), post("/wallet/topup"), post("/wallet/transfer"), ...crud("/wallet/cards")),
    service("invoice-service", ...crud("/invoices"), get("/invoices/{id}/pdf")),
  ),
  project(
    "logistics",
    "Lojistik",
    service("shipment-service", ...crud("/shipments"), get("/shipments/{id}/track"), post("/shipments/{id}/label")),
    service("stock-service", ...crud("/stocks"), ...crud("/warehouses"), post("/stocks/reserve"), post("/stocks/release")),
    service("route-service", post("/routes/plan"), get("/routes/{id}"), get("/routes/active")),
  ),
  project(
    "identity",
    "Kimlik",
    service("auth-service", post("/login"), post("/logout"), post("/token/refresh"), post("/password/reset"), post("/mfa/verify")),
    service("user-service", ...crud("/users"), ...crud("/roles"), get("/users/{id}/sessions")),
  ),
  project(
    "notifications",
    "Bildirim",
    service("email-service", post("/emails"), get("/emails/{id}"), ...crud("/email-templates")),
    service("sms-service", post("/sms"), get("/sms/{id}"), get("/sms/quota")),
    service("push-service", post("/push"), ...crud("/devices")),
  ),
  project(
    "crm",
    "CRM",
    service("customer-service", ...crud("/customers"), ...crud("/addresses"), get("/customers/{id}/timeline")),
    service("campaign-service", ...crud("/campaigns"), post("/campaigns/{id}/launch"), get("/segments")),
  ),
  project(
    "reporting",
    "Raporlama",
    service("report-service", ...crud("/reports"), post("/reports/{id}/run"), get("/reports/{id}/download")),
    service("dashboard-service", ...crud("/dashboards"), get("/widgets")),
    service("export-service", post("/exports"), get("/exports/{id}")),
  ),
  project(
    "human-resources",
    "İnsan Kaynakları",
    service("employee-service", ...crud("/employees"), ...crud("/departments")),
    service("leave-service", ...crud("/leaves"), post("/leaves/{id}/approve")),
    service("payroll-service", post("/payrolls/run"), get("/payrolls"), get("/payrolls/{id}")),
  ),
  project(
    "accounting",
    "Muhasebe",
    service("ledger-service", ...crud("/entries"), get("/balance"), post("/periods/close")),
    service("tax-service", post("/tax/calculate"), get("/tax/rates")),
  ),
  project(
    "support",
    "Müşteri Destek",
    service("ticket-service", ...crud("/tickets"), post("/tickets/{id}/assign"), post("/tickets/{id}/close")),
    service("chat-service", ...crud("/conversations"), post("/messages"), get("/messages")),
  ),
  project(
    "content",
    "İçerik",
    service("cms-service", ...crud("/pages"), ...crud("/blocks"), post("/pages/{id}/publish")),
    service("media-service", post("/media"), get("/media/{id}"), post("/media/{id}/resize")),
  ),
  project(
    "recommendation",
    "Öneri Motoru",
    service("recommend-service", get("/recommendations"), get("/trending"), post("/feedback")),
    service("feature-store", get("/features/{id}"), post("/features/batch")),
    service("training-service", ...crud("/models"), post("/models/{id}/train")),
  ),
  project(
    "fraud",
    "Sahtecilik",
    service("risk-service", post("/risk/score"), ...crud("/rules")),
    service("blacklist-service", ...crud("/blacklist"), post("/blacklist/check")),
  ),
  project(
    "mobile",
    "Mobil",
    service("mobile-bff", get("/home"), get("/profile"), get("/feed"), post("/events"), get("/config")),
    service("version-service", get("/versions/latest"), ...crud("/versions")),
  ),
  project(
    "partner",
    "İş Ortakları",
    service("partner-service", ...crud("/partners"), ...crud("/contracts")),
    service("webhook-service", ...crud("/webhooks"), post("/webhooks/{id}/retry")),
    service("commission-service", get("/commissions"), post("/commissions/calculate")),
  ),
  project(
    "subscription",
    "Abonelik",
    service("plan-service", ...crud("/plans")),
    service("billing-service", ...crud("/subscriptions"), post("/subscriptions/{id}/renew"), post("/subscriptions/{id}/cancel")),
  ),
  project(
    "booking",
    "Rezervasyon",
    service("reservation-service", ...crud("/reservations"), post("/reservations/{id}/confirm")),
    service("calendar-service", get("/availability"), ...crud("/slots")),
    service("pricing-service", post("/prices/quote"), ...crud("/price-rules")),
  ),
  project(
    "iot",
    "IoT",
    service("device-service", ...crud("/iot/devices"), post("/iot/devices/{id}/command")),
    service("telemetry-service", post("/telemetry"), get("/telemetry/latest"), get("/telemetry/range")),
  ),
  project(
    "loyalty",
    "Sadakat",
    service("points-service", get("/points"), post("/points/earn"), post("/points/spend")),
    service("reward-service", ...crud("/rewards"), post("/rewards/{id}/claim")),
  ),
  project(
    "platform",
    "Platform",
    service("api-gateway", get("/health"), get("/routes"), post("/routes/reload")),
    service("config-service", ...crud("/configs"), get("/configs/{id}/history")),
    service("audit-service", post("/audits"), get("/audits")),
    service("file-service", post("/files"), get("/files/{id}"), ["DELETE", "/files/{id}"]),
  ),
];
