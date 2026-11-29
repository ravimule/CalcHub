import Decimal from 'decimal.js'
import { type Tool, n, sel, txt, tool, out } from '../engine'

type Inputs = Record<string, string>
type Field = ReturnType<typeof n>
type Pair = [string, number | string]
const msPmt = 'https://support.microsoft.com/en-us/excel/functions/pmt-function'
const msXirr =
  'https://support.microsoft.com/en-us/excel/functions/xirr-function'
const compoundRef =
  'https://www.investor.gov/introduction-investing/investing-basics/glossary/compound-interest'
const fixedLoan =
  'Assumes a fixed nominal annual rate, month-end payments and no lender rounding during the term. Fees are excluded unless entered.'
const projected =
  'Rates are editable assumptions. Results are before tax and fees unless entered. Actual investment returns vary.'
const amount = (key: string, label: string, value: number, min = 0) =>
  n(key, label, value, min, 1e12, 0.01)
const apr = (key = 'rate', label = 'Annual interest rate (%)', value = 9) =>
  n(key, label, value, 0, 100, 0.01)
const years = (value = 10) => n('years', 'Term (whole years)', value, 1, 60, 1)
const months = (
  key = 'months',
  label = 'Repayment term (months)',
  value = 60,
) => n(key, label, value, 1, 720, 1)
const growth = (
  key = 'growth',
  label = 'Expected annual return (%)',
  value = 8,
) => n(key, label, value, -99, 100, 0.01)
const holding = () => n('period', 'Holding period (years)', 5, 0.01, 100, 0.01)
const navStart = amount('initial', 'Initial investment', 100000, 0.01)
const navEnd = amount('final', 'Current investment value', 150000)
const get = (v: Inputs, key: string) => Number(v[key])
const ensure = (ok: boolean, message: string) => {
  if (!ok) throw new Error(message)
}
const round = (x: number) =>
  new Decimal(x).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber()
const money = (label: string, value: number, rows: Pair[] = []) =>
  out(label, round(value), 'INR', rows)
const annualFactor = (rate: number, time: number) =>
  Math.exp(time * Math.log1p(rate / 100))
const monthlyEffective = (annual: number) =>
  Math.expm1(Math.log1p(annual / 100) / 12)
const pvFactor = (rate: number, periods: number) =>
  rate === 0 ? periods : -Math.expm1(-periods * Math.log1p(rate)) / rate
const instalment = (principal: number, annual: number, term: number) =>
  principal / pvFactor(annual / 1200, term)
const series = (rate: number, periods: number) =>
  rate === 0 ? periods : Math.expm1(periods * Math.log1p(rate)) / rate
const loanFormula =
  'Monthly instalment = P × r ÷ [1 − (1 + r)⁻ⁿ], where P is the financed balance, r is annual interest divided by 1,200 and n is the number of payments. At zero interest, divide P by n.'

function repayment(
  principal: number,
  rate: number,
  term: number,
  extra: Pair[] = [],
) {
  const payment = instalment(principal, rate, term)
  const interest = Math.max(0, payment * term - principal)
  return {
    ...money('Monthly instalment', payment, [
      ['Financed balance', round(principal)],
      ['Total interest', round(interest)],
      ['Total repayments', round(payment * term)],
      ...extra,
    ]),
    chart: [
      { label: 'Principal', value: round(principal) },
      { label: 'Interest', value: round(interest) },
    ],
    chartType: 'donut' as const,
  }
}

function loan(
  title: string,
  desc: string,
  fields: Field[],
  formula: string,
  run: (v: Inputs) => ReturnType<typeof out>,
  keywords = '',
  notes = fixedLoan,
) {
  return tool('loans', title, desc, fields, formula, run, {
    keywords,
    notes,
    sources: [msPmt],
  })
}

function invest(
  title: string,
  desc: string,
  fields: Field[],
  formula: string,
  run: (v: Inputs) => ReturnType<typeof out>,
  keywords = '',
  notes = projected,
  sources: string[] = [],
) {
  return tool('investing', title, desc, fields, formula, run, {
    keywords,
    notes,
    sources,
  })
}

// A smaller final payment is counted exactly. An epsilon only removes sub-paise floating-point residue.
function payoff(principal: number, annual: number, payment: number) {
  const monthly = annual / 1200
  ensure(
    principal === 0 || payment > principal * monthly,
    'Increase the payment so it covers monthly interest and reduces the balance.',
  )
  let balance = principal,
    interest = 0,
    count = 0
  while (balance > 0.000001 && count < 1200) {
    const charge = balance * monthly
    interest += charge
    balance = Math.max(0, balance + charge - payment)
    count++
  }
  ensure(
    balance <= 0.000001,
    'This payoff takes over 100 years. Increase the payment.',
  )
  return { count, interest }
}

function purchaseLoan(
  title: string,
  asset: string,
  price: number,
  deposit: number,
  rate: number,
  term: number,
) {
  return loan(
    title,
    'Estimate the monthly payment and total borrowing cost after your down payment.',
    [
      amount('price', asset + ' price', price, 0.01),
      amount('deposit', 'Down payment', deposit),
      apr('rate', 'Annual interest rate (%)', rate),
      months('months', 'Repayment term (months)', term),
    ],
    'Financed balance = purchase price less down payment. ' + loanFormula,
    (v) => {
      const principal = get(v, 'price') - get(v, 'deposit')
      ensure(principal >= 0, 'Down payment cannot exceed the purchase price.')
      return repayment(principal, get(v, 'rate'), get(v, 'months'))
    },
    asset === 'Home'
      ? 'mortgage housing loan monthly instalment'
      : 'auto vehicle finance monthly instalment',
  )
}

