import { reconcileInvoices, exportMismatchesCsv, WebhookInvoiceSchema } from "./reconciler.js";

interface RouteApp {
  get(path: string, handler: () => unknown): void;
  post(path: string, handler: () => unknown): void;
}

export function registerRoutes(app: RouteApp): void {
  app.get("/api/health", () => ({ status: "ok" }));

  app.post("/api/reconcile", () => {
    const sample = WebhookInvoiceSchema.parse({
      invoiceId: "inv_123",
      amountCents: 4900,
      currency: "usd",
      status: "paid",
    });
    return reconcileInvoices([sample]);
  });

  app.get("/api/mismatches/export", () => exportMismatchesCsv(["inv_999"]));
}
