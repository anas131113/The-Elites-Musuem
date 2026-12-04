import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const browser=await chromium.launch({channel:process.env.NEXUS_BROWSER_CHANNEL || undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
await mkdir('test-results/final',{recursive:true});
const baseline=process.env.NEXUS_BASELINE_URL;
const current=process.env.NEXUS_TEST_URL ?? 'http://127.0.0.1:4173/';
const cases=[...(baseline?[['before',baseline,'standard']]:[]),['after',current,'standard'],['automatic',current,'auto']];
try{
  for(const [name,url,quality] of cases){
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const faults=[];
    page.on('pageerror',e=>faults.push(e.message));
    page.on('response',response=>{if(response.status()>=400 && response.url().startsWith(url))faults.push(response.status()+' '+response.url());});
    await page.addInitScript(value=>{
      localStorage.setItem('nexus-accessibility',JSON.stringify({quality:value}));
      const batch=new Map();
      let frame;
      const raf=requestAnimationFrame;
      window.requestAnimationFrame=function(callback){return raf.call(window,time=>{frame=time;try{callback(time);}finally{frame=undefined;}});};
      for(const [method,countIndex,instance] of [['drawElements',1,0],['drawArrays',2,0],['drawElementsInstanced',1,4],['drawArraysInstanced',2,3]]){
        const draw=WebGL2RenderingContext.prototype[method];
        WebGL2RenderingContext.prototype[method]=function(...args){
          if(frame!==undefined){
            const totals=batch.get(frame)??{draws:0,triangles:0};
            totals.draws++;
            if(args[0]===this.TRIANGLES)totals.triangles+=args[countIndex]*(instance?args[instance]:1)/3;
            batch.set(frame,totals);
          }
          return draw.apply(this,args);
        };
      }
      window.renderAudit=batch;
    },quality);
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.locator('canvas').waitFor();
    await page.waitForFunction(()=>window.renderAudit.size>=3,{},{timeout:40000});
    await page.evaluate(()=>window.renderAudit.clear());
    await page.waitForFunction(()=>window.renderAudit.size>=5,{},{timeout:40000});
    const sample=await page.evaluate(()=>{
      const frames=[...window.renderAudit].slice(0,5);
      const median=key=>frames.map(([,v])=>v[key]).sort((a,b)=>a-b)[2];
      const canvas=document.querySelector('canvas');
      return {draws:median('draws'),triangles:median('triangles'),frameIntervalMs:Math.round((frames.at(-1)[0]-frames[0][0])/4),buffer:[canvas.width,canvas.height]};
    });
    await page.screenshot({path:'test-results/final/'+name+'.png'});
    console.log(JSON.stringify({name,...sample,faults}));
    if(faults.length)throw new Error('Room resources or browser execution failed');
    await page.close();
  }
}finally{await browser.close();}
