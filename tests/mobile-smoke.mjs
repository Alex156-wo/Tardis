import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const base='http://127.0.0.1:3000';
for(let n=0;n<60;n++){try{if((await fetch(base)).ok)break;}catch{}if(n===59)throw Error('Vite not ready');await new Promise(r=>setTimeout(r,500));}
await mkdir('test-results/mobile',{recursive:true});
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await engine.launch({headless:true});
 try{
  for(const width of [320,375,390,430]){
   const context=await browser.newContext({viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.locator('.mobile-world-heading h1').waitFor({state:'visible'});
   await page.evaluate(()=>document.fonts.ready);
   const dock=page.locator('.mobile-bottom-dock');
   const buttons=dock.locator('button');assert.equal(await buttons.count(),5);
   const bb=await dock.boundingBox();assert.ok(bb&&bb.x>=-1&&bb.x+bb.width<=width+1,'dock overflow');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'page overflow');
   await page.screenshot({path:'test-results/mobile/'+name+'-'+width+'-home.png'});
   await dock.getByRole('button',{name:'Gift locker'}).click();
   const dialog=page.getByRole('dialog',{name:'礼物与库存'});
   await dialog.waitFor({state:'visible'});
   const box=await dialog.locator('.gift-modal-card').boundingBox();assert.ok(box&&box.x>=-1&&box.x+box.width<=width+1,'gift sheet overflow');
   await dialog.locator('article').filter({hasText:'Black tea'}).getByRole('button').click();
   assert.match(await dialog.locator('article').filter({hasText:'Black tea'}).innerText(),/× 0/);
   await page.screenshot({path:'test-results/mobile/'+name+'-'+width+'-gifts.png'});
   await dialog.getByRole('button',{name:'关闭',exact:true}).click();
   await dock.getByRole('button',{name:'设置'}).click();
   await page.getByRole('combobox',{name:'Mobile voice engine'}).waitFor({state:'visible'});
   assert.equal(errors.length,0,errors.join('\n'));
   await context.close();
   console.log(name+' '+width+'px: home, dock, gift send and settings passed');
  }
 }finally{await browser.close();}
}
