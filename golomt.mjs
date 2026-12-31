import {chromium} from 'playwright-core'

const headers=['Хүлээн авагч','Гүйлгээний дүн','Гүйлгээний утга','Гүйлгээний огноо']
const clean=value=>value.trim().replace(/\s+/g,' ')
const texts=async locator=>(await locator.allInnerTexts()).map(clean)
const signature=values=>JSON.stringify(values)
const trigger='tbody tr[role="button"][data-slot="dialog-trigger"][aria-haspopup="dialog"]'

const demoName='Demo Wallet'
async function checkAccount(page,target,expected,open){
  const account=await page.evaluate(({name,expected,open})=>{
    const matches=[...document.querySelectorAll('[data-transfer-account]')].filter(card=>
      [...card.querySelectorAll('p')].some(p=>p.textContent.trim()===name))
    const active=[...document.querySelectorAll('.primary-gradient [data-slot="dialog-trigger"] p.text-fixed-white')]
      .filter(p=>p.getClientRects().length)
    if(matches.length!==1 || active.length!==1 || active[0].innerText.trim()!==name)return null
    const number=matches[0].dataset.transferAccount
    const iban=active[0].nextElementSibling?.querySelector('span[aria-hidden="true"]')?.innerText.replace(/\s/g,'')
    if(!/^\d{10}$/.test(number)||!/^MN\d{18}$/.test(iban)||!iban.endsWith(number))return null
    if(open){
      if(iban!==expected)return null
      const row=document.querySelectorAll(open.selector)[open.i]
      if(!row?.getClientRects().length || JSON.stringify(Array.from(row.cells,c=>c.innerText.trim().replace(/\s+/g,' ')))!==JSON.stringify(open.cells))return null
      row.click()
    }
    return iban
  },{name:target,expected,open})
  if(!account || (expected && expected!==account))throw Error('Target account unavailable or ambiguous')
  return account
}

export async function readStatement(page,target=demoName){
  const account=await checkAccount(page,target)
  const table=page.locator('table[data-slot="table"]:visible')
  if(await table.count()!==1 || signature(await texts(table.locator('th')))!==signature(headers))
    throw Error('Statement unavailable or headers changed')
  const rows=table.locator(trigger)
  const snapshot=()=>rows.evaluateAll(list=>list.map(row=>Array.from(row.cells,c=>c.innerText.trim().replace(/\s+/g,' '))))
  const original=await snapshot()
  const dialog=page.getByRole('dialog')
  if(!original.length || original.length!==await table.locator('tbody tr').count() || await dialog.count())
    throw Error('Incomplete statement or open dialog')
  const result=[]
  for(const [i,cells] of original.entries()){
    if(cells.length!==4 || !cells.every(Boolean)) throw Error('Unexpected row layout')
    const [,amount,message,time]=cells
    const row=rows.nth(i)
    if(signature(await texts(row.locator('td')))!==signature(cells)) throw Error('Statement changed')
    await checkAccount(page,target,account,{selector:'table[data-slot="table"] '+trigger,i,cells})
    await dialog.waitFor({state:'visible',timeout:2500})
    try{
      const lines=(await dialog.innerText()).split(/\r?\n/).map(clean).filter(Boolean)
      function field(label){
        const index=lines.indexOf(label)
        if(index<0 || index!==lines.lastIndexOf(label) || !lines[index+1]) throw Error('Missing or ambiguous field')
        return lines[index+1]
      }
      if(field('Миний данс').replace(/\s/g,'')!==account) throw Error('Unexpected dialog account')
      const ref=field('Лавлах дугаар')
      const date=field('Огноо')
      if(!/^S[0-9]+$/.test(ref) || field('Гүйлгээний утга')!==message ||
        !lines.includes(amount) || !/^\d{4}\.\d\d\.\d\d \d\d:\d\d:\d\d$/.test(date) ||
        date.slice(11,16)!==time) throw Error('Details do not match row')
      result.push({amount,message,time:date,ref})
    }finally{
      await page.keyboard.press('Escape')
      await dialog.waitFor({state:'hidden',timeout:2500})
    }
  }
  await checkAccount(page,target,account)
  if(signature(await snapshot())!==signature(original)) throw Error('Statement changed')
  return result
}

// No customer pages, saved scripts, browser profiles or network access.
export async function mockPage(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  await page.route('**/*',route=>route.abort())
  await page.setContent('<div data-transfer-account="1111111111"><p>other</p></div><div data-transfer-account="2222222222"><p>Demo Wallet</p></div><div class="primary-gradient"><div data-slot="dialog-trigger"><p class="text-fixed-white">Demo Wallet</p><div><span aria-hidden="true">MN000000 00 2222222222</span></div></div></div><table data-slot="table"><thead><tr><th>Хүлээн авагч</th><th>Гүйлгээний дүн</th><th>Гүйлгээний утга</th><th>Гүйлгээний огноо</th></tr></thead><tbody></tbody></table><dialog></dialog>')
  await page.evaluate(()=>{
    const body=document.querySelector('tbody'),dialog=document.querySelector('dialog')
    for(const [ref,amount,message] of [
      ['S31001','+7,500 MNT','10123-TEST USER'],
      ['S31002','+800 MNT','10123'],
      ['S31003','+500 MNT','01234'],
      ['S31004','+600 MNT','12A34']
    ]){
      const row=body.insertRow()
      row.setAttribute('role','button')
      row.setAttribute('aria-haspopup','dialog')
      row.dataset.slot='dialog-trigger'
      for(const value of ['TEST USER',amount,message,'15:25']) row.insertCell().textContent=value
      row.onclick=()=>{
        dialog.innerText=[amount,'Миний данс','MN000000 00 2222222222','Гүйлгээний утга',message,'Огноо','2026.12.31 15:25:05','Лавлах дугаар',ref].join('\n')
        dialog.showModal()
      }
    }
  })
  return page
}

export async function browserDemo(){
  const browser=await chromium.launch({channel:'chrome'})
  try{return await readStatement(await mockPage(browser))}
  finally{await browser.close()}
}
