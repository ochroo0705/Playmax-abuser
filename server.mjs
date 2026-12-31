import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {statement,registry,interval} from './reconcile.mjs'

const dir=join(tmpdir(),'PlaymaxPreview')
mkdirSync(dir,{recursive:true})
const browserMode=process.argv.includes('--browser-demo')
const fixture=process.argv.includes('--demo')
const file=browserMode?'Synthetic browser statement':fixture?'demo.json':'Хуулга _ Голомт банк.html'
const account=fixture||browserMode?'Demo Wallet':readFileSync(new URL('account.local.txt',import.meta.url),'utf8').trim()
const store=registry(browserMode?join(dir,'browser-demo.sqlite'):fixture?join(dir,'demo.sqlite'):':memory:')
const port=browserMode?8792:8791
const host='127.0.0.1:'+port
let rows=[],last=null,next=null,timer,error='',bounds=[60,120]
let busy=false,paused=true
async function poll(){
  busy=true
  paused=false
  clearTimeout(timer)
  next=null
  try{
    let input
    if(browserMode) input=await (await import('./golomt.mjs')).browserDemo()
    else{
      const raw=readFileSync(new URL(file,import.meta.url),'utf8')
      input=fixture?JSON.parse(raw):statement(raw,account)
    }
    if(paused)return
    rows=store.scan(input)
    last=Date.now()
    error=''
    const delay=interval(...bounds)*1000
    next=last+delay
    timer=setTimeout(poll,delay)
  }catch{
    rows=[]
    error='Paused. Check the source file, statement layout and local registry.'
  }finally{busy=false}
}
createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'")
  if(req.headers.host!==host) return res.writeHead(403).end()
  if(req.url==='/'&&req.method==='GET')
    return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(readFileSync(new URL('index.html',import.meta.url)))
  const url=new URL(req.url,'http://'+host)
  if(req.method==='POST' && req.headers.origin==='http://'+host){
    if(url.pathname==='/start'){
      if(busy)return res.writeHead(409).end()
      const pair=['min','max'].map(k=>Number(url.searchParams.get(k)))
      try{interval(...pair)}catch(e){return res.writeHead(400).end(e.message)}
      bounds=pair
      await poll()
    }else if(url.pathname==='/stop'){paused=true;clearTimeout(timer);next=null}
    else return res.writeHead(404).end()
  }else if(req.method!=='GET'||req.url!=='/state') return res.writeHead(403).end()
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({rows,last,next,error,bounds,file,busy,account}))
}).listen(port,'127.0.0.1',()=>console.log('Offline preview http://'+host))
