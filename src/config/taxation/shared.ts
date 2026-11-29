export type Band = readonly [lowerBound: number, rate: number]
export interface TaxYear {
  label: string
  from: string
  through: string
  status: 'Enacted'
  verified: string
  sources: string[]
  newSlabs: Band[]
  rebateThreshold: number
  rebateCap: number
  expandedMetro: boolean
}

export const ordinaryRules = {
  oldStandard: 50_000, newStandard: 75_000, oldRebateThreshold: 500_000, oldRebateCap: 12_500,
  oldBasicExemption: [250_000, 300_000, 500_000], oldMiddleBoundary: 500_000, oldTopBoundary: 1_000_000,
  deduction80C: 150_000, deductionNps: 50_000, medical: 25_000, seniorMedical: 50_000,
  cess: 0.04, surcharge: [[5_000_000, 0.10], [10_000_000, 0.15], [20_000_000, 0.25], [50_000_000, 0.37]] as Band[],
  newSurchargeCap: 0.25,
}
export const portal = 'https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1'
export const act2026 = 'https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1'
export const statute = 'https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf'
export const hraRules2026 = 'https://www.incometaxindia.gov.in/documents/20117/13428530/notification-22-2026%2B1.pdf/4fb75298-2d6d-e61d-bf57-1a7195245db3'
