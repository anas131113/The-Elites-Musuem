import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({channel:process.env.NEXUS_BROWSER_CHANNEL || undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const output='test-results/terrain';
await mkdir(output,{recursive:true});
const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
const button=name=>page.getByRole('button',{name,exact:true});
const panel=page.getByRole('region',{name:'Terrain simulation controls'});
const canvas=page.locator('canvas');
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.addInitScript(()=>localStorage.setItem('nexus-accessibility',JSON.stringify({motion:true,quality:'low'})));
async function shot(file){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.screenshot({path:output+'/'+file+'.png'});
}
async function guide(){
  await page.getByText('Guided visit',{exact:true}).click();
  await button('Terrain simulator').click();
}
try{
  await page.goto(process.env.NEXUS_TEST_URL ?? 'http://127.0.0.1:5173/');
  await canvas.waitFor();
  await guide();
  await panel.waitFor();
  await shot('05-overview');
  for(const [label,file] of [['Urban roads','01-urban'],['Gravel paths','02-gravel'],['Forest trails','03-forest'],['Long-distance adventures','04-distance']]){
    await button(label).click();
    assert.equal(await button(label).getAttribute('aria-pressed'),'true');
    await shot(file);
  }
  await button('Side view').click();await shot('06-side');
  await button('Top-down view').click();await shot('07-top-down');
  await button('Follow cyclist').click();await shot('08-follow');
  await button('Forest trails').click();await button('Clear route').click();await shot('10-clear-route');
  await button('Terrain only').click();assert.equal(await button('Terrain only').getAttribute('aria-pressed'),'true');
  await button('Full landscape').click();
  await page.getByLabel('Experience').selectOption('Expert');
  await panel.getByText(/Compare reach, clearance/).waitFor();await shot('11-expert');
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  await page.getByText('Guided visit',{exact:true}).click();
  await button('Approach terrain table').click();
  await page.getByRole('region',{name:'Terrain simulator nearby station'}).waitFor();
  await shot('09-proximity-tablet');
  await button('Explore Terrain').click();await panel.waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('region',{name:'Terrain simulator nearby station'}).waitFor();
  const anchor=()=>page.locator('.lab-spatial-layer').evaluate(el=>['--anchor-x','--anchor-y'].map(key=>parseFloat(el.style.getPropertyValue(key))));
  await page.mouse.click(640,400);
  await page.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS');
  const preInspect=await anchor();
  await page.keyboard.press('e');
  await panel.waitFor();
  await button('Continue exploring').click();
  await page.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const restored=await anchor();
  assert.ok(restored.every((value,i)=>Math.abs(value-preInspect[i])<1),'Continue Exploring restores the projected first-person anchor');
  await page.keyboard.press('Escape');
  await page.getByText('Accessibility',{exact:true}).click();
  await page.getByLabel('Reduced motion').uncheck();
  await page.getByText('Accessibility',{exact:true}).click();
  await guide();
  await page.getByLabel('Playback speed').selectOption('2');
  const before=await canvas.screenshot();
  await page.waitForTimeout(1400);
  assert.ok(!(await canvas.screenshot()).equals(before));
  await button('Pause').click();await button('Play').waitFor();
  await button('Restart').click();await button('Play').click();await shot('08-animated-cyclist');
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('Terrain browser checks passed.');
}finally{await browser.close();}
