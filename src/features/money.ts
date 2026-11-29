import { n, sel, tool, out, type Tool } from '../engine'
import { ordinaryRules as rules, hraRules2026, type Band, type TaxYear } from '../config/taxation/shared'
import { fy2024 } from '../config/taxation/fy2024'
import { fy2025 } from '../config/taxation/fy2025'
import { ty2026 } from '../config/taxation/ty2026'
import { providentFundRate, savingsRates } from '../config/interest-rates/2026-q3'

type Inputs = Record<string, string>
type Rows = [string, number | string][]
const years = [ty2026, fy2025, fy2024]
const yearField = sel('year', 'Financial or tax year', years.map(y => y.label))
const rupees = (key: string, label: string, value = 0, min = 0, max = 1e11) => n(key, label + ' (₹)', value, min, max, .01)
const percent = (key: string, label: string, value: number) => n(key, label + ' (%)', value, 0, 100, .01)
const term = (value = 10) => n('years', 'Years', value, 1, 80, 1)
const amt = (v: Inputs, key: string) => Number(v[key])
const currency = (label: string, value: number, rows: Rows = []) => out(label, value, 'INR', rows)
const nonnegative = (value: number) => Math.max(0, value)
const round10 = (value: number) => Math.round(value / 10) * 10
const ages = ['Under 60', '60–79', '80 or older']
const cityGroups = ['Delhi, Mumbai, Chennai or Kolkata', 'Bengaluru, Hyderabad, Pune or Ahmedabad', 'Other location']
const location = sel('city', 'Location of rented home', cityGroups, 'Other location')
const incomeTypes = ['Salary, ordinary interest or eligible listed equity gains', 'Includes other unsupported income']
const taxScope = 'Resident individuals with salary, ordinary interest and qualifying STT-paid listed-equity long-term gains. Equity gains are supported from FY 2025–26 for total income up to ₹50 lakh. Mixed-income rebate marginal relief, dividends, other gains, overseas or business income, losses, arrears and agricultural income need a separate computation. Enter eligible annual deductions once. Section labels 80C, 80D and 80CCD refer to the 1961 Act and their equivalents under the 2025 Act. Rules last checked 29 November 2026.'
const hraFields = [rupees('basic','HRA salary for rented period'), rupees('hra','HRA received for that period'), rupees('rent','Rent paid for that period'), location]
const medicalGroups = ['Neither group', 'Self/family only', 'Parents only', 'Both groups']
const taxFields = [yearField, sel('profile','Income included', incomeTypes), sel('age','Age at year end', ages),
  rupees('salary','Gross annual salary including HRA and employer NPS',1500000),rupees('other','Ordinary interest income'), rupees('longGain','Net qualifying long-term listed equity gain'),
  ...hraFields, rupees('exempt','Other eligible old-regime salary exemptions'),rupees('eligible','Eligible 80C group contributions',100000),
  rupees('selfMedical','Eligible health premium for self/family'), rupees('parentMedical','Eligible health premium for parents'),
  sel('medicalAge','Groups with a resident senior insured', medicalGroups), rupees('nps','Additional personal NPS contribution'),
  rupees('employer','Employer NPS contribution included in gross salary'), rupees('npsBase','Annual NPS salary base (basic + eligible DA)'),
  sel('government','Employer type',['Private or PSU','Central or state government'])]
const hraSource = 'https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/employees-benefits-allowable'
const taxSources = [...new Set(years.flatMap(y => y.sources)), hraSource]
const getYear = (v: Inputs) => {
  const year = years.find(y => y.label === v.year)
  if (!year) throw new Error('Choose a supported financial or tax year.')
  return year
}

export function hraExemption(v: Inputs, year: TaxYear) {
  const basic = amt(v,'basic')
  const cityRate = v.city === cityGroups[0] || (year.expandedMetro && v.city === cityGroups[1]) ? .5 : .4
  return Math.min(amt(v,'hra'), basic * cityRate, nonnegative(amt(v,'rent') - .1 * basic))
}

