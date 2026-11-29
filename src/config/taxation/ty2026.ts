import { act2026, hraRules2026, statute, type TaxYear } from './shared'
import { fy2025 } from './fy2025'
export const ty2026: TaxYear = {
  ...fy2025, label: 'Tax year 2026–27', from: '2026-04-01', through: '2027-03-31', verified: '2026-11-29',
  expandedMetro: true, sources: [act2026, statute, hraRules2026],
}
