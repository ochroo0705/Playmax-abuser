import {DatabaseSync} from 'node:sqlite'
import {randomInt} from 'node:crypto'

export function interval(min,max){
  if(![min,max].every(Number.isSafeInteger)||min<1||max<min||max>86400)
    throw Error('Choose whole seconds from 1 to 86400, minimum first.')
  return randomInt(min,max+1)
}

export function statement(html,target){
  const active=[...html.matchAll(/<div class="primary-gradient [^>]*>(?:(?!<p\b).){0,4000}<p class="[^"]*text-fixed-white">([^<]*)<\/p>/gs)]
  if(!target || active.length!==1 || active[0][1].trim()!==target) throw Error('Target account unavailable or ambiguous')
  const cells=(row,tag)=>Array.from(row.matchAll(new RegExp('<'+tag+'\\b[^>]*>(.*?)</'+tag+'>','gs')),
    m=>m[1].replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim())
  const rows=Array.from(html.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs),m=>m[1])
  if(rows.length<2||cells(rows.shift(),'th').join('|')!=='Хүлээн авагч|Гүйлгээний дүн|Гүйлгээний утга|Гүйлгээний огноо')
    throw Error('Statement missing or layout changed')
  return rows.map(row=>{
    const fields=cells(row,'td')
    if(fields.length!==4) throw Error('Unexpected statement columns')
    const [,amount,message,time]=fields
    return {amount,message,time}
  })
}

export function classify({message,amount}){
  const match=typeof message==='string' && /^([1-9][0-9]{2,6})(?:-\p{L}+(?:[ -]\p{L}+)*)?$/u.exec(message.trim())
  if(!match) return {reason:'Invalid ID or message'}
  if(typeof amount!=='string'||!/^\+(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.00)? MNT$/.test(amount))
    return {reason:'Check direction or amount'}
  const points=Number(amount.slice(1,-4).replaceAll(',',''))
  if(!Number.isSafeInteger(points)||points<1) return {reason:'Check amount'}
  return {id:match[1],points,option:'Хэтэвч рүү нэмэх'}
}

// Each fixture describes one attempt. Never combine signals from separate scans.
function saveState(result){
  if(result==='user_not_found') return 'user_missing'
  if(result?.formClosed===true && result.newToast==='Амжилттай хадгалагдлаа.' && !result.error)
    return 'simulated_success'
  return 'uncertain'
}

export function registry(path){
  const db=new DatabaseSync(path)
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS preview(ref TEXT PRIMARY KEY, id TEXT, points INTEGER, state TEXT)`)
  const get=db.prepare('SELECT * FROM preview WHERE ref=?')
  const add=db.prepare("INSERT INTO preview VALUES(?,?,?,'preview')")
  const recordResult=db.prepare("UPDATE preview SET state=? WHERE ref=? AND state='preview'")
  const labels=new Map([
    ['conflict','Reference conflict'],
    ['simulated_success','Simulated save successful'],
    ['user_missing','User not found · manual review'],
    ['uncertain','Save outcome unknown · verify before retry']
  ])
  const conflict=db.prepare("UPDATE preview SET state='conflict' WHERE ref=?")
  return {
    close:()=>db.close(),
    scan(rows){
      if(!Array.isArray(rows)||!rows.length) throw Error('No statement rows')
      db.exec('BEGIN IMMEDIATE')
      try{
        const results=rows.map(({ref,...row},i)=>{
          const {id,points,reason}=classify(row)
          const out={row:i+1,id:id?'••'+id.slice(-2):'—',points,status:reason}
          if(typeof ref!=='string'||!/^S[0-9]+$/.test(ref)){
            out.status ||= 'Reference required'
            return out
          }
          const prior=get.get(ref)
          if(prior && (prior.id!==id||prior.points!==points)) conflict.run(ref)
          if(reason) return out
          if(!prior) add.run(ref,id,points)
          // Only synthetic fixtures supply a simulated Playmax response.
          if(Object.hasOwn(row,'simulatedSave')){
            recordResult.run(saveState(row.simulatedSave),ref)
          }
          return {...out,ref,status:prior?'Already previewed':'New preview'}
        })
        for(const out of results){
          if(out.ref) out.status=labels.get(get.get(out.ref).state) ?? out.status
          delete out.ref
        }
        db.exec('COMMIT')
        return results
      }catch(e){db.exec('ROLLBACK');throw e}
    }
  }
}
