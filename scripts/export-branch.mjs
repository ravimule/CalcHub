import {cp,copyFile,mkdir,rm} from 'node:fs/promises'
const root=new URL('../',import.meta.url)
const dist=new URL('../dist/',import.meta.url)
await rm(new URL('assets/',root),{recursive:true,force:true})
await mkdir(new URL('assets/',root),{recursive:true})
await cp(new URL('assets/',dist),new URL('assets/',root),{recursive:true,force:true})
for(const name of ['index.html','404.html','favicon.svg','manifest.webmanifest','sw.js','sitemap.xml','robots.txt','.nojekyll']){
  await copyFile(new URL(name,dist),new URL(name,root))
}
console.log('Exported branch-compatible GitHub Pages files to the repository root.')
