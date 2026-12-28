# Stack for Docker

Research for [issue #6](https://github.com/davd-snchz/techie/issues/6). Checked on 2026-12-28. Version numbers and dates come from the npm registry unless another source is given. The choice itself belongs to [issue #9](https://github.com/davd-snchz/techie/issues/9).

## Summary

- **Every shortlisted framework can host all of Techie in one Node container.** Next.js, SvelteKit and TanStack Start all give a route the raw web `Request` and take back a `Response`, which is what the MCP SDK and Better Auth expect. A separate API or MCP container is optional.
- **Better Auth is the best fit found for sign-in.** It covers Google, emailed codes and an OAuth authorization server for MCP, inside the app and in the same Postgres. Its cost is a fast release pace and many security advisories: updates cannot be left for months.
- **The sign-in library narrows the database choice little.** Better Auth works with Drizzle, Kysely and Prisma, but Prisma 8 needs Prisma's own adapter and is days old.
- **A separate identity server is the heavy path.** Keycloak plans for about 1250 MB of memory and Logto recommends 8 GiB.
- **Memory use of each framework is not published anywhere we found.** It has to be measured, not looked up.

### Shortlist

| | A. SvelteKit | B. TanStack Start | C. Next.js |
| --- | --- | --- | --- |
| UI library | Svelte 5 | React | React |
| Database | Drizzle or Kysely | Drizzle or Kysely | Drizzle or Kysely |
| Sign-in and OAuth server | Better Auth | Better Auth | Better Auth |
| English and Spanish | Paraglide | Paraglide | next-intl |
| Main gain | Small runtime, simple deployment | React without tying to one host | Largest feature set, detailed self-hosting docs |
| Main cost | Version 3 is under three months old; smaller ecosystem than React (our judgement) | Many small packages; supply-chain attack in May 2026 | Largest package; most security advisories; more caching rules to learn |

### Open choices for David

1. **Svelte or React?** This decides most of the rest. React opens B and C and React Three Fiber; Svelte opens A and Threlte. Three.js and PixiJS work with either.
2. **Drizzle or Kysely?** Schema in TypeScript with generated SQL migrations, or a thin typed query builder with migrations written by hand.
3. **If Drizzle: stable 0.45 or the 1.0 release candidate?** Starting on 0.45 means a known migration later.
4. **Sign-in inside the app (Better Auth), or a separate identity server?** The first is lighter; the second separates credentials from the app but adds a container and memory.
5. **Accept open client registration (DCR) for MCP, or only Client ID Metadata Documents (CIMD)?** CIMD is the current recommendation; DCR reaches older clients but lets anyone register a client.
6. **How will security updates be applied?** Every option here needs prompt patching on a home server.

## Web framework

| Framework | Latest | Released | Licence | Notes |
| --- | --- | --- | --- | --- |
| [Next.js](https://registry.npmjs.org/next/latest) | 16.5.3 | 2026-12-17 | MIT | React |
| [SvelteKit](https://registry.npmjs.org/@sveltejs/kit/latest) | 3.7.0 | 2026-12-22 | MIT | [3.0.0](https://registry.npmjs.org/@sveltejs/kit) came out on 2026-10-01 |
| [TanStack Start](https://registry.npmjs.org/@tanstack/react-start/latest) | 1.170.3 | 2026-12-23 | MIT | React; ["TanStack Start is stable"](https://tanstack.com/start/latest/docs/framework/react/overview) |
| [React Router](https://registry.npmjs.org/react-router/latest) | 8.5.5 | 2026-12-16 | MIT | React; full-stack in [framework mode](https://reactrouter.com/start/modes) |
| [Nuxt](https://registry.npmjs.org/nuxt/latest) | 4.7.1 | 2026-11-30 | MIT | Vue |
| [Astro](https://registry.npmjs.org/astro/latest) | 7.5.3 | 2026-12-21 | MIT | Content-first |
| [Hono](https://registry.npmjs.org/hono/latest) | 5.0.6 | 2026-12-26 | MIT | Server only; would pair with a Vite app |

### The three needs

- **Canvas or WebGL view.** This runs in the browser, so no framework blocks it. [Three.js](https://registry.npmjs.org/three/latest) and [PixiJS](https://registry.npmjs.org/pixi.js/latest) have no framework dependency. Declarative wrappers do: [React Three Fiber 9.8.2](https://registry.npmjs.org/@react-three/fiber/latest) needs React `>=19 <19.4`, so it can hold back a React upgrade, and [Threlte 8.7.0](https://registry.npmjs.org/@threlte/core/latest) needs Svelte 5 or later. Whether the Galaxy needs WebGL at all is for issue #11.
- **Public Feed.** It needs server rendering so visitors without an account, and search engines, get the content. [Next.js](https://nextjs.org/docs/app/guides/self-hosting), [TanStack Start](https://tanstack.com/start/latest/docs/framework/react/overview) and [React Router](https://reactrouter.com/start/modes) document it. SvelteKit exposes it as a [per-page `ssr` option](https://svelte.dev/docs/kit/routing).
- **MCP endpoint.** The MCP TypeScript SDK v2 returns a handler with a web-standard [`fetch`](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard). It fits [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [SvelteKit `+server` files](https://svelte.dev/docs/kit/routing) and [TanStack server routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes). The SDK also has Express, Hono and Fastify packages ([v2 docs](https://ts.sdk.modelcontextprotocol.io/v2/)).

### Trade-offs

**SvelteKit**

- The [Node adapter](https://svelte.dev/docs/kit/adapter-node) needs only the build folder, `package.json` and production dependencies. It handles `SIGTERM` and waits up to 30 seconds by default.
- Behind a proxy, `ORIGIN` or the forwarded-header variables must be set, and request bodies are limited to 512 kB by default ([same page](https://svelte.dev/docs/kit/adapter-node)).
- Better Auth documents [SvelteKit 3](https://better-auth.com/docs/integrations/svelte-kit). It does not fill in the session for you: that is a few lines in a hook.

**TanStack Start**

- Server functions and server routes are part of the stable product; [React Server Components are experimental](https://tanstack.com/start/latest/docs/framework/react/overview).
- On 2026-05-11, [malware was published in 42 `@tanstack/*` packages](https://github.com/TanStack/router/security/advisories/GHSA-g7cv-rxg3-hmpx) through its release pipeline. Lockfiles and a delay before taking new versions reduce this kind of risk in any npm stack.

**Next.js**

- [Self-hosting is documented in depth](https://nextjs.org/docs/app/guides/self-hosting). A single instance with a persistent disk needs no extra cache service. A reverse proxy is recommended, and it must not buffer streamed responses.
- [Standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) copies only the files needed, which avoids shipping the whole package. `public` and `.next/static` must be copied by hand.
- Four critical remote-code-execution advisories in 2026 touch features usable on Linux: image optimization ([AVIF](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4), [SVG](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw)), [`use cache`](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr) and [`next/og`](https://github.com/vercel/next.js/security/advisories/GHSA-vcvr-r3jv-pc5j). All are fixed in 16.4.1 or earlier. Techie could turn image optimization off.

**Published advisories since 2025-12-28** (counted through the GitHub API; more popular projects also get more scrutiny, so this is a signal of upkeep, not a safety score):

| Repository | Total | High or critical |
| --- | --- | --- |
| [Next.js](https://github.com/vercel/next.js/security/advisories) | 59 | 25 |
| [SvelteKit](https://github.com/sveltejs/kit/security/advisories) | 34 | 6 |
| [React Router](https://github.com/remix-run/react-router/security/advisories) | 26 | 13 |
| [TanStack Router and Start](https://github.com/TanStack/router/security/advisories) | 3 | 2 |

**Not on the shortlist**

- *React Router 8*: a sound third React option. It covers the same ground as TanStack Start, so it is the fallback for B.
- *Nuxt*: capable, but brings in Vue for no gain specific to Techie.
- *Astro*: aimed at content sites, while Techie is mostly signed-in, interactive screens.
- *Hono with a Vite app*: the smallest server, but routing, server rendering and page data must be assembled by hand.

The reasons in this list are judgement, not sourced facts.

## Database access and migrations

Use Postgres 18 or 19. [Version 18 is supported until 2030-11 and 19, released in 2026-11, until 2031-11](https://endoflife.date/postgresql) (secondary source). Version 18 is the cautious pick, because 19 is still at 19.0.

| | Drizzle | Kysely | Prisma |
| --- | --- | --- | --- |
| Latest | [0.45.4](https://registry.npmjs.org/drizzle-orm/latest); [1.0.0-rc.6](https://github.com/drizzle-team/drizzle-orm/releases) | [0.29.10](https://registry.npmjs.org/kysely/latest) | [8.0.1](https://github.com/prisma/prisma/releases/tag/v8.0.1), 2026-12-22 |
| Source of truth | TypeScript schema | Database; types written or [generated](https://registry.npmjs.org/kysely-codegen/latest) | Prisma schema |
| Migrations | [SQL files generated](https://orm.drizzle.team/docs/migrations), then applied by CLI or by the app at start | [Written by hand](https://github.com/kysely-org/kysely/blob/master/site/docs/migrations.mdx), run from code or CLI | [`migrate deploy`](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production) (page for version 7) |
| Package size, unpacked | 10.5 MB, no dependencies | 1.8 MB, no dependencies | Version 8 is split over several packages |
| Better Auth | [Adapter included](https://registry.npmjs.org/@better-auth/drizzle-adapter/latest); accepts 0.45.2+ and 1.0 RCs | [Built in](https://better-auth.com/docs/concepts/database) | Better Auth's adapter stops at [version 7](https://registry.npmjs.org/@better-auth/prisma-adapter/latest); Prisma ships [its own for 8](https://registry.npmjs.org/@prisma/orm-better-auth/latest) |

- **Drizzle** gives reviewable SQL with the least manual work. Its 1.0 has been in release candidates since [2026-04-30](https://registry.npmjs.org/drizzle-orm), and [rc.6 still had breaking changes](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.6).
- **Kysely** stays closest to SQL. Better Auth's own `migrate` command [works only with its built-in Kysely adapter](https://better-auth.com/docs/concepts/database); with Drizzle or Prisma you generate the schema and migrate through the ORM. Two migration histories, Better Auth's and Techie's, would then need an agreed order.
- **Prisma 8** is a new generation whose first stable release is six days old. Its Better Auth adapter accepts Better Auth `>=1.7.22 <1.8.0`, so Better Auth 1.8 (now in beta) needs an adapter update first. Version 7 [gets fixes for 18 months](https://github.com/prisma/prisma/releases/tag/v8.0.1). Worth waiting on.

For Docker Compose, a one-off migration step before the app starts works with all three and keeps a failed migration from half-starting the app (our recommendation, not a sourced rule).

## Sign-in

Techie needs Google, emailed one-time codes, and an OAuth authorization server for MCP clients.

### What MCP clients ask of the authorization server

Issue #8 covers this in depth. What matters for the stack:

- The [MCP 2026-07-28 specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) requires OAuth 2.1, Protected Resource Metadata and server metadata discovery. Tokens must be checked as issued for this server.
- Client ID Metadata Documents (CIMD) are a SHOULD. Dynamic Client Registration (DCR) is a MAY and [deprecated](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization).
- [Claude](https://claude.com/docs/connectors/building/authentication) accepts either. It uses CIMD only when the metadata advertises both CIMD support and the `none` token authentication method. PKCE with S256 is required.
- [ChatGPT](https://developers.openai.com/apps-sdk/build/auth) prefers CIMD, still supports DCR, and also requires S256.
- So Google alone is not enough: Techie, or a service beside it, must issue its own tokens.

### Options

| Option | Google | Emailed code | OAuth server for MCP | Extra container |
| --- | --- | --- | --- | --- |
| **Better Auth** 1.7.32 | [Yes](https://better-auth.com/docs/authentication/google) | [Yes](https://better-auth.com/docs/plugins/email-otp) | [Yes](https://better-auth.com/docs/plugins/mcp): CIMD, and DCR if enabled | No |
| **Auth.js** | [Popular services](https://github.com/nextauthjs/next-auth); Google not checked by name | Not checked | None found | No |
| **node-oidc-provider** 9.16.4 | No, build it | No, build it | [Yes](https://github.com/panva/node-oidc-provider): DCR stable, CIMD experimental | No |
| **Logto** (self-hosted) | Social sign-in; Google not checked by name | [Sign-up confirmed](https://docs.logto.io/end-user-flows/sign-up-and-sign-in/sign-up); sign-in not checked | [CIMD](https://docs.logto.io/integrate-logto/third-party-applications/dynamic-apps); no general DCR found | Yes |
| **Keycloak** | Not checked | Not checked | [DCR supported; CIMD and resource indicators experimental](https://www.keycloak.org/securing-apps/mcp-authz-server) | Yes |
| **SuperTokens** | Not checked | Not checked | [Managed service only](https://supertokens.com/docs/authentication/ai-authentication) | Yes |
| **Pocket ID** | No | No, [passkeys only](https://github.com/pocket-id/pocket-id) | Not checked | Yes |

**Better Auth** is the only option found that meets all three needs without another container.

- Emailed codes [default](https://better-auth.com/docs/plugins/email-otp) to 6 digits, 5 minutes and 3 attempts, and create the account on first use. They are **stored as plain text by default**: change that setting.
- The [`mcp()` plugin](https://better-auth.com/docs/plugins/mcp) includes the OAuth server; do not also add `oauthProvider()`. CIMD is a separate package, `@better-auth/cimd`. DCR is off unless enabled. Techie must build the sign-in and consent pages.
- **Compatibility trap.** The [MCP plugin example](https://better-auth.com/docs/plugins/mcp) sets `legacy: "reject"`, which accepts only MCP 2026-07-28. Claude's docs list the [2025 authorization specifications](https://claude.com/docs/connectors/building/index) as the ones it follows. The SDK's own default, [`legacy: "stateless"`](https://ts.sdk.modelcontextprotocol.io/v2/serving/legacy-clients), also serves older clients. Test with real clients before copying the example.
- Its bundled CIMD fetcher [works on Node.js](https://better-auth.com/docs/plugins/mcp); Bun and Deno need their own safe version. This favours Node as the runtime.
- [Rate limits](https://better-auth.com/docs/concepts/rate-limit) are kept in memory by default and depend on the client IP, so the proxy or tunnel headers must be configured.
- **Security record.** Its [advisories page](https://github.com/better-auth/better-auth/security/advisories) lists at least 30 since 2026-05-31. Several touch what Techie would use: [reuse of an authorization code](https://github.com/better-auth/better-auth/security/advisories/GHSA-7w99-5wm4-3g79) and a [race on the emailed-code attempt limit](https://github.com/better-auth/better-auth/security/advisories/GHSA-2f9c-7xj7-gh55), the latter fixed in 1.7.16. Many others are in plugins Techie does not need. Install few plugins and update often.

**Others**

- *Auth.js* is now [part of Better Auth, which it recommends for new projects](https://github.com/nextauthjs/next-auth).
- *node-oidc-provider* is a strong, [certified](https://github.com/panva/node-oidc-provider) protocol library, but accounts, Google, codes and sessions would all be ours to write. It is the fallback if Better Auth's OAuth server disappoints.
- *Lucia* is [deprecated](https://registry.npmjs.org/lucia/latest) and *Arctic* is [no longer supported](https://registry.npmjs.org/arctic/latest).
- *Logto* is the most complete separate service found, at the memory cost below.

## English and Spanish interface

| Library | Fits | Notes |
| --- | --- | --- |
| [Paraglide](https://paraglidejs.com/) 3.5.1 | SvelteKit, TanStack Start, React Router, Astro | Compiles messages to typed functions, so unused ones are dropped from the bundle. Handles plurals and per-request locale on the server. Unused *locales* are not dropped by default. |
| [next-intl](https://next-intl.dev/docs/routing/setup) 4.17.5 | Next.js | Locale in the URL (`/en`, `/es`) or by domain; needs a `[locale]` segment and a proxy file. |
| [use-intl](https://registry.npmjs.org/use-intl/latest) 4.16.2 | Any React app | Runtime messages, without Next.js routing. |
| [react-i18next](https://registry.npmjs.org/react-i18next/latest) 18.0.5 | Any React app | Runtime messages. |

The Svelte CLI [sets up Paraglide](https://svelte.dev/docs/cli/paraglide), and TanStack's docs [recommend it](https://tanstack.com/router/latest/docs/framework/react/guide/internationalization-i18n). With two languages, i18n does not separate the shortlisted stacks. Emails and MCP error messages need translating too, so the library must also work outside pages.

## Memory and image size

### Images

Compressed download size for amd64, from the Docker Hub API on 2026-12-28. Size on disk is larger.

| Image | Compressed |
| --- | --- |
| [`node:24`](https://hub.docker.com/_/node) | 410 MB |
| `node:24-slim` | 81 MB |
| `node:26-slim` | 87 MB |
| `node:24-alpine`, `node:26-alpine` | 63 MB |
| [`oven/bun:slim`](https://hub.docker.com/r/oven/bun) | 116 MB |
| [`postgres:18`](https://hub.docker.com/_/postgres) | 169 MB |
| `postgres:18-alpine` | 123 MB |
| [`svhd/logto`](https://hub.docker.com/r/svhd/logto) | 172 MB |
| [`keycloak/keycloak`](https://hub.docker.com/r/keycloak/keycloak) | 265 MB |

Node 24 is in maintenance until 2028-04-30, and Node 26 has been the active LTS since 2026-10-28, supported until 2029-04-30 ([schedule](https://github.com/nodejs/Release/blob/main/schedule.json)). Node 26 suits a new project.

A multi-stage build with a `slim` or `alpine` base matters more than the framework. Unpacked npm sizes give a rough idea of the rest: [Next.js 199 MB](https://registry.npmjs.org/next/latest), [SvelteKit 1.6 MB](https://registry.npmjs.org/@sveltejs/kit/latest), [React Router 3.1 MB](https://registry.npmjs.org/react-router/latest). These are not image sizes: Next.js standalone ships only part of its package, and the others bundle or install further dependencies.

### Memory

- **Framework:** no comparable first-party figure found for idle or loaded memory. Next.js documents a [50 MB default in-memory cache](https://nextjs.org/docs/app/guides/self-hosting), which can be turned off, and warns that image optimization on glibc may need extra setup to avoid high memory use.
- **Postgres:** [`shared_buffers` defaults to 128 MB](https://www.postgresql.org/docs/18/runtime-config-resource.html) and `work_mem` to 4 MB per operation. The defaults are fine to start with at Techie's size (our judgement).
- **Keycloak:** [1250 MB base](https://www.keycloak.org/high-availability/single-cluster/concepts-memory-and-cpu-sizing), a figure that includes caches for 10,000 sessions.
- **Logto:** recommended minimum of [2 vCPU, 8 GiB of memory and 256 GiB of disk](https://docs.logto.io/logto-oss/get-started-with-oss). Real use may be far lower; not measured.
- **Limits:** set a memory limit per container in Compose, and cap Node's heap below it with [`--max-old-space-size`](https://nodejs.org/api/cli.html).

The smallest layout is two containers, app and Postgres, plus whatever issue #7 picks to expose them.

## Not verified

- Memory of each framework under Node. A small spike with the same page in the finalists would settle it.
- Final image sizes. Nothing was built.
- Better Auth's MCP plugin against real Claude and ChatGPT clients, including Claude Code's sign-in redirect to a [local port that changes each time](https://claude.com/docs/connectors/building/authentication).
- Whether a Better Auth MCP server set to `legacy: "stateless"` works end to end with older clients. The two documents were read; the combination was not run.
- The cells marked "not checked" in the sign-in table.
- Postgres 19 with Drizzle, Kysely and Better Auth.
