import { createServer } from 'node:http';
import { createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import WebSocket, { WebSocketServer } from 'ws';

const hash=(s:string)=>createHash('sha256').update(s).digest();
const server=createServer((_req,res)=>{
  res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify({status:'ok',transport:'qwen-websocket',limitSeconds:240}));
});
const wss=new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:false});
server.on('upgrade',(req,socket,head)=>{
  const origin=req.headers.origin;
  if(!origin||origin!=='https://'+req.headers.host||!req.url?.split('?')[0].endsWith('/qwen-ws')){
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
  }
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
});
wss.on('connection',client=>{
  let upstream:WebSocket|undefined,closed=false,authenticated=false,ready=false;
  let phase='auth',audioBytes=0,started=Date.now(),windowAt=Date.now(),windowFrames=0;
  const providerSend=(event:object)=>{if(upstream?.readyState===WebSocket.OPEN)upstream.send(JSON.stringify({event_id:'event_'+randomUUID(),...event}));};
  const safeField=(v:unknown)=>((typeof v==='string'||typeof v==='number')&&/^[a-zA-Z0-9_.-]{1,80}$/.test(String(v)))?String(v):'unknown';
  const send=(type:string,extra:object={})=>{
    if(client.readyState===WebSocket.OPEN&&client.bufferedAmount<1024*1024)client.send(JSON.stringify({type,...extra}));
  };
  const finish=(code=1000,reason='Call ended')=>{
    if(closed)return;closed=true;clearTimeout(authTimer);clearTimeout(lifeTimer);clearTimeout(setupTimer);
    if(upstream){try{upstream.close();}catch{upstream.terminate();}}
    try{client.close(code,reason);}catch{client.terminate();}
    console.info('[qwen-ws] closed',phase,Date.now()-started,'ms');
  };
  const fail=(code:string)=>{send('relay.error',{code});finish(1011,'Relay failure');};
  const authTimer=setTimeout(()=>finish(1008,'Authentication timeout'),10000);
  const lifeTimer=setTimeout(()=>{send('relay.limit');finish(1000,'Call time limit');},240000);
  let setupTimer:ReturnType<typeof setTimeout>|undefined;
  client.on('close',()=>finish());
  client.on('error',()=>finish(1011,'Client socket error'));
  client.on('message',(raw,isBinary)=>{
    if(closed)return;
    if(isBinary){finish(1003,'Text frames required');return;}
    let e:any;try{e=JSON.parse(raw.toString());}catch{finish(1007,'Invalid JSON');return;}
    if(!authenticated){
      const secret=process.env.TARDIS_ACCESS_TOKEN?.trim();
      if(e?.type!=='relay.auth'||!secret||secret.length<32||typeof e.secret!=='string'||e.secret.length>1024||!timingSafeEqual(hash(secret),hash(e.secret))){
        send('relay.error',{code:'ACCESS_DENIED'});finish(1008,'Access denied');return;
      }
      if(typeof e.instructions!=='string'||e.instructions.length>40000){finish(1008,'Invalid role instructions');return;}
      authenticated=true;clearTimeout(authTimer);phase='upstream';
      const key=process.env.DASHSCOPE_API_KEY?.trim(),workspace=process.env.DASHSCOPE_WORKSPACE_ID?.trim();
      if(!key||!workspace||!/^[a-z0-9-]{1,80}$/i.test(workspace)){fail('QWEN_CONFIG');return;}
      const model=process.env.QWEN_REALTIME_MODEL?.trim()||'qwen3.8-omni-flash-realtime';
      const voice=['Ryan','Mione','Tina'].includes(e.voice)?e.voice:'Tina';
      const instructions=e.instructions+'\nThe user has answered your call. When you hear their first words, greet them naturally in character and respond to what they say.';
      upstream=new WebSocket('wss://'+workspace+'.cn-beijing.maas.aliyuncs.com/api-ws/v1/realtime?model='+encodeURIComponent(model),{headers:{Authorization:'Bearer '+key},handshakeTimeout:15000,maxPayload:1024*1024,perMessageDeflate:false});
      setupTimer=setTimeout(()=>fail('QWEN_SETUP_TIMEOUT'),25000);
      upstream.on('open',()=>{phase='session-created';send('relay.progress',{stage:'UPSTREAM_OPEN'});});
      upstream.on('unexpected-response',(_req,res)=>{res.resume();fail('QWEN_HTTP_'+res.statusCode);});
      upstream.on('error',()=>fail('QWEN_SOCKET_ERROR'));
      upstream.on('close',()=>{if(!closed)fail('QWEN_SOCKET_CLOSED');});
      upstream.on('message',(msg)=>{
        if(closed)return;
        let data:any;try{data=JSON.parse(msg.toString());}catch{return;}
        if(data.type==='session.created'){
          phase='session-update';
          providerSend({type:'session.update',session:{modalities:['text','audio'],instructions,voice,input_audio_format:'pcm',output_audio_format:'pcm',turn_detection:{type:'server_vad'},input_audio_transcription:{model:'qwen3-asr-flash-realtime'}}});
        }else if(data.type==='session.updated'&&!ready){
          ready=true;phase='ready';clearTimeout(setupTimer);send('relay.ready');
          // VAD generates a response only after a real user utterance; no empty-turn response.create.
          console.info('[qwen-ws] session ready; awaiting user speech');
        }else if(data.type==='error'){
          const code=safeField(data.error?.code??data.code),type=safeField(data.error?.type??data.error_type),param=safeField(data.error?.param);
          console.warn('[qwen-ws] provider error',phase,'code',code,'type',type,'param',param);
          fail('QWEN_'+phase.toUpperCase().replace(/-/g,'_')+'_'+code+'_'+type+(param==='unknown'?'':'_'+param));
        }else if(ready&&data.type==='response.audio.delta'&&typeof data.delta==='string'){
          if(client.bufferedAmount>1024*1024){fail('CLIENT_BACKPRESSURE');return;}
          send(data.type,{delta:data.delta,response_id:data.response_id});
        }else if(ready&&['response.audio_transcript.done','conversation.item.input_audio_transcription.completed','input_audio_buffer.speech_started','response.created','response.done'].includes(data.type)){
          if(data.type==='input_audio_buffer.speech_started'||data.type==='response.created'||data.type==='response.done')console.info('[qwen-ws] event',data.type);
          send(data.type,{transcript:typeof data.transcript==='string'?data.transcript.slice(0,16000):undefined,response_id:data.response_id||data.response?.id});
        }
      });
      return;
    }
    if(!ready||upstream?.readyState!==WebSocket.OPEN)return;
    if(e?.type!=='input_audio_buffer.append'||typeof e.audio!=='string'||e.audio.length>22000||!/^[A-Za-z0-9+/]+={0,2}$/.test(e.audio)){finish(1008,'Unsupported event');return;}
    const now=Date.now();if(now-windowAt>=1000){windowFrames=0;windowAt=now;}if(++windowFrames>40){fail('AUDIO_RATE_LIMIT');return;}
    const bytes=Buffer.from(e.audio,'base64');if(bytes.length%2||bytes.length>16384){finish(1008,'Invalid PCM');return;}
    if(audioBytes===0)console.info('[qwen-ws] first audio frame received');
    audioBytes+=bytes.length;
    if(audioBytes>8*1024*1024||upstream.bufferedAmount>1024*1024){fail('AUDIO_LIMIT');return;}
    providerSend({type:'input_audio_buffer.append',audio:e.audio});
  });
});
export default server;
