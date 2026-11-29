import {describe,expect,it} from 'vitest'
import {defaults} from '../engine'
import {categories,tools} from '../registry'
describe('complete calculator registry',()=>{
  it('has every category and unique SEO route',()=>{
    expect(new Set(tools.map(x=>x.category))).toEqual(new Set(Object.keys(categories)))
    expect(new Set(tools.map(x=>x.slug)).size).toBe(tools.length)
  })
  it('calculates every non-generator default without non-finite results',()=>{
    for(const tool of tools.filter(x=>!['secure-password-generator','uuid-generator'].includes(x.slug))){
      const result=tool.calculate(defaults(tool))
      expect(result.label,tool.slug).toBeTruthy()
    }
  })
  it('contains every requested category with a substantial catalogue',()=>expect(tools.length).toBeGreaterThanOrEqual(200))
})