function slabBreakdown(income: number, slabs: Band[]) {
  return slabs.map(([start, rate], i) => {
    const end = slabs[i + 1]?.[0] ?? Infinity
    return { start, end, rate, tax: nonnegative(Math.min(income, end) - start) * rate }
  }).filter(b => b.end > b.start && b.start < income)
}
export function taxOnIncome(amount: number, year: TaxYear, modern: boolean, ageIndex = 0, longGain = 0) {
  // Deductions may reduce ordinary income to zero but cannot offset equity gains.
  const income = round10(nonnegative(amount) + longGain)
  const ordinaryIncome = nonnegative(income - longGain)
  if (longGain > 0 && (year === fy2024 || income > 5000000)) {
    throw new Error('Equity gain comparisons support FY 2025–26 onward and total income up to ₹50 lakh.')
  }
  const slabs: Band[] = modern ? year.newSlabs : [[0,0], [rules.oldBasicExemption[ageIndex], .05], [rules.oldMiddleBoundary,.2], [rules.oldTopBoundary,.3]]
  const breakdown = slabBreakdown(ordinaryIncome, slabs)
  const basicExemption = modern ? year.newSlabs[1][0] : rules.oldBasicExemption[ageIndex]
  const equityTax = nonnegative(longGain - nonnegative(basicExemption - ordinaryIncome) - 125000) * .125
  const basicTax = breakdown.reduce((total, row) => total + row.tax, 0)
  const threshold = modern ? year.rebateThreshold : rules.oldRebateThreshold
  const rebate = income <= threshold ? Math.min(basicTax, modern ? year.rebateCap : rules.oldRebateCap) : 0
  const rebateRelief = modern && income > threshold ? nonnegative(basicTax - (income - threshold)) : 0
  if (longGain > 0 && modern && income > threshold && basicTax + equityTax > income - threshold) {
    throw new Error('Mixed-income marginal relief requires an individual tax computation. Use the Income Tax Department calculator for this case.')
  }
  const afterRebate = basicTax + equityTax - rebate - rebateRelief
  const bands = rules.surcharge.filter(([,rate]) => !modern || rate <= rules.newSurchargeCap)
  const active = bands.filter(([boundary]) => income > boundary)
  const [boundary = 0, rate = 0] = active.at(-1) ?? []
  const surcharge = afterRebate * rate
  let surchargeRelief = 0
  if (boundary > 0) {
    const previousRate = active.at(-2)?.[1] ?? 0
    const thresholdTax = slabBreakdown(boundary, slabs).reduce((total, row) => total + row.tax, 0) * (1 + previousRate)
    surchargeRelief = nonnegative(afterRebate + surcharge - thresholdTax - (income - boundary))
  }
  const netTax = afterRebate + surcharge - surchargeRelief
  const cess = netTax * rules.cess
  return { income, breakdown, basicTax, equityTax, rebate, rebateRelief, surcharge, surchargeRelief, cess, annual: round10(netTax + cess) }
}

function regime(v: Inputs, modern: boolean) {
  if (v.profile !== incomeTypes[0]) throw new Error('This comparison supports salary, ordinary interest and qualifying long-term listed equity gains. Other income needs a separate tax computation.')
  const year = getYear(v)
  const gross = amt(v,'salary')
  if (amt(v,'basic') + amt(v,'hra') > gross || amt(v,'npsBase') + amt(v,'employer') > gross) throw new Error('Salary components must fit within gross annual salary.')
  const exemption = modern ? 0 : hraExemption(v, year) + amt(v,'exempt')
  if (exemption > gross) throw new Error('Exempt salary cannot exceed gross salary.')
  const standard = Math.min(gross - exemption, modern ? rules.newStandard : rules.oldStandard)
  const familySenior = v.medicalAge === medicalGroups[1] || v.medicalAge === medicalGroups[3] || v.age !== ages[0]
  const parentsSenior = v.medicalAge === medicalGroups[2] || v.medicalAge === medicalGroups[3]
  const investments = modern ? 0 : Math.min(amt(v,'eligible'), rules.deduction80C)
  const medical = modern ? 0 : Math.min(amt(v,'selfMedical'), familySenior ? rules.seniorMedical : rules.medical) + Math.min(amt(v,'parentMedical'), parentsSenior ? rules.seniorMedical : rules.medical)
  const personalNps = modern ? 0 : Math.min(amt(v,'nps'), rules.deductionNps)
  const employerNps = Math.min(amt(v,'employer'), amt(v,'npsBase') * (modern || v.government === 'Central or state government' ? .14 : .10))
  const tax = taxOnIncome(gross - exemption - standard + amt(v,'other') - investments - medical - personalNps - employerNps, year, modern, ages.indexOf(v.age), amt(v,'longGain'))
  const rows: Rows = [['Salary exemptions',exemption],['Standard deduction',standard],['Eligible 80C group',investments],['Health premiums',medical],['Personal NPS',personalNps],['Employer NPS',employerNps],['Taxable income',tax.income]]
  for (const band of tax.breakdown) rows.push([band.rate * 100 + '% band above ₹' + band.start.toLocaleString('en-IN'), band.tax])
  rows.push(['Tax on listed equity gains',tax.equityTax],['Rebate',tax.rebate],['Rebate marginal relief',tax.rebateRelief],['Surcharge before relief',tax.surcharge],['Surcharge marginal relief',tax.surchargeRelief],['Health and education cess',tax.cess],['Annual liability',tax.annual],['Average monthly liability',tax.annual / 12])
  return {tax, rows}
}

