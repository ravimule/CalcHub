import { n, out, sel, tool, type Tool } from '../engine'
import { calendarField, dayString, parseDay, todayString } from './dates'

const cdc = 'https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html'
const mifflin = 'https://pubmed.ncbi.nlm.nih.gov/2305711/'
const nhs = 'https://www.nhs.uk/pregnancy/finding-out/due-date-calculator/'
const calories = 'https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner/'
const weight = n('weight','Weight (kg)',70,20,350,0.1)
const height = n('height','Height (cm)',175,100,250,0.1)
const age = n('age','Age in whole years',30,19,78,1)
const sex = sel('sex','Sex coefficient in equation',['Male','Female'])
const activity = n('activity','Activity multiplier',1.5,1.1,2.5,0.01)
const body = [weight,height,age,sex]
const lmp = calendarField('period','First day of last period',dayString(parseDay(todayString)-42))
const cycle = n('cycle','Usual cycle length (days)',28,21,35,1)
type Values = Record<string,string>
const bmi = (v:Values)=>Number(v.weight)/(Number(v.height)/100)**2
const rounded = (value:number,digits=1)=>Number(value.toFixed(digits))
function resting(v:Values) {
  const result=10*Number(v.weight)+6.25*Number(v.height)-5*Number(v.age)+(v.sex==='Male'?5:-161)
  if(result<=0) throw Error('These measurements fall outside the useful range of the resting-energy equation.')
  return result
}
function detail(source:string,notes:string,keywords='') {
  return {sources:[source],notes:'Informational adult estimate. '+notes,keywords}
}
const energyFormula='Mifflin–St Jeor resting energy ≈ 10 × weight (kg) + 6.25 × height (cm) − 5 × age + a sex coefficient (+5 male or −161 female).'
const metabolicNotes='The equation was developed in adults aged 19–78. It predicts resting expenditure from population averages. Pregnancy, lactation and clinical nutrition require individual assessment.'
function exercise(name:string,options:string[],source:string) {
  return tool('health',name+' calorie calculator','Estimate gross and active calories for a '+name.toLowerCase()+' session from pace, time and body weight.',
    [weight,n('duration','Session duration (minutes)',30,1,1440,1),sel('pace','Pace and metabolic equivalent (MET)',options,options[1])],
    'Gross kcal ≈ MET × 3.5 × kg ÷ 200 × minutes. Subtract one resting MET from the activity value to estimate active calories.',
    v=>{
      const met=Number(v.pace.split(' MET')[0])
      const perMet=3.5*Number(v.weight)/200*Number(v.duration)
      return out('Gross energy',rounded(met*perMet),'kcal',[['Active energy (kcal)',rounded((met-1)*perMet)],['Duration (minutes)',Number(v.duration)],['Activity MET',met]])
    },detail(source,'MET values come from the 2024 Adult Compendium for ages 19–59. Terrain, pace and movement efficiency affect individual expenditure.'))
}

