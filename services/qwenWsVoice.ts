import {decode,encode} from './audioUtils';

type Options={
  secret:string; stream:MediaStream; instructions:string; voice:string;
  inputCtx:AudioContext; outputCtx:AudioContext; source:MediaStreamAudioSourceNode;
  outputAnalyser:AnalyserNode; muted:()=>boolean;
  onReady:()=>void; onTranscript:(role:'user'|'model',text:string)=>void; onError:(message:string)=>void;
};
export function createQwenWsVoice(o:Options){
  let socket:WebSocket|undefined,closed=false,ready=false;
  let processor:ScriptProcessorNode|undefined,silent:GainNode|undefined;
  let timeout:ReturnType<typeof setTimeout>|undefined;
  let stage='WS_CONNECT',nextStart=0,skipResponse:string|undefined,currentResponse:string|undefined;
  const sources=new Set<AudioBufferSourceNode>();
  const stopPlayback=()=>{
    for(const s of sources){try{s.stop();s.disconnect();}catch{}}
    sources.clear();nextStart=0;
  };
  const close=()=>{
    if(closed)return;closed=true;ready=false;clearTimeout(timeout);
    if(processor){processor.onaudioprocess=null;try{o.source.disconnect(processor);}catch{}try{processor.disconnect();}catch{}}
    try{silent?.disconnect();}catch{}
    stopPlayback();
    if(socket){try{socket.close(1000,'Call ended');}catch{}}
    o.stream.getTracks().forEach(t=>t.stop());
  };
  const fail=(message:string)=>{if(closed)return;close();o.onError(message);};
  const send=(e:object)=>{
    if(closed||socket?.readyState!==WebSocket.OPEN)return false;
    if(socket.bufferedAmount>512*1024){fail('WS_BACKPRESSURE: network too slow.');return false;}
    try{socket.send(JSON.stringify(e));return true;}catch{fail('WS_SEND: network transmission failed.');return false;}
  };
  const activate=()=>{
    if(ready||closed)return;ready=true;stage='WS_READY';clearTimeout(timeout);
    processor=o.inputCtx.createScriptProcessor(2048,1,1);
    silent=o.inputCtx.createGain();silent.gain.value=0;
    o.source.connect(processor);processor.connect(silent);silent.connect(o.inputCtx.destination);
    processor.onaudioprocess=e=>{
      if(!ready||closed)return;
      const data=e.inputBuffer.getChannelData(0),ratio=e.inputBuffer.sampleRate/16000;
      const count=Math.floor(data.length/ratio),bytes=new Uint8Array(count*2),view=new DataView(bytes.buffer);
      for(let i=0;i<count;i++){
        const start=Math.floor(i*ratio),end=Math.min(data.length,Math.max(start+1,Math.floor((i+1)*ratio)));
        let sum=0;for(let j=start;j<end;j++)sum+=data[j];
        const v=o.muted()?0:Math.max(-1,Math.min(1,sum/(end-start)));
        view.setInt16(i*2,v<0?v*32768:v*32767,true);
      }
      if(count>0)send({type:'input_audio_buffer.append',audio:encode(bytes)});
    };
    o.onReady();
  };
  const play=(data:string)=>{
    if(!ready||closed||!data)return;
    const bytes=decode(data);if(bytes.length%2||bytes.length>1024*1024)return;
    const count=bytes.length/2;if(!count)return;
    const buf=o.outputCtx.createBuffer(1,count,24000),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),channel=buf.getChannelData(0);
    for(let i=0;i<count;i++)channel[i]=view.getInt16(i*2,true)/32768;
    const node=o.outputCtx.createBufferSource();node.buffer=buf;node.connect(o.outputAnalyser);
    const now=o.outputCtx.currentTime;
    if(nextStart<now)nextStart=now+.06;
    if(nextStart-now>20){fail('WS_AUDIO_QUEUE: playback stalled.');return;}
    sources.add(node);node.onended=()=>{sources.delete(node);try{node.disconnect();}catch{}};
    node.start(nextStart);nextStart+=buf.duration;
  };
  const start=async()=>{
    try{
      const url=new URL('/api/qwen-ws',window.location.href);url.protocol=url.protocol==='https:'?'wss:':'ws:';
      if(url.protocol!=='wss:')throw Error('Secure HTTPS deployment required for Qwen WebSocket.');
      timeout=setTimeout(()=>fail(stage+': connection timed out.'),40000);
      socket=new WebSocket(url);
      socket.onopen=()=>{stage='WS_AUTH';send({type:'relay.auth',secret:o.secret,instructions:o.instructions,voice:o.voice});};
      socket.onerror=()=>fail(stage+': WebSocket network error.');
      socket.onclose=e=>{if(!closed)fail(stage+': WebSocket closed ('+e.code+').');};
      socket.onmessage=e=>{
        if(closed||typeof e.data!=='string')return;
        try{
          const event=JSON.parse(e.data);
          switch(event.type){
            case 'relay.progress':stage='WS_'+event.stage;break;
            case 'relay.ready':activate();break;
            case 'relay.error':fail(String(event.code||'RELAY_ERROR'));break;
            case 'relay.limit':fail('Call reached the 4-minute private preview limit. / 本次通话已达4分钟测试上限。');break;
            case 'response.created':currentResponse=event.response_id;skipResponse=undefined;break;
            case 'input_audio_buffer.speech_started':skipResponse=currentResponse;stopPlayback();break;
            case 'response.audio.delta':if(!skipResponse||event.response_id!==skipResponse)play(event.delta);break;
            case 'response.audio_transcript.done':if(typeof event.transcript==='string')o.onTranscript('model',event.transcript);break;
            case 'conversation.item.input_audio_transcription.completed':if(typeof event.transcript==='string')o.onTranscript('user',event.transcript);break;
          }
        }catch{fail(stage+': invalid audio or event.');}
      };
    }catch(e){fail(stage+': '+(e instanceof Error?e.message:'Connection failed.'));}
  };
  // Qwen text/tool/image events are intentionally not forwarded by this voice-only test relay.
  return {start,close,sendRealtimeInput:(_input:unknown)=>false};
}
