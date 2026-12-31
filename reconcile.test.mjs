import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {interval,statement,registry,classify} from './reconcile.mjs'
const row={ref:'S123',message:'10123-ТЕСТ НЭР',amount:'+7,500 MNT'}
test('ID boundaries, leading zeroes, names and wallet only',()=>{
 assert.deepEqual(classify(row),{id:'10123',points:7500,option:'Хэтэвч рүү нэмэх'})
 for(const message of ['123','1234567','123-TEST A-B']) assert.ok(classify({...row,message}).id)
 for(const message of ['000','012','00123-ТЕСТ НЭР','0123456','12','12345678','123A','12 34','123-45','123!','AB-123','１２３','123-']) assert.ok(classify({...row,message}).reason)
})
test('hold outgoing, zero, malformed or fractional values',()=>{
 for(const amount of ['-5 MNT','+0 MNT','+1,2 MNT','+0.50 MNT','+1 USD'])assert.ok(classify({...row,amount}).reason)
})
test('interval is bounded and inclusive',()=>{
 assert.equal(interval(3,3),3)
 for(let i=0;i<100;i++)assert.ok([1,2,3].includes(interval(1,3)))
 for(const pair of [[0,1],[2,1],[1,1.5],[1,86401]])assert.throws(()=>interval(...pair))
})
test('missing reference and changed page fail closed',()=>{
 assert.throws(()=>statement('<html>Login</html>'))
 const db=registry(':memory:')
 assert.equal(db.scan([{...row,ref:null}])[0].status,'Reference required')
 db.close()
})
test('atomic rollback, repeated payments, duplicates, restart and conflict',()=>{
 const dir=mkdtempSync(join(tmpdir(),'playmax-test-'))
 const path=join(dir,'test.sqlite')
 let db=registry(path)
 try{
 assert.throws(()=>db.scan([row,null]))
 assert.deepEqual(db.scan([row,row,{...row,ref:'S456'}]).map(r=>r.status),['New preview','Already previewed','New preview'])
 db.close()
 db=registry(path)
 assert.equal(db.scan([row])[0].status,'Already previewed')
 assert.ok(db.scan([row,{...row,amount:'+5 MNT'}]).every(r=>r.status==='Reference conflict'))
 assert.equal(db.scan([row])[0].status,'Reference conflict')
 }finally{db.close();rmSync(dir,{recursive:true})}
})

test('save failures stay held by reference after restart without blocking other payments',()=>{
 const dir=mkdtempSync(join(tmpdir(),'playmax-hold-'))
 const path=join(dir,'test.sqlite')
 let db=registry(path)
 try{
   const other={...row,ref:'S999'}
   const missing='User not found · manual review'
   const unknown='Save outcome unknown · verify before retry'
   const statuses=rows=>db.scan(rows).map(r=>r.status)
   assert.deepEqual(statuses([row,{...row,simulatedSave:'user_not_found'},{...other,simulatedSave:'generic_error'}]),[missing,missing,unknown])
   db.close()
   db=registry(path)
   assert.deepEqual(statuses([row,other,{...row,ref:'S888'}]),[missing,unknown,'New preview'])
   assert.deepEqual(statuses([{...other,simulatedSave:'user_not_found'}]),[unknown])
 }finally{db.close();rmSync(dir,{recursive:true})}
})

test('observed Playmax save toast keeps the demo payment uncertain across scans',async()=>{
  const {default:rows}=await import('./demo.json',{with:{type:'json'}})
  const payment=rows.find(r=>r.simulatedSave==='Хадгалах үед алдаа гарлаа!')
  assert.ok(payment)
  const db=registry(':memory:')
  try{
    const {simulatedSave,...original}=payment
    const expected='Save outcome unknown · verify before retry'
    assert.equal(db.scan(rows)[rows.indexOf(payment)].status,expected)
    assert.equal(db.scan([original])[0].status,expected)
  }finally{db.close()}
})

test('success needs a new toast and closed form in one attempt',async()=>{
  const {default:rows}=await import('./demo.json',{with:{type:'json'}})
  const db=registry(':memory:')
  const newToast='Амжилттай хадгалагдлаа.'
  try{
    const index=rows.findIndex(r=>r.ref==='S20006')
    assert.equal(db.scan(rows)[index].status,'Simulated save successful')
    assert.equal(db.scan(rows)[index].status,'Simulated save successful')
    const attempts=[{formClosed:true},{newToast},{formClosed:true,newToast,error:true},
      {formClosed:true,newToast:'Хадгалах үед алдаа гарлаа!'}]
    for(const [i,simulatedSave] of attempts.entries()){
      const payment={...row,ref:'S'+i,simulatedSave}
      assert.match(db.scan([payment])[0].status,/unknown/)
      assert.match(db.scan([{...payment,simulatedSave:{formClosed:true,newToast}}])[0].status,/unknown/)
    }
  }finally{db.close()}
})
