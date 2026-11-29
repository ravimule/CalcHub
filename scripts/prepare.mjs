import {copyFile,rm} from 'node:fs/promises'
await rm(new URL('../assets/',import.meta.url),{recursive:true,force:true})
await copyFile(new URL('../index.template.html',import.meta.url),new URL('../index.html',import.meta.url))
