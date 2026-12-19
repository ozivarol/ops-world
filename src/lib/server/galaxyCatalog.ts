import type { ProjectSummary, ServiceSummary } from "@/types/catalog";
import { crud, get, post, PROJECTS, service, type Endpoint } from "./catalog";

/** Extra placeholder services, so some projects reach the size of real ones (E-Ticaret has 60). */
const EXTRA_SERVICES: Record<string, string> = {
  "e-commerce":
    "checkout coupon wishlist review rating question basket-reminder product-image product-video product-price " +
    "price-history promotion bundle gift-card gift-wrap flash-sale seller seller-score seller-payout storefront " +
    "banner landing-page navigation category-tree attribute variant barcode inventory-sync supplier purchase-order " +
    "return-label exchange order-split order-note delivery-slot pickup-point size-guide comparison recently-viewed " +
    "personalization ab-test autocomplete synonym ranking facet sitemap feed-export marketplace-sync erp-sync " +
    "stock-alert price-alert preorder backorder tax-rate currency store-locator",
  payments:
    "settlement chargeback installment bin-lookup card-vault bank-transfer bank-account direct-debit pay-link qr-payment " +
    "payout merchant merchant-onboarding commission-rule reconciliation statement ledger-export currency-rate fee " +
    "limit risk-hold dispute receipt tokenization pos-terminal pos-routing acquirer provider-health retry-queue " +
    "subscription-charge wallet-limit wallet-kyc cashback escrow iban-check payment-report payment-audit",
  logistics:
    "carrier carrier-rate driver vehicle fleet-tracking dispatch parcel pallet dock picking packing cycle-count " +
    "customs return-pickup proof-of-delivery eta address-check geofence fuel maintenance cold-chain",
  platform: "feature-flag secret scheduler job-queue event-bus schema-registry tenant quota log-search trace metric-store alert",
  mobile: "deep-link app-config crash-report session offline-sync onboarding biometric push-token app-review screen-layout",
};

/** Different sizes, so planets differ: small readers, plain CRUD and wide services. */
const SHAPES: ((path: string) => Endpoint[])[] = [
  (path) => [...crud(path), post(`${path}/bulk`), get(`${path}/export`)],
  (path) => [get(path), post(path), get(`${path}/{id}`)],
  (path) => [...crud(path), ...crud(`${path}/rules`), get(`${path}/stats`), post(`${path}/sync`)],
  (path) => crud(path),
];

function generate(names: string): ServiceSummary[] {
  return names.split(" ").map((name, i) => service(`${name}-service`, ...SHAPES[i % SHAPES.length](`/${name}`)));
}

/** The same projects as the rooms, at a scale the rooms cannot hold. */
export const GALAXY_PROJECTS: ProjectSummary[] = PROJECTS.map((project) => {
  const extra = EXTRA_SERVICES[project.id];
  return extra ? { ...project, services: [...project.services, ...generate(extra)] } : project;
});
