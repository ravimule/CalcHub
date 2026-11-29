import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {dirname,join,relative} from 'node:path'
import {catalogue,render} from '../.ssr/static.js'
const output=new URL('../dist/',import.meta.url)
const indexPath=new URL('index.html',output)
const template=await readFile(indexPath,'utf8')
const origin=process.env.SITE_ORIGIN||'https://ravimule.github.io/CalcHub'
const base=new URL(origin).pathname.replace(/\/$/,'')
const escapeHtml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const page=(path,title,description)=>{
  const canonical=origin+path
  const json=JSON.stringify([
    {'@context':'https://schema.org','@type':'WebApplication',name:title,description,applicationCategory:'UtilitiesApplication',operatingSystem:'Any',url:canonical},
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Home',item:origin+'/'},
      {'@type':'ListItem',position:2,name:title,item:canonical}
    ]}
  ]).replaceAll('<','\\u003c')
  return template
    .replace(/<title>[^<]*<\/title>/,`<title>${escapeHtml(title)} · Numa</title>`)
    .replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${escapeHtml(description)}" />`)
    .replace('</head>',`<link rel="canonical" href="${canonical}" /><meta property="og:title" content="${escapeHtml(title)} · Numa" /><meta property="og:description" content="${escapeHtml(description)}" /><meta property="og:type" content="website" /><meta property="og:url" content="${canonical}" /><script type="application/ld+json">${json}</script></head>`)
    .replace('<div id="root"></div>',`<div id="root">${render(base+path)}</div>`)
}
const routes=[
  ...catalogue.map(x=>({path:`/calculators/${x.slug}/`,title:x.title,description:x.description})),
  {path:'/about/',title:'About',description:'Learn how Numa provides private, transparent browser-based calculations.'},
  {path:'/contact/',title:'Contact',description:'Contact the maintainers of the open-source Numa calculator workbench.'},
  {path:'/privacy/',title:'Privacy policy',description:'How Numa protects calculator inputs and uses browser-local preferences.'},
  {path:'/terms/',title:'Terms of use',description:'Terms for using Numa calculations and educational estimates.'},
  {path:'/disclaimer/',title:'Disclaimer',description:'Important limitations for financial, tax and health calculations.'}
]
for(const route of routes){
  const file=new URL('.'+route.path+'index.html',output)
  await mkdir(dirname(file.pathname),{recursive:true})
  await writeFile(file,page(route.path,route.title,route.description))
}
const sitemap=[{path:'/',title:'Numa'},...routes].map(x=>`<url><loc>${origin+x.path}</loc></url>`).join('')
await writeFile(new URL('sitemap.xml',output),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemap}</urlset>`)
await writeFile(new URL('robots.txt',output),`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`)
await writeFile(new URL('.nojekyll',output),'')
await writeFile(new URL('404.html',output),template.replace('<div id="root"></div>',`<div id="root">${render('/')}</div>`))
async function files(dir){
  const entries=await readdir(dir,{withFileTypes:true}),all=[]
  for(const entry of entries){
    if(entry.name==='sw.js')continue
    const full=join(dir,entry.name)
    all.push(...(entry.isDirectory()?await files(full):[relative(output.pathname,full)]))
  }
  return all
}
const assets=(await files(output.pathname)).filter(x=>!x.endsWith('.html')||x==='index.html').map(x=>base+'/'+x)
const version=Date.now()
await writeFile(new URL('sw.js',output),`const CACHE='numa-${version}';const CORE=${JSON.stringify(assets)};self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)))});self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('${base}/'))))})`)
console.log(`Generated ${routes.length} static routes for ${origin}`)
