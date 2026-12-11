import React, { useEffect, useRef, useState } from 'react';

type Point={x:number;y:number};
const N=18;
const initial=()=>[{x:7,y:9},{x:6,y:9},{x:5,y:9}];
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
function foodFor(body:Point[]):Point|null {
  const free:Point[]=[];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(!body.some(p=>same(p,{x,y})))free.push({x,y});
  return free.length?free[Math.floor(Math.random()*free.length)]:null;
}
export function SnakeGame({onGameEvent,onClose}:{onGameEvent:(s:string)=>void;onClose:()=>void}){
  const [body,setBody]=useState(initial);
  const [food,setFood]=useState<Point|null>({x:12,y:9});
  const [status,setStatus]=useState<'idle'|'playing'|'over'|'won'>('idle');
  const [score,setScore]=useState(0);
  const current=useRef(initial()), target=useRef<Point|null>({x:12,y:9}),dir=useRef({x:1,y:0}),next=useRef({x:1,y:0}),points=useRef(0);
  const events=useRef(onGameEvent);events.current=onGameEvent;
  const touch=useRef<Point|null>(null);
  const turn=(x:number,y:number)=>{if(x!==-dir.current.x||y!==-dir.current.y)next.current={x,y};};
  const start=()=>{current.current=initial();target.current={x:12,y:9};dir.current={x:1,y:0};next.current={x:1,y:0};points.current=0;setBody(current.current);setFood(target.current);setScore(0);setStatus('playing');events.current('I am starting Snake! Wish me luck.');};
  useEffect(()=>{
    if(status!=='playing')return;
    const tick=window.setInterval(()=>{
      dir.current=next.current;
      const h={x:current.current[0].x+dir.current.x,y:current.current[0].y+dir.current.y};
      const eat=target.current!==null&&same(h,target.current);
      const rest=eat?current.current:current.current.slice(0,-1);
      if(h.x<0||h.x>=N||h.y<0||h.y>=N||rest.some(p=>same(p,h))){
        setStatus('over');events.current('Snake game over. Final score: '+points.current+'.');return;
      }
      current.current=[h,...rest];setBody(current.current);
      if(eat){points.current++;setScore(points.current);target.current=foodFor(current.current);setFood(target.current);
        if(points.current%5===0)events.current('Snake milestone! I ate '+points.current+' food items.');
        if(!target.current){setStatus('won');events.current('I won Snake! The board is full.');}
      }
    },150);
    return()=>clearInterval(tick);
  },[status]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{const keys:Record<string,Point>={ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1},ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0},w:{x:0,y:-1},s:{x:0,y:1},a:{x:-1,y:0},d:{x:1,y:0}};const p=keys[e.key];if(p&&status==='playing'){e.preventDefault();turn(p.x,p.y);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[status]);
  return <div role="dialog" aria-label="Snake game" style={{position:'fixed',inset:0,zIndex:100,background:'#030712f5',overflowY:'auto',display:'flex',flexDirection:'column',alignItems:'center',padding:'12px',gap:8,color:'#cffafe'}}>
    <div style={{width:'min(100%,400px)',display:'flex',justifyContent:'space-between',alignItems:'center'}}><strong>🐍 SNAKE / 贪吃蛇</strong><button onClick={onClose} style={{padding:8,border:'1px solid #67e8f9',borderRadius:8}}>Exit / 退出</button></div>
    <p>Score / 得分: {score}</p>
    <svg aria-label="Snake board" viewBox="0 0 180 180" style={{width:'min(92vw, 43dvh, 400px)',aspectRatio:'1',background:'#0f172a',border:'1px solid #0891b2',touchAction:'none'}} onPointerDown={e=>{touch.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerUp={e=>{const p=touch.current;touch.current=null;if(!p)return;const x=e.clientX-p.x,y=e.clientY-p.y;if(Math.max(Math.abs(x),Math.abs(y))<10)return;if(Math.abs(x)>Math.abs(y))turn(Math.sign(x),0);else turn(0,Math.sign(y));}}>
      {Array.from({length:N},(_,i)=><g key={i} stroke="#1e293b" strokeWidth=".3"><path d={'M '+i*10+' 0 V 180 M 0 '+i*10+' H 180'}/></g>)}
      {food&&<circle cx={food.x*10+5} cy={food.y*10+5} r="4" fill="#fb7185"/>}
      {body.map((p,i)=><rect key={i} x={p.x*10+.5} y={p.y*10+.5} width="9" height="9" rx="2" fill={i===0?'#a5f3fc':'#0d9488'}/>)}
    </svg>
    {status!=='playing'&&<button onClick={start} style={{background:'#155e75',padding:'10px 24px',borderRadius:8}}>{status==='idle'?'Start / 开始':status==='won'?'You won! Play again':'Game over · Try again'}</button>}
    <div style={{display:'grid',gridTemplateColumns:'repeat(3,48px)',gap:4,textAlign:'center'}}>
      <span/><button aria-label="Up" onClick={()=>turn(0,-1)} style={{padding:10,background:'#164e63'}}>↑</button><span/>
      <button aria-label="Left" onClick={()=>turn(-1,0)} style={{padding:10,background:'#164e63'}}>←</button><button aria-label="Down" onClick={()=>turn(0,1)} style={{padding:10,background:'#164e63'}}>↓</button><button aria-label="Right" onClick={()=>turn(1,0)} style={{padding:10,background:'#164e63'}}>→</button>
    </div><small>Swipe, arrow keys or buttons / 滑动、方向键或按钮</small>
  </div>;
}