const principal = amount('principal', 'Loan amount', 500000, 0.01)
const balanceField = amount('principal', 'Outstanding balance', 300000, 0.01)
const paymentField = amount('payment', 'Monthly payment', 10000, 0.01)
const loanTools = [
  loan(
    'EMI Calculator',
    'Estimate your equated monthly instalment, total interest and total loan repayment.',
    [principal, apr(), months()],
    loanFormula,
    (v) => repayment(get(v, 'principal'), get(v, 'rate'), get(v, 'months')),
    'monthly instalment monthly installment EMI payment bank loan',
  ),
  purchaseLoan('Home Loan Calculator', 'Home', 5000000, 1000000, 8.5, 240),
  loan(
    'Personal Loan Calculator',
    'See how the processing fee changes the cash you receive and the cost of an unsecured loan.',
    [
      principal,
      apr('rate', 'Annual interest rate (%)', 12),
      months(),
      amount('fee', 'Upfront fee deducted from loan', 5000),
    ],
    loanFormula +
      ' Net proceeds equal the loan amount less the processing fee.',
    (v) => {
      const p = get(v, 'principal'),
        fee = get(v, 'fee')
      ensure(fee < p, 'The upfront fee must be less than the loan amount.')
      return repayment(p, get(v, 'rate'), get(v, 'months'), [
        ['Net proceeds', round(p - fee)],
        ['Upfront fee', fee],
      ])
    },
  ),
  purchaseLoan('Car Loan Calculator', 'Vehicle', 1000000, 200000, 9, 60),
  loan(
    'Education Loan Calculator',
    'Estimate student-loan payments after a study moratorium with simple interest.',
    [
      principal,
      apr(),
      n('grace', 'Moratorium (months)', 24, 0, 120, 1),
      sel('interest', 'Moratorium interest', [
        'Add to loan at repayment',
        'Paid during study',
      ]),
      months('months', 'Repayment months after study', 84),
    ],
    'Moratorium interest = principal × annual rate × moratorium months ÷ 1,200. Unpaid interest is added once at repayment. ' +
      loanFormula,
    (v) => {
      const p = get(v, 'principal'),
        rate = get(v, 'rate'),
        grace = (p * rate * get(v, 'grace')) / 1200
      return repayment(
        p + (v.interest === 'Paid during study' ? 0 : grace),
        rate,
        get(v, 'months'),
        [['Interest during study', round(grace)]],
      )
    },
    'student loan study moratorium',
  ),
  loan(
    'Business Loan Calculator',
    'Estimate monthly debt service when a business finances a loan origination fee.',
    [
      principal,
      apr('rate', 'Annual interest rate (%)', 11),
      months(),
      amount('fee', 'Fee added to loan', 2500),
    ],
    'Add the financed fee to the loan amount before computing instalments. ' +
      loanFormula,
    (v) =>
      repayment(
        get(v, 'principal') + get(v, 'fee'),
        get(v, 'rate'),
        get(v, 'months'),
      ),
  ),
  loan(
    'Loan Eligibility Calculator',
    'Estimate borrowing capacity from your income, existing repayments and a debt-service limit.',
    [
      amount('income', 'Monthly take-home income', 75000),
      amount('existing', 'Existing monthly repayments', 5000),
      n('limit', 'Maximum debt payments (% of income)', 40, 0, 100, 0.1),
      apr(),
      months(),
    ],
    'Available instalment = max(0, income × debt limit − existing repayments). Multiply it by the present-value annuity factor.',
    (v) => {
      const available = Math.max(
        0,
        (get(v, 'income') * get(v, 'limit')) / 100 - get(v, 'existing'),
      )
      return money(
        'Estimated eligible principal',
        available * pvFactor(get(v, 'rate') / 1200, get(v, 'months')),
        [['Available monthly instalment', round(available)]],
      )
    },
    'FOIR borrowing capacity',
    'The debt-service limit is your assumption. Individual lender underwriting can change the approved amount.',
  ),
  loan(
    'Loan Affordability Calculator',
    'Convert the monthly repayment you can afford into a purchase budget including your down payment.',
    [
      paymentField,
      amount('down', 'Available down payment', 100000),
      apr(),
      months(),
    ],
    'Affordable loan = monthly payment × present-value annuity factor. Add the down payment to find the purchase budget.',
    (v) => {
      const p =
        get(v, 'payment') * pvFactor(get(v, 'rate') / 1200, get(v, 'months'))
      return money('Affordable purchase price', p + get(v, 'down'), [
        ['Affordable loan', round(p)],
        ['Down payment', get(v, 'down')],
      ])
    },
  ),
  loan(
    'Loan Prepayment Calculator',
    'See the time and interest saved by making an immediate extra principal payment and keeping your instalment.',
    [
      balanceField,
      apr(),
      months('months', 'Remaining months', 60),
      amount('extra', 'Immediate prepayment', 50000),
    ],
    'Recompute the remaining payoff using the original instalment and the lower principal. Compare interest before and after prepayment.',
    (v) => {
      const p = get(v, 'principal'),
        r = get(v, 'rate'),
        m = get(v, 'months'),
        x = get(v, 'extra'),
        pay = instalment(p, r, m)
      ensure(x <= p, 'Prepayment cannot exceed the outstanding balance.')
      const after =
        x === 0
          ? { count: m, interest: Math.max(0, pay * m - p) }
          : payoff(p - x, r, pay)
      return money(
        'Interest saved',
        Math.max(0, pay * m - p - after.interest),
        [
          ['New term (months)', after.count],
          ['Months saved', m - after.count],
          ['Monthly instalment', round(pay)],
        ],
      )
    },
    'part payment principal reduction',
  ),
  loan(
    'Loan Comparison Calculator',
    'Compare two fixed-rate offers for the same loan amount, including each upfront fee.',
    [
      principal,
      apr('a', 'Offer A annual rate (%)', 10),
      months('ma', 'Offer A term (months)', 60),
      amount('fa', 'Offer A upfront fee', 1000),
      apr('b', 'Offer B annual rate (%)', 9.5),
      months('mb', 'Offer B term (months)', 60),
      amount('fb', 'Offer B upfront fee', 3000),
    ],
    'For each offer, multiply its monthly instalment by its term and add its fee. Compare total cash outlays.',
    (v) => {
      const p = get(v, 'principal'),
        a = instalment(p, get(v, 'a'), get(v, 'ma')),
        b = instalment(p, get(v, 'b'), get(v, 'mb'))
      const ta = a * get(v, 'ma') + get(v, 'fa'),
        tb = b * get(v, 'mb') + get(v, 'fb')
      return out(
        'Lower total cost',
        round(ta) === round(tb) ? 'Tie' : ta < tb ? 'Offer A' : 'Offer B',
        '',
        [
          ['A monthly instalment', round(a)],
          ['B monthly instalment', round(b)],
          ['A total paid', round(ta)],
          ['B total paid', round(tb)],
          ['Difference', round(Math.abs(ta - tb))],
        ],
      )
    },
  ),
  loan(
    'Loan Refinance Calculator',
    'Compare the remaining cost of your current loan with a replacement loan after switching fees.',
    [
      balanceField,
      apr('old', 'Current annual rate (%)', 11),
      months('remaining', 'Remaining months', 60),
      apr('rate', 'Refinance rate (%)', 9),
      months('months', 'Refinance term (months)', 60),
      amount('fee', 'Switching and settlement fees', 3000),
    ],
    'Net savings = remaining old instalments − new instalments − switching fees. A negative result means refinancing costs more over the selected terms.',
    (v) => {
      const p = get(v, 'principal'),
        a = instalment(p, get(v, 'old'), get(v, 'remaining')),
        b = instalment(p, get(v, 'rate'), get(v, 'months'))
      return money(
        'Net lifetime savings',
        a * get(v, 'remaining') - b * get(v, 'months') - get(v, 'fee'),
        [
          ['Current instalment', round(a)],
          ['Replacement instalment', round(b)],
          ['Switching fees', get(v, 'fee')],
        ],
      )
    },
  ),
  loan(
    'Loan Tenure Calculator',
    'Find the number of month-end payments needed to clear a balance at your chosen instalment.',
    [balanceField, apr(), paymentField],
    'Accrue one month of interest, subtract the instalment, then repeat until the balance reaches zero. The last payment can be smaller.',
    (v) => {
      const p = get(v, 'principal'),
        result = payoff(p, get(v, 'rate'), get(v, 'payment'))
      return out('Repayment term', result.count, 'months', [
        ['Total interest', round(result.interest)],
        ['Total repaid', round(p + result.interest)],
      ])
    },
  ),
  loan(
    'Interest Rate Calculator',
    'Infer the nominal annual reducing-balance rate that matches your instalment, amount and term.',
    [principal, months(), paymentField],
    'Solve the fixed-instalment equation numerically for the monthly rate, then multiply by 12 to obtain the nominal annual rate.',
    (v) => {
      const p = get(v, 'principal'),
        m = get(v, 'months'),
        pay = get(v, 'payment')
      ensure(
        pay >= p / m,
        'Payment is below the zero-interest instalment. Check the term and loan amount.',
      )
      let low = 0,
        high = 1200
      ensure(
        instalment(p, high, m) >= pay,
        'The implied annual rate exceeds the supported 1,200% range.',
      )
      for (let i = 0; i < 80; i++) {
        const mid = (low + high) / 2
        if (instalment(p, mid, m) < pay) low = mid
        else high = mid
      }
      return out('Implied annual rate', round((low + high) / 2), '%', [
        ['Monthly instalment', pay],
        ['Total interest', round(pay * m - p)],
      ])
    },
  ),
  loan(
    'Flat vs Reducing Interest Calculator',
    'Compare flat interest on the original principal with interest on the falling balance.',
    [
      principal,
      apr('flat', 'Annual flat rate (%)', 7),
      apr('rate', 'Annual reducing rate (%)', 12),
      months(),
    ],
    'Flat interest = principal × annual flat rate × years. Reducing interest = monthly EMI × months − principal.',
    (v) => {
      const p = get(v, 'principal'),
        m = get(v, 'months'),
        flat = (p * get(v, 'flat') * m) / 1200,
        pay = instalment(p, get(v, 'rate'), m),
        reducing = pay * m - p
      return money('Flat minus reducing interest', flat - reducing, [
        ['Flat interest', round(flat)],
        ['Reducing interest', round(reducing)],
        ['Flat instalment', round((p + flat) / m)],
        ['Reducing instalment', round(pay)],
      ])
    },
  ),
  loan(
    'Loan Amortization Schedule',
    'Inspect every monthly payment, interest charge, principal repayment and closing balance.',
    [principal, apr(), months()],
    'At each month-end, interest = opening balance × monthly rate. Principal repaid = instalment − interest. Subtract principal repaid to find the closing balance.',
    (v) => {
      const p = get(v, 'principal'),
        r = get(v, 'rate'),
        m = get(v, 'months'),
        pay = instalment(p, r, m)
      const rows: number[][] = []
      for (let i = 1; i <= m; i++) {
        const remaining = m - i
        // The present value of future payments avoids cancellation on long, high-rate loans.
        const balance = pay * pvFactor(r / 1200, remaining)
        const capital = pay * Math.exp(-(remaining + 1) * Math.log1p(r / 1200))
        rows.push([
          i,
          round(pay),
          round(pay - capital),
          round(capital),
          round(balance),
        ])
      }
      return {
        ...repayment(p, r, m),
        table: {
          headers: ['Month', 'Payment', 'Interest', 'Principal', 'Balance'],
          rows,
        },
      }
    },
    'amortisation schedule repayment table loan statement',
  ),
  loan(
    'Credit Card Repayment Calculator',
    'Estimate how many fixed monthly payments will clear a card balance and how much interest accrues.',
    [balanceField, apr('rate', 'Card annual rate (%)', 36), paymentField],
    'Apply one twelfth of the nominal annual rate to the unpaid balance each month, then deduct a fixed payment up to the amount owed.',
    (v) => {
      const p = get(v, 'principal'),
        res = payoff(p, get(v, 'rate'), get(v, 'payment'))
      return out('Months to clear the card', res.count, 'months', [
        ['Total interest', round(res.interest)],
        ['Total payments', round(p + res.interest)],
      ])
    },
    'credit card payoff revolving debt',
    'Assumes no new purchases, fees or missed payments. Actual card statements may use daily balances and daily compounding.',
  ),
  loan(
    'Debt Repayment Calculator',
    'Compare avalanche and snowball repayment for two debts using one monthly budget.',
    [
      amount('a', 'Debt A balance', 75000),
      apr('ra', 'Debt A annual rate (%)', 18),
      amount('mina', 'Debt A minimum payment', 2000),
      amount('b', 'Debt B balance', 25000),
      apr('rb', 'Debt B annual rate (%)', 12),
      amount('minb', 'Debt B minimum payment', 1000),
      amount('budget', 'Total monthly payment budget', 7000, 0.01),
      sel('strategy', 'Repayment strategy', ['Avalanche', 'Snowball']),
    ],
    'Pay the minimum due on each active debt. Direct the remaining budget to the higher-rate debt for avalanche or the smaller balance for snowball.',
    (v) => {
      const bal = [get(v, 'a'), get(v, 'b')],
        rates = [get(v, 'ra') / 1200, get(v, 'rb') / 1200],
        minimum = [get(v, 'mina'), get(v, 'minb')],
        budget = get(v, 'budget')
      let count = 0,
        interest = 0
      while (bal.some((b) => b > 0.000001) && count < 1200) {
        const priority =
          v.strategy === 'Avalanche'
            ? rates[0] >= rates[1]
              ? 0
              : 1
            : bal[0] <= bal[1]
              ? 0
              : 1
        const due = bal.map((b, i) => b * (1 + rates[i])),
          base = due.map((b, i) => Math.min(b, minimum[i]))
        ensure(
          base[0] + base[1] <= budget + 1e-8,
          'Monthly budget must cover both minimum payments.',
        )
        let extra = budget - base[0] - base[1]
        for (const i of [priority, 1 - priority]) {
          interest += bal[i] * rates[i]
          const left = Math.max(0, due[i] - base[i]),
            added = Math.min(left, Math.max(0, extra))
          bal[i] = left - added
          extra -= added
        }
        count++
      }
      ensure(
        bal.every((b) => b <= 0.000001),
        'This budget does not clear the debts within 100 years. Increase it.',
      )
      return out('Debt-free in', count, 'months', [
        ['Total interest', round(interest)],
        ['Total repaid', round(get(v, 'a') + get(v, 'b') + interest)],
      ])
    },
    'debt snowball avalanche',
  ),
]

