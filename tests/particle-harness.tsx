import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import ParticleVisualizer from '../components/ParticleVisualizer';
let mic=0,remote=0;
const fake=(get:()=>number)=>({frequencyBinCount:128,fftSize:256,getByteFrequencyData:(a:Uint8Array)=>a.fill(get()*120),getByteTimeDomainData:(a:Uint8Array)=>{for(let i=0;i<a.length;i++)a[i]=128+Math.round(Math.sin(i/5)*get()*55);}} as unknown as AnalyserNode);
const input=fake(()=>mic),output=fake(()=>remote);
function Harness(){
 const [active,setActive]=useState(false);
 return <><button onClick={()=>setActive(true)}>Connect</button><button onClick={()=>{mic=1;remote=0}}>Microphone</button><button onClick={()=>{mic=0;remote=1}}>Remote</button><button onClick={()=>{mic=0;remote=0}}>Silence</button><ParticleVisualizer analyser={input} outputAnalyser={output} isActive={active} isGlitching={false} surface={window.innerWidth<768?'mobile-call':'rotor'}/></>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);