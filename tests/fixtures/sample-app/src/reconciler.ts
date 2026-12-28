import { z } from "zod";

export const WebhookInvoiceSchema = z.object({
  invoiceId: z.string().min(1),
  amountCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  status: z.enum(["paid", "open", "void"]),
});

export type WebhookInvoice = z.infer<typeof WebhookInvoiceSchema>;

export interface ReconciliationResult {
  matched: number;
  mismatches: string[];
}

export function reconcileInvoices(invoices: WebhookInvoice[]): ReconciliationResult {
  return {
    matched: invoices.length,
    mismatches: [],
  };
}

export function exportMismatchesCsv(mismatchIds: string[]): string {
  return ["invoice_id", ...mismatchIds].join("\n");
}
