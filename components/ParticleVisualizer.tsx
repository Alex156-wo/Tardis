import React,{useEffect,useRef} from 'react';
interface Props { analyser:AnalyserNode|null; outputAnalyser?:AnalyserNode|null; isActive:boolean; isGlitching:boolean; }
type Star={u:number;v:number;depth:number;phase:number;speed:number;angle:number;kind:number;size:number;ox:number;oy:number;vx:number;vy:number};
const TAU=Math.PI*2;
const wrap=(v:number,m:number)=>((v%m)+m)%m;
const sampler=(node:AnalyserNode|null|undefined)=>{
  if(!node)return ()=>0;
  const freq=new Uint8Array(node.frequencyBinCount),wave=new Uint8Array(node.fftSize);
  return ()=>{
    node.getByteFrequencyData(freq);node.getByteTimeDomainData(wave);
    let square=0,energy=0;for(const v of wave)square+=((v-128)/128)**2;
    const count=Math.max(1,Math.floor(freq.length/2));for(let n=0;n<count;n++)energy+=freq[n];
    return Math.min(1,Math.max(0,(Math.sqrt(square/Math.max(1,wave.length))-.009)*5.5,(energy/count-9)/110));
  };
};
// Cached soft optical glows avoid per-particle gradients and shadowBlur every frame.
const makeSprite=(rgb:string)=>{
  const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d')!;
  const g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,249,230,1)');g.addColorStop(.065,'rgba('+rgb+',.98)');
  g.addColorStop(.15,'rgba('+rgb+',.52)');g.addColorStop(.35,'rgba('+rgb+',.13)');
  g.addColorStop(.68,'rgba('+rgb+',.025)');g.addColorStop(1,'rgba('+rgb+',0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return c;
};
export default function ParticleVisualizer({analyser,outputAnalyser,isActive,isGlitching}:Props){
  const ref=useRef<HTMLCanvasElement>(null);
  const live=useRef({active:isActive,glitch:isGlitching,mic:()=>0,remote:()=>0});
  useEffect(()=>{live.current={active:isActive,glitch:isGlitching,mic:sampler(analyser),remote:sampler(outputAnalyser)};},[analyser,outputAnalyser,isActive,isGlitching]);
  useEffect(()=>{
    const canvas=ref.current;if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;
    const rm=window.matchMedia('(prefers-reduced-motion: reduce)'),small=window.matchMedia('(max-width:767px)');
    const sprites=['242,194,101','255,224,160','139,202,255','193,220,249'].map(makeSprite);
    const field:Star[]=[];
    const pointer={x:0,y:0,strength:0,held:false,kind:'mouse',last:0};
    let w=1,h=1,dpr=1,frame=0,clock=0,last=performance.now(),energy=0;
    const resize=()=>{
      const r=canvas.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);
      dpr=Math.max(1,Math.min(window.devicePixelRatio||1,1.75,Math.sqrt(3000000/(w*h))));
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
      // Preserve the existing near/mid-depth population; extra stars are distant fine dust.
      const baseCount=Math.max(150,Math.min(small.matches?280:680,Math.round(w*h/2200)));
      const count=Math.round(baseCount*(small.matches?1.25:1.40));
      while(field.length<count){
        const depth=field.length<baseCount?Math.pow(Math.random(),1.9):Math.random()*.20,kind=Math.random()<.74?(Math.random()<.7?0:1):(Math.random()<.75?2:3);
        field.push({u:Math.random(),v:Math.random(),depth,phase:Math.random()*TAU,speed:.6+Math.random()*1.1,angle:Math.random()*TAU,kind,size:.75+Math.random()*.5,ox:0,oy:0,vx:0,vy:0});
      }
      field.length=count;
      canvas.dataset.starCount=String(count);
    };
    const setPointer=(x:number,y:number,kind:string,held:boolean)=>{
      const b=canvas.getBoundingClientRect();pointer.x=x-b.left;pointer.y=y-b.top;
      pointer.strength=1;pointer.held=held;pointer.kind=kind;pointer.last=performance.now();
    };
    const onMove=(e:PointerEvent)=>{if(e.pointerType!=='touch')setPointer(e.clientX,e.clientY,e.pointerType||'mouse',e.buttons>0);};
    const onDown=(e:PointerEvent)=>setPointer(e.clientX,e.clientY,e.pointerType||'mouse',true);
    const onUp=(e:PointerEvent)=>{if(e.pointerType!=='touch')pointer.held=false;};
    const onTouch=(e:TouchEvent)=>{const t=e.touches[0];if(t)setPointer(t.clientX,t.clientY,'touch',true);};
    const release=()=>{pointer.held=false;pointer.last=performance.now();};
    const leave=(e:PointerEvent)=>{if(!e.relatedTarget)release();};
    const passive={passive:true,capture:true} as const;
    window.addEventListener('pointermove',onMove,passive);window.addEventListener('pointerdown',onDown,passive);window.addEventListener('pointerup',onUp,passive);
    window.addEventListener('pointerout',leave,passive);window.addEventListener('pointercancel',release,passive);
    window.addEventListener('touchstart',onTouch,passive);window.addEventListener('touchmove',onTouch,passive);
    window.addEventListener('touchend',release,passive);window.addEventListener('touchcancel',release,passive);
    window.addEventListener('blur',release);window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
    resize();
    const render=(now:number)=>{
      frame=requestAnimationFrame(render);
      if(document.hidden){last=now;return;}
      const elapsed=now-last;if(elapsed<(small.matches?30:15))return;
      const dt=Math.min(.075,elapsed/1000);last=now;
      const reduced=rm.matches;clock+=dt*(reduced ? .26 : 1);
      const {active,glitch,mic,remote}=live.current;
      const target=active?Math.max(mic(),remote()):0;
      energy+=(target-energy)*(1-Math.exp(-dt*(target>energy?10:3.2)));
      if(!pointer.held&&now-pointer.last>(pointer.kind==='touch'?120:500))pointer.strength*=Math.exp(-dt*2.8);
      const reach=small.matches?112:165,strength=pointer.strength*(reduced ? .22 : 1);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.clearRect(0,0,w,h);
      let displaced=0;
      for(let i=0;i<field.length;i++){
        const p=field[i],z=p.depth,speed=(2+z*7)*p.speed;
        const x=wrap(p.u*w+Math.cos(p.angle)*clock*speed+Math.sin(clock*.23+p.phase)*(5+z*16),w);
        const y=wrap(p.v*h+Math.sin(p.angle)*clock*speed+Math.cos(clock*.19+p.phase)*(6+z*18),h);
        const ax=x-w*.5,ay=y-h*.44,dist=Math.hypot(ax,ay)||1;
        const wave=energy*(5+z*26)*(.7+.3*Math.cos(dist*.025-clock*3+p.phase));
        const bx=x+ax/dist*wave,by=y+ay/dist*wave;
        const dx=bx-pointer.x,dy=by-pointer.y,d=Math.hypot(dx,dy)||1;
        const force=d<reach?Math.pow(1-d/reach,2)*strength:0;
        const targetX=dx/d*force*(26+z*40),targetY=dy/d*force*(26+z*40);
        p.vx+=(targetX-p.ox)*dt*19;p.vy+=(targetY-p.oy)*dt*19;
        const damping=Math.exp(-dt*7);p.vx*=damping;p.vy*=damping;p.ox+=p.vx*dt;p.oy+=p.vy*dt;
        displaced=Math.max(displaced,Math.hypot(p.ox,p.oy));
        const sx=bx+p.ox,sy=by+p.oy,edge=Math.max(0,Math.min(1,x/15,(w-x)/15,y/15,(h-y)/15));
        const twinkle=.78+.22*Math.sin(clock*(.45+z*.45)+p.phase);
        const alpha=Math.min(.98,(.43+z*.40)*twinkle+energy*.17+force*.14)*edge;
        const size=(5+z*15)*p.size*(1+energy*.12);
        if(glitch&&i%19===Math.floor(clock*7)%19)continue;
        ctx.globalAlpha=alpha;ctx.drawImage(sprites[p.kind],sx-size/2,sy-size/2,size,size);
        if(z<.77){
          ctx.globalAlpha=alpha*(.65+energy*.15);ctx.fillStyle=p.kind<2?'#ffe0a1':'#d4edff';
          ctx.beginPath();ctx.arc(sx,sy,(.40+z*.62)*p.size,0,TAU);ctx.fill();
        }
      }
      ctx.globalAlpha=1;canvas.dataset.audioLevel=energy.toFixed(3);canvas.dataset.pointerDisplacement=displaced.toFixed(2);
    };
    frame=requestAnimationFrame(render);
    return()=>{
      cancelAnimationFrame(frame);window.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('resize',resize);
      window.removeEventListener('pointermove',onMove,true);window.removeEventListener('pointerdown',onDown,true);window.removeEventListener('pointerup',onUp,true);
      window.removeEventListener('pointerout',leave,true);window.removeEventListener('pointercancel',release,true);
      window.removeEventListener('touchstart',onTouch,true);window.removeEventListener('touchmove',onTouch,true);window.removeEventListener('touchend',release,true);window.removeEventListener('touchcancel',release,true);window.removeEventListener('blur',release);
    };
  },[]);
  return <canvas ref={ref} aria-hidden="true" className="particle-canvas cosmic-starfield" style={{position:'fixed',inset:0,width:'100%',height:'100dvh',pointerEvents:'none'}}/>;
}
