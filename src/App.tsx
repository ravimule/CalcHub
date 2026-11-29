import {lazy,Suspense,useEffect,useMemo,useState} from 'react'
import {BarChart3, Calculator, Check, ChevronDown, Clock3, Copy, Download, Heart, Menu, Moon, Printer, Search, Share2, Star, Sun, X} from 'lucide-react'
import {categories,bySlug,related,searchText,toolPath,tools,type Category} from './registry'
import {defaults,type Result,type Tool,type Values} from './engine'
import {site} from './config/site'

const base=(import.meta.env.BASE_URL||'/').replace(/\/$/,'')
const href=(path:string)=>base+path
const money=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2})
const plain=new Intl.NumberFormat('en-IN',{maximumFractionDigits:6})
const safeStore=<T,>(key:string,fallback:T):T=>{
  if(typeof localStorage==='undefined')return fallback
  try{return JSON.parse(localStorage.getItem(key)??'') as T}catch{return fallback}
}
const sensitive=new Set(['secure-password-generator','uuid-generator'])

function Brand(){return <a className="brand" href={href('/')}><span aria-hidden="true">N</span>{site.name}</a>}
function Header({onSearch}:{onSearch:()=>void}){
  const [open,setOpen]=useState(false),[dark,setDark]=useState(false)
  useEffect(()=>{const d=safeStore('numa-theme',false);setDark(d);document.documentElement.classList.toggle('dark',d)},[])
  const toggle=()=>{const d=!dark;setDark(d);localStorage.setItem('numa-theme',JSON.stringify(d));document.documentElement.classList.toggle('dark',d)}
  return <header><div className="nav"><Brand/><nav className={open?'open':''}>
    <details><summary>Categories <ChevronDown size={15}/></summary><div className="nav-menu">{Object.entries(categories).map(([id,label])=><a key={id} href={href('/#'+id)} onClick={()=>setOpen(false)}>{label}</a>)}</div></details>
    <a href={href('/#popular')}>Popular</a><a href={href('/about/')}>About</a>
  </nav><div className="nav-actions"><button className="search-trigger" onClick={onSearch}><Search size={17}/><span>Search</span><kbd>⌘ K</kbd><span className="sr-only">Search calculators</span></button><button className="icon-button" onClick={toggle} aria-label="Toggle colour theme">{dark?<Sun/>:<Moon/>}</button><button className="icon-button mobile-menu" onClick={()=>setOpen(!open)} aria-label="Toggle menu">{open?<X/>:<Menu/>}</button></div>
  </div></header>
}
function Footer(){return <footer><div><Brand/><p>Private calculations that stay in your browser.</p></div><div className="footer-links"><a href={href('/about/')}>About</a><a href={href('/contact/')}>Contact</a><a href={href('/privacy/')}>Privacy</a><a href={href('/terms/')}>Terms</a><a href={href('/disclaimer/')}>Disclaimer</a><a href={site.repository}>Source</a></div><small>© {new Date().getFullYear()} Numa. Open-source and free to use.</small></footer>}
function Shell({children}:{children:React.ReactNode}){
  const [search,setSearch]=useState(false)
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearch(true)}};addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[])
  return <><Header onSearch={()=>setSearch(true)}/>{children}<Footer/>{search&&<SearchDialog close={()=>setSearch(false)}/>}</>
}
function SearchDialog({close}:{close:()=>void}){
  const [q,setQ]=useState('')
  const hits=useMemo(()=>q.trim()?tools.filter(t=>searchText(t).includes(q.toLowerCase())).slice(0,12):tools.slice(0,8),[q])
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};addEventListener('keydown',f);return()=>removeEventListener('keydown',f)},[close])
  return <div className="overlay" role="presentation" onMouseDown={e=>e.target===e.currentTarget&&close()}><section className="search-dialog" role="dialog" aria-modal="true" aria-label="Search calculators"><div className="dialog-input"><Search/><input autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="EMI, petrol expense, BMI…"/><button className="icon-button" onClick={close}><X/></button></div><div className="search-results">{hits.length?hits.map(t=><a href={href(toolPath(t))} key={t.slug}><span><Calculator size={17}/></span><div><strong>{t.title}</strong><small>{categories[t.category as Category]}</small></div></a>):<p className="empty">No calculator matches that search.</p>}</div></section></div>
}
function ToolCard({t,favourite,toggle}:{t:Tool,favourite?:boolean,toggle?:(s:string)=>void}){
  return <article className="tool-card"><div><span className="category-dot"/><small>{categories[t.category as Category]}</small>{toggle&&<button className={'star '+(favourite?'active':'')} aria-label="Toggle favourite" onClick={()=>toggle(t.slug)}><Star size={17} fill={favourite?'currentColor':'none'}/></button>}</div><a href={href(toolPath(t))}><h3>{t.title}</h3><p>{t.description}</p><span className="open-label">Open calculator</span></a></article>
}
const popularSlugs=['emi-calculator','sip-calculator','income-tax-calculator','bmi-calculator','percentage-calculator','age-calculator','gst-inclusive-and-exclusive-calculator','fuel-cost-calculator']
function Home(){
  const [filter,setFilter]=useState<'all'|Category>('all'),[q,setQ]=useState(''),[faves,setFaves]=useState<string[]>([]),[recent,setRecent]=useState<string[]>([])
  useEffect(()=>{setFaves(safeStore('numa-favourites',[]));setRecent(safeStore('numa-recent',[]))},[])
  const toggle=(s:string)=>setFaves(old=>{const next=old.includes(s)?old.filter(x=>x!==s):[...old,s];localStorage.setItem('numa-favourites',JSON.stringify(next));return next})
  const visible=tools.filter(t=>(filter==='all'||t.category===filter)&&(!q||searchText(t).includes(q.toLowerCase())))
  const saved=tools.filter(t=>faves.includes(t.slug)),used=recent.map(s=>bySlug.get(s)).filter(Boolean) as Tool[]
  return <Shell><main>
    <section className="hero"><div className="eyebrow"><Check size={15}/> {tools.length} working tools · private by design</div><h1>Numbers, made<br/><em>useful.</em></h1><p>One calm workspace for money decisions, health estimates, business maths and the calculations that shape everyday life.</p><label className="hero-search"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="What do you need to calculate?"/><kbd>⌘ K</kbd></label><div className="trust-row"><span>No account</span><span>No tracking</span><span>Runs locally</span><span>Works offline</span></div></section>
    {(saved.length>0||used.length>0)&&<section className="personal"><div>{saved.length>0&&<><h2><Star/> Favourites</h2><div className="mini-list">{saved.slice(0,4).map(t=><a key={t.slug} href={href(toolPath(t))}>{t.title}</a>)}</div></>}</div><div>{used.length>0&&<><h2><Clock3/> Recently used</h2><div className="mini-list">{used.slice(0,4).map(t=><a key={t.slug} href={href(toolPath(t))}>{t.title}</a>)}</div></>}</div></section>}
    <section className="catalogue" id="popular"><div className="section-head"><div><span>Explore the library</span><h2>{q?'Search results':'Popular calculators'}</h2></div><p>{visible.length} tools, engineered for clear answers and transparent assumptions.</p></div>
    {!q&&<div className="bento">{popularSlugs.map(s=>bySlug.get(s)).filter(Boolean).map((t,i)=><div className={i<2?'featured':''} key={t!.slug}><ToolCard t={t!} favourite={faves.includes(t!.slug)} toggle={toggle}/></div>)}</div>}
    <div className="filter-row"><button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>All tools</button>{Object.entries(categories).map(([id,label])=><button key={id} id={id} className={filter===id?'active':''} onClick={()=>setFilter(id as Category)}>{label}</button>)}</div>
    <div className="tool-grid">{visible.map(t=><ToolCard key={t.slug} t={t} favourite={faves.includes(t.slug)} toggle={toggle}/>)}</div></section>
  </main></Shell>
}
const format=(value:number|string,unit='')=>{
  if(typeof value==='string')return value
  const valueText=plain.format(value)
  if(unit==='INR')return '₹'+money.format(value)
  if(unit==='USD')return '$'+money.format(value)
  return valueText+(unit&&!['%','×','°C','°F','K'].includes(unit)?' ':'')+unit
}
const ResultChart=lazy(()=>import('./components/ResultChart'))
function CalculatorPage({tool:t}:{tool:Tool}){
  const [values,setValues]=useState<Values>(()=>defaults(t)),[result,setResult]=useState<Result|null>(null),[error,setError]=useState(''),[copied,setCopied]=useState(false)
  const generator=sensitive.has(t.slug)
  const calculate=(next=values)=>{try{setResult(t.calculate(generator?{...next,generate:'yes'}:next));setError('')}catch(e){setResult(null);setError(e instanceof Error?e.message:'Check the entered values.')}}
  useEffect(()=>{if(!generator){try{setResult(t.calculate(values))}catch(e){setError(e instanceof Error?e.message:'Check the entered values.')}}},[])
  useEffect(()=>{if(generator)return;const params=new URLSearchParams(location.search);if(!params.size)return;const next={...values};for(const field of t.fields){const value=params.get(field.key);if(value!==null)next[field.key]=value}setValues(next);try{setResult(t.calculate(next));setError('')}catch(e){setError(e instanceof Error?e.message:'Check the shared values.')}},[t.slug])
  useEffect(()=>{const recent=safeStore<string[]>('numa-recent',[]).filter(s=>s!==t.slug);localStorage.setItem('numa-recent',JSON.stringify([t.slug,...recent].slice(0,8)))},[t.slug])
  const change=(key:string,value:string)=>{const next={...values,[key]:value};setValues(next);if(!generator){try{setResult(t.calculate(next));setError('')}catch(e){setResult(null);setError(e instanceof Error?e.message:'Check the entered values.')}}}
  const reset=()=>{const next=defaults(t);setValues(next);setError('');setResult(generator?null:t.calculate(next))}
  const copy=async()=>{if(!result)return;await navigator.clipboard.writeText(t.title+'\n'+result.label+': '+format(result.value,result.unit));setCopied(true);setTimeout(()=>setCopied(false),1500)}
  const share=async()=>{const url=new URL(location.href);url.search='';for(const [k,v] of Object.entries(values))url.searchParams.set(k,v);await navigator.clipboard.writeText(url.toString());setCopied(true)}
  const csv=()=>{if(!result?.table)return;const text=[result.table.headers,...result.table.rows].map(r=>r.map(x=>`"${String(x).replaceAll('"','""')}"`).join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=t.slug+'.csv';a.click();URL.revokeObjectURL(a.href)}
  return <Shell><main className="calculator-page"><div className="breadcrumbs"><a href={href('/')}>Home</a><span>/</span><a href={href('/#'+t.category)}>{categories[t.category as Category]}</a><span>/</span><span>{t.title}</span></div>
    <section className="calc-intro"><div><span className="pill">{categories[t.category as Category]}</span><h1>{t.title}</h1><p>{t.description}</p></div><div className="privacy-note"><Heart/><span><strong>Your data stays here</strong>Nothing is sent to a server.</span></div></section>
    <section className="workspace"><form className="form-card" onSubmit={e=>{e.preventDefault();calculate()}}><div className="card-title"><span>Inputs</span><button type="button" onClick={reset}>Reset</button></div><div className="fields">{t.fields.map(field=><label key={field.key}><span>{field.label}</span>{field.type==='select'?<select value={values[field.key]} onChange={e=>change(field.key,e.target.value)}>{field.options!.map(x=><option key={x}>{x}</option>)}</select>:field.type==='textarea'?<textarea value={values[field.key]} onChange={e=>change(field.key,e.target.value)}/>:<input type={field.type} value={values[field.key]} min={field.min} max={field.max} step={field.step??'any'} onChange={e=>change(field.key,e.target.value)}/>}</label>)}</div>{generator&&<button className="primary" type="submit">Generate securely</button>}</form>
    <section className="result-card" aria-live="polite"><div className="card-title"><span>Result</span><div>{result&&<><button className="icon-button" onClick={copy} aria-label="Copy result">{copied?<Check/>:<Copy/>}</button>{!generator&&<button className="icon-button" onClick={share} aria-label="Copy shareable URL"><Share2/></button>}<button className="icon-button" onClick={()=>print()} aria-label="Print"><Printer/></button>{result.table&&<button className="icon-button" onClick={csv} aria-label="Export CSV"><Download/></button>}</>}</div></div>{error?<div className="error">{error}</div>:result?<><div className="big-result"><small>{result.label}</small><strong>{format(result.value,result.unit)}</strong></div>{result.rows.length>0&&<dl>{result.rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{typeof value==='number'?plain.format(value):String(value)}</dd></div>)}</dl>}<Suspense fallback={<div className="chart-placeholder"/>}><ResultChart result={result}/></Suspense>{result.table&&<div className="table-wrap"><table><thead><tr>{result.table.headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{result.table.rows.map((row,i)=><tr key={i}>{row.map((x,j)=><td key={j}>{typeof x==='number'?plain.format(x):String(x)}</td>)}</tr>)}</tbody></table></div>}</>:<div className="result-empty"><BarChart3/><p>Enter your values and generate a result.</p></div>}</section></section>
    <section className="explain"><article><span>How it works</span><h2>The calculation</h2><p>{t.formula}</p>{t.notes&&<div className="note"><strong>Assumptions and limits</strong><p>{t.notes}</p></div>}</article><article><span>Worked example</span><h2>Using the defaults</h2><p>The fields above begin with a practical example. Change any value to see the result update immediately. Reset restores this example.</p><p>Numa validates ranges and avoids producing a result when the mathematical inputs are undefined.</p></article></section>
    {t.sources?.length&&<section className="sources"><h2>References</h2>{t.sources.map(url=><a href={url} key={url} rel="noreferrer">{new URL(url).hostname}</a>)}</section>}
    <section className="faq"><span>Good to know</span><h2>Frequently asked questions</h2><details><summary>How accurate is this calculator?</summary><p>The calculation follows the formula shown above and keeps full precision internally. Real-world fees, policies and rounding can create differences.</p></details><details><summary>Does Numa save my inputs?</summary><p>No. Only the calculator name is kept in your recent list. Inputs remain in this tab unless you explicitly copy a share link.</p></details><details><summary>Can I use this result for a formal decision?</summary><p>Use it as an estimate and verify regulated, medical, tax or contractual decisions with the relevant official source or qualified professional.</p></details></section>
    <section className="related"><div className="section-head"><div><span>Keep exploring</span><h2>Related calculators</h2></div></div><div className="tool-grid">{related(t).map(x=><ToolCard key={x.slug} t={x}/>)}</div></section>
  </main></Shell>
}
const info:Record<string,[string,string[]]>={
  about:['About Numa',['Numa is an open-source calculator workbench built for fast, transparent answers. Every calculation runs locally in your browser.','The project covers finance, Indian taxation, health, mathematics, travel, business, property, education and developer utilities.']],
  contact:['Contact',['Questions, corrections and formula reviews are welcome through the public GitHub repository.','Open an issue at github.com/ravimule/CalcHub with the calculator name and a reproducible example.']],
  privacy:['Privacy policy',['Numa has no account system, analytics or advertising trackers. Calculator inputs are processed in your browser.','Theme, favourites and recently used calculator names are stored in local storage. Sensitive input values are not stored by Numa.']],
  terms:['Terms of use',['Numa is provided for informational and educational use. Results may contain errors and do not create a professional relationship.','You remain responsible for checking inputs and confirming decisions against current official rules and applicable agreements.']],
  disclaimer:['Disclaimer',['Financial, tax and health results are estimates. They are not investment, tax, legal or medical advice.','Rates, laws and product terms change. Dated defaults and official links are shown where supported. Verify current rules before acting.']]
}
function Info({kind}:{kind:string}){const [title,paras]=info[kind];return <Shell><main className="info-page"><span className="pill">Numa</span><h1>{title}</h1>{paras.map(p=><p key={p}>{p}</p>)}{kind==='contact'&&<a className="primary inline" href={site.repository+'/issues'}>Open GitHub issues</a>}</main></Shell>}
export default function App({path}:{path:string}){
  const clean=path.replace(base,'').replace(/^\//,'')
  const match=clean.match(/^calculators\/([^/]+)/),t=match?bySlug.get(match[1]):undefined
  const kind=clean.split('/')[0]
  if(t)return <CalculatorPage tool={t}/>
  if(info[kind])return <Info kind={kind}/>
  return <Home/>
}
