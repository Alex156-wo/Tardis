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
   const context=await browser.newContext({viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.locator('.mobile-world-heading h1').waitFor({state:'visible'});
   await page.evaluate(()=>document.fonts.ready);
   const dock=page.locator('.mobile-bottom-dock');
   const buttons=dock.locator('button');assert.equal(await buttons.count(),5);
   const bb=await dock.boundingBox();assert.ok(bb&&bb.x>=-1&&bb.x+bb.width<=width+1,'dock overflow');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'page overflow');
   const rotor=page.locator('.tardis-rotor');
   const pilot=rotor.locator('.pilot-hologram');
   const sprite=pilot.locator('canvas.pixel-art');
   const particles=page.locator('canvas.cosmic-starfield');
   const rb=await rotor.boundingBox(),pb=await pilot.boundingBox(),sb=await sprite.boundingBox(),cb=await particles.boundingBox();
   assert.ok(rb&&pb&&sb&&cb,'missing canvas bounds');
   assert.ok(Math.abs((pb.x+pb.width/2)-(rb.x+rb.width/2))<3&&Math.abs((pb.y+pb.height/2)-(rb.y+rb.height/2))<3,'pilot not centered');
   assert.ok(sb.width>=50&&sb.width<=100&&sb.x>=rb.x&&sb.x+sb.width<=rb.x+rb.width,'pixel sprite oversized or outside rotor');
   const vp=await page.evaluate(()=>({w:innerWidth,h:innerHeight}));assert.ok(Math.abs(cb.x)<2&&Math.abs(cb.y)<2&&Math.abs(cb.width-vp.w)<2&&Math.abs(cb.height-vp.h)<3,'starfield not full viewport');
   assert.equal(await particles.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
   const snapshot=()=>particles.evaluate(c=>c.toDataURL());
   const first=await snapshot();await page.bringToFront();let changed=false;for(let n=0;n<24&&!changed;n++){await page.waitForTimeout(250);changed=(await snapshot())!==first;}assert.ok(changed,'particle canvas not animating');
   await page.screenshot({path:'test-results/mobile/'+name+'-'+width+'-home.png'});
   const ghost=page.locator('.ghost-tardis-anchor');
   await ghost.waitFor({state:'visible',timeout:15000});
   await page.waitForFunction(()=>{const el=document.querySelector('.ghost-tardis-float');return el&&Number(getComputedStyle(el).opacity)>.6;},{},{timeout:10000});
   const visibleGhost=async()=>{const gb=await ghost.boundingBox(),vp=await page.evaluate(()=>({w:innerWidth,h:innerHeight}));assert.ok(gb&&gb.x>=0&&gb.x+gb.width<=vp.w+1&&gb.y>=38&&gb.y+gb.height<vp.h-75,'ghost outside visible viewport');return gb;};
   const gb=await visibleGhost();
   const stage=await page.locator('.ghost-tardis-stage').boundingBox();const hero=await rotor.boundingBox();assert.ok(stage&&hero&&gb.y>=stage.y-1&&gb.y+gb.height<=hero.y+hero.height+9,'ghost outside title + rotor zone');
   await page.screenshot({path:'test-results/mobile/'+name+'-'+width+'-ghost.png'});
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   await page.waitForFunction(()=>{const stage=document.querySelector('.ghost-tardis-stage');if(!stage)return true;const r=stage.getBoundingClientRect();const rotor=document.querySelector('.tardis-rotor')?.getBoundingClientRect();const status=document.querySelector('.mobile-status-bar')?.getBoundingClientRect();return getComputedStyle(stage).visibility==='hidden'||(r.height>=139&&!!rotor&&r.bottom<=rotor.bottom+10&&r.top>=(status?.bottom||0)-1);},{},{timeout:5000});
   if(await ghost.isVisible())await visibleGhost();
   await page.evaluate(()=>window.scrollTo(0,0));
   // Open the identity dialog after scrolling down, not just at the top of the page.
   await dock.getByRole('button',{name:'设置'}).click();
   await page.getByRole('button',{name:'Set personal access secret',exact:true}).scrollIntoViewIfNeeded();
   await page.getByRole('button',{name:'Set personal access secret',exact:true}).click();
   const identity=page.getByRole('dialog',{name:'IDENTITY MATRIX'});
   await identity.waitFor({state:'visible'});
   const ib=await identity.locator('.identity-modal-card').boundingBox();
   assert.ok(ib&&ib.y>=-1&&ib.y+ib.height<= (await page.evaluate(()=>window.innerHeight))+1,'identity editor outside viewport');
   assert.ok(Math.abs(ib.y+ib.height/2-(await page.evaluate(()=>window.innerHeight))/2)<12,'identity editor not viewport centered');
   await identity.getByRole('button',{name:'CONFIRM IDENTITY'}).waitFor({state:'visible'});
   await page.screenshot({path:'test-results/mobile/'+name+'-'+width+'-identity.png'});
   await identity.getByRole('button',{name:'Close identity editor'}).click();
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
   // Both mini games must work without credentials, paid requests or a microphone.
   await page.getByRole('button',{name:'Start Mini Game',exact:true}).click();
   let games=page.getByRole('dialog',{name:'Mini games'});
   await games.getByRole('button',{name:'Play solo / 单人游戏'}).click();
   const fish=page.getByRole('dialog',{name:'Fish game'});
   await fish.waitFor({state:'visible'});
   const canvas=fish.locator('canvas'),fb=await canvas.boundingBox();
   assert.ok(fb&&fb.x>=0&&fb.x+fb.width<=width+1,'fish canvas overflow');
   await fish.getByRole('button',{name:'START SWIMMING'}).click();
   await canvas.dispatchEvent('pointermove',{pointerType:'touch',clientX:fb.x+fb.width/3,clientY:fb.y+fb.height/3});
   await fish.getByRole('button',{name:/^(Exit \/ 退出|EXIT)$/i}).click();
   await fish.waitFor({state:'hidden'});
   await page.getByRole('button',{name:'Start Mini Game',exact:true}).click();
   games=page.getByRole('dialog',{name:'Mini games'});
   await games.getByRole('button',{name:/Snake \/ 贪吃蛇/}).click();
   await games.getByRole('button',{name:'Play solo / 单人游戏'}).click();
   const snake=page.getByRole('dialog',{name:'Snake game'});
   await snake.waitFor({state:'visible'});
   const board=snake.locator('svg'),sb2=await board.boundingBox();
   assert.ok(sb2&&sb2.x>=0&&sb2.x+sb2.width<=width+1,'snake board overflow');
   await snake.getByRole('button',{name:'Start / 开始',exact:true}).click();
   await snake.getByRole('button',{name:'Down',exact:true}).click();
   await page.waitForTimeout(200);
   await snake.getByRole('button',{name:'Exit / 退出',exact:true}).click();
   await snake.waitFor({state:'hidden'});
   assert.equal(errors.length,0,errors.join('\n'));
   await context.close();
   console.log(name+' '+width+'px: home, dock, gift send and settings passed');
  }
 }finally{await browser.close();}
}
