import { portal, type TaxYear } from './shared'
export const fy2025: TaxYear = {
  label: 'FY 2025–26 · AY 2026–27', from: '2025-04-01', through: '2026-03-31', status: 'Enacted', verified: '2026-11-29',
  newSlabs: [[0, 0], [400000, .05], [800000, .10], [1200000, .15], [1600000, .20], [2000000, .25], [2400000, .30]],
  rebateThreshold: 1200000, rebateCap: 60000, expandedMetro: false, sources: [portal],
}
