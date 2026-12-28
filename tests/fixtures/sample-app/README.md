# LedgerPulse

LedgerPulse is a local webhook reconciliation CLI and HTTP API for Stripe billing teams.

## Implemented Capabilities

- Reconciles Stripe invoice webhooks against local PostgreSQL ledger entries.
- Validates webhook signatures and incoming JSON payloads with Zod schemas.
- Exposes REST endpoints for ledger health checks, sync runs, and mismatch exports.
- Exports CSV reconciliation reports for finance reviews.

## Planned

- Multi-currency FX adjustment reports (planned for v0.4).

## Constraints

- Requires Node.js 20+ and PostgreSQL 15+.
- Does not store raw credit card numbers.
