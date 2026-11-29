import { n, out, sel, tool, txt, type Tool } from '../engine'
import { unixTool } from './dates'

function gcd(a: number, b: number) {
  while (b) [a,b] = [b,a%b]
  return a
}
function text(value:string,limit=32768) {
  if(value.length>limit) throw Error('Use at most '+limit.toLocaleString('en-US')+' characters.')
  return value
}
function encode64(value:string) {
  const bytes=new TextEncoder().encode(text(value))
  return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))
}
function decode64(value:string) {
  const cleaned=text(value,65536).replace(/[\t\r\n ]/g,'')
  if(cleaned.length%4===1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) throw Error('Enter valid standard Base64 text.')
  try {
    const binary=atob(cleaned)
    return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0)))
  } catch {throw Error('The input must be standard Base64 containing UTF-8 text.')}
}
function baseValue(input:string,base:number) {
  const s=text(input.trim(),256).toLowerCase()
  if(!/^-?[0-9a-f]+$/.test(s)) throw Error('Use digits in the selected input base, with an optional leading minus sign.')
  let value=0n
  for(const c of s.replace(/^-/,'').split('')) {
    const digit='0123456789abcdef'.indexOf(c)
    if(digit>=base) throw Error('A digit is outside the selected input base.')
    value=value*BigInt(base)+BigInt(digit)
  }
  return s.startsWith('-')?-value:value
}
function readColour(input:string) {
  const value=text(input.trim(),120)
  if(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) {
    let hex=value.slice(1)
    if(hex.length===3) hex=[...hex].map(d=>d+d).join('')
    return [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16))
  }
  const rgb=/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(value)
  if(rgb) {
    const parts=rgb.slice(1).map(Number)
    if(parts.some(v=>v>255)) throw Error('RGB channels must be whole numbers from 0 to 255.')
    return parts
  }
  const hsl=/^hsl\(\s*([-+]?(?:\d+(?:\.\d+)?|\.\d+))(?:deg)?\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*\)$/i.exec(value)
  if(!hsl) throw Error('Use #RGB, #RRGGBB, rgb(0, 0, 0) or hsl(0, 0%, 0%).')
  const hue=((Number(hsl[1])%360)+360)%360,sat=Number(hsl[2])/100,light=Number(hsl[3])/100
  if(sat>1 || light>1) throw Error('HSL saturation and lightness must be between 0% and 100%.')
  const channel=(n:number)=>{
    const k=(n+hue/30)%12
    return Math.round(255*(light-sat*Math.min(light,1-light)*Math.max(-1,Math.min(k-3,9-k,1))))
  }
  return [channel(0),channel(8),channel(4)]
}
function hslString(rgb:number[]) {
  const [r,g,b]=rgb.map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2
  const s=d===0?0:d/(1-Math.abs(2*l-1))
  let h=0
  if(d!==0) h=60*(max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)
  const round=(n:number)=>Number(n.toFixed(2))
  return 'hsl('+round((h+360)%360)+', '+round(s*100)+'%, '+round(l*100)+'%)'
}
const alphabets:Record<string,string>={
  Alphanumeric:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  'Letters, digits and symbols':'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,-.:;<=>?@[]^_{|}~',
  'Unambiguous characters':'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789',
}
function password(length:number,alphabet:string) {
  const limit=256-256%alphabet.length
  const bytes=new Uint8Array(64)
  let password=''
  while(password.length<length) {
    crypto.getRandomValues(bytes)
    for(const byte of bytes) {
      if(byte<limit) password+=alphabet[byte%alphabet.length]
      if(password.length===length) break
    }
  }
  return password
}
const pxWidth=n('width','Original width (px)',1920,1,1000000,1)
const pxHeight=n('height','Original height (px)',1080,1,1000000,1)