const sipAmt = amount('monthly', 'Monthly investment', 5000, 0.01)
const startFund = amount('fund', 'Starting investment', 1000000, 0.01)
const investmentRate = growth(
  'growth',
  'Expected nominal annual return (%)',
  12,
)
const monthlyTiming = sel('timing', 'Contribution timing', [
  'Beginning of month',
  'End of month',
])

function sipPlan(v: Inputs, step: number) {
  const rate = get(v, 'growth') / 1200,
    term = get(v, 'years'),
    first = get(v, 'monthly'),
    beginning = v.timing === 'Beginning of month'
  let balance = 0,
    contributions = 0,
    payment = first
  const chart = [{ label: 'Start', value: 0 }]
  const rows: number[][] = []
  for (let y = 1; y <= term; y++) {
    const paid = payment * 12
    balance =
      balance * (1 + rate) ** 12 +
      payment * series(rate, 12) * (beginning ? 1 + rate : 1)
    contributions += paid
    rows.push([y, round(payment), round(contributions), round(balance)])
    chart.push({ label: 'Year ' + y, value: round(balance) })
    payment *= 1 + step / 100
  }
  return {
    ...money('Projected investment value', balance, [
      ['Total invested', round(contributions)],
      ['Investment gain', round(balance - contributions)],
    ]),
    chart,
    chartType: 'line' as const,
    table: {
      headers: [
        'Year',
        'Monthly contribution',
        'Total contributed',
        'Projected value',
      ],
      rows,
    },
  }
}

