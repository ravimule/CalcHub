# Architecture

## Calculation model

`src/engine.ts` defines the calculator contract, reusable field constructors, shared validation and result structures. Each feature module exports declarative tool definitions containing metadata, fields, formula copy and a pure calculation function. Precision-sensitive investment engines use Decimal.js.

`src/registry.ts` is the single application catalogue. It verifies unique slugs and drives homepage cards, category navigation, search, detail pages, related recommendations and static generation.

## Interface

`src/App.tsx` handles the static path router and reusable directory/detail layouts. The application does not need a routing dependency or server rewrite. Native links point to independently generated folders.

Preferences contain only theme, favourite slugs and recent calculator slugs. Inputs are not persisted. Share parameters are created only when the user clicks the share action. Password and UUID results are generated only after an explicit action and never placed in URLs.

Recharts is dynamically imported from `src/components/ResultChart.tsx`. This keeps its rendering engine out of the initial application chunk. CSS and fonts are local and do not trigger third-party requests.

## Static generation

The production build has three stages:

1. Vite creates the browser bundle in `dist`.
2. Vite creates an SSR rendering module in `.ssr`.
3. `scripts/generate.mjs` renders every registry route, adds canonical and Open Graph metadata, structured data, sitemap, robots, 404, `.nojekyll` and a versioned service worker.

This produces clean, refresh-safe paths for GitHub Pages without hash routing.

`npm run export:branch` additionally copies the compiled entry page, assets and 404 fallback into the repository root. This compatibility export supports GitHub Pages repositories configured to deploy directly from the main branch. `index.template.html` is restored automatically before development and production builds.

## Configuration

- `src/config/site.ts` centralizes the name, repository, production origin and base path.
- `src/config/taxation` stores enacted rules by financial/tax year with official sources.
- `src/config/interest-rates` stores dated scheme defaults.
- `vite.config.ts` accepts `BASE_PATH` for repository or custom-domain deployments.
- `SITE_ORIGIN` controls canonical URLs and the sitemap during generation.

## Failure handling

Shared validation rejects empty, non-finite, out-of-range and excessively large inputs. Feature engines add domain checks such as infeasible loan payments and invalid dates. UI errors replace results through an ARIA live region.

The service worker uses a build-specific cache key, removes older caches on activation and prefers the network. This prevents historical tax bundles from remaining indefinitely after a new deployment.
