# Safecal Monorepo

Offline-first emergency calendar and action orchestration platform.

## Structure

- `packages/core` (`@safecal/core`): Pure TypeScript domain engine (Zod schemas, 8 household starter playbooks, DST-safe RRULE expander, 64-slot Local Alarm Reconciler, Readiness Score calculator, RFC 5545 `.ics` serializer, region emergency config registry, monotonic conflict-merge rules).
- `apps/mobile`: React Native (Expo SDK + TypeScript) client theme tokens (`src/theme/tokens.ts`) and Drizzle SQLite/SQLCipher schema contract (`src/db/schema.ts`) ready for Sprint 2 wiring.
- `services/api`: Phase 2 backend placeholder (Fastify + PostgreSQL + BullMQ).

## Commands

```bash
npm install
npm run typecheck
npm test
npm run build
```
