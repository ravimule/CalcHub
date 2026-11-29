import {n,out,tool,type Field,type Result,type Tool} from '../engine'
export const input=(key:string,label:string,value:number,min=0,max=1e15,integer=false):Field=>n(key,label,value,min,max,integer?1:undefined)
export const positive=(key:string,label:string,value:number)=>input(key,label,value,0.000000001)
export const pct=(key:string,label:string,value:number)=>input(key,label,value,0,100)
export const count=(key:string,label:string,value:number)=>input(key,label,value,1,1e7,true)
export const signed=(key:string,label:string,value:number)=>input(key,label,value,-1e15)
export const cash=(label:string,value:number,rows:[string,number|string][]=[]):Result=>out(label,value,'INR',rows)
export const series=(category:string)=>(title:string,description:string,fields:Field[],formula:string,calculate:(x:Record<string,number>)=>Result,extra:Partial<Pick<Tool,'notes'|'keywords'|'slug'>>={})=>tool(category,title,description,fields,formula,v=>calculate(Object.fromEntries(Object.entries(v).map(([k,x])=>[k,Number(x)]))),extra)
export function list(raw:string){
  const values=raw.trim().split(/[,;\s]+/)
  if(!raw.trim() || values.length>5000 || values.some(v=>!v || !Number.isFinite(Number(v)) || Math.abs(Number(v))>1e15)) throw Error('Enter up to 5,000 finite numbers separated by commas or spaces.')
  return values.map(Number)
}
export function sameLength(a:number[],b:number[]){
  if(a.length!==b.length) throw Error('Enter one weight for each value.')
}
export function weighted(a:number[],weights:number[]){
  sameLength(a,weights)
  const total=weights.reduce((s,w)=>s+w,0)
  if(total<=0||weights.some(w=>w<0)) throw Error('Weights must be non-negative with a positive total.')
  return a.reduce((s,x,i)=>s+x*weights[i],0)/total
}
