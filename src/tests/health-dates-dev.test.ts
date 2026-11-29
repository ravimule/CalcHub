import { describe, expect, it } from 'vitest'
import { defaults, type Values } from '../engine'
import { dates } from '../features/dates'
import { developer } from '../features/developer'
import { health } from '../features/health'

const registry=[...dates,...developer,...health]
function run(slug:string,values:Values={}) {
  const t=registry.find(t=>t.slug===slug)
  if(!t) throw Error('Missing calculator '+slug)
  return t.calculate({...defaults(t),...values})
}
type Fixture=[string,Values,number|string]
const healthCases:Fixture[]=[
  ['bmi-calculator',{weight:'80',height:'200'},20],
  ['bmr-calculator',{weight:'80',height:'180',age:'40',sex:'Male'},1730],
  ['tdee-calculator',{weight:'80',height:'180',age:'40',sex:'Female',activity:'1.5'},2346],
  ['daily-calorie-calculator',{weight:'80',height:'180',age:'40',sex:'Male',activeDays:'0',quiet:'1.5'},2595],
  ['weight-loss-calorie-calculator',{maintain:'2000',deficit:'300'},1700],
  ['ideal-body-weight-calculator',{height:'200'},'74 to < 100'],
  ['body-fat-percentage-calculator',{weight:'80',height:'200',age:'40',sex:'Male'},17],
  ['lean-body-mass-calculator',{weight:'80',fat:'25'},60],
  ['protein-intake-calculator',{weight:'80',allowance:'0.8'},64],
  ['macronutrient-calculator',{energy:'2400',carbs:'50',protein:'20'},300],
  ['water-intake-calculator',{group:'Women',food:'20'},2.16],
  ['waist-to-height-ratio-calculator',{waist:'85',height:'170'},0.5],
  ['target-heart-rate-calculator',{age:'40',intensity:'Moderate'},'90–126'],
  ['walking-calorie-calculator',{weight:'80',duration:'60',pace:'2.8 MET · 2.0–2.4 mph'},235.2],
  ['cycling-calorie-calculator',{weight:'80',duration:'60',pace:'4.0 MET · under 10 mph'},336],
  ['pregnancy-due-date-calculator',{period:'2024-01-01',cycle:'28'},'2024-10-07'],
  ['pregnancy-week-calculator',{period:'2024-02-25',asOf:'2024-03-05'},'1 weeks, 2 days'],
  ['ovulation-estimate-calculator',{period:'2024-02-01',cycle:'28'},'2024-02-13 to 2024-02-19'],
]
const dateCases:Fixture[]=[
  ['age-calculator',{birth:'2000-02-29',reference:'2023-02-28'},23],
  ['birthday-countdown',{birth:'2000-02-29',reference:'2024-02-28'},1],
  ['date-difference-calculator',{start:'2024-03-01',end:'2024-02-28'},-2],
  ['days-between-dates',{start:'2024-02-28',end:'2024-03-01',include:'Yes'},3],
  ['date-addition-and-subtraction',{start:'2000-03-01',amount:'1',operation:'Subtract'},'2000-02-29'],
  ['working-days-calculator',{start:'2024-03-01',end:'2024-03-08',holidays:'2024-03-04, 2024-03-04 2024-03-02 2024-03-11'},5],
  ['time-duration-calculator',{start:'2024-03-01',startTime:'22:00',finish:'2024-03-02',endTime:'01:15'},'3 h 15 min'],
  ['hours-and-minutes-calculator',{hours:'2',minutes:'75'},195],
  ['countdown-calculator',{from:'2024-02-28',fromTime:'11:45',target:'2024-03-01',at:'12:30'},'2 d 0 h 45 min'],
  ['time-zone-converter',{start:'2024-06-01',time:'15:00',from:'Asia/Kolkata',to:'Europe/London'},'01/06/2024, 10:30:00'],
  ['leap-year-calculator',{year:'1900'},'Common year'],
  ['unix-timestamp-converter',{stamp:'-1'},'1969-12-31T23:59:59.000Z'],
]
const devCases:Fixture[]=[
  ['json-formatter-and-validator',{source:'{"a": [1, 2]}',style:'Compact'},'{"a":[1,2]}'],
  ['base64-encoder-and-decoder',{source:'☃'},'4piD'],
  ['url-encoder-and-decoder',{source:'a b/+c'},'a%20b%2F%2Bc'],
  ['number-base-converter',{digits:'-255'},'-FF'],
  ['hex-rgb-and-hsl-colour-converter',{colour:'hsl(120, 100%, 50%)'},'#00FF00'],
  ['developer-unix-timestamp-converter',{mode:'UTC to timestamp',iso:'2000-01-01T00:00:00Z'},'946684800'],
  ['aspect-ratio-calculator',{width:'3840',height:'2160'},'16 : 9'],
  ['image-dimension-calculator',{width:'800',height:'600',axis:'Height',size:'300'},'400 × 300'],
  ['download-and-upload-time-calculator',{size:'1',sizeUnit:'GiB',rate:'100',efficiency:'80'},107.374],
  ['text-character-and-word-counter',{source:"Hello, world!"},2],
  ['uuid-generator',{},'Select Generate to create your identifiers.'],
  ['secure-password-generator',{},'Select Generate to create your password.'],
  ['css-unit-converter',{value:'1.5',from:'em',to:'rem',element:'20',root:'16'},1.875],
  ['regular-expression-tester',{pattern:'[a-z]+',source:'two 12 words'},2],
]