export const health: Tool[]=[
  tool('health','BMI calculator','Calculate adult body mass index from height and weight.',
    [weight,height],'Divide weight in kilograms by squared height in metres.',
    v=>{const score=bmi(v);return out('Body mass index',rounded(score,2),'kg/m²',[['CDC adult screening category',score<18.5?'Underweight':score<25?'Healthy weight':score<30?'Overweight':'Obesity'],['Height (m)',Number(v.height)/100]])},
    detail(cdc,'CDC categories apply to adults aged 20 and over. BMI does not directly measure body fat or diagnose an individual’s health.','body mass index bmi bodymass')),
  tool('health','BMR calculator','Estimate daily resting energy expenditure with the Mifflin–St Jeor equation.',
    body,energyFormula,v=>out('Estimated resting energy',rounded(resting(v),0),'kcal/day'),detail(mifflin,metabolicNotes,'basal metabolic rate resting energy expenditure')),
  tool('health','TDEE calculator','Estimate total daily energy expenditure with a chosen activity multiplier.',
    [...body,activity],energyFormula+' Multiply resting energy by the selected activity factor.',
    v=>out('Estimated daily expenditure',rounded(resting(v)*Number(v.activity),0),'kcal/day',[['Resting energy (kcal/day)',rounded(resting(v),0)],['Activity factor',Number(v.activity)]]),
    detail(mifflin,metabolicNotes+' The activity multiplier is a user-adjustable assumption.','total daily energy expenditure maintenance')),
  tool('health','Daily calorie calculator','Estimate average daily maintenance calories across activity days and quieter days.',
    [...body,n('activeDays','Active days per week',3,0,7,1),n('active','Active-day multiplier',1.6,1.1,2.5,0.01),n('quiet','Other-day multiplier',1.3,1.1,2.5,0.01)],
    energyFormula+' Multiply resting energy by each day type’s factor. Weight the two estimates by days per week, then divide by seven.',
    v=>{const base=resting(v),active=base*Number(v.active),quiet=base*Number(v.quiet),days=Number(v.activeDays);return out('Average daily maintenance',Math.round((active*days+quiet*(7-days))/7),'kcal/day',[['Active day (kcal)',Math.round(active)],['Other day (kcal)',Math.round(quiet)]])},
    detail(mifflin,metabolicNotes+' Activity factors model your chosen scenario.')),
  tool('health','Weight loss calorie calculator','Explore how an entered energy deficit changes a maintenance estimate for an adult.',
    [n('maintain','Estimated maintenance (kcal/day)',2400,1000,7500,1),n('deficit','Planned deficit (kcal/day)',250,0,500,1)],
    'Subtract the entered daily energy deficit from the maintenance estimate. Multiply the daily difference by seven to show the weekly energy gap.',
    v=>{const target=Number(v.maintain)-Number(v.deficit);if(target<1200) throw Error('This planner does not model intake below 1,200 kcal/day. Seek individual nutrition advice.');return out('Modeled daily intake',target,'kcal/day',[['Weekly energy gap (kcal)',Number(v.deficit)*7]])},
    detail(calories,'For nonpregnant, nonbreastfeeding adults. This scenario does not predict weight change or establish a safe intake for an individual.')),
  tool('health','Ideal body weight calculator','See the weight range corresponding to the CDC adult reference BMI category at a given height.',
    [height],'Multiply squared height in metres by BMI 18.5 and 25. The upper bound is exclusive.',
    v=>{const h2=(Number(v.height)/100)**2;return out('Reference weight range',rounded(18.5*h2,2)+' to < '+rounded(25*h2,2),'kg',[['BMI interval','18.5 to less than 25']])},
    detail(cdc,'For adults 20 and over. Bounds are rounded. This range describes a screening category. A personal target depends on factors including muscle mass and medical history.')),
  tool('health','Body fat percentage calculator','Estimate body fat from adult BMI, age and the sex coefficient in the Deurenberg equation.',
    body,'Estimated body fat (%) = 1.20 × BMI + 0.23 × age − 10.8 × sex indicator − 5.4. The original equation uses 1 for men and 0 for women.',
    v=>{const value=1.2*bmi(v)+0.23*Number(v.age)-(v.sex==='Male'?10.8:0)-5.4;if(value<=0||value>=100) throw Error('These inputs fall outside the useful range of this prediction equation.');return out('Estimated body fat',rounded(value),'%',[['Body mass index',rounded(bmi(v),2)]])},
    detail('https://pubmed.ncbi.nlm.nih.gov/2043597/','The original study reported about four percentage points of estimation error. Individual body composition can differ substantially.')),
  tool('health','Lean body mass calculator','Estimate fat-free mass from weight and a measured or estimated body-fat percentage.',
    [weight,n('fat','Body fat (%)',22,1,80,0.1)],'Fat mass = total weight × fat percentage ÷ 100. Subtract fat mass from total weight to estimate fat-free mass.',
    v=>{const fat=Number(v.weight)*Number(v.fat)/100;return out('Fat-free mass',rounded(Number(v.weight)-fat,2),'kg',[['Fat mass (kg)',rounded(fat,2)]])},
    detail('https://pmc.ncbi.nlm.nih.gov/articles/PMC3833312/','Lean mass here means the fat-free portion of body weight. It includes organs, water and bone as well as muscle.')),
  tool('health','Protein intake calculator','Convert a protein allowance expressed per kilogram into daily grams.',
    [weight,n('allowance','Protein allowance (g/kg/day)',0.8,0.1,3,0.01)],'Multiply body weight in kilograms by the chosen daily gram-per-kilogram allowance.',
    v=>out('Daily protein amount',rounded(Number(v.weight)*Number(v.allowance),2),'g/day'),
    detail('https://www.nationalacademies.org/cdn/materials/9fba0d30-b2c0-4294-bbe2-3cd3146c4f1f','The 0.8 g/kg reference applies to generally healthy adults. Different life stages and medical conditions can require individual guidance.')),
  tool('health','Macronutrient calculator','Translate a daily energy budget and macro split into grams of carbohydrate, protein and fat.',
    [n('energy','Daily energy budget (kcal)',2000,1000,7500,1),n('carbs','Carbohydrate share (%)',50,0,100,0.1),n('protein','Protein share (%)',20,0,100,0.1)],
    'Assign the remaining energy share to fat. Divide carbohydrate and protein calories by 4 kcal/g, and fat calories by 9 kcal/g.',
    v=>{const fat=100-Number(v.carbs)-Number(v.protein);if(fat< -1e-9) throw Error('Carbohydrate and protein shares cannot add to more than 100%.');const perPercent=Number(v.energy)/100;return out('Carbohydrate',rounded(perPercent*Number(v.carbs)/4),'g/day',[['Protein (g/day)',rounded(perPercent*Number(v.protein)/4)],['Fat (g/day)',rounded(perPercent*Math.max(0,fat)/9)]])},
    detail('https://www.nal.usda.gov/programs/fnic','Calculations use general energy factors. Percentages are inputs for illustration and exclude alcohol.')),
  tool('health','Water intake calculator','Estimate the beverage portion of a reference total-water intake after accounting for water from food.',
    [sel('group','Adult reference group',['Men','Women']),n('food','Estimated share from food (%)',20,0,100,1)],
    'Use the US adequate intake for total water (3.7 L for men, 2.7 L for women). Multiply by the share supplied by beverages.',
    v=>{const total=v.group==='Men'?3.7:2.7;return out('Estimated water from beverages',rounded(total*(1-Number(v.food)/100),2),'L/day',[['Total water reference (L/day)',total],['Water from food (L/day)',rounded(total*Number(v.food)/100,2)]])},
    detail('https://www.nationalacademies.org/read/10925/chapter/2','Reference values are population estimates for healthy nonpregnant adults. Heat, activity, medical conditions and prescribed fluid restrictions change individual needs.')),
  tool('health','Waist-to-height ratio calculator','Compare measured waist circumference with height using the same units.',
    [n('waist','Waist circumference (cm)',80,30,300,0.1),height],'Divide waist circumference by standing height. Both measurements must be in centimetres.',
    v=>out('Waist-to-height ratio',rounded(Number(v.waist)/Number(v.height),3),'',[['Half-height reference (cm)',Number(v.height)/2]]),
    detail('https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity','NICE uses the ratio alongside BMI in adults with BMI below 35. Measure midway between the bottom of the ribs and the top of the hips.')),
  tool('health','Target heart rate calculator','Estimate a moderate or vigorous exercise heart-rate range from age.',
    [n('age','Age (years)',40,20,85,1),sel('intensity','Exercise intensity',['Moderate','Vigorous'])],
    'Estimate maximum heart rate as 220 minus age. Moderate intensity uses 50–70% and vigorous intensity uses 70–85% of this maximum.',
    v=>{const max=220-Number(v.age),moderate=v.intensity==='Moderate';return out('Estimated heart-rate range',Math.round(max*(moderate?0.5:0.7))+'–'+Math.round(max*(moderate?0.7:0.85)),'bpm',[['Estimated maximum (bpm)',max]])},
    detail('https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/target-heart-rates','Age-based ranges are averages. Medicines and heart conditions can alter the heart-rate response to exercise.')),
  exercise('Walking',['2.8 MET · 2.0–2.4 mph','3.8 MET · 2.8–3.4 mph','4.8 MET · 3.5–3.9 mph'],'https://pacompendium.com/walking/'),
  exercise('Cycling',['4.0 MET · under 10 mph','6.8 MET · 10–11.9 mph','8.0 MET · 12–13.9 mph','10.0 MET · 14–15.9 mph'],'https://pacompendium.com/bicycling/'),
  tool('health','Pregnancy due date calculator','Estimate a due date from the first day of the last menstrual period and usual cycle length.',
    [lmp,cycle],'For a regular 28-day cycle, add 280 days to the first day of the last period. Adjust by the difference between the usual cycle length and 28 days.',
    v=>out('Estimated due date',dayString(parseDay(v.period)+280+Number(v.cycle)-28)),
    {sources:[nhs],notes:'For regular cycles with a known last period. Ultrasound dating can revise the estimate. Assisted conception uses a different dating method.'}),
  tool('health','Pregnancy week calculator','Count completed gestational weeks and days from the first day of the last menstrual period.',
    [lmp,calendarField('asOf','As of date',todayString)],'Count the calendar-day difference from the first day of the last period and divide by seven. The remainder is the number of additional days.',
    v=>{const days=parseDay(v.asOf)-parseDay(v.period);if(days<0||days>42*7) throw Error('Choose a reference date between the start of the last period and 42 weeks later.');return out('Estimated gestational age',Math.floor(days/7)+' weeks, '+days%7+' days','',[['Elapsed days',days]])},
    {sources:[nhs],notes:'This is menstrual dating, which assumes a reliable last period. Use the date from the maternity care team when ultrasound or assisted-conception dating differs.'}),
  tool('health','Ovulation estimate calculator','Estimate when ovulation might occur in a regular menstrual cycle.',
    [lmp,cycle],'Estimate the next period by adding the usual cycle length to the first day of the last period. Ovulation often occurs around 10–16 days before the next period.',
    v=>{const next=parseDay(v.period)+Number(v.cycle);return out('Estimated ovulation range',dayString(next-16)+' to '+dayString(next-10),'',[['Estimated next period',dayString(next)]])},
    {sources:['https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/'],notes:'This calendar estimate cannot confirm ovulation or provide reliable contraception. Timing varies even with regular cycles.'}),
]
