import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3000';
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await engine.launch({headless:true});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:850}});
  await page.goto(base+'/tests/particle-harness.html');
  const c=page.locator('.particle-canvas');await c.waitFor({state:'visible'});
  await page.bringToFront();
  const snapshot=()=>c.evaluate(el=>el.toDataURL());
  const first=await snapshot();let changed=false;
  for(let n=0;n<24&&!changed;n++){await page.waitForTimeout(250);changed=(await snapshot())!==first;}
  assert.ok(changed,name+' '+width+' idle canvas moves');
  const waitLevel=async(predicate)=>{let n=0;for(;n<40;n++){const v=Number(await c.getAttribute('data-audio-level'));if(predicate(v))return;await page.waitForTimeout(100);}throw Error('audio envelope did not reach expected level');};
  await page.getByRole('button',{name:'Connect',exact:true}).click();
  await page.getByRole('button',{name:'Microphone',exact:true}).click();await waitLevel(v=>v>.65);
  await page.getByRole('button',{name:'Silence',exact:true}).click();await waitLevel(v=>v<.08);
  await page.getByRole('button',{name:'Remote',exact:true}).click();await waitLevel(v=>v>.65);
  await page.getByRole('button',{name:'Silence',exact:true}).click();await waitLevel(v=>v<.08);
  console.log(name+' '+width+' idle motion and both simulated audio inputs passed');await page.close();
 }}finally{await browser.close();}
}