// Compile a bounded regular language to ordered NFA instructions. Native RegExp
// sees only one literal, escape or character class, never a user-built sequence.
type Ast =
  | {kind:'atom',test:(char:string)=>boolean}
  | {kind:'start'|'end'|'boundary'|'nonboundary'}
  | {kind:'sequence'|'alternate',children:Ast[]}
  | {kind:'repeat',child:Ast,min:number,max:number,greedy:boolean}

function regexTree(pattern:string,ignoreCase:boolean):Ast {
  let position=0
  const fail=():never=>{throw Error('Unsupported or invalid expression near character '+(position+1)+'.')}
  function sequence():Ast {
    const children:Ast[]=[]
    while(position<pattern.length && ![')', '|'].includes(pattern[position])) {
      let node:Ast
      let c=pattern[position++]
      if(c==='(') {
        if(pattern.slice(position,position+2)==='?:') position+=2
        node=alternatives()
        if(pattern[position++]!==')') fail()
      } else if(c==='^'||c==='$') node={kind:c==='^'?'start':'end'}
      else if(c==='\\' && ['b','B'].includes(pattern[position])) node={kind:pattern[position++]==='b'?'boundary':'nonboundary'}
      else{
        if('*+?{}]'.includes(c)) fail()
        if(c==='[') {
          const begin=position-1
          while(position<pattern.length && pattern[position]!==']') {
            if(pattern[position]==='\\') position++
            position++
          }
          if(pattern[position++]!==']') fail()
          c=pattern.slice(begin,position)
        } else if(c==='\\') {
          if(position>=pattern.length||/[0-9kpuPxUc]/.test(pattern[position])) fail()
          c+=pattern[position++]
        }
        let atom:RegExp
        try {atom=new RegExp('^(?:'+c+')$',ignoreCase?'iu':'u')} catch {return fail()}
        node={kind:'atom',test:ch=>atom.test(ch)}
      }
      const next=pattern[position]
      if(next && '*+?{'.includes(next)) {
        if(['start','end','boundary','nonboundary'].includes(node.kind)) fail()
        position++
        let min=next==='+'?1:0,max=next==='?'?1:Infinity
        if(next==='{') {
          const range=/^(\d{1,2})(?:(,)(\d{0,2}))?\}/.exec(pattern.slice(position))
          if(!range) return fail()
          position+=range[0].length
          min=Number(range[1])
          max=range[2]?(range[3]?Number(range[3]):Infinity):min
          if(min>max) fail()
        }
        const greedy=pattern[position]!=='?'
        if(!greedy) position++
        node={kind:'repeat',min,max,child:node,greedy}
      }
      children.push(node)
    }
    return {kind:'sequence',children}
  }
  function alternatives():Ast {
    const children=[sequence()]
    while(pattern[position]==='|'){position++;children.push(sequence())}
    return {kind:'alternate',children}
  }
  const root=alternatives()
  if(position!==pattern.length) fail()
  return root
}
type Instruction={kind:'stop'}|{kind:'fork',first:number,second:number}|{kind:'atom',test:(c:string)=>boolean,next:number}|{kind:'start'|'end'|'boundary'|'nonboundary',next:number}
function regexMatches(pattern:string,value:string,ignoreCase:boolean) {
  text(pattern,128)
  text(value,2048)
  const program:Instruction[]=[{kind:'stop'}]
  const push=(op:Instruction)=>{if(program.length>=600) throw Error('Expression expands beyond the 600-state limit.');return program.push(op)-1}
  function compile(node:Ast,next:number):number {
    if(node.kind==='sequence') return node.children.reduceRight((to,child)=>compile(child,to),next)
    if(node.kind==='alternate') {
      const branches=node.children.map(child=>compile(child,next))
      return branches.reduceRight((right,left)=>push({kind:'fork',first:left,second:right}))
    }
    if(node.kind==='repeat') {
      let head=next
      const fork=(child:number,exit:number):Instruction=>({kind:'fork',first:node.greedy?child:exit,second:node.greedy?exit:child})
      if(node.max===Infinity) {
        const loop=push({kind:'stop'})
        program[loop]=fork(compile(node.child,loop),next)
        head=loop
      } else {
        for(let i=node.min;i<node.max;i++) head=push(fork(compile(node.child,head),head))
      }
      for(let i=0;i<node.min;i++) head=compile(node.child,head)
      return head
    }
    if(node.kind==='atom') return push({kind:'atom',test:node.test,next})
    if(node.kind==='start'||node.kind==='end'||node.kind==='boundary'||node.kind==='nonboundary') return push({kind:node.kind,next})
    throw Error('Unrecognised expression.')
  }
  const start=compile(regexTree(pattern,ignoreCase),0)
  const chars=Array.from(value)
  const found:[string,string][]=[]
  let budget=300000
  for(let at=0;at<=chars.length;) {
    const seen=new Set<number>()
    const stack:[number,number][]=[[start,at]]
    let end=-1
    while(stack.length) {
      if(--budget===0) throw Error('This sample exceeds the matching budget. Shorten the text or simplify the expression.')
      const [pc,pos]=stack.pop()!, op=program[pc], id=pc*(chars.length+1)+pos
      if(seen.has(id)) continue
      seen.add(id)
      if(op.kind==='stop'){end=pos;break}
      if(op.kind==='fork'){stack.push([op.second,pos],[op.first,pos]);continue}
      if(op.kind==='atom'){if(pos<chars.length&&op.test(chars[pos])) stack.push([op.next,pos+1]);continue}
      const word=(c:string|undefined)=>c!==undefined && /^\w$/u.test(c)
      const boundary=word(chars[pos-1])!==word(chars[pos])
      if((op.kind==='start'&&pos===0)||(op.kind==='end'&&pos===chars.length)||(op.kind==='boundary'&&boundary)||(op.kind==='nonboundary'&&!boundary)) stack.push([op.next,pos])
    }
    if(end>=0) found.push(['At character '+at,chars.slice(at,end).join('')||'(empty match)'])
    at=end>at?end:at+1
  }
  return found
}