const taxFormula = 'Subtract eligible salary exemptions and deductions, apply each marginal rate to its band, then apply rebate, surcharge relief and cess. Taxable income and final liability are rounded to the nearest ₹10.'
const compareTax = (v: Inputs) => {
  const old = regime(v, false), modern = regime(v, true)
  const difference = old.tax.annual - modern.tax.annual
  const cheaper = difference > 0 ? 'New regime' : difference < 0 ? 'Old regime' : 'Equal liability'
  const result = currency('Lower annual liability',Math.min(old.tax.annual, modern.tax.annual),[
    ['Lower-tax regime',cheaper],['Annual difference',Math.abs(difference)], ...old.rows.map(([k,a]): [string,number|string] => ['Old · '+k,a]),...modern.rows.map(([k,a]): [string,number|string] => ['New · '+k,a])])
  result.chart = [{label:'Old regime',value:old.tax.annual},{label:'New regime',value:modern.tax.annual}]
  result.chartType = 'bar'
  return result
}
const advanceSource = 'https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/ITR1-FAQ'
const tax: Tool[] = [
  tool('tax','Income tax calculator','Estimate annual tax on Indian salary and interest under both regimes.',taxFields,taxFormula,compareTax,{sources:taxSources,notes:taxScope,keywords:'income tax itr rebate marginal relief salary FY AY'}),
  tool('tax','Old vs new tax regime comparison','Find which regime costs less after your eligible deductions.',taxFields,taxFormula,compareTax,{sources:taxSources,notes:taxScope}),
  tool('tax','HRA exemption calculator','Calculate the exempt portion of house rent allowance for a rented period.',[yearField,rupees('basic','Eligible salary for period',600000),rupees('hra','HRA received',240000),rupees('rent','Rent paid',216000),location], 'Take the least of HRA received, rent above 10% of eligible salary and 40% or 50% of eligible salary for the city.',v=>{
    const exemption=hraExemption(v,getYear(v))
    return currency('Exempt HRA',exemption,[['Taxable HRA',amt(v,'hra')-exemption]])
  },{sources:[hraSource,hraRules2026],notes:'Old regime only. Use basic pay, qualifying DA and turnover-based commission. Calculate separate periods for changes in salary, rent or location. The additional four metro cities apply from 1 April 2026.'}),
  tool('tax','GST inclusive and exclusive calculator','Add GST to a base price or extract GST from a tax-inclusive price.',[rupees('amount','Price',1180),percent('rate','Applicable GST rate',18),sel('mode','Price entered',['Includes GST','Excludes GST'])],'Divide the inclusive price by 1 + rate to recover the base. Multiply the base by the rate to find GST.',v=>{
    const amount=amt(v,'amount'), rate=amt(v,'rate')/100, base=v.mode==='Includes GST'?amount/(1+rate):amount
    return currency('GST amount',base*rate,[['Taxable base',base],['Price including GST',base*(1+rate)]])
  },{notes:'Enter the verified rate for the supply. The example rate is illustrative. Compensation cess, reverse charge and mixed supplies are excluded.'}),
  tool('tax','TDS calculator','Estimate withholding for a payment using its applicable deduction rate.',[rupees('amount','Amount subject to withholding',100000),percent('rate','Applicable withholding rate',10)], 'Withholding equals the taxable payment multiplied by the entered rate.',v=>{
    const tds=amt(v,'amount')*amt(v,'rate')/100
    return currency('Tax withheld',tds,[['Net payment',amt(v,'amount')-tds]])
  },{sources:['https://www.incometaxindia.gov.in/w/tds-rates-1'],notes:'Enter the applicable rate and taxable portion after checking the payment section, cumulative threshold, residency and PAN. The example rate is illustrative.'}),
  tool('tax','Advance tax calculator','See cumulative advance-tax targets after withholding for FY 2025–26.',[rupees('liability','Annual tax including cess',130000),rupees('credit','TDS and TCS credits',30000),sel('profile','Taxpayer',['Ordinary instalments','Eligible presumptive taxpayer','Resident senior without business income'])], 'Apply 15%, 45%, 75% and 100% to annual tax net of credits. The ordinary threshold is ₹10,000.',v=>{
    const net=nonnegative(amt(v,'liability')-amt(v,'credit')), due=net<10000||v.profile==='Resident senior without business income'?0:net
    const targets=v.profile==='Eligible presumptive taxpayer'?[0,0,0,1]:[.15,.45,.75,1]
    return currency('Total advance tax',due,['15 June','15 September','15 December','15 March'].map((date,i)=>['Cumulative by '+date,due*targets[i]]))
  },{sources:[advanceSource],notes:'FY 2025–26. Subtract advance tax already paid from each cumulative target. Amounts exclude interest for missed instalments.'}),
  tool('tax','Capital gains calculator','Estimate base tax on qualifying Indian listed equity gains for FY 2025–26.',[rupees('sale','Sale proceeds',500000),rupees('cost','Eligible acquisition cost',300000),rupees('fees','Allowable transfer expenses'),sel('holding','Holding period',['Over 12 months','12 months or less']),rupees('used','Other net long-term equity gains this year')], 'Subtract acquisition cost and allowable expenses. Apply 20% to short-term gains or 12.5% above the remaining ₹1.25 lakh annual long-term threshold.',v=>{
    const gain=amt(v,'sale')-amt(v,'cost')-amt(v,'fees'), long=v.holding==='Over 12 months', allowance=long?nonnegative(125000-amt(v,'used')):0
    return currency('Base tax on this gain',nonnegative(gain-allowance)*(long?.125:.20),[['Capital gain or loss',gain],['Remaining annual allowance before sale',allowance]])
  },{sources:['https://www.incometaxindia.gov.in/en/sale-of-shares'],notes:'Requires qualifying STT-paid transactions and a fully used basic exemption. Enter the allowable cost including any applicable grandfathering. This isolates one sale before surcharge, cess, loss offsets and rebate.'}),
  tool('tax','Section 80C deduction calculator','Check eligible old-regime contributions against the shared ₹1.5 lakh annual limit.',[rupees('epf','Eligible employee EPF',60000),rupees('ppf','PPF',50000),rupees('other','Other eligible 80C, 80CCC and 80CCD(1) payments',25000)],'Sum qualifying payments, then cap the combined deduction at ₹1.5 lakh.',v=>{
    const total=amt(v,'epf')+amt(v,'ppf')+amt(v,'other'), allowed=Math.min(total,rules.deduction80C)
    return currency('Eligible deduction',allowed,[['Unused limit',rules.deduction80C-allowed],['Payments over limit',total-allowed]])
  },{sources:fy2025.sources,notes:'FY 2025–26, old regime. Enter amounts that satisfy their own qualifying conditions. Actual deduction is also limited by eligible gross total income.'}),
  tool('tax','Taxable income calculator','Find the assessable income after eligible salary deductions for the selected regime.',[...taxFields,sel('regime','Tax regime',['New','Old'])],taxFormula,v=>{
    const result=regime(v,v.regime==='New')
    return currency('Taxable income',result.tax.income,result.rows)
  },{sources:taxSources,notes:taxScope})
]

