import {renderToString} from 'react-dom/server'
import App from './App'
import {tools} from './registry'
export const render=(path:string)=>renderToString(<App path={path}/>)
export const catalogue=tools.map(({slug,title,description,category})=>({slug,title,description,category}))
