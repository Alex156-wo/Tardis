import React, {useEffect,useRef} from 'react';
import { PARTICLE_GOLD, PARTICLE_BLUE } from '../constants';
interface Props {
  analyser: AnalyserNode | null;
  outputAnalyser?: AnalyserNode | null;
  isActive:boolean;
  isGlitching:boolean;
  surface?:'rotor'|'mobile-call';
}
type Seed={angle:number;radius:number;size:number;phase:number;gold:boolean;rotation:number;speed:number};
const W=1000,H=800,R=345;
const seeds=(count:number):Seed[]=>Array.from({length:count},()=>({
  angle:Math.random()*Math.PI*2,radius:Math.sqrt(Math.random())*R,
  size:.45+Math.random()*1.55,phase:Math.random()*Math.PI*2,gold:Math.random()<.64,
  rotation:Math.random()*Math.PI*2,speed:.8+Math.random()*.6
}));
const sampler=(node:AnalyserNode|null|undefined)=>{
  if(!node)return ()=>0;
  const freq=new Uint8Array(node.frequencyBinCount);
  const wave=new Uint8Array(node.fftSize);
  return ()=>{
    node.getByteFrequencyData(freq);
    node.getByteTimeDomainData(wave);
    let square=0,energy=0;for(const v of wave)square+=((v-128)/128)**2;
    const count=Math.max(1,Math.floor(freq.length/2));
    for(let n=0;n<count;n++)energy+=freq[n];
    const rms=Math.sqrt(square/Math.max(1,wave.length));
    return Math.min(1,Math.max(0,(rms-.009)*5.5, (energy/count-9)/110));
  };
};
export default function ParticleVisualizer({analyser,outputAnalyser,isActive,isGlitching,surface='rotor'}:Props){
  const ref=useRef<HTMLCanvasElement>(null);
  const field=useRef<Seed[]|null>(null);
  if(!field.current)field.current=seeds(1600);
  const clock=useRef(0);
  useEffect(()=>{
    const canvas=ref.current;if(!canvas)return;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const mq=window.matchMedia('(max-width:767px)');
    const rm=window.matchMedia('(prefers-reduced-motion:reduce)');
    const mic=sampler(analyser),remote=sampler(outputAnalyser);
    let frame=0,last=performance.now(),energy=0;
    const render=(now:number)=>{
      const dt=Math.max(0,Math.min(.06,(now-last)/1000));last=now;
      const mobile=mq.matches;
      const visible=surface==='mobile-call'?mobile:!(mobile&&isActive);
      if(!visible){frame=requestAnimationFrame(render);return;}
      const slow=rm.matches ? .35 : 1;
      clock.current+=dt*slow;
      const time=clock.current;
      // Both sides of the actual conversation drive the same envelope.
      const target=isActive?Math.max(mic(),remote()):0;
      energy+=(target-energy)*(1-Math.exp(-dt*(target>energy?10:3.2)));
      canvas.dataset.audioLevel=energy.toFixed(3);
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,W,H);
      ctx.globalCompositeOperation='screen';
      const count=mobile?800:1600;
      for(let n=0;n<count;n++){
        const p=field.current![n];
        if(isGlitching&&n%13===Math.floor(time*13)%13)continue;
        // Constant orbital drift, including while no one is speaking. Each petal
        // has its own phase so the field breathes instead of rotating as a rigid disk.
        const angle=p.angle+time*(p.gold ? .15 : .085)*p.speed+.075*Math.sin(time*.85+p.phase);
        const breath=1+.045*Math.sin(time*1.05+p.phase*.8);
        const petal=.35+.65*Math.abs(Math.cos(2.5*angle));
        const radius=p.radius*breath+energy*(34+96*petal)*(p.radius/R*.8+.2);
        const driftX=Math.sin(time*1.35+p.phase)*8,driftY=Math.cos(time*1.1+p.phase)*7;
        const x=W/2+Math.cos(angle)*radius+driftX,y=H/2+Math.sin(angle)*radius+driftY;
        const size=p.size*(mobile?1.38:1.15)*(1+energy*.32);
        const alpha=Math.min(.97,(p.gold ? .63 : .34)+.09*Math.sin(time*1.7+p.phase)+energy*.24);
        ctx.globalAlpha=alpha;ctx.fillStyle=p.gold?PARTICLE_GOLD:PARTICLE_BLUE;
        ctx.beginPath();ctx.ellipse(x,y,size*2.6,size,p.rotation+time*.19+energy*.35,0,Math.PI*2);ctx.fill();
      }
      // Audio-induced glow remains subtle when the call is silent.
      if(isActive&&energy>.015){
        ctx.globalAlpha=1;
        const glow=ctx.createRadialGradient(W/2,H/2,8,W/2,H/2,155+energy*100);
        glow.addColorStop(0,'rgba(255,221,130,'+(energy*.19)+')');
        glow.addColorStop(.45,'rgba(38,148,240,'+(energy*.12)+')');
        glow.addColorStop(1,'rgba(38,148,240,0)');
        ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
      }
      ctx.globalAlpha=1;frame=requestAnimationFrame(render);
    };
    frame=requestAnimationFrame(render);
    return()=>cancelAnimationFrame(frame);
  },[analyser,outputAnalyser,isActive,isGlitching,surface]);
  return <canvas ref={ref} width={W} height={H} aria-hidden="true" className="particle-canvas absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10 scale-100 md:scale-110"/>;
}
