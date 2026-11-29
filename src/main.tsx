import React from 'react'
import {hydrateRoot,createRoot} from 'react-dom/client'
import App from './App'
import './styles.css'
const root=document.getElementById('root')!
const app=<React.StrictMode><App path={location.pathname}/></React.StrictMode>
if(root.hasChildNodes()) hydrateRoot(root,app)
else createRoot(root).render(app)
if('serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js'))