describe('Health, date and developer reference cases',()=>{
  for(const [slug,values,result] of [...healthCases,...dateCases,...devCases]) {
    it(slug,()=>expect(run(slug,values).value).toEqual(result))
  }
  it('covers every registered engine',()=>{
    const cases=[...healthCases,...dateCases,...devCases].map(c=>c[0]).sort()
    expect(registry.map(t=>t.slug).sort()).toEqual(cases)
  })
})
describe('Calendar and time-zone edges',()=>{
  it('rejects impossible calendar dates, including century exceptions',()=>{
    for(const start of ['2100-02-29','2024-13-10','0000-01-01','2024-02-30']) expect(()=>run('date-addition-and-subtraction',{start})).toThrow()
  })
  it('retains leading zero years',()=>expect(run('date-addition-and-subtraction',{start:'0099-12-31',amount:'1'}).value).toBe('0100-01-01'))
  it('rejects a skipped local time',()=>expect(()=>run('time-zone-converter',{start:'2024-03-10',time:'02:15',from:'America/New_York'})).toThrow(/does not exist/))
  it('distinguishes the two occurrences of 01:30 at fall-back',()=>{
    const values={start:'2024-11-03',time:'01:30',from:'America/New_York',to:'UTC'}
    expect(run('time-zone-converter',values).value).toContain('05:30:00')
    expect(run('time-zone-converter',{...values,overlap:'Later'}).value).toContain('06:30:00')
  })
  it('handles a non-hour DST change',()=>expect(()=>run('time-zone-converter',{start:'2024-10-06',time:'02:15',from:'Australia/Lord_Howe'})).toThrow())
  it('rejects unknown zones',()=>expect(()=>run('time-zone-converter',{from:'Atlantis/Lost'})).toThrow())
  it('counts zero working days on a weekend',()=>expect(run('working-days-calculator',{start:'2024-03-02',end:'2024-03-03'}).value).toBe(0))
  it('counts year crossing and same-day birthdays',()=>{
    expect(run('birthday-countdown',{birth:'1990-01-01',reference:'2026-12-31'}).value).toBe(1)
    expect(run('birthday-countdown',{birth:'1990-01-01',reference:'2026-01-01'}).value).toBe(0)
  })
  it('rejects invalid ISO timestamp dates',()=>expect(()=>run('unix-timestamp-converter',{mode:'UTC to timestamp',iso:'2025-02-29T00:00:00Z'})).toThrow())
})
describe('Health bounds',()=>{
  it('classifies a BMI of exactly 25 at its correct boundary',()=>expect(run('bmi-calculator',{weight:'100',height:'200'}).rows[0][1]).toBe('Overweight'))
  it('rejects impossible percentage allocations',()=>expect(()=>run('macronutrient-calculator',{carbs:'80',protein:'30'})).toThrow())
  it('distinguishes resting and active MET calories',()=>expect(run('cycling-calorie-calculator',{weight:'80',duration:'60',pace:'4.0 MET · under 10 mph'}).rows[0][1]).toBe(252))
  it('adjusts due dates for longer cycles',()=>expect(run('pregnancy-due-date-calculator',{period:'2024-01-01',cycle:'30'}).value).toBe('2024-10-09'))
  it('rejects future gestational references',()=>expect(()=>run('pregnancy-week-calculator',{period:'2024-02-01',asOf:'2024-01-31'})).toThrow())
  it('returns an error for low modeled intake',()=>expect(()=>run('weight-loss-calorie-calculator',{maintain:'1300',deficit:'300'})).toThrow())
})
describe('Developer tools',()=>{
  it('round-trips multilingual and supplementary Unicode through Base64',()=>{
    const source='नमस्ते 🌍'
    const encoded=String(run('base64-encoder-and-decoder',{source}).value)
    expect(run('base64-encoder-and-decoder',{mode:'Decode',source:encoded}).value).toBe(source)
  })
  it('rejects binary data that is invalid UTF-8',()=>expect(()=>run('base64-encoder-and-decoder',{mode:'Decode',source:'/w=='})).toThrow())
  it('rejects malformed JSON and URI escapes',()=>{
    expect(()=>run('json-formatter-and-validator',{source:'[1,]'})).toThrow()
    expect(()=>run('url-encoder-and-decoder',{mode:'Decode',source:'%zz'})).toThrow()
  })
  it('validates each base digit and keeps integer precision',()=>{
    expect(()=>run('number-base-converter',{base:'2',digits:'102'})).toThrow()
    expect(run('number-base-converter',{base:'16',target:'10',digits:'20000000000001'}).value).toBe('9007199254740993')
  })
  it('normalises hex, RGB and hue intervals',()=>{
    expect(run('hex-rgb-and-hsl-colour-converter',{colour:'#F0A'}).value).toBe('#FF00AA')
    expect(run('hex-rgb-and-hsl-colour-converter',{colour:'hsl(-120, 100%, 50%)'}).value).toBe('#0000FF')
    expect(run('hex-rgb-and-hsl-colour-converter',{colour:'rgb(128, 128, 128)'}).rows[1][1]).toBe('hsl(0, 0%, 50.2%)')
    expect(()=>run('hex-rgb-and-hsl-colour-converter',{colour:'rgb(256, 1, 1)'})).toThrow()
  })
  it('counts Unicode code points and UTF-8 bytes',()=>expect(run('text-character-and-word-counter',{source:'😀'}).rows).toContainEqual(['UTF-8 bytes',4]))
  it('generates unique UUIDs only on demand',()=>{
    const ids=String(run('uuid-generator',{generate:'yes',count:'10'}).value).split('\n')
    expect(new Set(ids).size).toBe(10)
    for(const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
  it('generates requested length within selected alphabet',()=>{
    const values={generate:'yes',length:'128',alphabet:'Alphanumeric'}
    const result=run('secure-password-generator',values).value
    expect(result).toMatch(/^[A-Za-z0-9]{128}$/)
    expect(result).not.toBe(run('secure-password-generator',values).value)
  })
  it('supports common expression syntax and non-overlapping zero-length matches',()=>{
    const examples=[['\\b(ab|ac)+?\\b','abac acd'],['[0-9]{2,3}','123 45'],['a{2,}','baaaaa'],['^|$','text'],['(?:x?)*y','xxxy'],['(hi|h)+','hi hh'],['ab.*?z','ab12z34z']]
    for(const [pattern,source] of examples) {
      const expected=[...source.matchAll(new RegExp(pattern,'gu'))].map(m=>m[0]||'(empty match)')
      expect(run('regular-expression-tester',{pattern,source}).rows.map(r=>r[1])).toEqual(expected)
    }
  })
  it('rejects unsupported regex constructs and aborts excessive work',()=>{
    expect(()=>run('regular-expression-tester',{pattern:'(?<=a)b'})).toThrow()
    expect(()=>run('regular-expression-tester',{pattern:'(a+)\\1'})).toThrow()
    expect(()=>run('regular-expression-tester',{pattern:'(a+)+b',source:'a'.repeat(2048)})).toThrow(/budget/)
  })
})
