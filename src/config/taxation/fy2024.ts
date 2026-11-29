import type { TaxYear } from './shared'
export const fy2024: TaxYear = {
  label: 'FY 2024–25 · AY 2025–26', from: '2024-04-01', through: '2025-03-31', status: 'Enacted', verified: '2026-11-29',
  newSlabs: [[0, 0], [300000, .05], [700000, .10], [1000000, .15], [1200000, .20], [1500000, .30]],
  rebateThreshold: 700000, rebateCap: 25000, expandedMetro: false,
  sources: ['https://incometaxindia.gov.in/Documents/Finance-No.2-Act-2024.pdf','https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-3'],
}
