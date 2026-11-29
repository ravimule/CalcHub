import type {Tool} from './engine'
import {commerce} from './features/commerce'
import {conversions} from './features/conversions'
import {dates} from './features/dates'
import {developer} from './features/developer'
import {education} from './features/education'
import {health} from './features/health'
import {investing} from './features/investing'
import {mathematics} from './features/mathematics'
import {money} from './features/money'
import {places} from './features/places'

export const categories = {
  loans:'Loans & banking', investing:'Investment & wealth', tax:'Indian taxation',
  salary:'Salary & retirement', savings:'Savings schemes', vehicle:'Vehicle & travel',
  health:'Health & fitness', dates:'Date & time', math:'Mathematics',
  conversion:'Unit conversion', property:'Real estate', business:'Business',
  everyday:'Everyday life', education:'Education', developer:'Developer utilities'
} as const
export type Category=keyof typeof categories
export const tools:Tool[]=[...investing,...money,...places,...health,...dates,...mathematics,...conversions,...commerce,...education,...developer]
export const bySlug=new Map(tools.map(t=>[t.slug,t]))
export const toolPath=(t:Tool)=>`/calculators/${t.slug}/`
export const related=(current:Tool)=>tools.filter(t=>t.category===current.category&&t.slug!==current.slug).slice(0,4)
const synonyms:Record<string,string>={
  'emi-calculator':'monthly instalment monthly installment loan payment',
  'fuel-cost-calculator':'petrol expense diesel expense gas cost',
  'income-tax-calculator':'salary tax bharat india',
  'gst-inclusive-and-exclusive-calculator':'goods and services tax',
  'fixed-deposit-calculator':'fd maturity',
  'recurring-deposit-calculator':'rd maturity'
}
export const searchText=(t:Tool)=>[t.title,t.description,t.category,t.keywords,synonyms[t.slug]].join(' ').toLowerCase()
if(new Set(tools.map(t=>t.slug)).size!==tools.length) throw Error('Calculator slugs must be unique.')
