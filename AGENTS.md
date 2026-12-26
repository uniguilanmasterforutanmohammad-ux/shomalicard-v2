# Repository Guidelines

Contributor guide for the `shomalicard-v2` monorepo: a Persian classifieds and
business-management platform with a NestJS API and a Next.js web app.

## Project Structure & Module Organization
- `apps/api/` — NestJS backend. Source in `src/` (`modules/`, `common/`, `config/`), Prisma schema and seeds in `prisma/`.
- `apps/web/` — Next.js frontend. App Router pages in `src/app/`, shared UI in `src/components/`, helpers in `src/lib/`, static files in `public/`.
- `docs/` — architecture, auth/security, and integration notes.
- `scripts/` — deployment and automation helpers.
- `infra/` — reverse-proxy and infrastructure config.
- Root configs: `docker-compose*.yml`, `.env.example`, `package.json` (npm workspaces).

Colocate tests with source as `*.spec.ts`; keep modules small and feature-scoped.

## Build, Test, and Development Commands
- `npm install` — install all workspace dependencies (Node >= 22).
- `npm run dev` — run API and web together; `dev:api` / `dev:web` individually.
- `npm run build` — build both workspaces.
- `npm run lint` — ESLint across API and web (`--max-warnings=0`).
- `npm test` — run API Jest suite.
- `npm run db:migrate` / `db:generate` — apply Prisma migrations / regenerate client.
- `npm run infra:up` / `infra:down` — start/stop Postgres, Redis, MinIO.

## Coding Style & Naming Conventions
- TypeScript everywhere; 2-space indentation, single quotes, semicolons.
- Files in `kebab-case` (`store-package.service.ts`); classes in `PascalCase`; variables/functions in `camelCase`; constants in `UPPER_SNAKE_CASE`.
- NestJS: one module per feature with controller/service/DTOs. DTOs use `class-validator`.
- Run `npm run lint` before committing; do not hand-format around ESLint/Prettier.

## Testing Guidelines
- Framework: Jest (`@nestjs/testing`) for the API; no web test runner configured.
- Name tests descriptively: `it("rejects expired cards")`.
- Cover new behavior with at least one spec; keep the suite green before a PR.

## Commit & Pull Request Guidelines
- Imperative, scoped commits: `feat(store): ...`, `fix(api): ...`, `docs(readme): ...`, `refactor(web): ...`.
- Keep commits focused; separate refactors from behavior changes.
- Every change must be committed with an appropriate commit message; do not leave work uncommitted.
- PRs need a clear description, linked issue, and screenshots for UI changes; ensure lint/build pass.

## Security & Configuration
- Never commit secrets; use `.env` (gitignored) and document keys in `.env.example`.
- Auth/session/OTP changes must update `docs/auth-security.md` and append to `docs/auth-changelog.md`.
- Inquiry/identity rules (national-ID identity, verified phones/cards, payment-before-inquiry, merge, no-delete) live in `docs/inquiry-user-flow.md`; update it whenever these rules change.
- Audit log / system history (categories, logged events, retention months, CSV export, no-FK persistence) lives in `docs/audit-log.md`; update it whenever those rules change.
- Support/ticket/chat rules live in `docs/support-system.md`; notification/SMS/email rules and billing live in `docs/notification-system.md`. Any change to these systems must update the matching doc in the same change.
- MeliPayamak SMS (OTP + shared-line notifications) lives in `docs/sms-melipayamak.md`; the AI product-ad tool lives in `docs/ai-product-ads.md`. Update them with any change to those features.
- Responsive/tablet/mobile UI rules (breakpoints, RTL, panel nav, chat, tables) live in `docs/responsive-ui.md`. Any change to those layout patterns must update that doc in the same change.