function withdrawalPlan(v: Inputs, transfer: boolean) {
  const fund = get(v, 'fund'),
    withdrawal = get(v, 'withdraw'),
    sourceRate = monthlyEffective(get(v, 'growth'))
  const destRate = transfer ? monthlyEffective(get(v, 'destination')) : 0
  let source = fund,
    dest = 0,
    total = 0,
    exhausted = 0
  const table: number[][] = [],
    chart = [{ label: 'Start', value: round(source) }]
  for (let month = 1; month <= get(v, 'years') * 12; month++) {
    const accrued = source * (1 + sourceRate),
      paid = Math.min(accrued, withdrawal)
    source = Math.max(0, accrued - paid)
    dest = dest * (1 + destRate) + paid
    total += paid
    if (!exhausted && source === 0) exhausted = month
    if (month % 12 === 0) {
      table.push(
        transfer
          ? [month / 12, round(source), round(total), round(dest)]
          : [month / 12, round(total), round(source)],
      )
      chart.push({
        label: 'Year ' + month / 12,
        value: round(transfer ? source + dest : source),
      })
    }
  }
  const rows: Pair[] = [
    [transfer ? 'Total transferred' : 'Total withdrawn', round(total)],
    ['Source balance', round(source)],
    ['Source exhausted in month', exhausted || 'Fund lasts through term'],
  ]
  if (transfer) rows.push(['Destination balance', round(dest)])
  return {
    ...money(
      transfer ? 'Combined ending value' : 'Remaining investment',
      transfer ? source + dest : source,
      rows,
    ),
    chart,
    chartType: 'line' as const,
    table: {
      headers: transfer
        ? ['Year', 'Source balance', 'Transfers to date', 'Destination balance']
        : ['Year', 'Withdrawn to date', 'Source balance'],
      rows: table,
    },
  }
}

