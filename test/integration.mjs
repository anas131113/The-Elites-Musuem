import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin=process.env.NEXUS_DEV_URL ?? 'http://127.0.0.1:5176';
const request=new URL('/test/host-audit.html',origin);
const browser=await chromium.launch({channel:process.env.NEXUS_BROWSER_CHANNEL || undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1024,height:700}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(request.href,{waitUntil:'domcontentloaded',timeout:60000});
  const canvas=page.locator('canvas');
  await canvas.waitFor();
  await page.getByRole('button',{name:'Mount Decathlon',exact:true}).click();
  await page.waitForFunction(()=>document.body.dataset.cameraOwner==='decathlon-ready');
  assert.equal(await canvas.count(),1);
  await canvas.click({position:{x:450,y:285}});
  await page.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Unmount Decathlon',exact:true}).click();
  await page.waitForFunction(()=>document.body.dataset.cameraOwner==='host');
  assert.equal(await canvas.count(),1);
  assert.deepEqual(errors,[]);
  console.log('Shared Canvas mount and host camera handoff passed.');
}finally{await browser.close();}
