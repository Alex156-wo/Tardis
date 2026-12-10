import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3000';
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await engine.launch({headless:true});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<768});
  await page.goto(base+'/tests/particle-harness.html');
  const c=page.locator('.particle-canvas');await c.waitFor({state:'visible'});
  await page.bringToFront();
  const snapshot=()=>c.evaluate(el=>el.toDataURL());
  const first=await snapshot();let changed=false;
  for(let n=0;n<24&&!changed;n++){await page.waitForTimeout(250);changed=(await snapshot())!==first;}
  assert.ok(changed,name+' '+width+' idle canvas moves');
  const expected=Math.round(Math.max(150,Math.min(width<768?280:680,Math.round(width*850/2200)))*(width<768?1.25:1.4));
  assert.equal(Number(await c.getAttribute('data-star-count')),expected,'increased star density');
  const bounds=await c.boundingBox();assert.ok(bounds&&Math.abs(bounds.x)<1&&Math.abs(bounds.y)<1&&Math.abs(bounds.width-width)<2&&Math.abs(bounds.height-850)<3,'canvas must cover viewport');
  const coverage=await c.evaluate(el=>{const ctx=el.getContext('2d'),w=el.width,h=el.height,px=ctx.getImageData(0,0,w,h).data;const counts=[0,0,0,0];for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){if(px[(y*w+x)*4+3]>12)counts[(y>=h/2?2:0)+(x>=w/2?1:0)]++;}return counts;});
  assert.ok(coverage.every(n=>n>10),'stars must be visible in all quadrants');
  const waitDisplacement=async()=>{for(let n=0;n<25;n++){if(Number(await c.getAttribute('data-pointer-displacement'))>1)return;await page.waitForTimeout(80);}throw Error('pointer failed to displace stars');};
  if(width<768){await page.touchscreen.tap(width*.73,500);}else{await page.mouse.move(width*.73,500);}
  await waitDisplacement();
  assert.equal(await c.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  const waitLevel=async(predicate)=>{let n=0;for(;n<40;n++){const v=Number(await c.getAttribute('data-audio-level'));if(predicate(v))return;await page.waitForTimeout(100);}throw Error('audio envelope did not reach expected level');};
  await page.getByRole('button',{name:'Connect',exact:true}).click();
  await page.getByRole('button',{name:'Microphone',exact:true}).click();await waitLevel(v=>v>.65);
  await page.getByRole('button',{name:'Silence',exact:true}).click();await waitLevel(v=>v<.08);
  await page.getByRole('button',{name:'Remote',exact:true}).click();await waitLevel(v=>v>.65);
  await page.getByRole('button',{name:'Silence',exact:true}).click();await waitLevel(v=>v<.08);
  console.log(name+' '+width+' full viewport, all quadrants, pointer interaction, idle motion and both simulated audio inputs passed');await page.close();
 }}finally{await browser.close();}
}