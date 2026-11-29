export type Values = Record<string, string>
export interface Field {
  key: string
  label: string
  type: 'number' | 'select' | 'text' | 'textarea' | 'date' | 'time' | 'datetime-local'
  defaultValue: string
  min?: number
  max?: number
  step?: number
  options?: string[]
}
export interface Result {
  label: string
  value: number | string
  unit?: string
  rows: [string, number | string][]
  table?: {headers: string[], rows: (string | number)[][]}
  chart?: {label: string, value: number}[]
  chartType?: 'line' | 'bar' | 'donut'
}
export interface ToolMeta {
  category: string
  title: string
  slug: string
  description: string
  keywords?: string
}
export interface Tool extends ToolMeta {
  fields: Field[]
  formula: string
  notes?: string
  sources?: string[]
  calculate: (v: Values) => Result
}
export const slugify = (s:string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const n = (key:string,label:string,defaultValue:number,min=0,max=1e15,step?:number):Field => ({key,label,type:'number',defaultValue:String(defaultValue),min,max,step})
export const sel = (key:string,label:string,options:string[],defaultValue=options[0]):Field => ({key,label,type:'select',options,defaultValue})
export const txt = (key:string,label:string,defaultValue:string):Field => ({key,label,type:'textarea',defaultValue})
export const out = (label:string,value:number|string,unit='',rows:[string,number|string][]=[]):Result => ({label,value,unit,rows})
export const defaults = (t:Tool):Values => Object.fromEntries(t.fields.map(f=>[f.key,f.defaultValue]))
export function tool(category:string,title:string,description:string,fields:Field[],formula:string,compute:(v:Values)=>Result,extra:Partial<Pick<Tool,'keywords'|'notes'|'sources'|'slug'>>={}):Tool {
  return {category,title,slug:slugify(title),description,fields,formula,...extra,calculate(v){
    for(const f of fields){
      const raw = v[f.key]
      if(raw === undefined || raw.length > 100000) throw Error('Enter a valid '+f.label.toLowerCase()+'.')
      if(f.type==='select' && !f.options?.includes(raw)) throw Error('Choose a valid option for '+f.label+'.')
      if(f.type !== 'number') continue
      const num=Number(raw)
      if(!raw.trim() || !Number.isFinite(num) || num < (f.min ?? -1e15) || num > (f.max ?? 1e15) || (f.step===1 && !Number.isInteger(num))) throw Error('Check '+f.label.toLowerCase()+' and enter a value within the displayed range.')
    }
    const result=compute(v)
    const numbers=[result.value,...result.rows.map(r=>r[1]),...(result.chart??[]).map(p=>p.value),...(result.table?.rows.flat()??[])]
    if(numbers.some(x=>typeof x==='number'&&!Number.isFinite(x))) throw Error('These inputs have no finite result. Check the values and try again.')
    return result
  }}
}
