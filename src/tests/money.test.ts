import { describe, expect, it } from 'vitest'
import { defaults, type Values } from '../engine'
import { money, taxOnIncome } from '../features/money'
import { fy2024 } from '../config/taxation/fy2024'
import { fy2025 } from '../config/taxation/fy2025'
import { ty2026 } from '../config/taxation/ty2026'

const calculate = (title: string, override: Values = {}) => {
  const tool = money.find(t => t.title === title)
  if (!tool) throw new Error(title)
  return tool.calculate({...defaults(tool),...override})
}
describe('Income tax reference cases',()=>{
  it.each([
    [400000,0],[800000,20000],[1200000,60000],[1600000,120000],[2000000,200000],[2400000,300000],[3000000,480000]
  ])('applies AY 2026–27 bands at %i', (amount,base)=>{
    expect(taxOnIncome(amount,fy2025,true).basicTax).toBe(base)
  })
  it.each([[300000,0],[700000,20000],[1000000,50000],[1200000,80000],[1500000,140000],[2000000,290000]])('applies AY 2025–26 bands at %i',(amount,base)=>{
    expect(taxOnIncome(amount,fy2024,true).basicTax).toBe(base)
  })
  it.each([[0,112500],[1,110000],[2,100000]])('computes old regime for age group %i',(age,expected)=>{
    expect(taxOnIncome(1000000,fy2025,false,age).basicTax).toBe(expected)
  })
  it('delivers the 87A rebate on ₹12 lakh and marginal relief just above',()=>{
    expect(taxOnIncome(1200000,fy2025,true)).toMatchObject({rebate:60000,annual:0})
    expect(taxOnIncome(1210000,fy2025,true)).toMatchObject({rebateRelief:51500,annual:10400})
    expect(taxOnIncome(700000,fy2024,true)).toMatchObject({rebate:20000,annual:0})
    expect(taxOnIncome(700100,fy2024,true).annual).toBe(100)
  })
  it('ends old-regime rebate immediately above ₹5 lakh',()=>{
    expect(taxOnIncome(500000,fy2025,false)).toMatchObject({rebate:12500,annual:0})
    expect(taxOnIncome(500010,fy2025,false)).toMatchObject({rebate:0,annual:13000})
  })
  it.each([5000000,10000000,20000000,50000000])('limits the old-regime surcharge jump near %i',threshold=>{
    const boundary=taxOnIncome(threshold,fy2025,false)
    const above=taxOnIncome(threshold+1000,fy2025,false)
    expect(above.surchargeRelief).toBeGreaterThan(0)
    expect(above.annual-boundary.annual).toBe(1040)
  })
  it('caps new-regime surcharge above five crore',()=>{
    const result=taxOnIncome(60000000,ty2026,true)
    expect(result.surcharge).toBe(result.basicTax*.25)
  })
  it('compares rebates and annual taxes on salary',()=>{
    const result=calculate('Income tax calculator',{salary:'1275000',eligible:'0'})
    expect(result.value).toBe(0)
    expect(Object.fromEntries(result.rows)).toMatchObject({'Lower-tax regime':'New regime','New · Taxable income':1200000,'Old · Taxable income':1225000})
  })
  it('rejects unsupported income without returning a liability',()=>{
    expect(()=>calculate('Income tax calculator',{profile:'Includes other unsupported income'})).toThrow('separate')
  })
  it('limits old-regime personal and employer contributions',()=>{
    const v={salary:'2400000',regime:'Old',eligible:'200000',selfMedical:'70000',parentMedical:'90000',medicalAge:'Parents only',nps:'80000',employer:'130000',npsBase:'1000000'}
    const result=calculate('Taxable income calculator',v)
    expect(result.value).toBe(1975000)
    expect(calculate('Taxable income calculator',{...v,regime:'New'}).value).toBe(2195000)
  })
  it('keeps qualifying special-rate equity tax outside the rebate',()=>{
    const result=taxOnIncome(800000,fy2025,true,0,200000)
    expect(result).toMatchObject({income:1000000,equityTax:9375,rebate:20000,annual:9750})
    expect(taxOnIncome(200000,ty2026,true,0,400000).annual).toBe(9750)
  })
  it('rejects unsupported mixed-income surcharge and transition years',()=>{
    expect(()=>taxOnIncome(4999990,fy2025,true,0,200000)).toThrow('50 lakh')
    expect(()=>taxOnIncome(900000,fy2024,true,0,100000)).toThrow('2025')
  })
  it('updates metro treatment on 1 April 2026',()=>{
    const v={basic:'600000',hra:'400000',rent:'500000',city:'Bengaluru, Hyderabad, Pune or Ahmedabad'}
    expect(calculate('HRA exemption calculator',{...v,year:fy2025.label}).value).toBe(240000)
    expect(calculate('HRA exemption calculator',{...v,year:ty2026.label}).value).toBe(300000)
  })
  it('avoids negative HRA and caps the standard deduction at salary',()=>{
    expect(calculate('HRA exemption calculator',{rent:'10'}).value).toBe(0)
    expect(calculate('Taxable income calculator',{salary:'10000',other:'200000',regime:'New'}).value).toBe(200000)
  })
})
describe('Tax tools',()=>{
  it.each([
    ['Old vs new tax regime comparison',{salary:'1275000'},0],
    ['GST inclusive and exclusive calculator',{},180],
    ['GST inclusive and exclusive calculator',{mode:'Excludes GST',amount:'1000'},180],
    ['TDS calculator',{},10000],['Advance tax calculator',{},100000],
    ['Advance tax calculator',{liability:'9999',credit:'0'},0],
    ['Advance tax calculator',{liability:'10000',credit:'0'},10000],
    ['Capital gains calculator',{},9375],['Capital gains calculator',{holding:'12 months or less'},40000],
    ['Section 80C deduction calculator',{epf:'200000'},150000],
  ] as [string,Values,number][])('%s produces reference value', (title,v,expected)=>{
    expect(calculate(title,v).value).toBeCloseTo(expected,6)
  })
})
describe('Salary and savings reference cases',()=>{
  it.each([
    ['CTC to in-hand salary calculator',{},73000],
    ['Gross to net salary calculator',{},66200],['Salary hike calculator',{},896000],
    ['Salary comparison calculator',{},75000],['Hourly to annual salary calculator',{},1040000],
    ['Gratuity calculator',{},300000],['Gratuity calculator',{months:'6',part:'One or more'},330000],
    ['EPF calculator',{years:'1',rate:'12',employee:'1000',employer:'0',opening:'10000'},23860],
    ['VPF calculator',{years:'1',rate:'0',employee:'1000',opening:'10000'},22000],
    ['PPF calculator',{years:'1',rate:'8'},54000],
    ['NPS calculator',{years:'1',rate:'0',opening:'10000',monthly:'1000'},22000],
    ['Pension calculator',{},12500],['Retirement corpus calculator',{monthly:'1000',wait:'0',years:'2',inflation:'0',rate:'0'},24000],
    ['Professional tax calculator',{state:'Telangana',wage:'15000'},0],
    ['Professional tax calculator',{state:'Telangana',wage:'20000'},150],
    ['Professional tax calculator',{group:'Women',wage:'25000'},0],
    ['Professional tax calculator',{group:'Men',wage:'10000'},175],
    ['Professional tax calculator',{group:'Women',wage:'25001',month:'February'},300],
    ['Fixed deposit calculator',{principal:'10000',years:'2',rate:'10',compound:'Annually'},12100],
    ['Recurring deposit calculator',{monthly:'1000',years:'1',rate:'0'},12000],
    ['Sukanya Samriddhi Yojana calculator',{deposit:'10000',rate:'0'},150000],
    ['National Savings Certificate calculator',{deposit:'10000',rate:'10'},16105.1],
    ['Kisan Vikas Patra calculator',{},115],['Senior Citizen Savings Scheme calculator',{},6150],
    ['Post Office Monthly Income Scheme calculator',{},1850],
    ['Savings goal calculator',{goal:'22000',current:'10000',rate:'0',years:'1'},1000],
    ['Emergency fund calculator',{},210000]
  ] as [string, Values, number][])('%s matches its cash-flow reference',(title,v,expected)=>{
    expect(calculate(title,v).value).toBeCloseTo(expected,5)
  })
  it('rejects deductions in excess of income and single-account MIS excess',()=>{
    expect(()=>calculate('Gross to net salary calculator',{gross:'1'})).toThrow()
    expect(()=>calculate('Post Office Monthly Income Scheme calculator',{deposit:'901000'})).toThrow()
  })
  it('rejects invalid deposit increments for scheme accounts',()=>{
    expect(()=>calculate('PPF calculator',{deposit:'520'})).toThrow()
    expect(()=>calculate('Senior Citizen Savings Scheme calculator',{deposit:'1500'})).toThrow()
  })
})