const post = 'https://www.indiapost.gov.in/banking-services/savings'
const schemeNotes = 'Default rate from the National Savings Institute for 1 October–31 December 2026, verified 29 November 2026. Change the rate to model a different period.'
const schemeSources = [savingsRates.source, post]
const rateField = (rate: number) => percent('rate','Annual rate · Oct–Dec 2026 reference',rate)
const assumption = (rate: number) => percent('rate','Assumed annual return',rate)
const monthlyRate = (annual: number) => Math.expm1(Math.log1p(annual / 100) / 12)
const annuityFactor = (rate: number, count: number) => rate === 0 ? count : Math.expm1(count * Math.log1p(rate)) / rate
const annualRate = (v: Inputs) => amt(v,'rate') / 100

function growthResult(label: string, principal: number, end: number, balances: number[]) {
  const result = currency(label,end,[['Total contributed',principal],['Estimated interest or growth',end-principal]])
  result.chart = balances.map((value,i) => ({label:'Year '+(i+1),value}))
  result.chartType='line'
  result.table={headers:['Year','Closing balance (₹)'],rows:balances.map((balance,i)=>[i+1,balance])}
  return result
}
function annualBalances(count: number, opening: number, next: (balance: number, year: number) => number) {
  let balance = opening
  return Array.from({length:count}, (_, index) => {
    balance = next(balance,index+1)
    return balance
  })
}
function provident(v: Inputs, employer: boolean) {
  const years=amt(v,'years'), monthly=amt(v,'employee')+(employer?amt(v,'employer'):0), opening=amt(v,'opening'), rate=annualRate(v)
  // Twelve month-end payments earn interest for 11 + 10 + … + 0 months.
  const balances=annualBalances(years,opening,balance=>balance+12*monthly+Math.round((balance+monthly*5.5)*rate))
  return growthResult('Estimated closing balance',opening+monthly*12*years,balances[years-1],balances)
}
const pfNotes = 'Editable example rate of 8.25% was approved for FY 2024–25, verified 29 November 2026. Assumes twelve equal month-end contributions per complete financial year, annual credits and no withdrawals. Enter the EPF amount actually credited after any EPS allocation. Figures are before personal tax.'
const yearDeposit = (key: string, minimum: number) => n(key,'Annual deposit by 5 April (₹)',50000,minimum,150000,50)
function checkMultiple(amount: number, multiple: number) {
  if (amount % multiple !== 0) throw new Error('Enter a deposit in multiples of ₹'+multiple+'.')
}
const salary: Tool[] = [
  tool('salary','CTC to in-hand salary calculator','Estimate take-home pay from an annual cost-to-company offer.',[
    rupees('ctc','Annual CTC',1200000),rupees('employer','Employer retirement and non-cash costs',84000),rupees('variable','Variable pay excluded from regular pay',120000),
    rupees('employee','Annual employee deductions',60000),rupees('tax','Annual tax withheld from regular pay',60000)],
    'Remove employer costs and variable compensation from CTC, then subtract employee deductions and withholding before dividing by twelve.',v=>{
      const gross=amt(v,'ctc')-amt(v,'employer')-amt(v,'variable'), net=gross-amt(v,'employee')-amt(v,'tax')
      if(net<0) throw new Error('Total costs and deductions exceed the annual CTC.')
      return currency('Regular monthly take-home',net/12,[['Regular annual gross',gross],['Regular annual net',net],['Variable pay excluded',amt(v,'variable')]])
    },{notes:'Use amounts from the offer and payroll statement. Employer benefits and annual bonuses are excluded from monthly cash pay.'}),
  tool('salary','Gross to net salary calculator','Calculate monthly take-home pay using the deductions on your payslip.',[
    rupees('gross','Monthly gross pay',75000),rupees('pf','Employee retirement deduction',3600),rupees('tax','Tax withheld',5000),rupees('other','Other payroll deductions',200)],
    'Net pay equals gross monthly pay less employee retirement contributions, taxes and other payroll deductions.',v=>{
      const withheld=amt(v,'pf')+amt(v,'tax')+amt(v,'other'),net=amt(v,'gross')-withheld
      if(net<0) throw new Error('Deductions cannot exceed gross pay.')
      return currency('Net monthly pay',net,[['Total deductions',withheld],['Annualized net pay',net*12]])
    }),
  tool('salary','Salary hike calculator','Translate a percentage raise into a revised annual salary.',[rupees('salary','Current annual salary',800000),percent('hike','Salary increase',12)],'Annual raise equals current salary times the raise percentage. Add the raise to the original salary.',v=>{
    const increase=amt(v,'salary')*amt(v,'hike')/100
    return currency('Revised annual salary',amt(v,'salary')+increase,[['Annual raise',increase],['Monthly increase',increase/12]])
  }),
  tool('salary','Salary comparison calculator','Compare the annual cash value of two salary offers after work-related expenses.',[rupees('a','Offer A annual take-home',700000),rupees('costA','Annual work costs for A',40000),rupees('b','Offer B annual take-home',800000),rupees('costB','Annual work costs for B',65000)],'Subtract each offer’s work costs from its annual take-home. Compare the two adjusted totals.',v=>{
    const a=amt(v,'a')-amt(v,'costA'), b=amt(v,'b')-amt(v,'costB')
    return currency('Offer B advantage per year',b-a,[['Adjusted offer A',a],['Adjusted offer B',b],['Monthly difference',(b-a)/12]])
  }),
  tool('salary','Hourly to annual salary calculator','Convert an hourly wage and paid working schedule into annual gross earnings.',[rupees('wage','Hourly wage',500),n('hours','Paid hours per week',40,0,168,.25),n('weeks','Paid weeks per year',52,0,52,.25)],'Multiply the hourly wage by paid hours per week and paid weeks per year.',v=>{
    const weekly=amt(v,'wage')*amt(v,'hours'), annual=weekly*amt(v,'weeks')
    return currency('Annual gross earnings',annual,[['Weekly earnings',weekly],['Average per month',annual/12]])
  }),
  tool('salary','Gratuity calculator','Estimate statutory gratuity for an eligible regular monthly paid employee.',[rupees('wage','Last monthly statutory wages',52000),n('years','Completed service years',10,5,80,1),n('months','Additional completed months',0,0,11,1),sel('part','Additional days beyond those months',['None','One or more'])],'Apply 15/26 of last monthly wages per credited service year. A remainder exceeding six months counts as an additional year. Cap at ₹20 lakh.',v=>{
    const months=amt(v,'months'), years=amt(v,'years')+Number(months>6||(months===6&&v.part==='One or more')), beforeCap=amt(v,'wage')*15/26*years
    return currency('Estimated gratuity',Math.min(2000000,beforeCap),[['Credited service years',String(years)],['Before statutory cap',beforeCap]])
  },{sources:['https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf'],notes:'Ordinary retirement or resignation after at least five years, with exit on or after 21 November 2025. Fixed-term, seasonal, piece-rate, disability and death cases need separate treatment. Confirm qualifying wages with payroll.'}),
  ...(['EPF','VPF'] as const).map(kind=>tool('salary',kind+' calculator', kind==='EPF'?'Project an EPF balance from actual monthly employee and employer credits.':'Estimate the balance generated by voluntary provident fund contributions.',[
    rupees('opening','Opening balance',100000),rupees('employee',kind==='EPF'?'Monthly employee EPF credit':'Monthly voluntary contribution',3000),
    ...(kind==='EPF'?[rupees('employer','Monthly employer EPF credit after EPS',1750)]:[]),
    percent('rate','Annual rate · FY 2024–25 reference',providentFundRate.rate),term(10)],'Credit twelve equal deposits each year. Annual interest accrues on the opening balance and the monthly deposits from the month after each credit.',v=>provident(v,kind==='EPF'),{sources:[providentFundRate.source],notes:pfNotes})),
  tool('salary','PPF calculator','Project a Public Provident Fund balance for regular annual deposits.',[yearDeposit('deposit',500),rateField(savingsRates.ppf),term(15)],'Add each deposit before the annual interest calculation, then credit interest to the nearest rupee.',v=>{
    const deposit=amt(v,'deposit'), years=amt(v,'years')
    checkMultiple(deposit,50)
    const balances=annualBalances(years,0,balance=>balance+deposit+Math.round((balance+deposit)*annualRate(v)))
    return growthResult('Balance after selected years',deposit*years,balances[years-1],balances)
  },{sources:schemeSources,notes:schemeNotes+' Assumes each deposit is eligible for the full financial year and the rate stays constant. This is a selected-year balance. Contractual maturity is 15 years after the end of the opening financial year.'}),
  tool('salary','NPS calculator','Model contributions to the National Pension System and a chosen annuity purchase.',[
    rupees('opening','Current NPS balance',100000),rupees('monthly','Monthly contribution',5000),assumption(9),term(20),percent('share','Assumed annuity purchase share',40),percent('annuity','Quoted annual annuity payout rate',6)],
    'Grow the opening balance and monthly deposits at the equivalent monthly return. Apply the chosen annuity share and payout rate to the closing balance.',v=>{
      const rate=monthlyRate(amt(v,'rate')), years=amt(v,'years'), monthly=amt(v,'monthly'), opening=amt(v,'opening')
      const balances=annualBalances(years,opening,balance=>balance*(1+annualRate(v))+monthly*annuityFactor(rate,12))
      const final=balances[years-1], annuity=final*amt(v,'share')/100
      const result=growthResult('Projected NPS balance',opening+monthly*12*years,final,balances)
      result.rows.push(['Amount allocated to annuity',annuity],['Remaining capital',final-annuity],['Illustrative monthly pension',annuity*amt(v,'annuity')/1200])
      return result
    },{notes:'Month-end deposits. Return, annuity share and annuity payout are planning assumptions. Verify permitted exit options for your subscriber category, corpus size and exit date.'}),
  tool('salary','Pension calculator','Estimate monthly income from an annuity quote and a retirement lump sum.',[rupees('corpus','Purchase price',2500000),percent('rate','Quoted annual payout rate',6)],'Multiply the purchase price by the quoted annual payout rate, then divide by twelve.',v=>{
    const yearly=amt(v,'corpus')*annualRate(v)
    return currency('Estimated monthly pension',yearly/12,[['Annual payout',yearly]])
  },{notes:'This estimate assumes level monthly payments. Survivor options, tax and inflation adjustments depend on the provider’s annuity quote.'}),
  tool('salary','Retirement corpus calculator','Estimate the nest egg needed for inflation-linked withdrawals over a finite retirement.',[
    rupees('monthly','Monthly spending today',45000),n('wait','Years until retirement',20,0,80,1),term(25),percent('inflation','Annual inflation',5),assumption(7)],
    'Inflate current spending to retirement. Discount the annual withdrawals at the real return, with the first annual withdrawal at retirement.',v=>{
      const first=amt(v,'monthly')*12*Math.pow(1+amt(v,'inflation')/100,amt(v,'wait')),real=(1+annualRate(v))/(1+amt(v,'inflation')/100)-1
      const factor=real===0?amt(v,'years'):-Math.expm1(-amt(v,'years')*Math.log1p(real))/real*(1+real)
      return currency('Corpus at retirement',first*factor,[['First annual withdrawal',first],['Retirement duration',v.years+' years']])
    },{notes:'Years is the payment period after retirement. Assumes constant returns after tax and fees, annual indexation, and a zero final balance.'}),
  tool('salary','Professional tax calculator','Estimate monthly payroll profession tax for a verified state wage schedule.',[sel('state','State',['Maharashtra','Telangana']),rupees('wage','Monthly salary or wages',30000),sel('group','Maharashtra schedule category',['Women','Men']),sel('month','Payroll month',['Other month','February'])], 'Find the wage band in the selected state schedule. Maharashtra’s highest band has a different February amount.',v=>{
    const wage=amt(v,'wage')
    let ordinary=0, feb=0
    if(v.state==='Telangana') ordinary=feb=wage>20000?200:wage>15000?150:0
    else if(wage>(v.group==='Women'?25000:10000)) {ordinary=200; feb=300}
    else if(v.group==='Men'&&wage>7500) ordinary=feb=175
    return currency('Tax for selected month',v.month==='February'?feb:ordinary,[['Annual tax at same wage',11*ordinary+feb]])
  },{sources:['https://mahagst.gov.in/public/uploads/menufiles/PT%20Rate%20Schedule%20updated%20upto%2031.03.2025%20%281%29%20%281%29.pdf','https://www.tgct.gov.in/tgportal/AllActs/APPT/APPTSchedule.aspx'],notes:'For non-exempt salaried employees. Maharashtra uses the schedule in force on 31 March 2025. Telangana uses its First Schedule, checked 29 November 2026. Review exemptions and later notifications before payroll filing.'}),
]

