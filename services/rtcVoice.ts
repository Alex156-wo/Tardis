import type { VoiceProvider } from './voiceProviders';

type Options = {
  provider: Exclude<VoiceProvider, 'gemini'>;
  secret: string; stream: MediaStream; instructions: string; voice: string;
  onRemoteStream?: (stream:MediaStream)=>void;
  onReady: () => void; onTranscript: (role: 'user' | 'model', text: string) => void;
  onError: (message: string) => void;
};
export type RtcVoiceSession = { close: () => void; start: () => Promise<void>; sendRealtimeInput: (input: {text?: string}) => void };
export function createRtcVoice(o: Options): RtcVoiceSession {
  const pc = new RTCPeerConnection();
  const audio = document.createElement('audio');
  audio.autoplay = true; audio.controls = true;
  audio.setAttribute('aria-label', 'TARDIS remote audio — press play if needed');
  Object.assign(audio.style, { position: 'fixed', bottom: '80px', right: '12px', zIndex: '80', maxWidth: '200px' });
  const channels = new Set<RTCDataChannel>();
  const abort = new AbortController();
  let channel: RTCDataChannel | null = null, closed = false, created = false, configured = false, ready = false, busy = false;
  let stage='RTC_INIT';
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let disconnected: ReturnType<typeof setTimeout> | undefined;
  const track = o.stream.getAudioTracks()[0];
  const sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
  const close = () => {
    if (closed) return;
    closed = true; abort.abort(); clearTimeout(timeout); clearTimeout(disconnected);
    channels.forEach(c => c.close()); pc.close(); audio.pause(); audio.srcObject = null; audio.remove();
    o.stream.getTracks().forEach(t => t.stop());
  };
  const fail = (message: string) => { if (!closed) { close(); o.onError(message); } };
  const send = (event: object) => { if (closed || channel?.readyState !== 'open') return false; channel.send(JSON.stringify(event)); return true; };
  const activate = async () => {
    if (closed || ready) return;
    ready = true;
    try {
      await sender.replaceTrack(track);
      if (closed) return;
      clearTimeout(timeout); o.onReady();
      // Qwen accepts response.create; the opening instruction is already in the session.
      if (o.provider === 'qwen') send({ type: 'response.create' });
      else send({ type: 'response.create', response: { instructions: 'The user just answered your call. Greet them immediately in character.' } });
    } catch { fail('Could not attach microphone to the realtime session.'); }
  };
  const initialize = () => {
    if (closed || !created || channel?.readyState !== 'open' || pc.connectionState !== 'connected' || configured) return;
    configured = true; stage='SESSION_UPDATE';
    if (o.provider === 'openai') { void activate(); return; }
    send({ type: 'session.update', session: { modalities: ['text','audio'], voice: o.voice, instructions: o.instructions + '\nWhen the call connects, greet the user immediately in character.', turn_detection: { type: 'server_vad' }, input_audio_transcription: { model: 'qwen3-asr-flash-realtime' } } });
  };
  function bind(c: RTCDataChannel) {
    channels.add(c);
    c.onopen = () => { if (!channel) channel = c; initialize(); };
    c.onmessage = ({data}) => {
      if (closed) return;
      let e: any; try { e = JSON.parse(data); } catch { return; }
      if (e.type === 'session.created') { channel = c; created = true; initialize(); }
      else if (e.type === 'session.updated' && o.provider === 'qwen' && configured) void activate();
      else if (e.type === 'response.created') busy = true;
      else if (e.type === 'response.done') busy = false;
      else if (e.type === 'conversation.item.input_audio_transcription.completed' && typeof e.transcript === 'string') o.onTranscript('user',e.transcript);
      else if (['response.output_audio_transcript.done','response.audio_transcript.done'].includes(e.type) && typeof e.transcript === 'string') o.onTranscript('model',e.transcript);
      else if (e.type === 'error') fail(o.provider + ' realtime session error. Check model, voice and account settings.');
    };
    c.onclose = () => { if (channel === c && !closed) fail('Voice data channel closed.'); };
    c.onerror = () => fail('Voice data channel failed.');
  }
  const initial = pc.createDataChannel('oai-events'); channel = initial; bind(initial);
  pc.ondatachannel = ({channel: incoming}) => bind(incoming);
  pc.ontrack = e => { if (!closed && e.track.kind === 'audio') { const remote=e.streams[0] || new MediaStream([e.track]); audio.srcObject = remote; o.onRemoteStream?.(remote); if (!audio.isConnected) document.body.appendChild(audio); void audio.play().catch(() => {}); } };
  pc.onconnectionstatechange = () => {
    clearTimeout(disconnected);
    if (closed) return;
    if (pc.connectionState === 'connected') initialize();
    if (['failed','closed'].includes(pc.connectionState)) fail(stage+': WebRTC connection failed.');
    if (pc.connectionState === 'disconnected') disconnected = setTimeout(() => fail(stage+': WebRTC disconnected.'), 5000);
  };
  const start = async () => {
    timeout = setTimeout(() => fail(stage+': realtime connection timed out.'), 65000);
    try {
      if (!track) throw new Error('No microphone track');
      stage='RTC_OFFER'; await pc.setLocalDescription(await pc.createOffer());
      stage='ICE_GATHERING';
      if (o.provider === 'qwen' && pc.iceGatheringState !== 'complete') {
        await new Promise<void>(resolve => {
          const listener = () => { if (pc.iceGatheringState === 'complete' || closed) done(); };
          const timer = setTimeout(done, 8000);
          function done(){ clearTimeout(timer); pc.removeEventListener('icegatheringstatechange',listener); resolve(); }
          pc.addEventListener('icegatheringstatechange',listener);
          listener();
        });
      }
      if (closed) return;
      stage='SDP_REQUEST';
      const response = await fetch('/api/realtime-sdp', {method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer '+o.secret}, cache:'no-store', signal:abort.signal, body:JSON.stringify({provider:o.provider,sdp:pc.localDescription?.sdp,instructions:o.instructions,voice:o.voice})});
      stage='SDP_HTTP_'+response.status;
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.sdp !== 'string') throw new Error(typeof data.error==='string'?data.error:'SDP exchange failed (HTTP '+response.status+').');
      stage='RTC_ANSWER';
      if (!closed) {await pc.setRemoteDescription({type:'answer',sdp:data.sdp});if(stage==='RTC_ANSWER')stage='RTC_CONNECT';}
    } catch(e) { if (!closed) fail(stage+': '+(e instanceof Error ? e.message : 'Realtime connection failed.')); }
  };
  return { close, start, sendRealtimeInput: input => {
    if (!ready || closed || !input.text || o.provider !== 'openai' || busy) return;
    send({type:'conversation.item.create', item:{type:'message',role:'user',content:[{type:'input_text',text:input.text}]}});
    send({type:'response.create'});
  }};
}
