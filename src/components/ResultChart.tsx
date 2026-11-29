import {Bar,BarChart,CartesianGrid,Cell,Pie,PieChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import type {Result} from '../engine'
const money=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2})
export default function ResultChart({result}:{result:Result}){
  if(!result.chart?.length)return null
  const colors=['#d8ff55','#48a982','#4d67e8','#ef8d57','#bc68d1']
  return <div className="chart" aria-label="Result chart"><ResponsiveContainer width="100%" height={230}>{result.chartType==='donut'?<PieChart><Pie data={result.chart} dataKey="value" nameKey="label" innerRadius={55} outerRadius={88} paddingAngle={2}>{result.chart.map((_,i)=><Cell key={i} fill={colors[i%colors.length]}/>)}</Pie><Tooltip formatter={(v)=>money.format(Number(v))}/></PieChart>:<BarChart data={result.chart}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tick={{fontSize:12}}/><YAxis width={55} tick={{fontSize:11}}/><Tooltip formatter={(v)=>money.format(Number(v))}/><Bar dataKey="value" radius={[7,7,0,0]} fill="#48a982"/></BarChart>}</ResponsiveContainer></div>
}
