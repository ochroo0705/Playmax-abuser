import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {readStatement,mockPage} from './golomt.mjs'
import {registry} from './reconcile.mjs'

test('offline Chrome statement and dialog checks',async t=>{
  const browser=await chromium.launch({channel:'chrome'})
  const db=registry(':memory:')
  try{
    const page=await mockPage(browser)
    await t.test('read references and deduplicate repeated scans',async()=>{
      const rows=await readStatement(page)
      assert.deepEqual(rows.map(r=>r.ref),['S31001','S31002','S31003','S31004'])
      assert.deepEqual(db.scan(rows).map(r=>r.status),['New preview','New preview','Invalid ID or message','Invalid ID or message'])
      assert.equal(db.scan(await readStatement(page))[0].status,'Already previewed')
    })
    await t.test('inconsistent row rejects entire scan',async()=>{
      await page.locator('tbody tr').last().locator('td').nth(1).evaluate(cell=>cell.textContent='+900 MNT')
      await assert.rejects(readStatement(page),/Details do not match/)
      assert.equal(await page.getByRole('dialog').count(),0)
    })
    await t.test('missing reference is never inferred',async()=>{
      await page.evaluate(()=>document.querySelector('tbody tr').addEventListener('click',()=>{
        const d=document.querySelector('dialog')
        d.innerText=d.innerText.replace('Лавлах дугаар','Unknown')
      }))
      await assert.rejects(readStatement(page),/ambiguous field/)
    })
    await t.test('expired session stops scan',async()=>{
      await page.setContent('<h1>Sign in</h1>')
      await assert.rejects(readStatement(page),/unavailable/)
    })
  }finally{db.close();await browser.close()}
})

test('account guard rejects wrong, ambiguous or changed accounts',async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await mockPage(browser)
    await page.evaluate(()=>{
      window.clicks=0
      document.querySelector('tbody').addEventListener('click',()=>window.clicks++)
      document.querySelector('.primary-gradient p').textContent='other'
    })
    await assert.rejects(readStatement(page),/account/)
    await page.evaluate(()=>{
      document.querySelector('.primary-gradient p').textContent='Demo Wallet'
      document.querySelector('[data-transfer-account] p').textContent='Demo Wallet'
    })
    await assert.rejects(readStatement(page),/account/)
    assert.equal(await page.evaluate(()=>window.clicks),0)
    await page.evaluate(()=>{
      document.querySelector('[data-transfer-account] p').textContent='other'
      document.addEventListener('keydown',e=>{if(e.key==='Escape') document.querySelector('.primary-gradient p').textContent='other'})
    })
    await assert.rejects(readStatement(page),/account/)
    assert.equal(await page.evaluate(()=>window.clicks),1)
    const mismatch=await mockPage(browser)
    await mismatch.evaluate(()=>document.querySelector('tbody').onclick=()=>{
      const d=document.querySelector('dialog')
      d.innerText=d.innerText.replace('2222222222','1111111111')
    })
    await assert.rejects(readStatement(mismatch),/dialog account/)
  }finally{await browser.close()}
})