function annualized(start: number, end: number, period: number) {
  return end === 0 ? -100 : Math.expm1(Math.log(end / start) / period) * 100
}

function xirr(lines: string) {
  const dates = new Map<number, number>()
  const entries = lines.trim().split(/[\n;]+/)
  ensure(
    entries.length >= 2 && entries.length <= 500,
    'Enter 2 to 500 dated cash flows.',
  )
  for (const entry of entries) {
    const match =
      /^\s*(\d{4}-\d{2}-\d{2})\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*$/.exec(
        entry,
      )
    if (!match)
      throw new Error(
        'Use one YYYY-MM-DD, amount pair per line. Omit thousands separators.',
      )
    const time = Date.parse(match[1] + 'T00:00:00Z'),
      cash = Number(match[2])
    ensure(
      Number.isFinite(time) &&
        new Date(time).toISOString().slice(0, 10) === match[1],
      'Enter real calendar dates in YYYY-MM-DD format.',
    )
    ensure(
      Number.isFinite(cash) && Math.abs(cash) <= 1e12,
      'Each cash flow must be within ±1 trillion.',
    )
    dates.set(time, (dates.get(time) ?? 0) + cash)
  }
  const flows = [...dates]
    .filter(([, cash]) => cash !== 0)
    .sort(([a], [b]) => a - b)
  ensure(
    flows.length >= 2 &&
      flows.some(([, x]) => x < 0) &&
      flows.some(([, x]) => x > 0),
    'Enter at least one investment and one receipt on different dates.',
  )
  const changes = flows
    .slice(1)
    .filter(([, cash], i) => Math.sign(cash) !== Math.sign(flows[i][1])).length
  ensure(
    changes === 1,
    'Multiple changes of cash-flow sign may have multiple XIRRs. This tool supports a single sign change.',
  )
  const start = flows[0][0],
    end = flows[flows.length - 1][0]
  const npvSign = (logGrowth: number) => {
    // Scaling by the largest discount factor preserves the sign while avoiding overflow.
    const shift = Math.max(0, (-logGrowth * (end - start)) / 31536000000)
    return flows.reduce(
      (sum, [day, cash]) =>
        sum +
        cash * Math.exp((-logGrowth * (day - start)) / 31536000000 - shift),
      0,
    )
  }
  let low = -30,
    high = 30
  const firstSign = Math.sign(npvSign(low))
  ensure(
    firstSign !== Math.sign(npvSign(high)),
    'These cash flows imply a rate outside the supported numerical range.',
  )
  for (let i = 0; i < 120; i++) {
    const mid = (low + high) / 2
    if (Math.sign(npvSign(mid)) === firstSign) low = mid
    else high = mid
  }
  return out(
    'Annualized money-weighted return',
    round(100 * Math.expm1((low + high) / 2)),
    '%',
    [
      ['Distinct cash-flow dates', flows.length],
      ['Days covered', (end - start) / 86400000],
      ['Net cash received', round(flows.reduce((s, [, x]) => s + x, 0))],
    ],
  )
}

