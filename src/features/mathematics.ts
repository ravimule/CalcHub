import Decimal from 'decimal.js'
import {tool,txt,n,sel,out,type Tool} from '../engine'
import {series,input as f,signed,positive as p,count,list} from './numeric'
const math=series('math')
const functions:Record<string,(v:number)=>number>={sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,ln:Math.log,log:Math.log10,abs:Math.abs,exp:Math.exp}
export function expression(source:string,scientific:boolean):number{
  const s=source.trim().toLowerCase().replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-')
  const tokens=s.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[^\s]/g)??[]
  if(tokens.length>180)throw Error('Use an expression with up to 180 tokens.')
  let pos=0
  function parse(min:number):Decimal{
    const t=tokens[pos++]
    let x:Decimal
    if(t==='+'||t==='-'){x=parse(3);if(t==='-')x=x.neg()}
    else if(t==='('){x=parse(0);if(tokens[pos++]!==')')throw Error('Close the parenthesis.')}
    else if(scientific&&(t==='pi'||t==='e'))x=new Decimal(t==='pi'?Math.PI:Math.E)
    else if(scientific&&Object.hasOwn(functions,t)&&tokens[pos++]==='('){x=new Decimal(functions[t](parse(0).toNumber()));if(tokens[pos++]!==')')throw Error('Close the function parenthesis.')}
    else if(t&&/^(?:\d|\.)/.test(t))x=new Decimal(t)
    else throw Error('Enter a valid number or a supported expression.')
    while(pos<tokens.length){
      const op=tokens[pos],rank=op==='+'||op==='-'?1:op==='*'||op==='/'?2:op==='^'&&scientific?4:-1
      if(rank<min)break
      pos++
      const y=parse(rank+(op==='^'?0:1))
      if(op==='^'&&y.abs().gt(10000))throw Error('Choose an exponent between −10,000 and 10,000.')
      x=op==='+'?x.plus(y):op==='-'?x.minus(y):op==='*'?x.times(y):op==='/'?x.div(y):x.pow(y)
    }
    return x
  }
  const result=parse(0)
  if(pos!==tokens.length||!result.isFinite())throw Error('Check the expression and its mathematical domain.')
  return result.toNumber()
}
const gcd=(a:number,b:number):number=>b===0?Math.abs(a):gcd(b,a%b)
const expressions=[false,true].map(scientific=>tool('math',scientific?'Scientific calculator':'Basic calculator',scientific?'Evaluate powers, roots, logarithms and trigonometric functions.':'Evaluate arithmetic with parentheses and decimal precision.',[txt('expr','Expression',scientific?'sqrt(81) + 2^3':'(125 + 75) / 4')],scientific?'Use +, −, *, /, ^, parentheses and sin, cos, tan, sqrt, ln, log, abs or exp. Trigonometric functions take radians. Constants are pi and e.':'Parentheses group operations. Multiplication and division precede addition and subtraction.',v=>out('Result',expression(v.expr,scientific))))
const samples=txt('values','Numbers','2, 4, 4, 6, 9')
const xy=[signed('a','First value',12),signed('b','Second value',8)]
const operators=['Add','Subtract','Multiply','Divide']
const decOp=(a:Decimal,b:Decimal,op:string)=>op==='Add'?a.plus(b):op==='Subtract'?a.minus(b):op==='Multiply'?a.times(b):a.div(b)
const int=(key:string,label:string,value:number)=>n(key,label,value,-1000000,1000000,1)
const multifactor=(a:number,b:number)=>{let prod=1n;for(let i=b+1;i<=a;i++)prod*=BigInt(i);return prod}
export const mathematics:Tool[]=[...expressions,
math('Percentage calculator','Find a percentage of an amount.',[signed('rate','Percentage (%)',15),signed('base','Amount',2000)],'Multiply the amount by the percentage divided by 100.',v=>out('Percentage amount',v.base*v.rate/100)),
math('Percentage change calculator','Find the relative change from an initial value.',[p('base','Initial value',80),signed('end','Final value',100)],'Percentage change = (final − initial) ÷ initial × 100.',v=>out('Percentage change',(v.end-v.base)/v.base*100,'%')),
tool('math','Fraction calculator','Add, subtract, multiply or divide two fractions and simplify the result.',[int('a','First numerator',1),int('b','First denominator',2),sel('op','Operation',operators),int('c','Second numerator',1),int('d','Second denominator',3)],'Use a common denominator for addition or subtraction. Multiply numerators and denominators for products. Divide by multiplying by the reciprocal.',v=>{const a=+v.a,b=+v.b,c=+v.c,d=+v.d;if(!b||!d||(v.op==='Divide'&&!c))throw Error('Division by zero is undefined.');const [top,bot]=v.op==='Add'?[a*d+c*b,b*d]:v.op==='Subtract'?[a*d-c*b,b*d]:v.op==='Multiply'?[a*c,b*d]:[a*d,b*c];const h=gcd(top,bot)*Math.sign(bot);return out('Simplified fraction',bot/h===1?String(top/h):top/h+' / '+bot/h,'',[['Decimal',top/bot]])}),
tool('math','Decimal calculator','Calculate with decimal-place accuracy and choose the rounding precision.',[...xy,sel('op','Operation',operators),n('digits','Decimal places',4,0,20,1)],'Apply the selected operation using decimal arithmetic, then round half up to the chosen decimal places.',v=>{const x=decOp(new Decimal(v.a),new Decimal(v.b),v.op);if(!x.isFinite())throw Error('Cannot divide by zero.');return out('Decimal result',x.toFixed(+v.digits))}),
math('Ratio calculator','Reduce whole-number ratios to their simplest form.',[count('a','First quantity',12),count('b','Second quantity',18)],'Divide both quantities by their greatest common divisor.',v=>{const k=gcd(v.a,v.b);return out('Simplified ratio',v.a/k+' : '+v.b/k)}),
math('Proportion calculator','Solve for x when a/b equals c/x.',[p('a','a',3),signed('b','b',4),signed('c','c',9)],'Cross-multiply to get x = b × c ÷ a.',v=>{if(!v.b||!v.c)throw Error('Use nonzero b and c so both ratios are defined.');return out('Missing value x',v.b*v.c/v.a)}),
tool('math','Average calculator','Calculate the arithmetic mean of a list.',[samples],'Mean = sum of values ÷ number of values.',v=>{const a=list(v.values);return out('Arithmetic mean',a.reduce((s,x)=>s+x,0)/a.length)}),
tool('math','Median and mode calculator','Identify the centre and most frequent values in a data set.',[samples],'Sort the values to find the middle. Count frequencies to find all modes.',v=>{const a=list(v.values).sort((a,b)=>a-b),m=Math.floor(a.length/2),freq=new Map<number,number>();a.forEach(x=>freq.set(x,(freq.get(x)??0)+1));const peak=Math.max(...freq.values());return out('Median',a.length%2?a[m]:(a[m-1]+a[m])/2,'',[['Mode',peak===1?'No repeated values':[...freq].filter(([,n])=>n===peak).map(([x])=>x).join(', ')]])}),
tool('math','Standard deviation calculator','Measure the spread of a population or a sample.',[samples,sel('type','Data set',['Population','Sample'])],'Take the square root of summed squared deviations from the mean divided by N (population) or N−1 (sample).',v=>{const a=list(v.values),mean=a.reduce((s,x)=>s+x,0)/a.length;return out('Standard deviation',Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/(a.length-Number(v.type==='Sample'))))}),
math('Square root calculator','Find the principal real square root.',[f('a','Number',144)],'Return the non-negative number whose square equals the input.',v=>out('Square root',Math.sqrt(v.a))),
math('Exponent calculator','Raise a base to a power.',[signed('a','Base',2),signed('b','Exponent',10)],'Compute base raised to exponent. Negative exponents take the reciprocal.',v=>out('Power',v.a**v.b)),
math('Logarithm calculator','Find the exponent needed to reach a given number.',[p('a','Number',1000),p('b','Base',10)],'log base b of x = ln(x) ÷ ln(b), with b different from one.',v=>out('Logarithm',Math.log(v.a)/Math.log(v.b))),
math('Factorial calculator','Calculate the exact factorial of a non-negative integer.',[n('a','Integer',6,0,1000,1)],'n! is the product of the integers from 1 to n. By convention 0! = 1.',v=>out('Factorial',multifactor(v.a,0).toString())),
math('LCM and HCF calculator','Find the least common multiple and highest common factor.',[int('a','First integer',12),int('b','Second integer',18)],'Use Euclid’s remainder algorithm for HCF. LCM = |a × b| ÷ HCF.',v=>{const h=gcd(v.a,v.b);if(!h)throw Error('Enter at least one nonzero integer.');return out('Least common multiple',Math.abs(v.a*v.b)/h,'',[['Highest common factor',h]])}),
math('Permutation and combination calculator','Count ordered arrangements and unordered selections.',[n('a','Items (n)',10,0,500,1),n('b','Items selected (r)',3,0,500,1)],'P(n,r) = n! ÷ (n−r)! and C(n,r) = P(n,r) ÷ r!.',v=>{if(v.b>v.a)throw Error('The selection cannot exceed the item count.');const perm=multifactor(v.a,v.a-v.b);return out('Combinations',(perm/multifactor(v.b,0)).toString(),'',[['Permutations',perm.toString()]])}),
math('Probability calculator','Calculate the chance of an event among equally likely outcomes.',[n('a','Favourable outcomes',3,0,1e8,1),count('b','Possible outcomes',12)],'Probability = favourable outcomes ÷ possible outcomes.',v=>{if(v.a>v.b)throw Error('Favourable outcomes exceed possible outcomes.');return out('Probability',100*v.a/v.b,'%')}),
math('Quadratic equation calculator','Solve ax² + bx + c = 0 for its real or complex roots.',[signed('a','Coefficient a',1),signed('b','Coefficient b',-5),signed('c','Coefficient c',6)],'The discriminant is b² − 4ac. The roots are (−b ± √discriminant) ÷ 2a.',v=>{if(!v.a)throw Error('Coefficient a must be nonzero for a quadratic.');const d=v.b*v.b-4*v.a*v.c;if(d<0)return out('Complex roots',(-v.b/(2*v.a))+' ± '+(Math.sqrt(-d)/Math.abs(2*v.a))+'i');const q=-0.5*(v.b+(v.b>=0?1:-1)*Math.sqrt(d));return out('First root',q/v.a,'',[['Second root',q===0?0:v.c/q],['Discriminant',d]])}),
tool('math','Area and perimeter calculator','Measure a rectangle or a circle using a single length unit.',[sel('shape','Shape',['Rectangle','Circle']),p('a','Length or radius',6),p('b','Rectangle width',4)],'Rectangle area = length × width and perimeter = 2(length + width). Circle area = πr² and circumference = 2πr.',v=>out('Area',v.shape==='Circle'?Math.PI*(+v.a)**2:+v.a*+v.b,'square units',[['Perimeter',v.shape==='Circle'?2*Math.PI*+v.a:2*(+v.a+ +v.b)]])),
tool('math','Volume calculator','Find the volume of a box, cylinder or sphere.',[sel('shape','Solid',['Box','Cylinder','Sphere']),p('a','Length or radius',4),p('b','Box width',3),p('h','Height',2)],'Box volume = length × width × height. Cylinder volume = πr²h. Sphere volume = 4πr³/3.',v=>out('Volume',v.shape==='Box'?+v.a*+v.b*+v.h:v.shape==='Sphere'?4*Math.PI*(+v.a)**3/3:Math.PI*(+v.a)**2*+v.h,'cubic units')),
math('Pythagorean theorem calculator','Find the hypotenuse from the two perpendicular sides.',[p('a','First leg',3),p('b','Second leg',4)],'Hypotenuse = square root of (a² + b²).',v=>out('Hypotenuse',Math.hypot(v.a,v.b),'units'))
]
