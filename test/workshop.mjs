import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const output='test-results/workshop';
const build=process.env.NEXUS_TEST_URL ?? 'http://127.0.0.1:5173/';
const launch={args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']};
if(process.env.NEXUS_BROWSER_CHANNEL)launch.channel=process.env.NEXUS_BROWSER_CHANNEL;
const browser=await chromium.launch(launch);
await mkdir(output,{recursive:true});
const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const button=name=>page.getByRole('button',{name,exact:true});
const sheet=page.locator('.lab-sheet');
async function guide(name){
  await page.getByText('Guided visit',{exact:true}).click();
  await button(name).click();
}
async function shot(name){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.screenshot({path:output+'/'+name+'.png'});
}
async function goTo(name){
  await guide('Circular Sports Lab');
  await button(name).click();
}
try{
  await page.addInitScript(()=>{
    localStorage.setItem('nexus-accessibility',JSON.stringify({motion:true,quality:'low'}));
    window.narration=[];
    speechSynthesis.speak=utterance=>window.narration.push(utterance.text);
  });
  await page.goto(build,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('canvas')?.width>=1280);
  await goTo('Maintain');
  await page.keyboard.press('Escape');
  const preview=page.getByRole('region',{name:'Maintenance nearby station'});
  await preview.waitFor();
  await shot('05-proximity');
  await page.mouse.click(640,400);
  await page.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS');
  const anchor=()=>page.locator('.lab-spatial-layer').evaluate(e=>e.style.getPropertyValue('--anchor-x'));
  const before=await anchor();
  await page.keyboard.press('e');
  await sheet.getByRole('heading',{name:'Maintenance',exact:true}).waitFor();
  assert.equal(await anchor(),before);
  await page.getByLabel('Experience').selectOption('Expert');
  await sheet.getByText(/Inspect chain wear/).waitFor();
  await button('Dry the chain').click();
  await sheet.getByRole('status').getByText(/Dry the chain/).waitFor();
  await button('Listen to description').click();
  assert.match((await page.evaluate(()=>window.narration))[0],/Inspect chain wear/);
  await page.getByLabel('Equipment').selectOption('textile');
  await sheet.getByText(/Abrasion and repeated washing/).waitFor();
  assert.equal(await button('Dry the chain').count(),0);
  await shot('06-textile-guidance');
  await page.getByLabel('Equipment').selectOption('gravel');

  for(const [station,title,file] of [
    ['Maintain','Maintenance','01-maintenance'],
    ['Repair','Repair workshop','02-repair'],
    ['Second Life','Second Life','03-second-life'],
    ['Recycle','Material recovery','04-recovery'],
  ]){
    await goTo(station);
    await sheet.getByRole('heading',{name:title,exact:true}).waitFor();
    if(station==='Second Life') await button('Service worn components').click();
    if(station==='Repair') await button('Brake rotor').click();
    await page.keyboard.press('Escape');
    await page.getByRole('region',{name:title+' nearby station'}).waitFor();
    await button('Dismiss nearby exhibit').click();
    await shot(file);
  }
  await guide('Sports Evolution');
  await button('2022').click();
  await sheet.getByRole('heading',{name:'Gravel gains a world championship'}).waitFor();
  await button('2046').click();
  await sheet.getByText('Imagined future',{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await shot('07-evolution-wall');

  await page.getByText('Accessibility',{exact:true}).click();
  await page.getByLabel('2D exhibit').check();
  await page.getByRole('region',{name:'Accessible exhibit directory'}).getByRole('button',{name:'Circular Sports Lab'}).click();
  await button('Recycle').click();
  await sheet.getByRole('heading',{name:'Material recovery'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Workshop browser checks passed. Seven screenshots captured.');
}finally{await browser.close();}
