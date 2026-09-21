<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Lessons learned (2026-09-21)
- npm postinstall binary downloads (Prisma engines) fail through the egress proxy with ECONNRESET — Node's https ignores the proxy env. Workaround: download engine binaries with curl (proxy-aware) from https://binaries.prisma.sh/all_commits/<commit>/<platform>/, gunzip, place in node_modules/@prisma/engines/ with platform-suffixed names (query-engine-<plat>, schema-engine-<plat>, libquery_engine-<plat>.so.node). The library download URL uses the generic name libquery_engine.so.node. Then set PRISMA_QUERY_ENGINE_LIBRARY / PRISMA_QUERY_ENGINE_BINARY / PRISMA_SCHEMA_ENGINE_BINARY in .env so the CLI never hits the network. Commit hash comes from @prisma/engines-version in node_modules.
- Pinned prisma@6 + @prisma/client@6: the default-installed prisma v8 (8.0.0-rc) is a rewritten "Developer Platform" CLI without generate/migrate commands. Do not upgrade without checking.
- This Next.js version renamed middleware.ts → proxy.ts (export `proxy`). Route handler `params` is a Promise. Read node_modules/next/dist/docs before framework work.