const deposit = (value: number, max = 1e11) => n('deposit','Initial deposit (₹)',value,1000,max,1000)
const savings: Tool[] = [
  tool('savings','Fixed deposit calculator','See how a cumulative fixed deposit grows at your quoted interest rate.',[rupees('principal','Initial deposit',100000),rateField(savingsRates.oneYearDeposit),term(1),sel('compound','Compounding frequency',['Quarterly','Monthly','Annually'])],
    'Multiply principal by (1 + annual rate / periods) raised to the number of compounding periods.',v=>{
      const principal=amt(v,'principal'), years=amt(v,'years'), periods=v.compound==='Quarterly'?4:v.compound==='Monthly'?12:1
      const balances=annualBalances(years,principal,balance=>balance*(1+annualRate(v)/periods)**periods)
      return growthResult('Estimated maturity value',principal,balances[years-1],balances)
    },{sources:schemeSources,notes:schemeNotes+' The initial rate is the one-year postal time deposit reference. This models a cumulative deposit with reinvestment. Enter your bank’s rate and frequency, and confirm the payout terms.'}),
  tool('savings','Recurring deposit calculator','Estimate the maturity of equal monthly deposits with quarterly compounding.',[rupees('monthly','Monthly deposit',5000),rateField(savingsRates.rd),term(5)],
    'Convert the quarterly rate to an equivalent monthly rate. Apply it to the series of beginning-of-month deposits.',v=>{
      const years=amt(v,'years'), monthly=amt(v,'monthly'), quarterly=annualRate(v)/4, monthlyEquivalent=Math.expm1(Math.log1p(quarterly)/3)
      const balances=annualBalances(years,0,balance=>balance*(1+quarterly)**4+monthly*annuityFactor(monthlyEquivalent,12)*(1+monthlyEquivalent))
      return growthResult('Estimated maturity value',monthly*12*years,balances[years-1],balances)
    },{sources:schemeSources,notes:schemeNotes+' Assumes on-time deposits at the start of each month and no penalties. A provider’s official maturity table and rounding may differ.'}),
  tool('savings','Sukanya Samriddhi Yojana calculator','Project 15 years of deposits and six further years of interest in an SSY account.',[yearDeposit('deposit',250),rateField(savingsRates.ssy)],
    'Add each annual deposit in years 1–15 and credit annual interest. Continue crediting interest alone in years 16–21.',v=>{
      const annual=amt(v,'deposit')
      checkMultiple(annual,50)
      const balances=annualBalances(21,0,(balance,year)=>{
        const before=balance+(year<=15?annual:0)
        return before+Math.round(before*annualRate(v))
      })
      return growthResult('Estimated 21-year balance',annual*15,balances[20],balances)
    },{sources:[...schemeSources,'https://www.nsiindia.gov.in/writereaddata/SchemeRules/SukanyaSamriddhiAccountSchemeRule.pdf'],notes:schemeNotes+' Assumes an April opening, deposit by 5 April each year, constant rate, and no withdrawals.'}),
  tool('savings','National Savings Certificate calculator','Estimate maturity and year-by-year accrual for a five-year NSC.',[n('deposit','Certificate investment (₹)',10000,1000,1e11,100),rateField(savingsRates.nsc)],
    'Compound the initial investment once each year for five years.',v=>{
      const principal=amt(v,'deposit')
      checkMultiple(principal,100)
      const balances=annualBalances(5,principal,balance=>balance*(1+annualRate(v)))
      return growthResult('Five-year maturity value',principal,balances[4],balances)
    },{sources:schemeSources,notes:schemeNotes+' Gross accrual before tax. The issue rate applies for the certificate’s term.'}),
  tool('savings','Kisan Vikas Patra calculator','Estimate the doubling date in months for a KVP investment.',[n('deposit','Certificate investment (₹)',10000,1000,1e11,100),n('rate','Annual rate · Oct–Dec 2026 reference (%)',savingsRates.kvp,.01,100,.01)],
    'The October–December 2026 issue doubles at 115 months. For a custom rate, divide log(2) by log(1 + rate) and convert years to months.',v=>{
      const principal=amt(v,'deposit'), rate=amt(v,'rate')
      checkMultiple(principal,100)
      const months=rate===savingsRates.kvp?savingsRates.kvpMonths:Math.ceil(12*Math.log(2)/Math.log1p(rate/100))
      return out('Time to double',months,'months',[['Initial deposit (₹)',principal],['Maturity value (₹)',2*principal]])
    },{sources:schemeSources,notes:schemeNotes+' The default term is the notified maturity period. Terms for custom rates are mathematical estimates.'}),
  ...(['Senior Citizen Savings Scheme calculator','Post Office Monthly Income Scheme calculator'] as const).map((title,index)=>{
    const scss=index===0, frequency=scss?4:12
    return tool('savings',title,scss?'Estimate quarterly interest income for a full quarter of an SCSS deposit.':'Estimate the regular monthly payout from a Post Office MIS deposit.',[
      deposit(300000,scss?3000000:1500000),rateField(scss?savingsRates.scss:savingsRates.mis),...(scss?[]:[sel('account','Account ownership',['Single','Joint'])])],
      'Multiply the deposit by the annual interest rate and divide by '+frequency+'. Principal is returned separately at maturity.',v=>{
        const principal=amt(v,'deposit')
        checkMultiple(principal,1000)
        if(!scss&&v.account==='Single'&&principal>900000) throw new Error('A single MIS account has a ₹9 lakh deposit limit.')
        const annual=principal*annualRate(v)
        return currency(scss?'Full quarterly interest':'Monthly interest',annual/frequency,[['Annual interest',annual],['Interest over five years',annual*5],['Principal returned',principal]])
      },{sources:[...schemeSources,'https://www.indiapost.gov.in/VAS/Pages/News/IP_24102024_Ebook_SB_English.pdf'],notes:schemeNotes+' Assumes full periods, eligibility and unused aggregate deposit limits. First or final prorated payments, withholding and early closure adjustments are excluded.'})
  }),
  tool('savings','Savings goal calculator','Work out the monthly savings needed to reach a future target.',[
    rupees('goal','Target amount',1000000),rupees('current','Current savings',100000),assumption(6),term(5)],
    'Grow current savings to the target date. Divide the remaining gap by the future-value factor for monthly deposits.',v=>{
      const years=amt(v,'years'), months=years*12, current=amt(v,'current'), rate=monthlyRate(amt(v,'rate')), existing=current*(1+annualRate(v))**years
      const monthly=nonnegative(amt(v,'goal')-existing)/annuityFactor(rate,months)
      return currency('Required monthly deposit',monthly,[['Future value of current savings',existing],['New deposits over term',monthly*months]])
    },{notes:'Uses end-of-month deposits and an effective annual return after fees and tax. Set the return to zero to plan cash savings.'}),
  tool('savings','Emergency fund calculator','Estimate a cash reserve from essential spending and your chosen months of cover.',[
    rupees('expense','Essential monthly spending',35000),n('months','Months of cover',6,1,60,1),rupees('cash','Existing accessible reserves',70000)],
    'Multiply essential monthly spending by the target months of cover. Subtract existing liquid savings to find the funding gap.',v=>{
      const target=amt(v,'expense')*amt(v,'months'), current=amt(v,'cash')
      return currency('Target reserve',target,[['Current accessible reserves',current],['Remaining gap',nonnegative(target-current)],['Surplus over target',nonnegative(current-target)]])
    }),
]
export const money: Tool[] = [...tax,...salary,...savings]
