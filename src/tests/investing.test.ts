import { describe, expect, it } from 'vitest'
import { defaults } from '../engine'
import { investing } from '../features/investing'

type Sample = [string, Record<string, number | string>, string | number]

function calculate(name: string, overrides: Sample[1] = {}) {
  const module = investing.find((t) => t.title === name)
  if (!module) throw new Error('Unknown test module ' + name)
  const values = Object.fromEntries(
    Object.entries(overrides).map(([key, value]) => [key, String(value)]),
  )
  return module.calculate({ ...defaults(module), ...values })
}

describe('Loan and investment examples', () => {
  // The EMI, XIRR, compound interest and goal contributions use the published
  // Microsoft PMT/XIRR and Investor.gov examples cited in the engine metadata.
  // Remaining small case fixtures have independently hand-computable results.
  const cases: Sample[] = [
    ['EMI Calculator', { principal: 10000, rate: 8, months: 10 }, 1037.03],
    [
      'Home Loan Calculator',
      { price: 240000, deposit: 120000, rate: 0, months: 120 },
      1000,
    ],
    [
      'Personal Loan Calculator',
      { principal: 12000, rate: 0, months: 12, fee: 300 },
      1000,
    ],
    [
      'Car Loan Calculator',
      { price: 12000, deposit: 2000, rate: 0, months: 10 },
      1000,
    ],
    [
      'Education Loan Calculator',
      { principal: 12000, rate: 12, grace: 12, months: 1 },
      13574.4,
    ],
    [
      'Business Loan Calculator',
      { principal: 10000, fee: 200, rate: 0, months: 12 },
      850,
    ],
    [
      'Loan Eligibility Calculator',
      { income: 10000, existing: 500, limit: 30, rate: 0, months: 12 },
      30000,
    ],
    [
      'Loan Affordability Calculator',
      { payment: 1000, down: 2000, rate: 0, months: 10 },
      12000,
    ],
    [
      'Loan Prepayment Calculator',
      { principal: 10000, rate: 12, months: 1, extra: 5000 },
      50,
    ],
    [
      'Loan Comparison Calculator',
      { principal: 10000, a: 0, b: 0, ma: 10, mb: 20, fa: 100, fb: 200 },
      'Offer A',
    ],
    [
      'Loan Refinance Calculator',
      { principal: 10000, old: 12, remaining: 1, rate: 0, months: 1, fee: 10 },
      90,
    ],
    ['Loan Tenure Calculator', { principal: 1000, rate: 0, payment: 300 }, 4],
    [
      'Interest Rate Calculator',
      { principal: 10000, months: 1, payment: 10100 },
      12,
    ],
    [
      'Flat vs Reducing Interest Calculator',
      { principal: 10000, flat: 6, rate: 0, months: 12 },
      600,
    ],
    [
      'Loan Amortization Schedule',
      { principal: 10000, rate: 8, months: 10 },
      1037.03,
    ],
    [
      'Credit Card Repayment Calculator',
      { principal: 1010, rate: 12, payment: 1030 },
      1,
    ],
    [
      'Debt Repayment Calculator',
      { a: 1000, b: 1000, ra: 0, rb: 0, mina: 50, minb: 50, budget: 500 },
      4,
    ],
    ['SIP Calculator', { monthly: 100, growth: 0, years: 2 }, 2400],
    [
      'Step-up SIP Calculator',
      { monthly: 100, growth: 0, years: 2, step: 10 },
      2520,
    ],
    [
      'SWP Calculator',
      { fund: 10000, withdraw: 100, growth: 0, years: 1 },
      8800,
    ],
    [
      'STP Calculator',
      { fund: 10000, withdraw: 2000, growth: 0, destination: 0, years: 1 },
      10000,
    ],
    ['Lumpsum Calculator', { initial: 100, growth: 5, years: 2 }, 110.25],
    [
      'Mutual Fund Returns Calculator',
      { units: 10, buy: 100, sell: 120, distribution: 100, period: 1 },
      30,
    ],
    ['CAGR Calculator', { initial: 100, final: 121, period: 2 }, 10],
    [
      'XIRR Calculator',
      {
        flows:
          '2008-01-01,-10000\n2008-03-01,2750\n2008-10-30,4250\n2009-02-15,3250\n2009-04-01,2750',
      },
      37.34,
    ],
    ['Absolute Returns Calculator', { initial: 200, final: 150 }, -25],
    ['ROI Calculator', { initial: 100, costs: 20, proceeds: 180 }, 50],
    ['Simple Interest Calculator', { initial: 100, rate: 5, period: 2 }, 10],
    [
      'Compound Interest Calculator',
      { initial: 100, rate: 5, years: 2, frequency: 1 },
      110.25,
    ],
    [
      'Future Value Calculator',
      { initial: 100, deposit: 10, growth: 10, years: 2 },
      142,
    ],
    ['Present Value Calculator', { future: 121, growth: 10, period: 2 }, 100],
    [
      'Investment Goal Calculator',
      {
        target: 50000,
        initial: 0,
        growth: 100 * ((1 + 0.06 / 12) ** 12 - 1),
        years: 18,
      },
      129.08,
    ],
    [
      'Financial Independence and Retirement Calculator',
      { spending: 600000, draw: 4 },
      15000000,
    ],
    [
      'Inflation-adjusted Returns Calculator',
      { growth: 10, inflation: 5 },
      4.76,
    ],
    ['Stock Average Price Calculator', { q1: 10, p1: 100, q2: 30, p2: 80 }, 85],
    [
      'Stock Profit and Loss Calculator',
      { quantity: 10, buy: 100, sell: 90, charges: 15 },
      -115,
    ],
    ['Dividend Yield Calculator', { dividend: 4, price: 80 }, 5],
    [
      'Portfolio Allocation Calculator',
      { equity: 100, debt: 50, cash: 50 },
      200,
    ],
    [
      'Indian Stock Brokerage Calculator',
      {
        quantity: 100,
        buy: 100,
        sell: 110,
        broker: 0.1,
        cap: 8,
        buyTax: 0.1,
        sellTax: 0.1,
        exchange: 0.01,
        reg: 0,
        stamp: 0.05,
        gst: 18,
        other: 1,
      },
      951.64,
    ],
  ]

  it('has a distinct reference fixture for each of the 39 modules', () => {
    expect(investing).toHaveLength(39)
    expect(cases.map(([name]) => name).sort()).toEqual(
      investing.map((t) => t.title).sort(),
    )
  })

  it.each(cases)(
    '%s matches the independent example',
    (name, inputs, target) => {
      expect(calculate(name, inputs).value).toEqual(target)
    },
  )

  it.each(investing.map((module) => [module.title] as const))(
    '%s accepts its defaults and rejects missing inputs',
    (name) => {
      expect(() => calculate(name)).not.toThrow()
      const module = investing.find((t) => t.title === name)!
      expect(() => module.calculate({})).toThrow()
    },
  )

  it('tidies principal, interest and balances throughout the amortization schedule', () => {
    const rows = calculate('Loan Amortization Schedule', {
      principal: 12000,
      rate: 12,
      months: 12,
    }).table!.rows as number[][]
    expect(rows[0][2]).toBe(120)
    expect(rows[11][4]).toBe(0)
    expect(rows.reduce((total, row) => total + row[3], 0)).toBeCloseTo(12000, 0)
    expect(
      rows.every((row) => Math.abs(row[1] - row[2] - row[3]) < 0.011),
    ).toBe(true)
  })
  it('rejects a payment that only covers interest', () => {
    expect(() =>
      calculate('Loan Tenure Calculator', {
        principal: 12000,
        rate: 12,
        payment: 120,
      }),
    ).toThrow(/interest/)
  })
  it('rejects down payment above asset price', () => {
    expect(() =>
      calculate('Car Loan Calculator', { price: 1000, deposit: 1001 }),
    ).toThrow(/Down payment/)
  })
  it('separates education interest serviced during the moratorium', () => {
    expect(
      calculate('Education Loan Calculator', {
        principal: 12000,
        rate: 12,
        grace: 12,
        months: 1,
        interest: 'Paid during study',
      }).value,
    ).toBe(12120)
  })
  it('accounts for a smaller last payment', () => {
    expect(
      calculate('Credit Card Repayment Calculator', {
        principal: 1000,
        rate: 12,
        payment: 700,
      }).rows[0][1],
    ).toBe(13.1)
  })
  it('clears prepayment in full and after zero-interest instalments', () => {
    const result = calculate('Loan Prepayment Calculator', {
      principal: 12000,
      rate: 0,
      extra: 12000,
      months: 12,
    })
    expect(result.value).toBe(0)
    expect(result.rows[0][1]).toBe(0)
  })
  it('rejects a monthly budget below required minimums', () => {
    expect(() =>
      calculate('Debt Repayment Calculator', { budget: 100 }),
    ).toThrow(/minimum/)
  })
  it('differentiates start and end of month contributions', () => {
    const early = Number(
      calculate('SIP Calculator', { timing: 'Beginning of month' }).value,
    )
    const late = Number(
      calculate('SIP Calculator', { timing: 'End of month' }).value,
    )
    expect(early).toBeCloseTo(late * 1.01, 1)
  })
  it('caps total withdrawals when the source fund runs out', () => {
    const result = calculate('SWP Calculator', {
      fund: 550,
      withdraw: 200,
      growth: 0,
      years: 2,
    })
    expect(result.value).toBe(0)
    expect(result.rows).toContainEqual(['Total withdrawn', 550])
    expect(result.rows).toContainEqual(['Source exhausted in month', 3])
  })
  it('combines cash flows on the same day and supports negative XIRR', () => {
    expect(
      calculate('XIRR Calculator', {
        flows: '2022-01-01,-60;2023-01-01,80;2022-01-01,-40',
      }).value,
    ).toBe(-20)
  })
  it.each([
    '2023-02-29,-100;2024-02-29,120',
    '2022-01-01,100;2023-01-01,120',
    '2022-01-01,-100;2023-01-01,140;2024-01-01,-10',
  ])('rejects unsupported XIRR schedule %s', (flows) => {
    expect(() => calculate('XIRR Calculator', { flows })).toThrow()
  })
  it('supports a total loss and rejects a zero return denominator', () => {
    expect(calculate('CAGR Calculator', { final: 0 }).value).toBe(-100)
    expect(() => calculate('CAGR Calculator', { initial: 0 })).toThrow()
  })
  it('requires positive holdings and a feasible portfolio target', () => {
    expect(() =>
      calculate('Portfolio Allocation Calculator', {
        equity: 0,
        debt: 0,
        cash: 0,
      }),
    ).toThrow(/holding/)
    expect(() =>
      calculate('Portfolio Allocation Calculator', {
        stockPct: 70,
        debtPct: 40,
      }),
    ).toThrow(/100%/)
  })
})
