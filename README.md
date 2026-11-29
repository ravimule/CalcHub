# Numa

Numa is a client-side calculator workbench with 213 calculators across loans, investing, Indian taxation, salary, savings, vehicles, health, dates, mathematics, conversions, property, business, everyday life, education and developer utilities.

All calculations run in the browser. The production site is generated as static HTML and deploys to GitHub Pages without a server, database, paid API, secret or recurring infrastructure cost.

## Technology

- React 19, TypeScript 6 and Vite 8
- Tailwind CSS 4 with an original responsive design system
- Decimal.js for precision-sensitive finance calculations
- Lucide React and Recharts, with charts loaded on demand
- Vitest for formula tests and Playwright with axe-core for desktop, mobile and accessibility checks
- Static route generation, PWA manifest and cache-first offline fallback

## Local development

Requirements are Node.js 24 and npm 10 or newer.

```bash
npm ci
npm run dev
```

The development URL uses the repository base path at `/CalcHub/`.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
npm run test:e2e
```

The production build creates 218 HTML routes, including one for each calculator and the legal/information pages. Current compressed application assets are approximately 141 KB for the main JavaScript, 123 KB for the on-demand chart module, and 6 KB for CSS. Fonts are self-hosted.

## GitHub Pages

The workflow in `.github/workflows/deploy.yml` installs with `npm ci`, runs lint, unit tests and a production build, then publishes `dist` through GitHub Pages.

In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**. The default configuration serves from:

```text
https://ravimule.github.io/CalcHub/
```

No repository secrets are required.

The repository also commits a branch-compatible production entry point and assets. This supports repositories configured with **Deploy from a branch → main → /(root)**. Refresh these files after source changes with:

```bash
npm run export:branch
```

`index.template.html` remains the Vite source document. The export command places the compiled document at `index.html`.

## Custom domain

Set the custom domain in the repository’s Pages settings and configure DNS as documented by GitHub. Then update `origin` and `basePath` in `src/config/site.ts`. Build with root-relative assets:

```bash
BASE_PATH=/ SITE_ORIGIN=https://calculators.example.com npm run build
```

Add the domain as `public/CNAME` if the Pages configuration requires it.

## Add a calculator

1. Add a pure calculation definition to the applicable file in `src/features`.
2. Build it with the field and result helpers from `src/engine.ts`.
3. Add reference examples and invalid-input cases under `src/tests`.
4. Import a new feature collection in `src/registry.ts` when adding a new feature file.
5. Run the full verification commands.

Routes, search, navigation, related tools, sitemap entries and static HTML are generated from the registry.

## Update Indian tax rules and savings rates

Tax rules are versioned in `src/config/taxation`. Add a new financial-year file rather than modifying historical rules, include official URLs and verification dates, then expose it through the selector in `src/features/money.ts`.

Savings defaults are in `src/config/interest-rates`. Add a dated period, retain historical configurations and link the relevant Ministry of Finance or scheme source. Every regulated default must remain editable in the calculator.

## Known limitations

- Professional tax includes only the states whose schedules are encoded and sourced. Unsupported states are disclosed.
- Capital-gains tax covers the explicitly identified listed-equity scenario. Other asset classes and treaty cases require professional review.
- Stamp duty, brokerage, electricity tariffs and exchange rates use user-entered values because they vary by place, provider or time.
- Health tools provide established-formula estimates and do not diagnose conditions.
- Offline use is available after a successful visit. Each release replaces old service-worker caches so updated tax rules are not retained indefinitely.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the internal design and [IMPLEMENTATION.md](IMPLEMENTATION.md) for the completed checklist and test record.