const investTools = [
  invest(
    'SIP Calculator',
    'Project a systematic investment plan with monthly contributions and your assumed return.',
    [sipAmt, investmentRate, years(), monthlyTiming],
    'Each contribution compounds monthly at the nominal annual rate divided by 12. Beginning-of-month contributions earn one extra month of return.',
    (v) => sipPlan(v, 0),
    'systematic investment monthly savings instalment SIP wealth',
  ),
  invest(
    'Step-up SIP Calculator',
    'Project how raising your monthly SIP once a year changes contributions and investment growth.',
    [
      sipAmt,
      investmentRate,
      years(),
      n('step', 'Yearly contribution increase (%)', 10, 0, 100, 0.1),
      monthlyTiming,
    ],
    'At each anniversary, multiply the monthly contribution by one plus the step-up rate. Compound each monthly contribution over its remaining term.',
    (v) => sipPlan(v, get(v, 'step')),
    'top-up SIP increasing investment',
  ),
  invest(
    'SWP Calculator',
    'Estimate the remaining fund and total cash drawn from a systematic withdrawal plan.',
    [
      startFund,
      amount('withdraw', 'Monthly withdrawal', 10000, 0.01),
      growth(),
      years(),
    ],
    'Convert the effective annual return to a monthly rate. Each month, grow the remaining fund then withdraw up to the available balance.',
    (v) => withdrawalPlan(v, false),
    'systematic withdrawal monthly income',
  ),
  invest(
    'STP Calculator',
    'Track value in both funds when transferring a fixed amount from one fund to another each month.',
    [
      startFund,
      amount('withdraw', 'Monthly transfer', 10000, 0.01),
      growth('growth', 'Source effective annual return (%)', 6),
      growth('destination', 'Destination effective annual return (%)', 10),
      years(),
    ],
    'Grow both funds at their respective monthly equivalent rates, then move the smaller of the transfer amount and the available source balance.',
    (v) => withdrawalPlan(v, true),
    'systematic transfer plan mutual fund',
  ),
  invest(
    'Lumpsum Calculator',
    'Estimate the future value and gain of a one-time investment.',
    [navStart, growth(), years()],
    'Future value = investment × (1 + effective annual return) raised to the holding period.',
    (v) => {
      const p = get(v, 'initial'),
        value = p * annualFactor(get(v, 'growth'), get(v, 'years'))
      return money('Future investment value', value, [
        ['Amount invested', p],
        ['Investment gain', round(value - p)],
      ])
    },
    'lump sum one time deposit',
    projected,
    [compoundRef],
  ),
  invest(
    'Mutual Fund Returns Calculator',
    'Estimate total and annualized return using purchased units, current NAV and cash distributions.',
    [
      amount('units', 'Units held', 100, 0.000001),
      amount('buy', 'Purchase NAV per unit', 40, 0.000001),
      amount('sell', 'Current NAV per unit', 60),
      amount('distribution', 'Total cash distributions', 0),
      holding(),
    ],
    'Cost equals units × purchase NAV. Add distributions to current market value, then annualize the total ending-value ratio over the holding period.',
    (v) => {
      const units = get(v, 'units'),
        cost = units * get(v, 'buy'),
        net = units * get(v, 'sell') + get(v, 'distribution')
      return out(
        'Annualized return',
        round(annualized(cost, net, get(v, 'period'))),
        '%',
        [
          ['Purchase cost', round(cost)],
          ['Ending value plus distributions', round(net)],
          ['Net gain', round(net - cost)],
        ],
      )
    },
    'NAV mutual fund performance',
    'Assumes a single purchase and treats distributions as received at the end. Use XIRR for dated cash flows.',
  ),
  invest(
    'CAGR Calculator',
    'Calculate the constant annual growth rate connecting an initial and ending value.',
    [navStart, navEnd, holding()],
    'CAGR = [(ending value ÷ starting value)^(1 ÷ years) − 1] × 100.',
    (v) =>
      out(
        'Compound annual growth rate',
        round(annualized(get(v, 'initial'), get(v, 'final'), get(v, 'period'))),
        '%',
        [
          ['Initial value', get(v, 'initial')],
          ['Ending value', get(v, 'final')],
        ],
      ),
    'compound annual growth rate',
    'CAGR assumes no deposits or withdrawals between the two valuations.',
  ),
  invest(
    'XIRR Calculator',
    'Find an annualized return for investments and receipts on irregular dates.',
    [
      txt(
        'flows',
        'Dated cash flows (date, amount per line)',
        '2023-01-01, -100000\n2023-07-01, -20000\n2024-01-01, 135000',
      ),
    ],
    'Find r such that the sum of each dated cash flow divided by (1 + r)^(days since first date ÷ 365) equals zero.',
    (v) => xirr(v.flows),
    'extended internal rate return money weighted',
    'Negative amounts represent money invested. Positive amounts represent receipts or a terminal valuation. Only schedules with one net sign change are supported.',
    [msXirr],
  ),
  invest(
    'Absolute Returns Calculator',
    'Measure percentage gain or loss over an entire holding period.',
    [navStart, navEnd],
    'Absolute return = (ending value − initial value) ÷ initial value × 100.',
    (v) =>
      out(
        'Absolute return',
        round((get(v, 'final') / get(v, 'initial') - 1) * 100),
        '%',
        [['Change in value', round(get(v, 'final') - get(v, 'initial'))]],
      ),
    'holding period return',
    'Assumes no additional capital contributions or withdrawals.',
  ),
  invest(
    'ROI Calculator',
    'Measure net gain as a percentage of all capital spent, including additional costs.',
    [
      navStart,
      amount('proceeds', 'Gross proceeds including income', 150000),
      amount('costs', 'Additional costs', 2000),
    ],
    'ROI = (gross proceeds − total cost) ÷ total cost × 100. Total cost includes both the initial investment and additional costs.',
    (v) => {
      const cost = get(v, 'initial') + get(v, 'costs'),
        gain = get(v, 'proceeds') - cost
      return out('Return on investment', round((100 * gain) / cost), '%', [
        ['Total cost', round(cost)],
        ['Net gain', round(gain)],
      ])
    },
    'return on investment',
    'This holding-period ROI excludes the timing of individual payments.',
  ),
  invest(
    'Simple Interest Calculator',
    'Estimate interest earned on the original principal at a fixed annual rate.',
    [navStart, apr(), holding()],
    'Interest = principal × annual rate ÷ 100 × years. Add the principal to obtain the maturity amount.',
    (v) => {
      const p = get(v, 'initial'),
        interest = (p * get(v, 'rate') * get(v, 'period')) / 100
      return money('Simple interest', interest, [
        ['Original principal', p],
        ['Maturity amount', round(p + interest)],
      ])
    },
  ),
  invest(
    'Compound Interest Calculator',
    'Compare maturity value and earned interest at different compounding frequencies.',
    [
      navStart,
      apr(),
      sel(
        'frequency',
        'Compounding periods per year',
        ['1', '2', '4', '12', '365'],
        '12',
      ),
      years(),
    ],
    'Amount = principal × (1 + annual nominal rate ÷ periods per year)^(periods per year × years).',
    (v) => {
      const p = get(v, 'initial'),
        freq = get(v, 'frequency'),
        value =
          p *
          Math.exp(
            freq * get(v, 'years') * Math.log1p(get(v, 'rate') / 100 / freq),
          )
      return money('Maturity amount', value, [
        ['Principal', p],
        ['Compound interest', round(value - p)],
      ])
    },
    'compound interest compounded savings',
    projected,
    [compoundRef],
  ),
  invest(
    'Future Value Calculator',
    'Estimate how an opening balance and regular year-end additions grow over time.',
    [
      amount('initial', 'Opening balance', 100000),
      amount('deposit', 'Year-end contribution', 12000),
      growth(),
      years(),
    ],
    'Future value = initial balance × (1 + r)ⁿ + contribution × [(1 + r)ⁿ − 1] ÷ r. At zero return, add the contributions directly.',
    (v) => {
      const r = get(v, 'growth') / 100,
        y = get(v, 'years'),
        p = get(v, 'initial'),
        deposit = get(v, 'deposit')
      const value = p * annualFactor(r * 100, y) + deposit * series(r, y)
      return money('Future value', value, [
        ['Capital contributed', round(p + deposit * y)],
        ['Investment gain', round(value - p - deposit * y)],
      ])
    },
    'FV annuity future cash value',
  ),
  invest(
    'Present Value Calculator',
    'Discount a future lump sum into its equivalent value today.',
    [
      amount('future', 'Future cash amount', 200000, 0.01),
      growth('growth', 'Annual discount rate (%)', 8),
      holding(),
    ],
    'Present value = future payment ÷ (1 + annual discount rate)^years.',
    (v) =>
      money(
        'Present value',
        get(v, 'future') / annualFactor(get(v, 'growth'), get(v, 'period')),
        [['Future payment', get(v, 'future')]],
      ),
    'PV discounted cash flow',
  ),
  invest(
    'Investment Goal Calculator',
    'Find the monthly saving needed to reach a future target, accounting for money already invested.',
    [
      amount('target', 'Target amount in future money', 2000000, 0.01),
      amount('initial', 'Already invested', 100000),
      growth(),
      years(),
    ],
    'Grow the starting balance at the assumed effective rate. Divide the remaining shortfall by the future-value factor for month-end contributions.',
    (v) => {
      const y = get(v, 'years'),
        r = get(v, 'growth'),
        projectedStart = get(v, 'initial') * annualFactor(r, y),
        gap = Math.max(0, get(v, 'target') - projectedStart)
      return money(
        'Monthly investment needed',
        gap / series(monthlyEffective(r), 12 * y),
        [
          ['Future value of current savings', round(projectedStart)],
          ['Future shortfall', round(gap)],
        ],
      )
    },
    'goal based monthly savings',
  ),
  invest(
    'Financial Independence and Retirement Calculator',
    'Estimate your target corpus and time to reach it in today’s purchasing power.',
    [
      amount('spending', 'Annual spending in today’s money', 600000, 0.01),
      n('draw', 'Assumed annual withdrawal rate (%)', 4, 0.1, 100, 0.1),
      amount('initial', 'Current invested net worth', 1500000),
      amount('monthly', 'Monthly real contribution', 25000),
      growth(),
      n('inflation', 'Annual inflation (%)', 5, 0, 100, 0.1),
    ],
    'Corpus target = annual spending ÷ withdrawal rate. Grow the portfolio monthly at the inflation-adjusted return and add a constant real contribution until reaching the target.',
    (v) => {
      const target = (get(v, 'spending') * 100) / get(v, 'draw'),
        real =
          (1 + get(v, 'growth') / 100) / (1 + get(v, 'inflation') / 100) - 1
      const monthly = monthlyEffective(real * 100),
        contribution = get(v, 'monthly')
      let wealth = get(v, 'initial'),
        m = 0
      while (wealth < target && m < 1200) {
        wealth = wealth * (1 + monthly) + contribution
        m++
      }
      return money('Target in today’s money', target, [
        [
          'Time to target',
          wealth >= target
            ? Math.floor(m / 12) + ' years, ' + (m % 12) + ' months'
            : 'Beyond 100 years',
        ],
        ['Real annual return (%)', round(100 * real)],
        ['Current shortfall', round(Math.max(0, target - get(v, 'initial')))],
      ])
    },
    'FIRE corpus financial freedom retire early',
    'The withdrawal rate is an assumption, not a guarantee. Monthly contributions are held constant in real terms. Market volatility, tax and sequence risk are excluded.',
  ),
  invest(
    'Inflation-adjusted Returns Calculator',
    'Measure the change in purchasing power after accounting for inflation.',
    [
      growth('growth', 'Nominal annual return (%)', 9),
      n('inflation', 'Annual inflation (%)', 5, -99, 100, 0.1),
    ],
    'Real return = [(1 + nominal return) ÷ (1 + inflation) − 1] × 100.',
    (v) =>
      out(
        'Real annual return',
        round(
          100 *
            ((1 + get(v, 'growth') / 100) / (1 + get(v, 'inflation') / 100) -
              1),
        ),
        '%',
        [
          ['Nominal return (%)', get(v, 'growth')],
          ['Inflation (%)', get(v, 'inflation')],
        ],
      ),
    'real return purchasing power',
  ),
  invest(
    'Stock Average Price Calculator',
    'Find the weighted average acquisition price after a second share purchase.',
    [
      n('q1', 'First purchase quantity', 50, 1, 1e9, 1),
      amount('p1', 'First price per share', 120, 0.01),
      n('q2', 'Second purchase quantity', 75, 1, 1e9, 1),
      amount('p2', 'Second price per share', 100, 0.01),
    ],
    'Average purchase price = sum of (quantity × purchase price) ÷ total shares.',
    (v) => {
      const qty = get(v, 'q1') + get(v, 'q2'),
        cost = new Decimal(v.p1).times(v.q1).plus(new Decimal(v.p2).times(v.q2))
      return money('Average price per share', cost.div(qty).toNumber(), [
        ['Total shares', qty],
        ['Total purchase cost', round(cost.toNumber())],
      ])
    },
    'average down share cost basis',
    'Assumes the same security and currency for both lots. Brokerage and corporate actions are excluded.',
  ),
  invest(
    'Stock Profit and Loss Calculator',
    'Compute net sale profit after accounting for entry cost and round-trip charges.',
    [
      n('quantity', 'Shares traded', 100, 1, 1e9, 1),
      amount('buy', 'Purchase price per share', 100, 0.01),
      amount('sell', 'Sale price per share', 115),
      amount('charges', 'Combined buy and sell charges', 100),
    ],
    'Net profit = quantity × (sale price − purchase price) − total round-trip charges.',
    (v) => {
      const cost = new Decimal(v.buy).times(v.quantity),
        proceeds = new Decimal(v.sell).times(v.quantity),
        net = proceeds.minus(cost).minus(v.charges)
      return money('Net trading profit', net.toNumber(), [
        ['Purchase value', round(cost.toNumber())],
        ['Sale value', round(proceeds.toNumber())],
        ['Round-trip charges', get(v, 'charges')],
      ])
    },
    'share trading P&L net gain',
    'Uses one buy and one sell price. Enter all trade charges. Income and capital-gains tax are excluded.',
  ),
  invest(
    'Dividend Yield Calculator',
    'Measure annual cash dividends relative to the current market price per share.',
    [
      amount('dividend', 'Annual dividends per share', 5),
      amount('price', 'Current share price', 150, 0.01),
    ],
    'Dividend yield = annual cash dividend per share ÷ current price per share × 100.',
    (v) =>
      out(
        'Dividend yield',
        round((100 * get(v, 'dividend')) / get(v, 'price')),
        '%',
        [
          ['Dividend per share', get(v, 'dividend')],
          ['Price per share', get(v, 'price')],
        ],
      ),
    'income yield stock dividend',
    'Use dividends for a full year. Dividend payments can change.',
  ),
  invest(
    'Portfolio Allocation Calculator',
    'Inspect your current asset mix and the amount to move toward your target weights.',
    [
      amount('equity', 'Equity value', 500000),
      amount('debt', 'Debt value', 300000),
      amount('cash', 'Cash value', 200000),
      n('stockPct', 'Target equity (%)', 60, 0, 100, 0.01),
      n('debtPct', 'Target debt (%)', 30, 0, 100, 0.01),
    ],
    'Divide each asset balance by total portfolio value. Target amount = total × target weight. Positive differences are purchases, negative differences are reductions.',
    (v) => {
      const stock = get(v, 'stockPct'),
        bonds = get(v, 'debtPct'),
        weights = [stock, bonds, 100 - stock - bonds],
        vals = [get(v, 'equity'), get(v, 'debt'), get(v, 'cash')],
        labels = ['Equity', 'Debt', 'Cash']
      ensure(
        weights[2] >= -1e-9,
        'Target equity and debt percentages cannot exceed 100% combined.',
      )
      const total = vals.reduce((s, x) => s + x, 0)
      ensure(total > 0, 'Enter at least one positive portfolio holding.')
      return {
        ...money('Portfolio value', total, [
          ['Target cash (%)', round(Math.max(0, weights[2]))],
        ]),
        chart: vals.map((value, i) => ({ label: labels[i], value })),
        chartType: 'donut' as const,
        table: {
          headers: ['Asset', 'Current %', 'Target %', 'Change in amount'],
          rows: vals.map((value, i) => [
            labels[i],
            round((value / total) * 100),
            round(weights[i]),
            round((total * weights[i]) / 100 - value),
          ]),
        },
      }
    },
    'asset mix rebalancing',
    'Target percentages are your own assumptions. The remaining weight is allocated to cash.',
  ),
  invest(
    'Indian Stock Brokerage Calculator',
    'Estimate net equity trade proceeds using your broker’s tariff and manually entered taxes and fees.',
    [
      n('quantity', 'Shares per side', 100, 1, 1e8, 1),
      amount('buy', 'Buy price per share', 100, 0.01),
      amount('sell', 'Sell price per share', 110, 0.01),
      apr('broker', 'Brokerage (% each side)', 0),
      amount('cap', 'Brokerage cap per order (0 = uncapped)', 0),
      apr('buyTax', 'STT on buy (%)', 0),
      apr('sellTax', 'STT on sell (%)', 0),
      apr('exchange', 'Exchange fee (% of turnover)', 0),
      apr('reg', 'Regulatory fee (% of turnover)', 0),
      apr('stamp', 'Stamp duty (% of buy value)', 0),
      apr('gst', 'GST on brokerage, exchange and regulatory fees (%)', 0),
      amount('other', 'Other charges including DP, tax-inclusive', 0),
    ],
    'Apply brokerage per order with the chosen cap, STT separately on each side, stamp duty on purchases, and transaction fees on turnover. Add GST on the specified fee base and subtract all charges from gross profit.',
    (v) => {
      const buy = new Decimal(v.buy).times(v.quantity),
        sell = new Decimal(v.sell).times(v.quantity),
        turnover = buy.plus(sell)
      const percent = (base: Decimal, key: string) =>
        base.times(v[key]).div(100)
      const cap = new Decimal(v.cap)
      const commission = (value: Decimal) =>
        cap.gt(0)
          ? Decimal.min(cap, percent(value, 'broker'))
          : percent(value, 'broker')
      const brokerage = commission(buy).plus(commission(sell)),
        stt = percent(buy, 'buyTax').plus(percent(sell, 'sellTax')),
        fees = percent(turnover, 'exchange').plus(percent(turnover, 'reg')),
        stamp = percent(buy, 'stamp'),
        gst = percent(brokerage.plus(fees), 'gst')
      const total = brokerage
        .plus(stt)
        .plus(fees)
        .plus(stamp)
        .plus(gst)
        .plus(v.other)
      return money(
        'Net trading profit',
        sell.minus(buy).minus(total).toNumber(),
        [
          ['Brokerage', round(brokerage.toNumber())],
          ['STT', round(stt.toNumber())],
          ['Exchange and regulatory fees', round(fees.toNumber())],
          ['Stamp duty', round(stamp.toNumber())],
          ['GST on fees', round(gst.toNumber())],
          ['Other charges', get(v, 'other')],
          ['Total charges', round(total.toNumber())],
        ],
      )
    },
    'Indian equity delivery intraday trading brokerage STT GST',
    'All charge rates start at zero. Enter applicable rates from your contract note. Models one buy and one sell order. Actual rounding, minimum fees, adjustments and day-level charges can differ.',
    ['https://investor.sebi.gov.in/securities-dos_and_donts.html'],
  ),
]

export const investing: Tool[] = [...loanTools, ...investTools]
