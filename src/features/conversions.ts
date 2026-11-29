import {n, out, sel, tool, type Tool} from '../engine'
import {positive as p} from './numeric'

type Units = Record<string, number>
const convert = (title:string, description:string, units:Units, from:string, to:string, notes?:string) =>
  tool('conversion', title, description,
    [p('value','Value',1), sel('from','From',Object.keys(units),from), sel('to','To',Object.keys(units),to)],
    'Convert the input to a shared base unit, then divide by the selected output unit factor.',
    v=>out('Converted value',Number(v.value)*units[v.from]/units[v.to],v.to),
    {notes})

const linear: [string,string,Units,string,string,string?][] = [
  ['Length converter','Convert common metric, imperial and nautical lengths.',{mm:.001,cm:.01,m:1,km:1000,in:0.0254,ft:.3048,yd:.9144,mi:1609.344,'nautical mile':1852},'km','mi'],
  ['Weight converter','Convert mass between metric and imperial units.',{mg:1e-6,g:.001,kg:1,tonne:1000,oz:.028349523125,lb:.45359237,'short ton':907.18474},'kg','lb'],
  ['Area converter','Convert square measurements.',{'m²':1,'km²':1e6,'cm²':.0001,'ft²':.09290304,'yd²':.83612736,acre:4046.8564224,hectare:10000},'m²','ft²'],
  ['Volume converter','Convert liquid and solid volumes.',{mL:.001,L:1,'m³':1000,'fl oz (US)':.0295735295625,'cup (US)':.2365882365,'pint (US)':.473176473,'gallon (US)':3.785411784,'gallon (UK)':4.54609},'L','gallon (US)'],
  ['Speed converter','Convert travel speeds.',{'m/s':1,'km/h':.2777777777778,mph:.44704,knot:.5144444444444},'km/h','mph'],
  ['Pressure converter','Convert common pressure units.',{Pa:1,kPa:1000,bar:100000,atm:101325,psi:6894.757293168,'mmHg':133.322387415},'bar','psi'],
  ['Energy converter','Convert energy and work units.',{J:1,kJ:1000,Wh:3600,kWh:3600000,cal:4.184,kcal:4184,BTU:1055.05585262},'kWh','kcal'],
  ['Power converter','Convert rates of energy use.',{W:1,kW:1000,MW:1e6,hp:745.699871582},'kW','hp'],
  ['Time converter','Convert elapsed time units.',{second:1,minute:60,hour:3600,day:86400,week:604800},'hour','minute'],
  ['Angle converter','Convert angular measurements.',{degree:Math.PI/180,radian:1,gradian:Math.PI/200,turn:2*Math.PI},'degree','radian'],
  ['Data storage converter','Convert decimal and binary data storage units.',{B:1,kB:1000,MB:1e6,GB:1e9,TB:1e12,KiB:1024,MiB:1048576,GiB:1073741824,TiB:1099511627776},'GB','GiB','Decimal units use powers of 1,000. Binary IEC units use powers of 1,024.'],
  ['Cooking measurement converter','Convert volume-based recipe measurements.',{mL:1,L:1000,tsp:4.92892159375,tbsp:14.78676478125,'cup (US)':236.5882365,'cup (metric)':250,'fl oz (US)':29.5735295625},'cup (US)','mL','Volume conversion only. Ingredient density is required to convert mass and volume.'],
  ['Indian land measurement converter','Convert common Indian land-area units.',{'ft²':1,'m²':10.7639104167,acre:43560,hectare:107639.104167,guntha:1089,cent:435.6,bigha:27225},'guntha','ft²','Bigha varies substantially by state and locality. The displayed bigha uses 27,225 ft². Confirm the local definition before a transaction.']
]

export const conversions:Tool[] = [
  ...linear.map(x=>convert(...x)),
  tool('conversion','Temperature converter','Convert Celsius, Fahrenheit and kelvin temperatures.',
    [n('value','Temperature',25,-459.67,1e9),sel('from','From',['°C','°F','K'],'°C'),sel('to','To',['°C','°F','K'],'°F')],
    'Convert the source to Celsius, then convert Celsius to the selected output scale.',
    v=>{const x=Number(v.value);const c=v.from==='°C'?x:v.from==='°F'?(x-32)*5/9:x-273.15;const result=v.to==='°C'?c:v.to==='°F'?c*9/5+32:c+273.15;if(result<(v.to==='K'?0:v.to==='°F'?-459.67:-273.15))throw Error('Temperature is below absolute zero.');return out('Converted temperature',result,v.to)}),
  tool('conversion','Fuel efficiency converter','Convert between km/L, L/100 km, mpg US and mpg UK.',
    [n('value','Fuel efficiency',15,0.000001,1e9),sel('from','From',['km/L','L/100 km','mpg (US)','mpg (UK)'],'km/L'),sel('to','To',['km/L','L/100 km','mpg (US)','mpg (UK)'],'mpg (US)')],
    'Normalize to kilometres per litre. Reciprocal units are inverted before converting.',
    v=>{const x=Number(v.value);const kmL=v.from==='km/L'?x:v.from==='L/100 km'?100/x:v.from==='mpg (US)'?x/2.352145833:x/2.824809363;const result=v.to==='km/L'?kmL:v.to==='L/100 km'?100/kmL:v.to==='mpg (US)'?kmL*2.352145833:kmL*2.824809363;return out('Converted efficiency',result,v.to)}),
  tool('conversion','Currency converter','Convert currencies using a manually entered exchange rate.',
    [p('amount','Amount',1000),sel('direction','Rate convention',['1 source = rate target','1 target = rate source']),n('rate','Exchange rate',83.25,0.000000001,1e12),sel('currency','Target currency',['INR','USD','EUR','GBP','JPY','AED'],'INR')],
    'Multiply or divide by the manually entered exchange rate according to the selected convention.',
    v=>out('Converted amount',v.direction.startsWith('1 source')?Number(v.amount)*Number(v.rate):Number(v.amount)/Number(v.rate),v.currency),
    {notes:'Rates are entered by the user. Numa does not fetch or imply a live exchange rate.'})
]
