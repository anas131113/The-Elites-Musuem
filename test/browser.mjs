import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const output = 'test-results/upgrade';
const url = process.env.NEXUS_TEST_URL ?? 'http://127.0.0.1:5173/';
const launch = {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']};
if (process.env.NEXUS_BROWSER_CHANNEL) launch.channel = process.env.NEXUS_BROWSER_CHANNEL;
const browser = await chromium.launch(launch);
await mkdir(output,{recursive:true});
const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
const errors = [];
page.on('pageerror',error=>errors.push(error.message));
const canvas = page.locator('canvas');
const room = page.locator('.chameleon-room');
const button = name => page.getByRole('button',{name,exact:true});
const heading = name => page.getByRole('heading',{name,exact:true});
const sheet = page.locator('.lab-sheet');
async function shot(name, target=page) {
  await target.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await target.screenshot({path:output+'/'+name+'.png'});
}
async function mode(name) {
  await page.waitForFunction(mode=>document.querySelector('.chameleon-room')?.dataset.controlMode===mode,name);
}
async function guide(name) {
  await page.getByText('Guided visit',{exact:true}).click();
  await button(name).click();
}
async function hold(key, action) {
  await page.keyboard.down(key);
  try { await action(); } finally { await page.keyboard.up(key); }
}
async function centerClick() {
  await page.mouse.click(720,450);
}

try {
  await page.addInitScript(()=>{
    window.nexusSpeech=[];
    for(const method of ['speak','pause','resume','cancel']){
      window.speechSynthesis[method]=()=>window.nexusSpeech.push(method);
    }
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await heading('CHAMELEON LAB 2046').waitFor();
  await page.waitForFunction(()=>document.querySelector('canvas')?.getBoundingClientRect().width===innerWidth);
  await shot('01-first-person');
  assert.equal((await canvas.boundingBox()).height,900);
  assert.equal(await sheet.count(),0);
  await centerClick();
  await mode('exploration');
  assert.equal(await page.evaluate(()=>document.pointerLockElement?.tagName),'CANVAS');
  const beforeLook = await canvas.screenshot();
  // Pointer lock uses motion deltas even if no mouse button is held.
  await page.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:110,movementY:-32,bubbles:true})));
  assert.notDeepEqual(await canvas.screenshot(),beforeLook);
  await shot('02-overview');
  await page.keyboard.press('Escape'); await mode('paused');
  await button('Reset view').click();
  await shot('03-architectural-lighting');

  // Manual movement is checked from the spawn pose, then the guide supplies a repeatable approach.
  await centerClick(); await mode('exploration');
  await page.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:184,movementY:0,bubbles:true})));
  const beforeWalk=await canvas.screenshot();
  await hold('z',()=>page.waitForTimeout(1800));
  assert.notDeepEqual(await canvas.screenshot(),beforeWalk);
  await shot('06-approaching-gravel');
  await page.keyboard.press('Escape'); await mode('paused');
  await guide('Gravel Engineering Lab');
  await heading('GRVL AF').waitFor();
  await page.keyboard.press('Escape'); await mode('paused');
  const gravelNear=page.getByRole('region',{name:'GRVL AF nearby exhibit'});
  await gravelNear.waitFor();
  await centerClick(); await mode('exploration');
  assert.equal(await room.getAttribute('data-control-mode'),'exploration');
  await hold('w',()=>page.getByText('Press E to interact',{exact:true}).waitFor({timeout:25000}));
  await shot('07-gravel-tablet');
  const anchor = () => page.locator(".lab-spatial-layer").evaluate(element=>["--anchor-x","--anchor-y"].map(key=>parseFloat(element.style.getPropertyValue(key))));
  const beforeInteraction = await anchor();
  await page.keyboard.press('e'); await mode('tablet');
  assert.equal(await page.evaluate(()=>document.pointerLockElement),null);
  await heading('GRVL AF').waitFor();
  assert.ok((await anchor()).every((value,i)=>Math.abs(value-beforeInteraction[i])<1));
  await shot('04-bicycle-close-up');
  await shot('10-beginner');
  await page.getByLabel('Experience').selectOption('Intermediate');
  await page.getByText(/Explore the aluminium frame/).waitFor();
  await shot('11-intermediate');
  await page.getByLabel('Experience').selectOption('Expert');
  await page.getByText(/Inspect the 6061 frame/).waitFor();
  await shot('12-expert');
  await button('Listen to description').click();
  await button('Pause narration').click();
  await button('Resume narration').click();
  await button('Stop narration').click();
  const speech=await page.evaluate(()=>window.nexusSpeech);
  assert.ok(speech.includes('speak') && speech.includes('pause') && speech.includes('resume') && speech.at(-1)==='cancel');
  await button('Components').click();
  await button('Drivetrain').click();
  await heading('Drivetrain').waitFor();
  await shot('13-bicycle-highlight');
  await button('Fit guide').click();
  await page.getByLabel('Height (cm)',{exact:true}).fill('173');
  await page.getByText('Chart match: S or M.',{exact:false}).waitFor();
  await button('Care & repair').click();
  await button('Separate model components').click();
  await button('Reassemble model').click();
  await button('Continue exploring').click(); await mode('exploration');
  await hold('ArrowDown',()=>gravelNear.waitFor({state:'hidden',timeout:20000}));
  await shot('17-tablet-disappears');
  await page.keyboard.press('Escape'); await mode('paused');

  await guide('Textile Innovation Lab');
  await heading('RS 100').waitFor();
  await shot('05-socks-close-up');
  await button('Components').click();
  await button('Heel').click();
  await heading('Heel').waitFor();
  await shot('14-textile-highlight');
  await button('Fit guide').click();
  await page.getByLabel('EU shoe size').fill('40');
  await page.getByText('Chart match: 39/42.',{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await mode('paused');
  const sockNear=page.getByRole('region',{name:'RS 100 nearby exhibit'});
  await sockNear.waitFor();
  await button('Dismiss nearby exhibit').click();
  await sockNear.waitFor({state:'hidden'});
  await shot('08-approaching-textile');
  await button('Reset view').click();
  await page.waitForTimeout(500);
  await guide('Textile Innovation Lab');
  await heading('RS 100').waitFor();
  await page.keyboard.press('Escape');
  await sockNear.waitFor({timeout:18000});
  await shot('09-textile-tablet');

  await guide('Chameleon Core');
  await page.getByLabel('Priority').selectOption('Sustainability');
  await shot('16-chameleon');
  await guide('Terrain simulator');
  await button('Forest trails').click();
  await page.getByText(/Traction varies|Slow down before roots/).waitFor();
  await shot('15-terrain');
  await guide('Sports Evolution');
  await button('2022').click();
  await heading('Gravel gains a world championship').waitFor();
  await guide('Circular Sports Lab');
  await button('Second Life').click();
  await heading('Second Life').waitFor();
  await page.getByText('Accessibility',{exact:true}).click();
  await page.getByLabel('2D exhibit').check();
  await page.getByLabel('High contrast').check();
  await page.getByLabel('Text size').selectOption('1.3');
  await page.reload();
  await mode('accessible');
  assert.equal(await canvas.count(),0);
  assert.equal(await page.locator('html').evaluate(element=>element.style.fontSize),'130%');
  await button('Textile Innovation Lab').focus();
  await page.keyboard.press('Enter');
  await heading('RS 100').waitFor();
  await shot('18-accessibility');

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  mobile.on('pageerror',error=>errors.push(error.message));
  await mobile.goto(url,{waitUntil:'domcontentloaded'});
  await mobile.waitForFunction(()=>document.querySelector('canvas')?.getBoundingClientRect().width===innerWidth);
  await mobile.getByRole('button',{name:'Move forward',exact:true}).waitFor();
  await shot('19-mobile',mobile);
  const fallback=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await fallback.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args) {
      return kind.startsWith('webgl') ? null : original.call(this,kind,...args);
    };
  });
  await fallback.goto(url,{waitUntil:'domcontentloaded'});
  await fallback.getByText('3D unavailable · Accessible exhibit guide',{exact:true}).waitFor();
  await fallback.getByRole('button',{name:'Gravel Engineering Lab',exact:true}).tap();
  await fallback.getByRole('heading',{name:'GRVL AF',exact:true}).waitFor();
  assert.equal(await fallback.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(errors,[]);
  console.log('Browser checks passed for desktop pointer lock and proximity, accessible navigation, and mobile.');
} finally {
  await browser.close();
}
