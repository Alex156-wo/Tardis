import {test} from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import server from '../api/qwen-ws.ts';

test('relay rejects cross-origin and bad secret without contacting the provider',async()=>{
  process.env.TARDIS_ACCESS_TOKEN='test-only-secret-0123456789abcdef';
  delete process.env.DASHSCOPE_API_KEY;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const host='127.0.0.1:'+server.address().port;
  const url='ws://'+host+'/api/qwen-ws';
  try{
    const cross=new WebSocket(url,{origin:'https://other.example'});
    await new Promise((resolve,reject)=>{cross.on('error',e=>{try{assert.match(e.message,/403/);resolve();}catch(err){reject(err);}});cross.on('open',()=>{cross.close();reject(Error('cross origin accepted'));});});
    for(const [secret,expected] of [['wrong','ACCESS_DENIED'],[process.env.TARDIS_ACCESS_TOKEN,'QWEN_CONFIG']]){
      const ws=new WebSocket(url,{origin:'https://'+host});
      const result=await new Promise((resolve,reject)=>{ws.on('open',()=>ws.send(JSON.stringify({type:'relay.auth',secret,instructions:'test',voice:'Ryan'})));ws.on('message',raw=>resolve(JSON.parse(raw.toString())));ws.on('error',reject);});
      assert.equal(result.code,expected);await new Promise(resolve=>{if(ws.readyState===WebSocket.CLOSED)resolve();else ws.once('close',resolve);});
    }
  }finally{await new Promise(resolve=>server.close(resolve));}
});