export const developer:Tool[]=[
  tool('developer','JSON formatter and validator','Validate JSON syntax and produce indented or compact JSON.',
    [txt('source','JSON input','{"name":"Numa","units":["px","rem"]}'),sel('style','Output formatting',['2 spaces','4 spaces','Compact'])],
    'Parse the complete input as JSON, then serialize the value with the selected indentation.',
    v=>{let parsed:unknown; try{parsed=JSON.parse(text(v.source))}catch(e){throw Error('JSON validation failed. '+(e instanceof Error?e.message:'Check the syntax.'))}return out('Formatted JSON',JSON.stringify(parsed,null,v.style==='Compact'?undefined:parseInt(v.style,10)))},
    {notes:'Uses JavaScript’s JSON parser. Numbers beyond safe precision can round, and duplicate object keys retain the last value.'}),
  tool('developer','Base64 encoder and decoder','Convert UTF-8 text to standard Base64 and decode it back.',
    [sel('mode','Operation',['Encode','Decode']),txt('source','Input text','Hello, world!')],
    'Encode Unicode text as UTF-8 bytes and represent each three-byte group with four Base64 characters. Decoding reverses the process.',
    v=>out(v.mode==='Encode'?'Base64 output':'Decoded text',v.mode==='Encode'?encode64(v.source):decode64(v.source)),{notes:'Supports the standard Base64 alphabet and UTF-8 text. Base64 is a reversible text encoding.'}),
  tool('developer','URL encoder and decoder','Encode a single URL component or decode percent-encoded UTF-8 text.',
    [sel('mode','Operation',['Encode','Decode']),txt('source','URL component','tea & coffee')],
    'Convert reserved characters in a component to percent-encoded UTF-8 bytes using encodeURIComponent. Decode with decodeURIComponent.',
    v=>{try{return out('Converted component',v.mode==='Encode'?encodeURIComponent(text(v.source)):decodeURIComponent(text(v.source)))}catch{throw Error('Enter complete percent escapes and valid Unicode text.')}},{notes:'Encoding a component escapes slashes and query delimiters. A literal plus sign stays a plus when decoding.'}),
  tool('developer','Number base converter','Convert binary, octal, decimal and hexadecimal integers without losing large integer precision.',
    [txt('digits','Integer digits','255'),sel('base','Input base',['2','8','10','16'],'10'),sel('target','Output base',['2','8','10','16'],'16')],
    'Accumulate each digit as value × input base + digit. Divide the resulting integer into powers of the output base.',
    v=>{const num=baseValue(v.digits,Number(v.base));return out('Base '+v.target+' result',num.toString(Number(v.target)).toUpperCase(),'',[['Binary',num.toString(2)],['Octal',num.toString(8)],['Decimal',num.toString(10)],['Hexadecimal',num.toString(16).toUpperCase()]])},{keywords:'binary decimal octal hexadecimal radix converter',notes:'Enter up to 256 characters. Use a leading minus sign for negative integers, without a base prefix.'}),
  tool('developer','HEX, RGB and HSL colour converter','Convert a solid sRGB colour between hex, integer RGB and HSL notation.',
    [txt('colour','HEX, RGB or HSL value','#3F6D55')],
    'Convert the input to 8-bit sRGB channels. Use the channel minimum, maximum and spread to calculate HSL hue, saturation and lightness.',
    v=>{const rgb=readColour(v.colour);return out('HEX colour','#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('').toUpperCase(),'',[['RGB','rgb('+rgb.join(', ')+')'],['HSL',hslString(rgb)]])},{keywords:'color colour picker rgb hex hsl',notes:'Supports opaque 3- or 6-digit hex, integer rgb() and comma-separated hsl(). Colors round to the nearest 8-bit channel.'}),
  unixTool('developer','developer-unix-timestamp-converter'),
  tool('developer','Aspect ratio calculator','Reduce width and height to the smallest whole-number aspect ratio.',
    [pxWidth,pxHeight],'Divide both dimensions by their greatest common divisor.',
    v=>{const w=Number(v.width),h=Number(v.height),d=gcd(w,h);return out('Aspect ratio',w/d+' : '+h/d,'',[['Width / height',Number((w/h).toFixed(6))]])}),
  tool('developer','Image dimension calculator','Resize an image proportionally by giving a new width or height.',
    [pxWidth,pxHeight,sel('axis','Dimension to set',['Width','Height']),n('size','New dimension (px)',1280,1,1000000,1)],
    'Scale both dimensions by the ratio between the requested size and the original dimension on that axis. Round to whole pixels.',
    v=>{const w=Number(v.width),h=Number(v.height),ratio=Number(v.size)/(v.axis==='Width'?w:h);const a=Math.max(1,Math.round(w*ratio)),b=Math.max(1,Math.round(h*ratio));return out('New dimensions',a+' × '+b,'px',[['Scale (%)',ratio*100],['Megapixels',a*b/1000000]])}),
  tool('developer','Download and upload time calculator','Estimate transfer duration from file size, network speed and usable throughput.',
    [n('size','File size',1,0,1000000),sel('sizeUnit','File-size unit',['MB','GB','MiB','GiB'],'GB'),n('rate','Connection speed (Mbps)',100,0.001,1000000),n('efficiency','Usable throughput (%)',100,0.1,100)],
    'Convert bytes to bits, then divide by bits per second multiplied by the usable-throughput fraction. MB and GB are decimal, MiB and GiB are binary.',
    v=>{const scale:Record<string,number>={MB:1e6,GB:1e9,MiB:2**20,GiB:2**30};const effective=Number(v.rate)*Number(v.efficiency)/100,total=Number(v.size)*scale[v.sizeUnit]*8/(effective*1e6);return out('Transfer time',Number(total.toFixed(3)),'seconds',[['Minutes',total/60],['Effective speed (Mbps)',effective]])},{notes:'Assumes steady throughput. Shared links, retries and protocol overhead can extend actual transfer time.'}),
  tool('developer','Text character and word counter','Count words, Unicode characters, lines and UTF-8 bytes in a passage.',
    [txt('source','Text','Small steps add up.')],
    'Segment text into words with the browser’s Intl.Segmenter when available. Count Unicode code points for characters and UTF-8 bytes for encoded length.',
    v=>{const input=text(v.source);const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'word'}):null;const words=segmenter?[...segmenter.segment(input)].filter(s=>s.isWordLike).length:(input.match(/[\p{L}\p{N}]+/gu)||[]).length;return out('Words',words,'',[['Characters (Unicode code points)',Array.from(input).length],['Lines',input?input.split(/\r\n|\r|\n/).length:0],['UTF-8 bytes',new TextEncoder().encode(input).length]])},{notes:'Combining marks and multi-code-point emoji may contribute several characters. Browsers without word segmentation use runs of letters and numbers.'}),
  tool('developer','UUID generator','Generate a random version 4 UUID in your browser.',
    [n('count','Number of identifiers',1,1,50,1)],
    'Use Web Crypto randomUUID() to generate each version 4 identifier with 122 random bits and fixed version and variant bits.',
    v=>out('UUID output',v.generate==='yes'?Array.from({length:Number(v.count)},()=>crypto.randomUUID()).join('\n'):'Select Generate to create your identifiers.'),
    {notes:'Generation requires a secure context such as HTTPS or localhost. Each click creates fresh identifiers.',sources:['https://www.rfc-editor.org/rfc/rfc9562.html#name-uuid-version-4']}),
  tool('developer','Secure password generator','Create a local random password with your chosen length and alphabet.',
    [n('length','Password length',24,12,128,1),sel('alphabet','Character set',Object.keys(alphabets),'Letters, digits and symbols')],
    'Draw bytes with Web Crypto and discard values outside the largest multiple of the alphabet size below 256. Each remaining byte selects an equally likely character.',
    v=>out('Generated password',v.generate==='yes'?password(Number(v.length),alphabets[v.alphabet]):'Select Generate to create your password.'),
    {notes:'Every position is selected independently. The selected alphabet controls allowed characters. Generate a fresh password for each account.',sources:['https://w3c.github.io/webcrypto/#Crypto-method-getRandomValues']}),
  tool('developer','CSS unit converter','Convert pixels, rem and em using the applicable root and element font sizes.',
    [n('value','CSS length',16,-1000000,1000000),sel('from','From unit',['px','rem','em']),sel('to','To unit',['px','rem','em'],'rem'),n('root','Root font size (px)',16,0.01,10000),n('element','Element font size for em (px)',16,0.01,10000)],
    'Multiply by the source unit’s pixel scale, then divide by the destination unit’s pixel scale.',
    v=>{const scale:Record<string,number>={px:1,em:Number(v.element),rem:Number(v.root)},pixels=Number(v.value)*scale[v.from];return out('Converted length',pixels/scale[v.to],v.to,[['Pixel length',pixels]])},{notes:'When em is used on the font-size property, enter the parent’s computed font size as the em reference.'}),
  tool('developer','Regular expression tester','Find matches, inspect their text and see zero-based character positions.',
    [txt('pattern','Pattern (without slash delimiters)','[A-Z]{2}-[0-9]+'),txt('source','Sample text','Items AB-123 and CD-42 are ready.'),sel('case','Letter case',['Sensitive','Ignore case'])],
    'Compile the supported pattern into ordered matching states and scan for non-overlapping matches. Character offsets count Unicode code points.',
    v=>{const matches=regexMatches(v.pattern,v.source,v.case==='Ignore case');return out('Matches found',matches.length,'',matches.slice(0,100))},
    {keywords:'regex regexp test pattern',notes:'Supports groups, alternatives, character classes, anchors, word boundaries and greedy or lazy quantifiers. Lookarounds, backreferences and capture extraction are unsupported. Samples are limited to 2,048 characters and patterns to 128. Details show the first 100 matches.'}),
]
