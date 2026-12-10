
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { requestLiveToken } from './services/liveAuth';
import { VOICE_PROVIDERS, providerVoice, type VoiceProvider } from './services/voiceProviders';
import { createRtcVoice } from './services/rtcVoice';
import { WORLD, worldStorage, storageKey } from './worlds/active-data.mjs';
import { IS_DOCTOR_WORLD } from './worlds/active-story';
import { pickWorldCaller } from './engine/world.mjs';
import { AppState, CallerIdentity, HistoryItem } from './types';
import { 
  getSystemInstruction, 
  POTENTIAL_CALLERS, 
  DOCTOR_ADVENTURES, 
  EARTH_WEIRD_EVENTS, 
  VIP_CALLERS,
  VIP_SCENARIOS,
  MAX_RELATIONSHIP_SCORE,
  SEND_PHOTO_TOOL
} from './constants';
import ParticleVisualizer from './components/ParticleVisualizer';
import { PixelAvatar, AvatarEditor, AvatarConfig, DEFAULT_AVATAR } from './components/PixelAvatar';
import { ContactEditor } from './components/ContactEditor';
import { FishGame } from './components/FishGame';
import { SnakeGame } from './components/SnakeGame';
type GameKind = 'fish' | 'snake';
async function encodeGamePhoto(file: File, maxBase64: number): Promise<string> {
  if(!file.type.startsWith('image/') || file.size>20*1024*1024)throw Error('Select an image smaller than 20 MB. / 请选择小于20MB的图片。');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image conversion unavailable.');
    let size=maxBase64<=45000?512:960;
    for(let i=0;i<6;i++,size=Math.floor(size*.75)){
      const scale=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/jpeg',.72).split(',')[1];if(data&&data.length<=maxBase64)return data;
    }throw Error('Image is too large to transmit. / 图片过大。');
  }finally{URL.revokeObjectURL(url);}
}
import { GiftPanel } from './components/GiftPanel';
import { GIFT_KEY, createGiftState, readGiftState, scoreOf, addAffinity, sendGift, receiveGift, giftItem, giftContext, pickReturnGift } from './services/gifts.mjs';
import { createBlob, decode, decodeAudioData } from './services/audioUtils';

declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }
}

// Icons
const PhoneIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
);
const PhoneOffIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path><line x1="23" y1="1" x2="1" y2="23"></line></svg>
);
const BrokenHeartIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 5 9.04 11l6.92-2-4.13 6"/></svg>
);
const StarIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
);
const SkullIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2c-4.42 0-8 3.58-8 8a7.7 7.7 0 0 0 2.5 5.5L7 22h10l.5-6.5a7.7 7.7 0 0 0 2.5-5.5c0-4.42-3.58-8-8-8z"/><path d="M9 10a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/><path d="M15 10a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/><path d="M9 16h6"/></svg>
);
const CameraIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
);
const ImageIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
);
const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
);
const UserIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
);
const BookIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
);
const GamepadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/><rect x="2" y="6" width="20" height="12" rx="2"/></svg>
);


const CONTACT_UNLOCK_THRESHOLD = 3;
const CORE_CONTACT_IDS = WORLD.coreContactIds as string[];
const PERSONAL_ANCHOR_SLOTS = WORLD.personalAnchorSlots as {id:string;label:string;hint:string}[];
const PERSONAL_ANCHOR_SCENARIOS = WORLD.personalAnchorScenarios as string[];
const PRIMARY_CALLER = POTENTIAL_CALLERS.find(c=>c.id===WORLD.primaryContactId) || POTENTIAL_CALLERS[0];
const GIFT_CONTACT_IDS = [...new Set([...POTENTIAL_CALLERS.map(c=>c.id), ...VIP_CALLERS.map(c=>c.id), ...PERSONAL_ANCHOR_SLOTS.map(c=>c.id)])];

// --- LONG PRESS BUTTON COMPONENT ---
interface LongPressButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  onLongPress: () => void;
}

const LongPressButton: React.FC<LongPressButtonProps> = ({ onClick, onLongPress, children, ...props }) => {
  const [isPressing, setIsPressing] = useState(false);
  const [isLongPress, setIsLongPress] = useState(false);
  const timerRef = useRef<any>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didMoveRef = useRef(false);

  const clearPressTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startPress = useCallback((e?: React.TouchEvent | React.MouseEvent) => {
    setIsPressing(true);
    setIsLongPress(false);
    didMoveRef.current = false;
    if (e && 'touches' in e && e.touches[0]) {
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else {
      touchStartRef.current = null;
    }
    timerRef.current = window.setTimeout(() => {
      if (!didMoveRef.current) {
        setIsLongPress(true);
        onLongPress();
      }
    }, 800);
  }, [onLongPress]);

  const movePress = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current || !e.touches[0]) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartRef.current.x);
    const dy = Math.abs(e.touches[0].clientY - touchStartRef.current.y);
    if (dx > 10 || dy > 10) {
      didMoveRef.current = true;
      clearPressTimer();
    }
  }, [clearPressTimer]);

  const endPress = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    setIsPressing(false);
    clearPressTimer();
    touchStartRef.current = null;
    
    // Only trigger regular click if it wasn't a long press and the finger did not scroll.
    if (!isLongPress && !didMoveRef.current && onClick) {
      onClick(e as any);
    }
  }, [isLongPress, onClick, clearPressTimer]);

  return (
    <button
      onMouseDown={startPress}
      onMouseUp={endPress}
      onMouseLeave={endPress}
      onTouchStart={startPress}
      onTouchMove={movePress}
      onTouchCancel={endPress}
      onTouchEnd={endPress}
      {...props}
    >
      {children}
    </button>
  );
};

const GhostTardis = ({mobileVisible}: {mobileVisible:boolean}) => {
  const [mobile,setMobile]=useState(()=>window.matchMedia('(max-width: 767px)').matches);
  const [region,setRegion]=useState({top:48,height:0});
  const [position,setPosition]=useState<{top:string;left:string;scale:number;mobileX:string;mobileY:string}|null>(null);
  useEffect(()=>{
    const mq=window.matchMedia('(max-width: 767px)');
    const update=()=>setMobile(mq.matches);
    mq.addEventListener('change',update);return()=>mq.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    if(!mobile)return;
    let raf=0;
    const measure=()=>{
      const status=document.querySelector('.mobile-status-bar')?.getBoundingClientRect();
      const heading=document.querySelector('.mobile-world-heading')?.getBoundingClientRect();
      const rotor=document.querySelector('.tardis-rotor')?.getBoundingClientRect();
      const dock=document.querySelector('.mobile-bottom-dock')?.getBoundingClientRect();
      const top=Math.max(status?.bottom||42, (heading?.top||42)-16);
      const bottom=Math.min((rotor?.bottom||0)+8,dock?.top||window.innerHeight,window.innerHeight);
      const height=Math.max(0,bottom-top);
      setRegion(old=>Math.abs(old.top-top)<1&&Math.abs(old.height-height)<1?old:{top,height});
    };
    const schedule=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(measure);};
    const observer=new ResizeObserver(schedule);
    for(const el of document.querySelectorAll('.mobile-status-bar,.mobile-world-heading,.tardis-rotor,.mobile-bottom-dock'))observer.observe(el);
    window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,{passive:true});
    window.visualViewport?.addEventListener('resize',schedule);schedule();
    return()=>{cancelAnimationFrame(raf);observer.disconnect();window.removeEventListener('resize',schedule);window.removeEventListener('scroll',schedule);window.visualViewport?.removeEventListener('resize',schedule);};
  },[mobile]);
  useEffect(()=>{
    setPosition(null);
    if(mobile&&!mobileVisible)return;
    let hide:ReturnType<typeof setTimeout>|undefined;
    let next:ReturnType<typeof setTimeout>|undefined;
    // Random across the entire visible title + rotor area, not just the sides.
    const trigger=()=>{
      if(document.hidden){next=setTimeout(trigger,5000);return;}
      if(mobile){
        const x=8+Math.random()*84;
        const y=5+Math.random()*90;
        setPosition({top:'40%',left:'50%',scale:1,mobileX:x+'%',mobileY:y+'%'});
      }else{
        setPosition({left:(10+Math.random()*80)+'%',top:(20+Math.random()*40)+'%',scale:.6+Math.random()*.4,mobileX:'50%',mobileY:'40%'});
      }
      hide=setTimeout(()=>setPosition(null),12000);
      next=setTimeout(trigger,mobile?18000+Math.random()*10000:20000+Math.random()*8000);
    };
    next=setTimeout(trigger,mobile?3200:5000);
    return()=>{if(hide!==undefined)clearTimeout(hide);if(next!==undefined)clearTimeout(next);};
  },[mobile,mobileVisible]);
  if(!position||(mobile&&!mobileVisible))return null;
  const art=(
    <svg className="ghost-tardis-art" width="200" height="350" viewBox="0 0 100 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="ghost-mobile-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#72b9e7"/><stop offset=".35" stopColor="#286ba9"/><stop offset="1" stopColor="#12365f"/></linearGradient>
          <linearGradient id="ghost-mobile-window" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e4f8ff"/><stop offset="1" stopColor="#6ba8d2"/></linearGradient>
        </defs>
        <rect x="45" y="0" width="10" height="12" fill="#e2f3f5" className="animate-pulse" />
        <rect x="43" y="12" width="14" height="2" fill="#002040" />
        <path d="M10 25 L50 14 L90 25" fill="#003b6f" stroke="#002040" strokeWidth="1" />
        <rect x="15" y="25" width="70" height="5" fill="#003b6f" stroke="#002040" strokeWidth="1" />
        <rect x="10" y="30" width="80" height="10" fill="#00152a" stroke="#000" strokeWidth="1" />
        <text x="50" y="38" fontSize="6" fontFamily="monospace" fill="#fff" textAnchor="middle">POLICE PUBLIC CALL BOX</text>
        <rect className="ghost-body" x="12" y="40" width="76" height="130" fill="#003b6f" stroke="#002040" strokeWidth="1" />
        <rect x="12" y="40" width="8" height="130" fill="#004b8f" />
        <rect x="80" y="40" width="8" height="130" fill="#004b8f" />
        <rect x="49" y="40" width="2" height="130" fill="#002040" />
        <rect x="25" y="48" width="18" height="20" fill="#00152a" />
        <rect x="57" y="48" width="18" height="20" fill="#00152a" />
        <rect x="29" y="52" width="4" height="12" className="ghost-window" fill="#e2f3f5" opacity="0.7" />
        <rect x="35" y="52" width="4" height="12" className="ghost-window" fill="#e2f3f5" opacity="0.7" />
        <rect x="61" y="52" width="4" height="12" className="ghost-window" fill="#e2f3f5" opacity="0.7" />
        <rect x="67" y="52" width="4" height="12" className="ghost-window" fill="#e2f3f5" opacity="0.7" />
        <rect x="25" y="75" width="18" height="20" fill="#002a55" stroke="#00152a" />
        <rect x="57" y="75" width="18" height="20" fill="#002a55" stroke="#00152a" />
        <rect x="25" y="100" width="18" height="20" fill="#002a55" stroke="#00152a" />
        <rect x="57" y="100" width="18" height="20" fill="#002a55" stroke="#00152a" />
        <rect x="25" y="125" width="18" height="20" fill="#002a55" stroke="#00152a" />
        <rect x="57" y="125" width="18" height="20" fill="#002a55" stroke="#00152a" />
        <rect x="8" y="170" width="84" height="10" fill="#002040" />
      </svg>
  );
  if(mobile)return createPortal(
    <div className="ghost-tardis-stage" aria-hidden="true" style={{top:region.top,height:region.height,visibility:region.height<140?'hidden':'visible'}}>
      <div className="ghost-tardis-anchor" style={{'--ghost-x':position.mobileX,'--ghost-y':position.mobileY} as React.CSSProperties}>
        <div className="ghost-tardis-float">{art}</div>
      </div>
    </div>,document.body
  );
  return <div className="absolute z-5 animate-materialize pointer-events-none opacity-0" style={{top:position.top,left:position.left,transform:`translate(-50%, -50%) scale(${position.scale})`}}>{art}</div>;
};

const AffectionMeter = ({ score, color, max = 10 }: { score: number, color: string, max?: number }) => {
  const percentage = Math.min(100, Math.max(0, (score / max) * 100));
  const isMax = score >= max;
  
  return (
    <div className="flex flex-col items-center gap-1 mb-2 w-20">
      <div className={`w-full h-1.5 bg-gray-900 border ${isMax ? 'border-yellow-200' : 'border-gray-700'} rounded-full overflow-hidden`}>
        <div 
          className={`h-full ${color} transition-all duration-1000 ease-out ${isMax ? 'animate-pulse' : ''}`} 
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className={`text-[8px] font-mono ${color.replace('bg-', 'text-')} opacity-90 tracking-widest`}>
        {isMax ? '♥ SOULMATE ♥' : `LVL ${score}`}
      </span>
    </div>
  );
};

const WorldContactChoices = ({onSelect}:{onSelect:(id:string)=>void})=><div className="grid grid-cols-2 gap-4 w-full max-w-sm">{CORE_CONTACT_IDS.map(id=>POTENTIAL_CALLERS.find(c=>c.id===id)).filter(Boolean).map(c=><button key={c!.id} onClick={()=>onSelect(c!.id)} className="p-4 rounded border border-cyan-500 bg-cyan-900/30 text-cyan-200">{c!.name}</button>)}</div>;

const RecipientSelector = ({ onSelect, onCancel }: { onSelect: (callerId: string) => void, onCancel: () => void }) => {
  return (
    <div className="absolute inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-6 animate-fade-in">
       <h3 className="text-xl font-['Audiowide'] text-cyan-400 mb-6 tracking-widest">TRANSMIT IMAGE TO:</h3>
       {IS_DOCTOR_WORLD ? (<div className="grid grid-cols-2 gap-4 w-full max-w-sm">
         <button onClick={() => onSelect('doctor')} className="p-4 border border-cyan-500 bg-cyan-900/30 hover:bg-cyan-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-cyan-300 font-bold">THE DOCTOR</span>
         </button>
         <button onClick={() => onSelect('master_missy')} className="p-4 border border-green-500 bg-green-900/30 hover:bg-green-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-green-300 font-bold">MISSY</span>
         </button>
         <button onClick={() => onSelect('ex_partner')} className="p-4 border border-purple-500 bg-purple-900/30 hover:bg-purple-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-purple-300 font-bold">EX</span>
         </button>
         <button onClick={() => onSelect('friend_sam')} className="p-4 border border-pink-500 bg-pink-900/30 hover:bg-pink-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-pink-300 font-bold">BESTIE</span>
         </button>
         <button onClick={() => onSelect('river_song')} className="p-4 border border-yellow-500 bg-yellow-900/30 hover:bg-yellow-800/50 rounded flex flex-col items-center hover:scale-105 transition-all col-span-2">
             <span className="text-yellow-300 font-bold">RIVER SONG</span>
         </button>
       </div>) : <WorldContactChoices onSelect={onSelect}/>}</>}
       <button onClick={onCancel} className="mt-4 text-red-400 hover:text-red-200 uppercase tracking-widest text-sm hover:underline">Cancel Transmission</button>
    </div>
  );
};

const GamePartnerSelector = ({ onSelect, onCancel, game, onGameChange, connected, onSolo, provider }: { onSelect: (callerId: string) => void; onCancel: () => void; game:GameKind; onGameChange:(g:GameKind)=>void; connected:boolean; onSolo:()=>void; provider:VoiceProvider }) => {
  return (
    <div role="dialog" aria-label="Mini games" className="fixed inset-0 bg-black/95 flex flex-col items-center justify-center p-4 animate-fade-in" style={{zIndex:99,overflowY:"auto"}}>
       <h3 className="text-lg font-['Audiowide'] text-cyan-400 mb-3 tracking-widest">MINI GAMES / 小游戏</h3>
       <div className="flex gap-3 mb-3"><button aria-pressed={game==="fish"} onClick={()=>onGameChange("fish")} className={"border rounded p-3 "+(game==="fish"?"border-cyan-300 bg-cyan-900":"border-slate-600")}>🐟 Big Fish / 大鱼吃小鱼</button><button aria-pressed={game==="snake"} onClick={()=>onGameChange("snake")} className={"border rounded p-3 "+(game==="snake"?"border-cyan-300 bg-cyan-900":"border-slate-600")}>🐍 Snake / 贪吃蛇</button></div>
       {provider==="qwen"&&<p className="text-xs text-amber-200 text-center mb-3">千问支持边通话边玩；自动游戏解说尚未适配。</p>}
       <button onClick={onSolo} className="border border-cyan-500 text-cyan-200 rounded p-3 mb-3">{connected?"Play with current caller / 与当前角色一起玩":"Play solo / 单人游戏"}</button>
       {!connected&&<><h4 className="text-cyan-300 mb-2">SELECT GAME PARTNER:</h4>
       {IS_DOCTOR_WORLD ? (<div className="grid grid-cols-2 gap-4 w-full max-w-sm">
         <button onClick={() => onSelect('doctor')} className="p-4 border border-cyan-500 bg-cyan-900/30 hover:bg-cyan-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-cyan-300 font-bold">THE DOCTOR</span>
         </button>
         <button onClick={() => onSelect('master_missy')} className="p-4 border border-green-500 bg-green-900/30 hover:bg-green-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-green-300 font-bold">MISSY</span>
         </button>
         <button onClick={() => onSelect('friend_sam')} className="p-4 border border-pink-500 bg-pink-900/30 hover:bg-pink-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-pink-300 font-bold">BESTIE</span>
         </button>
         <button onClick={() => onSelect('river_song')} className="p-4 border border-yellow-500 bg-yellow-900/30 hover:bg-yellow-800/50 rounded flex flex-col items-center hover:scale-105 transition-all">
             <span className="text-yellow-300 font-bold">RIVER</span>
         </button>
         <button onClick={() => onSelect('ex_partner')} className="p-4 border border-purple-500 bg-purple-900/30 hover:bg-purple-800/50 rounded flex flex-col items-center hover:scale-105 transition-all col-span-2">
             <span className="text-purple-300 font-bold">EX</span>
         </button>
       </div>) : <WorldContactChoices onSelect={onSelect}/>}
       <button onClick={onCancel} className="mt-8 text-red-400 hover:text-red-200 uppercase tracking-widest text-sm hover:underline">Cancel Game</button>
    </div>
  );
};

const ReceivedPhotoOverlay = ({ description, onClose, caller }: { description: string, onClose: () => void, caller: CallerIdentity }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const text = description.toLowerCase();
  const isSelfie = text.includes('me') || text.includes('selfie') || text.includes('my face') || text.includes('wearing') || text.includes('standing') || text.includes(caller.name.toLowerCase()) || text.includes('i am');

  const getCharacterPreset = (id: string): AvatarConfig => {
    switch(id) {
        case 'master_missy': 
            return { gender: 'female', hairColor: '#000000', skinTone: '#f1c27d', shirtColor: '#8e44ad', pantsColor: '#2c3e50', hairStyle: 3, name: 'Missy' }; 
        case 'doctor':
        case 'eleventh_doctor':
            return { gender: 'male', hairColor: '#8d5524', skinTone: '#ffdbac', shirtColor: '#8e44ad', pantsColor: '#2c3e50', hairStyle: 1, name: 'Doctor' }; 
        case 'ex_partner':
            return { gender: 'male', hairColor: '#f1c40f', skinTone: '#e0ac69', shirtColor: '#34495e', pantsColor: '#000000', hairStyle: 1, name: 'Ex' };
        case 'friend_sam':
            return { gender: 'female', hairColor: '#e74c3c', skinTone: '#c68642', shirtColor: '#2ecc71', pantsColor: '#ecf0f1', hairStyle: 2, name: 'Sam' }; 
        case 'river_song':
            return { gender: 'female', hairColor: '#e0ac69', skinTone: '#ffdbac', shirtColor: '#ecf0f1', pantsColor: '#2c3e50', hairStyle: 2, name: 'River' }; 
        default:
            return DEFAULT_AVATAR;
    }
  };

  const characterConfig = isSelfie ? getCharacterPreset(caller.id) : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 64;
    const h = 64;
    canvas.width = w;
    canvas.height = h;

    const t = description.toLowerCase();
    
    let bgColor = "#000";
    if (t.includes('garden') || t.includes('park') || t.includes('tree')) bgColor = "#4d8061";
    else if (t.includes('space') || t.includes('nebula') || t.includes('star')) bgColor = "#1a1025";
    else if (t.includes('fire') || t.includes('danger') || t.includes('red')) bgColor = "#3a1313";
    else if (t.includes('water') || t.includes('ice') || t.includes('rain')) bgColor = "#2b506e";
    else if (t.includes('lab') || t.includes('tech') || t.includes('ship')) bgColor = "#353d42";
    else if (isSelfie) bgColor = "#57606f"; 
    
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);

    const randInt = (max: number) => Math.floor(Math.random() * max);
    
    if (t.includes('space') || t.includes('star')) {
        for(let i=0; i<30; i++) {
            ctx.fillStyle = Math.random() > 0.8 ? "#fff" : "#ffffff44";
            ctx.fillRect(randInt(w), randInt(h), 1, 1);
        }
        ctx.fillStyle = "#a29bfe";
        const px = randInt(w-10), py = randInt(h-10);
        ctx.fillRect(px, py, 12, 12);
        ctx.fillStyle = "#8076eb";
        ctx.fillRect(px, py+8, 12, 4);
    } 
    else if (t.includes('garden') || t.includes('grass')) {
        ctx.fillStyle = "#2e5a3e";
        for(let i=0; i<40; i++) { ctx.fillRect(randInt(w), randInt(h), 1, 2); }
    }
    else if (!isSelfie) {
        ctx.fillStyle = "#ffffff22";
        for(let i=0; i<h; i+=4) { ctx.fillRect(0, i, w, 1); }
    }

    const gradient = ctx.createRadialGradient(w/2, h/2, w/3, w/2, h/2, w);
    gradient.addColorStop(0, "transparent");
    gradient.addColorStop(1, "#00000088");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

  }, [description, isSelfie]);

  return (
    <div className="absolute inset-0 z-40 bg-black/80 flex flex-col items-center justify-center p-6 animate-fade-in">
        <div className="w-full max-w-sm aspect-square border-4 border-cyan-500 bg-gray-900 relative overflow-hidden shadow-[0_0_50px_rgba(34,211,238,0.3)]">
            <canvas 
                ref={canvasRef} 
                className="w-full h-full absolute inset-0"
                style={{ imageRendering: 'pixelated' }}
            />
            {characterConfig && (
                <div className="absolute inset-0 flex items-center justify-center z-10 top-4">
                    <PixelAvatar config={characterConfig} scale={8} animate={true} />
                </div>
            )}
            
            <div className="absolute bottom-0 left-0 right-0 bg-black/70 p-4 border-t border-cyan-500 z-20">
               <p className="text-[10px] text-cyan-500 font-mono uppercase mb-1">VISUAL DATA DECODED ({isSelfie ? 'BIOMETRIC SCAN' : 'ENVIRONMENT SCAN'}):</p>
               <p className="text-white font-mono text-sm leading-tight italic">"{description}"</p>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-cyan-500 animate-[scan-line_3s_linear_infinite] z-20"></div>
        </div>
        <button onClick={onClose} className="mt-6 px-6 py-2 border border-cyan-500 text-cyan-400 rounded hover:bg-cyan-900/50 font-['Audiowide'] hover:scale-105 transition-all shadow-[0_0_20px_rgba(34,211,238,0.2)] hover:shadow-[0_0_40px_rgba(34,211,238,0.5)]">CLOSE VISUAL LINK</button>
    </div>
  );
};

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  useEffect(()=>{if(!IS_DOCTOR_WORLD)document.title=WORLD.title;},[]);
  const [caller, setCaller] = useState<CallerIdentity>(PRIMARY_CALLER);
  const [isGlitching, setIsGlitching] = useState(false);
  const [giftState, setGiftState] = useState(() => {
    try { return readGiftState(worldStorage,GIFT_CONTACT_IDS); } catch { return createGiftState(); }
  });
  const giftStateRef = useRef(giftState);
  const scores = giftState.scores;
  const [giftPanelOpen,setGiftPanelOpen] = useState(false);
  const [giftFeedback,setGiftFeedback] = useState('');
  const [giftRecipient,setGiftRecipient] = useState(WORLD.primaryContactId as string);
  // Persist stock, affinity and transfer log together, before reporting success.
  const transactGift = useCallback((change:(state:any)=>any) => {
    try {
      const current=readGiftState(worldStorage,GIFT_CONTACT_IDS);
      const result=change(current);
      if(!result.ok){setGiftFeedback(result.reason || '操作未完成');return null;}
      worldStorage.setItem(GIFT_KEY,JSON.stringify(result.state));
      giftStateRef.current=result.state;
      setGiftState(result.state);
      return result;
    } catch {
      setGiftFeedback('无法保存礼物存档，操作未执行。请检查浏览器存储空间。');
      return null;
    }
  },[]);
  useEffect(()=>{
    const sync=(e:StorageEvent)=>{
      if(e.key!==storageKey(GIFT_KEY))return;
      try {const state=readGiftState(worldStorage,GIFT_CONTACT_IDS);giftStateRef.current=state;setGiftState(state);}catch{setGiftFeedback('礼物存档无法读取。');}
    };
    window.addEventListener('storage',sync);
    return()=>window.removeEventListener('storage',sync);
  },[]);
  const [permissionError, setPermissionError] = useState<boolean>(false);
  const [apiKeyError, setApiKeyError] = useState<boolean>(false);
  
  const [showRecipientModal, setShowRecipientModal] = useState(false);
  const [showGameSelector, setShowGameSelector] = useState(false);
  const [isGameActive, setIsGameActive] = useState(false);
  const [gameKind,setGameKind]=useState<GameKind>('fish');
  const gameEventAt=useRef(0);
  
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const [receivedPhotoData, setReceivedPhotoData] = useState<{description: string} | null>(null);

  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [showAvatarEditor, setShowAvatarEditor] = useState(false);
  const [userApiKey, setUserApiKey] = useState<string>(''); // Personal deployment secret only
  const [connectionError, setConnectionError] = useState('');
  const [voiceProvider, setVoiceProvider] = useState<VoiceProvider>(() => {
    try { const saved = worldStorage.getItem('tardis_voice_provider'); return VOICE_PROVIDERS.some(p => p.id === saved) ? saved as VoiceProvider : 'gemini'; } catch { return 'gemini'; }
  });
  const changeVoiceProvider = (provider: VoiceProvider) => { setVoiceProvider(provider); try { worldStorage.setItem('tardis_voice_provider', provider); } catch {} setConnectionError(''); };
  const callEpochRef = useRef(0);
  const callTimeoutRef = useRef<number | null>(null);

  const [customContacts, setCustomContacts] = useState<{ [key: string]: { name: string, persona: string } }>({});
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [incomingCounts, setIncomingCounts] = useState<{ [key: string]: number }>({});
  const [mobileTime, setMobileTime] = useState<string>(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const [mobileTab, setMobileTab] = useState<'contacts' | 'events' | 'memory' | 'settings'>('contacts');
  const [contactSearch, setContactSearch] = useState('');
  const [favoriteContacts, setFavoriteContacts] = useState<string[]>([]);
  const [captionsVisible,setCaptionsVisible]=useState(true);
  const [muted,setMuted]=useState(false);
  const mutedRef=useRef(false);
  const [callSeconds,setCallSeconds]=useState(0);
  useEffect(()=>{if(appState!==AppState.CONNECTED){setCallSeconds(0);return;}const start=Date.now();const timer=window.setInterval(()=>setCallSeconds(Math.floor((Date.now()-start)/1000)),1000);return()=>window.clearInterval(timer);},[appState]);
  const [liveTranscript, setLiveTranscript] = useState<HistoryItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const remoteSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null); 
  const currentHistoryRef = useRef<HistoryItem[]>([]); 
  const currentCallerIdRef = useRef<string>(PRIMARY_CALLER.id); 
  const startTimeRef = useRef<number>(0);
  const cleanupInProgressRef = useRef<boolean>(false);
  const swipeStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const tick = () => setMobileTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    tick();
    const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const savedFavorites = worldStorage.getItem('favorite_contacts');
    if (savedFavorites) {
      try { setFavoriteContacts(JSON.parse(savedFavorites)); } catch(e) {}
    }
  }, []);

  useEffect(() => {
    // Gift ledger migrates legacy relationship scores during initial load.
    
    const savedAvatar = worldStorage.getItem('user_avatar');
    if (savedAvatar) {
        try { setAvatarConfig(JSON.parse(savedAvatar)); } catch(e) {}
    }

    const savedContacts = worldStorage.getItem('custom_contacts');
    if (savedContacts) {
      try { setCustomContacts(JSON.parse(savedContacts)); } catch(e) {}
    }

    worldStorage.removeItem('gemini_api_key'); // No provider key in browser storage.

    const savedIncomingCounts = worldStorage.getItem('incoming_call_counts');
    if (savedIncomingCounts) {
      try { setIncomingCounts(JSON.parse(savedIncomingCounts)); } catch(e) {}
    }
  }, []);

  const handleApiKeyChange = (key: string) => {
    setUserApiKey(key);
    // Keep personal access secret in memory only.
    setApiKeyError(false);
  };

  const saveAvatar = (config: AvatarConfig) => {
      setAvatarConfig(config);
      worldStorage.setItem('user_avatar', JSON.stringify(config));
  };

  const handleSaveContact = (id: string, name: string, persona: string) => {
    const trimmedName = name.trim();
    const trimmedPersona = persona.trim();
    if (PERSONAL_ANCHOR_SLOTS.some(slot => slot.id === id) && !trimmedName) return;
    const updated = { ...customContacts, [id]: { name: trimmedName, persona: trimmedPersona } };
    setCustomContacts(updated);
    worldStorage.setItem('custom_contacts', JSON.stringify(updated));
    setEditingContactId(null);
  };

  useEffect(() => {
    if (appState !== AppState.CONNECTED) {
      setIsGlitching(false);
      return;
    }
    const triggerGlitch = () => {
      const duration = 200 + Math.random() * 800; 
      setIsGlitching(true);
      setTimeout(() => setIsGlitching(false), duration);
    };
    const loop = setInterval(() => {
      if (Math.random() > 0.65) triggerGlitch();
    }, 4000);
    return () => clearInterval(loop);
  }, [appState]);

  const saveMemory = useCallback((callerId: string) => {
    const history=currentHistoryRef.current;
    currentHistoryRef.current=[];
    if (!history.length) return;
    const summary=history.slice(-15).map(h=>h.role+': '+h.text).join('\n');
    try {worldStorage.setItem(`memory_${callerId}`,summary);}catch{}
    if(history.length>2 && GIFT_CONTACT_IDS.includes(callerId)){
      const exchanged=history.some(h=>h.role==='user'&&h.text.trim())&&history.some(h=>h.role==='model'&&h.text.trim());
      const result=transactGift(state=>{
        const next=addAffinity(state,callerId,1);
        const reward=exchanged?pickReturnGift(next):null;
        if(reward){const received=receiveGift(next,reward,callerId);if(received.ok)return received;}
        return {ok:true,state:next};
      });
      if(result?.event?.direction==='received'){
        const who=[...POTENTIAL_CALLERS,...VIP_CALLERS].find(c=>c.id===callerId)?.name||'当前联系人';
        setGiftFeedback(who+' 送来了 '+giftItem(result.event.itemId)?.name+' · 库存 +1');
      }
    }
  }, [transactGift]);

  const loadMemory = useCallback((callerId: string) => {
    const memory = worldStorage.getItem(`memory_${callerId}`) || "No previous contact recorded.";
    return { memory, score:scoreOf(giftStateRef.current,callerId) };
  }, []);

  const getAllKnownCallers = useCallback((): CallerIdentity[] => {
    const base = [...POTENTIAL_CALLERS, ...VIP_CALLERS];
    const customAnchors: CallerIdentity[] = PERSONAL_ANCHOR_SLOTS
      .filter(slot => customContacts[slot.id]?.name)
      .map(slot => ({
        id: slot.id,
        name: customContacts[slot.id].name,
        type: 'EARTH' as const,
        voiceName: 'Zephyr',
        scenarios: PERSONAL_ANCHOR_SCENARIOS,
        customPersona: customContacts[slot.id].persona,
      }));
    return [...base, ...customAnchors];
  }, [customContacts]);

  const getCallerById = useCallback((callerId: string): CallerIdentity | undefined => {
    return getAllKnownCallers().find(c => c.id === callerId);
  }, [getAllKnownCallers]);

  const hydrateCallerForConversation = useCallback((baseCaller: CallerIdentity): CallerIdentity => {
    let activeCaller = { ...baseCaller };
    const customData = customContacts[activeCaller.id];
    if (customData) {
      activeCaller.name = customData.name;
      activeCaller.customPersona = customData.persona;
    }
    if (activeCaller.scenarios && activeCaller.scenarios.length > 0 && !activeCaller.currentScenario) {
      activeCaller.currentScenario = activeCaller.scenarios[Math.floor(Math.random() * activeCaller.scenarios.length)];
    } else if (activeCaller.type === 'DOCTOR' && !activeCaller.adventure) {
      activeCaller.adventure = DOCTOR_ADVENTURES[Math.floor(Math.random() * DOCTOR_ADVENTURES.length)];
    }
    return activeCaller;
  }, [customContacts]);

  const recordIncomingContact = useCallback((callerId: string) => {
    if (CORE_CONTACT_IDS.includes(callerId) || PERSONAL_ANCHOR_SLOTS.some(slot => slot.id === callerId)) return;
    const nextCounts = { ...incomingCounts, [callerId]: (incomingCounts[callerId] || 0) + 1 };
    setIncomingCounts(nextCounts);
    worldStorage.setItem('incoming_call_counts', JSON.stringify(nextCounts));
  }, [incomingCounts]);
  const prepareRandomCaller = useCallback(() => {
      if(!IS_DOCTOR_WORLD){setCaller(hydrateCallerForConversation(pickWorldCaller(WORLD)));return;}
      const rand = Math.random();
      if (rand > 0.60) {
         const specialCallers = POTENTIAL_CALLERS.filter(c => c.type === 'VILLAIN' || c.type === 'LEGACY');
         const selected = specialCallers[Math.floor(Math.random() * specialCallers.length)];
         if (selected && selected.scenarios) {
             const randomScenario = selected.scenarios[Math.floor(Math.random() * selected.scenarios.length)];
             setCaller({ ...selected, currentScenario: randomScenario });
         }
      } 
      else if (rand > 0.40) {
         const randomAdventure = DOCTOR_ADVENTURES[Math.floor(Math.random() * DOCTOR_ADVENTURES.length)];
         setCaller({ ...PRIMARY_CALLER, adventure: randomAdventure });
      }
      else if (rand > 0.20) {
         const earthCallers = POTENTIAL_CALLERS.filter(c => c.type === 'EARTH');
         const selected = earthCallers[Math.floor(Math.random() * earthCallers.length)];
         
         let activeCaller = { ...selected };
         const customData = customContacts[selected.id];
         if (customData) {
            activeCaller.name = customData.name;
            activeCaller.customPersona = customData.persona;
         }

         const isWeird = Math.random() > 0.6;
         let adventure = undefined;
         let currentScenario = undefined;
         if (isWeird) {
             adventure = EARTH_WEIRD_EVENTS[Math.floor(Math.random() * EARTH_WEIRD_EVENTS.length)];
         } else if (activeCaller.scenarios && activeCaller.scenarios.length > 0) {
             currentScenario = activeCaller.scenarios[Math.floor(Math.random() * activeCaller.scenarios.length)];
         }
         
         setCaller({ ...activeCaller, adventure: adventure, currentScenario: currentScenario });
      } 
      else {
         const vip = VIP_CALLERS[Math.floor(Math.random() * VIP_CALLERS.length)];
         const scenarios = VIP_SCENARIOS[vip.id as keyof typeof VIP_SCENARIOS];
         const randomScenario = scenarios ? scenarios[Math.floor(Math.random() * scenarios.length)] : "Unknown crisis.";
         setCaller({ ...vip, currentScenario: randomScenario });
      }
  }, [customContacts, hydrateCallerForConversation]);

  useEffect(() => {
    if (appState === AppState.IDLE && !giftPanelOpen && !showAvatarEditor && !editingContactId && !showGameSelector && !isGameActive && !showRecipientModal) {
      const randomTime = Math.random() * 60000 + 30000; 
      const timeout = setTimeout(() => {
        prepareRandomCaller();
        setAppState(AppState.INCOMING_CALL);
      }, randomTime);
      return () => clearTimeout(timeout);
    }
  }, [appState, prepareRandomCaller, giftPanelOpen, showAvatarEditor, editingContactId, showGameSelector, isGameActive, showRecipientModal]);

  const toggleMute=()=>{const next=!mutedRef.current;mutedRef.current=next;streamRef.current?.getAudioTracks().forEach(t=>{t.enabled=!next;});setMuted(next);};
  const stopAudio = useCallback(() => {
    mutedRef.current=false;setMuted(false);
    if (cleanupInProgressRef.current) return;
    cleanupInProgressRef.current = true;
    callEpochRef.current += 1;
    if (callTimeoutRef.current !== null) { window.clearTimeout(callTimeoutRef.current); callTimeoutRef.current = null; }

    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch (e) { console.debug(e); }
      sessionRef.current = null;
    }
    
    saveMemory(currentCallerIdRef.current);

    sourcesRef.current.forEach(source => { try { source.stop(); } catch(e) {} });
    sourcesRef.current.clear();

    if (sourceRef.current) { try { sourceRef.current.disconnect(); } catch(e) {} sourceRef.current = null; }
    if (scriptProcessorRef.current) { try { scriptProcessorRef.current.disconnect(); scriptProcessorRef.current.onaudioprocess = null; } catch(e) {} scriptProcessorRef.current = null; }
    if (inputAudioContextRef.current) { try { inputAudioContextRef.current.close(); } catch(e) {} inputAudioContextRef.current = null; }
    if (outputAudioContextRef.current) { try { outputAudioContextRef.current.close(); } catch(e) {} outputAudioContextRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach(track => track.stop()); streamRef.current = null; }

    if(remoteSourceRef.current){try{remoteSourceRef.current.disconnect();}catch{}remoteSourceRef.current=null;}
    analyserRef.current = null;
    outputAnalyserRef.current=null;
    nextStartTimeRef.current = 0;
    cleanupInProgressRef.current = false;
  }, [saveMemory]);

  const handleEndCall = useCallback(() => {
    // Check if the call was incredibly short (likely a connection drop/glitch)
    const duration = Date.now() - startTimeRef.current;
    if (duration < 1000) {
       console.warn("Call ended too quickly (likely connection drop). Resetting UI.");
    }

    console.log(`Call ending. Duration: ${duration}ms`);
    stopAudio();
    setAppState(AppState.IDLE);
    setPendingPhoto(null);
    setReceivedPhotoData(null);
    setIsGameActive(false); 
    setTimeout(() => { setCaller(PRIMARY_CALLER); }, 1000); 
  }, [stopAudio]);

  const startConversation = async (specificCaller?: CallerIdentity, isGameMode: boolean = false) => {
    if (appState === AppState.CONNECTING || appState === AppState.CONNECTED) return;
    if (specificCaller?.initialImage && voiceProvider !== 'gemini') { setConnectionError('Image calls currently require Gemini. / 图片通话暂仅支持 Gemini。'); setPendingPhoto(null); return; }
    const accessSecret = userApiKey.trim();
    
    if (!accessSecret) {
      setApiKeyError(true);
      setShowAvatarEditor(true); // Open editor to let user input key
      // alert("TARDIS SYSTEM ERROR: No Power Source (API KEY). Please enter a valid Gemini API Key in the Identity Matrix.");
      return;
    }

    const epoch = ++callEpochRef.current;
    setConnectionError('');
    try {
      mutedRef.current=false;setMuted(false);setCaptionsVisible(true);
      setAppState(AppState.CONNECTING);
      setPermissionError(false);
      setLiveTranscript([]);
      startTimeRef.current = Date.now();
      
      let activeCaller = specificCaller || caller;
      
      const customData = customContacts[activeCaller.id];
      if (customData) {
        activeCaller = { ...activeCaller, name: customData.name, customPersona: customData.persona };
      }

      const wasIncomingRandomCall = !specificCaller && appState === AppState.INCOMING_CALL;
      if (wasIncomingRandomCall) recordIncomingContact(activeCaller.id);

      setCaller(activeCaller);
      currentCallerIdRef.current = activeCaller.id; 

      // Request an ephemeral token after microphone setup.
      
      let stream: MediaStream;
      try {
          stream = await navigator.mediaDevices.getUserMedia({ 
            audio: { sampleRate: 16000, echoCancellation: true, noiseSuppression: true, autoGainControl: true } 
          });
          if (epoch !== callEpochRef.current) { stream.getTracks().forEach(track => track.stop()); return; }
          streamRef.current = stream;
      } catch (err) {
          console.error("Microphone permission denied:", err);
          setPermissionError(true);
          setAppState(AppState.IDLE);
          return;
      }

      const inputCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      inputAudioContextRef.current = inputCtx;
      outputAudioContextRef.current = outputCtx;
      await inputCtx.resume();
      await outputCtx.resume();
      if (epoch !== callEpochRef.current) return;
      // Provider-specific connection is established after building shared role context.

      const analyser = inputCtx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      const outputAnalyser=outputCtx.createAnalyser();outputAnalyser.fftSize=256;outputAnalyserRef.current=outputAnalyser;
      const micSilent=inputCtx.createGain();micSilent.gain.value=0;analyser.connect(micSilent);micSilent.connect(inputCtx.destination);
      if(voiceProvider==='gemini'){outputAnalyser.connect(outputCtx.destination);}else{const silent=outputCtx.createGain();silent.gain.value=0;outputAnalyser.connect(silent);silent.connect(outputCtx.destination);}

      const source = inputCtx.createMediaStreamSource(stream);
      sourceRef.current = source;
      source.connect(analyser);

      // Only Gemini uses manual PCM processing; WebRTC handles its own media tracks.
      
      const { memory, score } = loadMemory(activeCaller.id);
      const userName = avatarConfig.name || "Traveler";
      const systemInstructionText = getSystemInstruction(activeCaller, memory, score, userName, isGameMode) + giftContext(giftStateRef.current,activeCaller.id);

      if (voiceProvider !== 'gemini') {
        const rtc = createRtcVoice({
          provider: voiceProvider, secret: accessSecret, stream,
          instructions: systemInstructionText, voice: providerVoice(voiceProvider, activeCaller.voiceName),
          onRemoteStream: (remoteStream) => {
            if(epoch!==callEpochRef.current||outputCtx.state==='closed')return;
            try{remoteSourceRef.current?.disconnect();const source=outputCtx.createMediaStreamSource(remoteStream);source.connect(outputAnalyser);remoteSourceRef.current=source;}catch(e){console.debug('Remote visualization unavailable',e);}
          },
          onReady: () => {
            if (epoch !== callEpochRef.current) return;
            setAppState(AppState.CONNECTED);
            if (isGameMode) setIsGameActive(true);
            callTimeoutRef.current = window.setTimeout(() => { if (epoch === callEpochRef.current) handleEndCall(); }, 8 * 60 * 1000);
          },
          onTranscript: (role, text) => {
            if (epoch !== callEpochRef.current || !text.trim()) return;
            const item = {role, text};
            currentHistoryRef.current.push(item);
            setLiveTranscript(prev => [...prev.slice(-8), item]);
          },
          onError: message => {
            if (epoch !== callEpochRef.current) return;
            setConnectionError(message);
            handleEndCall();
          }
        });
        sessionRef.current = rtc;
        await rtc.start();
        return;
      }
      const { token, model } = await requestLiveToken(accessSecret);
      if (epoch !== callEpochRef.current) return;
      const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: 'v1beta' } });
      const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
      scriptProcessorRef.current = scriptProcessor;
      const sessionPromise = ai.live.connect({
        model,
        callbacks: {
          onopen: () => {
            if (epoch !== callEpochRef.current) return;
            console.log("Connection Established");
            callTimeoutRef.current = window.setTimeout(() => { if (epoch === callEpochRef.current) handleEndCall(); }, 8 * 60 * 1000);
            setAppState(AppState.CONNECTED);
            if (isGameMode) setIsGameActive(true);

            if (activeCaller.initialImage) {
                 sessionPromise.then(session => session.sendRealtimeInput({ video: { mimeType: "image/jpeg", data: activeCaller.initialImage! } }));
                 setPendingPhoto(null);
            }

            setTimeout(() => {
               sessionPromise.then(session => {
                   if (epoch !== callEpochRef.current) return;
                    session.sendRealtimeInput({ text: isGameMode ? "The user is starting the game NOW. Start commentating!" : "The user has picked up the phone. Speak immediately." });
               });
            }, 200);

            scriptProcessor.onaudioprocess = (e) => {
              if (cleanupInProgressRef.current || epoch !== callEpochRef.current || mutedRef.current) return;
              const inputData = e.inputBuffer.getChannelData(0);
              sessionPromise.then((session) => {
                 if (epoch === callEpochRef.current && !mutedRef.current) session.sendRealtimeInput({ audio: createBlob(inputData) });
              }).catch(() => {});
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (epoch !== callEpochRef.current) return;
            if (message.toolCall) {
                const calls = message.toolCall.functionCalls;
                if (calls) {
                    calls.forEach(call => {
                        if (call.name === 'sendPhoto') {
                            const description = (call.args as any)?.description || "Unknown visual data";
                            setReceivedPhotoData({ description });
                            sessionPromise.then(s => s.sendToolResponse({
                                functionResponses: { id: call.id, name: call.name, response: { result: "Image received." } }
                            }));
                        }
                    });
                }
            }
            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(node => { try { node.stop(); } catch (_) {} });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
            for (const part of message.serverContent?.modelTurn?.parts || []) {
              if (!part.inlineData?.data || !part.inlineData.mimeType?.startsWith('audio/')) continue;
              if (epoch !== callEpochRef.current || outputCtx.state === 'closed') return;
              const rate = Number(part.inlineData.mimeType.match(/rate=(\d+)/)?.[1] || 24000);
              const audioBuffer = await decodeAudioData(decode(part.inlineData.data), outputCtx, rate, 1);
              if (epoch !== callEpochRef.current) return;
              const node = outputCtx.createBufferSource();
              node.buffer = audioBuffer;
              node.connect(outputAnalyser);
              sourcesRef.current.add(node);
              node.onended = () => { sourcesRef.current.delete(node); node.disconnect(); };
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              node.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
            }
            if (message.serverContent?.outputTranscription?.text) {
              const item = { role: 'model' as const, text: message.serverContent.outputTranscription.text };
              currentHistoryRef.current.push(item);
              setLiveTranscript(prev => [...prev.slice(-8), item]);
            }
            if (message.serverContent?.inputTranscription?.text) {
              const item = { role: 'user' as const, text: message.serverContent.inputTranscription.text };
              currentHistoryRef.current.push(item);
              setLiveTranscript(prev => [...prev.slice(-8), item]);
            }
            
          },
          onclose: () => {
             if (epoch !== callEpochRef.current) return;
             setConnectionError("Connection closed. Please call again. / 通话已断开，请重试。");
             handleEndCall();
           },
           onerror: () => {
             if (epoch !== callEpochRef.current) return;
             setConnectionError("Live connection failed. Check model, billing and network. / 语音连接失败，请检查模型、额度和网络。");
             handleEndCall();
           }
        },
        config: {
          tools: [{ functionDeclarations: [SEND_PHOTO_TOOL] }],
          responseModalities: [Modality.AUDIO], 
          // Removing explicit transcription config to improve stability in some regions/browsers
          inputAudioTranscription: {},
          outputAudioTranscription: {}, 
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: providerVoice('gemini', activeCaller.voiceName) } } },
          // Unwrapped system instruction to plain string for better compatibility in Connect method
          systemInstruction: { parts: [{ text: systemInstructionText }] },
        }
      });
      const liveSession = await sessionPromise;
      if (epoch !== callEpochRef.current) { liveSession.close(); return; }
      sessionRef.current = liveSession;
    } catch (error) {
      if (epoch !== callEpochRef.current) return;
      setConnectionError(error instanceof Error ? error.message : 'Connection failed / 连接失败');
      stopAudio();
      setAppState(AppState.IDLE);
    }
  };

  const callContact = (callerId: string, isGameMode: boolean = false) => {
    const selected = getCallerById(callerId);
    if (!selected) return;
    startConversation(hydrateCallerForConversation(selected), isGameMode);
  };

  const handleAnswerCall = () => { startConversation(); };
  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    const connected=appState===AppState.CONNECTED;
    if(voiceProvider==='qwen'||(!connected&&voiceProvider!=='gemini')){setConnectionError('Image sharing: Gemini, or an active OpenAI call. / 图片支持 Gemini 或已接通的 OpenAI；千问暂未适配。');return;}
    if(appState===AppState.CONNECTING)return;
    const epoch=callEpochRef.current;
    try{
      const data=await encodeGamePhoto(file,voiceProvider==='openai'?45000:240000);
      if(epoch!==callEpochRef.current)return;
      if(connected){
        const session=sessionRef.current;
        if(!session)throw Error('Voice link not ready. / 通话尚未就绪。');
        if(voiceProvider==='gemini'){session.sendRealtimeInput({video:{mimeType:'image/jpeg',data}});session.sendRealtimeInput({text:'The user has just shared a photo during this call. React to the actual image naturally in character.'});}
        else if(!session.sendRealtimeInput({image:data,text:'The user shares this image during the call. React in character.'}))throw Error('Wait until the character finishes speaking, then resend. / 请等角色说完后重发图片。');
        setLiveTranscript(prev=>[...prev.slice(-8),{role:'user',text:'[Photo shared / 已分享图片]'}]);
      }else{setPendingPhoto(data);setShowRecipientModal(true);}
    }catch(e){setConnectionError(e instanceof Error?e.message:'Image sharing failed.');}
  };
  const handlePhotoRecipientSelect = (callerId: string) => {
      setShowRecipientModal(false);
      const selectedCaller = getCallerById(callerId) || PRIMARY_CALLER;
      const activeCaller = { ...hydrateCallerForConversation(selectedCaller), initialImage: pendingPhoto || undefined };
      startConversation(activeCaller);
  };

  const handleGamePartnerSelect = (callerId: string) => {
      setShowGameSelector(false);
      gameEventAt.current=0;
      callContact(callerId, true); 
  };

  const handleGameEvent = (eventText: string) => {
      if(appState!==AppState.CONNECTED||!sessionRef.current)return;
      const important=/starting|level|game over|milestone|won|retry/i.test(eventText);
      const now=Date.now();
      if(voiceProvider!=='qwen'&&(important||now-gameEventAt.current>12000)){
        try{sessionRef.current.sendRealtimeInput({text:`[GAME EVENT: ${gameKind}] ${eventText} Respond briefly in character, without interrupting unnecessarily.`});gameEventAt.current=now;}catch{}
      }

      if (eventText.includes("leveled up") || eventText.includes("Snake milestone")) {
          const id = currentCallerIdRef.current;
          if (WORLD.gameAffinityIds.includes(id)) {
             transactGift(state=>({ok:true,state:addAffinity(state,id,1)}));
          }
      }
  };

  const handleManualCall = () => callContact(WORLD.primaryContactId);
  const handleCallMaster = () => callContact(IS_DOCTOR_WORLD?'master_missy':WORLD.primaryContactId);
  const handleCallRiver = () => callContact(IS_DOCTOR_WORLD?'river_song':WORLD.primaryContactId);

  const coreContacts = CORE_CONTACT_IDS
    .map(id => getCallerById(id))
    .filter(Boolean) as CallerIdentity[];
  const unlockedContacts = getAllKnownCallers()
    .filter(c => !CORE_CONTACT_IDS.includes(c.id))
    .filter(c => !PERSONAL_ANCHOR_SLOTS.some(slot => slot.id === c.id))
    .filter(c => (incomingCounts[c.id] || 0) >= CONTACT_UNLOCK_THRESHOLD);
  const recentSignalLog = getAllKnownCallers()
    .filter(c => !CORE_CONTACT_IDS.includes(c.id))
    .filter(c => !PERSONAL_ANCHOR_SLOTS.some(slot => slot.id === c.id))
    .filter(c => (incomingCounts[c.id] || 0) > 0 && (incomingCounts[c.id] || 0) < CONTACT_UNLOCK_THRESHOLD)
    .sort((a, b) => (incomingCounts[b.id] || 0) - (incomingCounts[a.id] || 0))
    .slice(0, 4);

  const contactTone = (id: string) => {
    if (id === 'doctor') return 'border-cyan-400/70 bg-cyan-950/40 text-cyan-200';
    if (id === 'river_song') return 'border-yellow-400/70 bg-yellow-950/30 text-yellow-200';
    if (id === 'master_missy') return 'border-green-400/70 bg-green-950/30 text-green-200';
    if (id.startsWith('personal_anchor')) return 'border-pink-400/60 bg-pink-950/25 text-pink-100';
    return 'border-blue-400/50 bg-blue-950/25 text-blue-100';
  };

  const relationshipLabel = (id: string) => {
    const score = scoreOf(giftState,id);
    if (score >= 8) return 'Trusted Signal';
    if (score >= 5) return 'Known Contact';
    if (score >= 2) return 'Familiar Voice';
    return 'First Trace';
  };

  const callerStatus = (active: CallerIdentity = caller) => {
    const worldStatus=(WORLD.status as Record<string,string>)[active.id];
    if(worldStatus)return worldStatus;
    if(!IS_DOCTOR_WORLD)return active.name+': Signal available';
    if (active.id.startsWith('personal_anchor')) return `${active.name}: Ordinary life disrupted`;
    if (active.type === 'EARTH') return `${active.name}: Earth signal unstable`;
    if (active.type === 'VILLAIN') return `${active.name}: Threat detected`;
    return `${active.name}: Signal drifting`;
  };

  const currentCrisis = caller.currentScenario || caller.adventure || (appState === AppState.CONNECTED ? (IS_DOCTOR_WORLD?'Temporal Rift Detected':'Signal detected') : (IS_DOCTOR_WORLD?'Awaiting anomaly':'Awaiting signal'));

  const toggleFavorite = (id: string) => {
    const next = favoriteContacts.includes(id)
      ? favoriteContacts.filter(item => item !== id)
      : [...favoriteContacts, id];
    setFavoriteContacts(next);
    worldStorage.setItem('favorite_contacts', JSON.stringify(next));
  };

  const personalContacts = PERSONAL_ANCHOR_SLOTS
    .map(slot => getCallerById(slot.id))
    .filter(Boolean) as CallerIdentity[];
  const allDirectoryContacts = [...coreContacts, ...personalContacts, ...unlockedContacts];
  const giftContacts=[...new Map([...allDirectoryContacts,...(appState===AppState.CONNECTED?[caller]:[])].map(c=>[c.id,c])).values()];
  const openGiftPanel=()=>{
    setGiftRecipient(appState===AppState.CONNECTED?caller.id:WORLD.primaryContactId);
    setGiftPanelOpen(true);
  };
  const handleSendGift=(id:string,contactId:string)=>{
    if(!giftContacts.some(c=>c.id===contactId))return;
    const result=transactGift(state=>sendGift(state,id,contactId));
    if(!result)return;
    const item=giftItem(id)!;
    const name=giftContacts.find(c=>c.id===contactId)?.name||contactId;
    setGiftFeedback('已赠送 '+item.name+' 给 '+name+' · 库存 -1 · 好感度 +'+result.event.actual+(result.event.bonus===3?'（心仪礼物）':''));
    // All providers receive the verified transfer history on the next call.
    // Gemini/OpenAI can also receive a live reaction cue; no provider can mutate stock.
    if(appState===AppState.CONNECTED&&currentCallerIdRef.current===contactId&&voiceProvider!=='qwen'){
      try{sessionRef.current?.sendRealtimeInput({text:'[VERIFIED GAME EVENT] The user has given you '+item.en+(result.event.bonus===3?', your favorite gift. React warmly and distinctively in character.':'. Acknowledge it in character.')});}catch{}
    }
  };
  const handleTestReceive=(id:string,contactId:string)=>{
    if(!import.meta.env.DEV||!giftContacts.some(c=>c.id===contactId))return;
    const result=transactGift(state=>receiveGift(state,id,contactId));
    if(result)setGiftFeedback('本地测试：收到 '+giftItem(id)?.name+' · 库存 +1');
  };
  const filteredDirectoryContacts = allDirectoryContacts.filter(contact =>
    contact.name.toLowerCase().includes(contactSearch.toLowerCase()) ||
    relationshipLabel(contact.id).toLowerCase().includes(contactSearch.toLowerCase())
  );

  const handleSwipeStart = (e: React.TouchEvent<HTMLDivElement>) => {
    swipeStartXRef.current = e.touches[0].clientX;
  };

  const handleSwipeEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) return;
    const dx = e.changedTouches[0].clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (dx > 80 && appState === AppState.INCOMING_CALL) handleAnswerCall();
    if (dx < -80 && appState === AppState.INCOMING_CALL) setAppState(AppState.IDLE);
  };

  const renderMobileContactCard = (contact: CallerIdentity) => (
    <LongPressButton
      key={contact.id}
      onClick={() => callContact(contact.id)}
      onLongPress={() => toggleFavorite(contact.id)}
      className={`mobile-contact-card ${favoriteContacts.includes(contact.id) ? 'is-favorite' : ''}`}
      title="Tap to call. Long press to favorite."
    >
      <span className="mobile-contact-fav">{favoriteContacts.includes(contact.id) ? '★' : '☆'}</span>
      <span className="mobile-contact-name">{contact.name}</span>
      <span className="mobile-contact-level">{relationshipLabel(contact.id)}</span>
    </LongPressButton>
  );

  return (
    <div style={!IS_DOCTOR_WORLD?({'--world-accent':WORLD.theme?.accent||'#22d3ee','--world-secondary':WORLD.theme?.secondary||'#60a5fa'} as React.CSSProperties):undefined} className={`tardis-app-shell relative w-full h-screen bg-black overflow-hidden flex flex-col items-center justify-center text-white transition-all duration-100 ${isGlitching ? 'translate-x-1 grayscale' : ''}`}>
      <div className="absolute inset-0 z-50 crt-overlay h-full w-full pointer-events-none"></div>
      <div className="tardis-blue-background" aria-hidden="true"></div>
      <div className={appState!==AppState.IDLE?"cosmic-layer cosmic-layer-active":"cosmic-layer"} aria-hidden="true"><ParticleVisualizer analyser={analyserRef.current} outputAnalyser={outputAnalyserRef.current} isActive={appState===AppState.CONNECTED} isGlitching={isGlitching}/></div>
      {IS_DOCTOR_WORLD && <GhostTardis mobileVisible={appState===AppState.IDLE&&!giftPanelOpen&&!showAvatarEditor&&!editingContactId&&!showGameSelector&&!isGameActive&&!showRecipientModal&&!receivedPhotoData&&!permissionError&&!apiKeyError&&!connectionError} />}
      {appState === AppState.IDLE && <div className="desktop-engine-control" style={{position:'relative',zIndex:40,flexShrink:0,padding:'4px 8px',background:'#101827',color:'#a5f3fc',fontSize:'12px'}}>
        <label>VOICE ENGINE / 语音引擎 <select aria-label="Voice engine" value={voiceProvider} onChange={e => changeVoiceProvider(e.target.value as VoiceProvider)} style={{background:'#172554',color:'#fff',border:'1px solid #155e75',padding:'5px',borderRadius:'5px'}}>
          {VOICE_PROVIDERS.map(p => <option value={p.id} key={p.id}>{p.label}</option>)}
        </select></label>
        {voiceProvider === 'qwen' && <span style={{marginLeft:'8px'}}>Voice preview · 图片及自动解说暂不支持</span>}{voiceProvider==='openai'&&<span style={{marginLeft:'8px'}}>Voice preview · 通话中可分享图片（待实测）</span>}
      </div>}
      <aside className="fan-project-notice desktop-fan-notice" style={{position:'relative',zIndex:40,flexShrink:0,width:'100%',textAlign:'center',padding:'6px 12px',fontSize:'11px',lineHeight:1.4,color:'#cbd5e1',background:'#101827'}}>{WORLD.notice}</aside>
      
      {giftPanelOpen&&<GiftPanel state={giftState} contacts={giftContacts} initialRecipient={giftRecipient} lockedRecipient={appState===AppState.CONNECTED?caller.id:undefined} feedback={giftFeedback} onSend={handleSendGift} onReceiveTest={import.meta.env.DEV?handleTestReceive:undefined} onClose={()=>setGiftPanelOpen(false)}/>}
      {!giftPanelOpen&&giftFeedback&&<div role="status" style={{position:'fixed',bottom:90,left:12,right:12,zIndex:90,maxWidth:440,margin:'auto'}} className="rounded-xl bg-slate-950 border border-cyan-700 p-3 text-sm text-cyan-100 shadow-xl"><span>{giftFeedback}</span><div className="flex justify-end gap-3 mt-2"><button className="text-xs text-cyan-300" onClick={openGiftPanel}>查看库存</button><button className="text-xs text-slate-400" onClick={()=>setGiftFeedback('')}>关闭</button></div></div>}
      {showAvatarEditor && (
        <AvatarEditor 
            config={avatarConfig} 
            onChange={setAvatarConfig} 
            onClose={() => { saveAvatar(avatarConfig); setShowAvatarEditor(false); }} 
            apiKey={userApiKey}
            onApiKeyChange={handleApiKeyChange}
        />
      )}

      {showGameSelector && <GamePartnerSelector game={gameKind} onGameChange={setGameKind} provider={voiceProvider} connected={appState===AppState.CONNECTED} onSolo={()=>{setShowGameSelector(false);gameEventAt.current=0;setIsGameActive(true);}} onSelect={handleGamePartnerSelect} onCancel={() => setShowGameSelector(false)} />}
      {isGameActive && (gameKind==='fish' ? <FishGame onGameEvent={handleGameEvent} onClose={()=>setIsGameActive(false)}/> : <SnakeGame onGameEvent={handleGameEvent} onClose={()=>setIsGameActive(false)}/> )}

      {editingContactId && (
        <ContactEditor 
          id={editingContactId}
          initialName={customContacts[editingContactId]?.name || getCallerById(editingContactId)?.name || ""}
          initialPersona={customContacts[editingContactId]?.persona || ""}
          mode={PERSONAL_ANCHOR_SLOTS.some(slot => slot.id === editingContactId) ? 'personal' : 'override'}
          onSave={handleSaveContact}
          onClose={() => setEditingContactId(null)}
        />
      )}

      {showRecipientModal && ( <RecipientSelector onSelect={handlePhotoRecipientSelect} onCancel={() => { setShowRecipientModal(false); setPendingPhoto(null); }} /> )}
      {receivedPhotoData && ( <ReceivedPhotoOverlay description={receivedPhotoData.description} onClose={() => setReceivedPhotoData(null)} caller={caller} /> )}
      
      {permissionError && (
          <div className="absolute top-10 z-50 bg-red-900 border border-red-500 text-white p-4 rounded shadow-lg max-w-sm text-center">
              <p className="font-bold mb-2">MICROPHONE ACCESS DENIED</p>
              <p className="text-sm">TARDIS communications require audio input. Please allow microphone access in your browser settings and try again.</p>
              <button onClick={() => setPermissionError(false)} className="mt-4 px-4 py-1 bg-red-700 rounded text-xs">DISMISS</button>
          </div>
      )}

      {connectionError && (
        <div role="alert" className="absolute top-20 z-50 bg-red-950 border border-red-500 text-white p-4 rounded max-w-sm text-center">
          <p className="text-sm">{connectionError}</p>
          <button onClick={() => setConnectionError('')} className="mt-3 px-4 py-1 bg-red-700 rounded text-xs">DISMISS</button>
        </div>
      )}
      {apiKeyError && (
          <div className="absolute top-32 z-50 bg-yellow-900/90 border border-yellow-500 text-white p-4 rounded shadow-lg max-w-sm text-center">
              <p className="font-bold mb-2">PERSONAL ACCESS SECRET REQUIRED</p>
              <p className="text-sm">Enter your own deployment's TARDIS_ACCESS_TOKEN in Identity Matrix. Do not enter a provider API key.</p>
              <button onClick={() => setApiKeyError(false)} className="mt-4 px-4 py-1 bg-yellow-700 rounded text-xs">OK</button>
          </div>
      )}
      
      <input type="file" ref={fileInputRef} onChange={handlePhotoUpload} accept="image/*" className="hidden" />

      <div className="mobile-status-bar">
        <span>{mobileTime}</span>
        <span>{(IS_DOCTOR_WORLD?'TARDIS':WORLD.title)+': '+(appState === AppState.CONNECTED ? 'LINKED' : appState === AppState.INCOMING_CALL ? 'RINGING' : 'SCANNING')}</span>
        <span>{callerStatus()}</span>
      </div>

      {appState === AppState.INCOMING_CALL && (
        <div className="mobile-incoming-screen mobile-glass-screen" onTouchStart={handleSwipeStart} onTouchEnd={handleSwipeEnd}>
          <div className="mobile-incoming-pulse"></div>
          <p className="mobile-eyebrow">Incoming Transmission</p>
          <div className="mobile-call-avatar mobile-call-avatar-red">{caller.name.slice(0, 1)}</div>
          <h2>{caller.name}</h2>
          <p className="mobile-identity-line">{caller.type || 'UNKNOWN'} · encrypted voice link</p>
          <div className="mobile-current-location">
            <span>Current Location</span>
            <strong>{caller.type === 'EARTH' ? 'Earth / unstable local coordinates' : 'Unknown Star System'}</strong>
          </div>
          <p className="mobile-crisis-copy">{currentCrisis}</p>
          <div className="mobile-answer-slider">Swipe right to answer · left to decline</div>
          <div className="mobile-call-actions">
            <button className="mobile-decline" onClick={() => setAppState(AppState.IDLE)}>Decline</button>
            <button className="mobile-answer" onClick={handleAnswerCall}>Answer</button>
          </div>
        </div>
      )}

      {(appState === AppState.CONNECTED || appState === AppState.CONNECTING) && (
        <div className="mobile-active-call-screen mobile-glass-screen">
          <p className="mobile-eyebrow">{appState === AppState.CONNECTING ? 'Materializing Audio Channel' : 'Voice Link Established'}</p>
          <div className="mobile-call-particle-field"><div className="mobile-call-avatar">{caller.name.slice(0, 1)}</div></div>
          <h2>{caller.name}</h2>
          <p className="mobile-identity-line">{callerStatus()}</p>
          <p className="mobile-call-timer">{appState===AppState.CONNECTED?String(Math.floor(callSeconds/60)).padStart(2,'0')+':'+String(callSeconds%60).padStart(2,'0'):'Connecting…'}</p>
          <div className="mobile-waveform"><span></span><span></span><span></span><span></span><span></span></div>
          <div className="mobile-crisis-panel">
            <span>Current Crisis</span>
            <strong>{currentCrisis}</strong>
            <small>{IS_DOCTOR_WORLD?'English voice link':(WORLD.language||'English')+' voice link'}</small>
          </div>
          <div className="mobile-caption-toolbar">
            <button aria-pressed={captionsVisible} onClick={()=>setCaptionsVisible(v=>!v)} className={captionsVisible?'active':''}>{captionsVisible?'字幕开启 · Captions':'字幕关闭 · Captions'}</button>
          </div>
          {captionsVisible&&<div className="mobile-captions" aria-label="Live captions">
            {liveTranscript.length===0?<p className="mobile-caption-placeholder">Live captions appear when the selected voice service returns transcription.</p>:liveTranscript.slice(-5).map((item,index)=><p key={item.role+'-'+index} className={item.role==='model'?'from-character':'from-user'}><span>{item.role==='model'?caller.name:'You'}:</span> {item.text}</p>)}
          </div>}
          {appState===AppState.CONNECTED&&<div style={{display:'flex',justifyContent:'center',gap:8,margin:'8px 0'}}><button className="mobile-settings-button" disabled={voiceProvider==='qwen'} onClick={()=>fileInputRef.current?.click()}>📷 {voiceProvider==='qwen'?'图片暂不支持':'分享图片'}</button><button className="mobile-settings-button" onClick={()=>setShowGameSelector(true)}>🎮 小游戏</button></div>}
          <div className="mobile-call-control-dock">
            <button aria-label="Mute microphone" aria-pressed={muted} disabled={appState!==AppState.CONNECTED} onClick={toggleMute}>{muted?'🔇':'🎙'}<span>{muted?'取消静音':'静音'}</span></button>
            <button aria-label="Gift" className="gift" disabled={appState!==AppState.CONNECTED} onClick={openGiftPanel}>🎁<span>礼物</span></button>
            <button aria-label="Toggle captions" aria-pressed={captionsVisible} onClick={()=>setCaptionsVisible(v=>!v)}>▤<span>字幕</span></button>
            <button className="hangup" aria-label="End call" onClick={handleEndCall}><PhoneOffIcon/><span>挂断通话</span></button>
          </div>
        </div>
      )}

      <div className="tardis-main-frame relative z-20 w-full max-w-4xl h-full flex flex-col items-center justify-between py-12">
        <div className="mobile-world-heading"><p className="mobile-world-kicker">PERSONAL COMMUNICATION TERMINAL</p><h1>{WORLD.title}</h1><p>{WORLD.subtitle}</p></div>
        <div className="desktop-title text-center space-y-2 mt-8">
           <h1 style={!IS_DOCTOR_WORLD?{color:'var(--world-accent)'}:undefined} className={`text-4xl md:text-6xl font-['Audiowide'] text-cyan-400 tracking-wider shadow-[0_0_15px_rgba(34,211,238,0.5)] ${isGlitching ? 'opacity-50 blur-sm' : ''}`}>{WORLD.title}</h1>
           <p className="text-sm font-['Share_Tech_Mono'] text-blue-200 uppercase tracking-[0.2em]">{WORLD.subtitle}</p>
           {isGlitching && ( <p className="text-red-500 font-bold animate-pulse text-xs bg-black/80 inline-block px-2">⚠ SIGNAL UNSTABLE ⚠</p> )}
        </div>
        
        <div className="tardis-rotor relative w-80 h-80 flex items-center justify-center group/rotor">
           <div className={`absolute w-full h-full border-4 border-cyan-900/30 rounded-full animate-[spin_10s_linear_infinite] ${isGlitching ? 'border-red-900/50' : ''} group-hover/rotor:border-cyan-500/40 group-hover/rotor:shadow-[0_0_40px_rgba(34,211,238,0.2)] transition-all duration-500`}></div>
           <div className="absolute w-3/4 h-3/4 border-2 border-dashed border-cyan-500/20 rounded-full animate-[spin_15s_linear_infinite_reverse] group-hover/rotor:border-cyan-400/40 transition-all duration-500"></div>
           
           
           
           {appState === AppState.IDLE && (
               <div className="pilot-hologram absolute z-15 flex flex-col items-center animate-pulse cursor-pointer transition-transform hover:scale-110" onClick={() => setShowAvatarEditor(true)} title="Edit Hologram Identity">
                   <div className="relative flex flex-col items-center">
                       <PixelAvatar config={avatarConfig} scale={3} animate={true} />
                       <span className="text-[8px] text-cyan-600 mt-2 tracking-widest bg-black/50 px-1 rounded border border-cyan-900">PILOT ID</span>
                       <span className="text-[10px] text-white font-mono mt-1 uppercase mb-1">{avatarConfig.name || "TRAVELER"}</span>
                       
                       {/* API KEY STATUS INDICATOR BUTTON */}
                       <button 
                         className={`text-[8px] font-bold px-2 py-0.5 rounded border ${userApiKey ? 'bg-cyan-900/50 border-cyan-500 text-cyan-300' : 'bg-yellow-900/50 border-yellow-500 text-yellow-300 animate-pulse'}`}
                       >
                         {userApiKey ? "ACCESS SET" : "SET ACCESS"}
                       </button>
                   </div>
               </div>
           )}

           <div className="absolute z-20 text-center pointer-events-none">
              {appState === AppState.IDLE && ( <span className="rotor-idle-status text-blue-500/50 text-xs animate-pulse mt-28 block">Awaiting Input...</span> )}
              {appState === AppState.CONNECTING && ( <span className="text-orange-400 text-lg animate-pulse font-bold">MATERIALIZING...</span> )}
              {appState === AppState.INCOMING_CALL && (
                 <div className="flex flex-col items-center gap-2">
                    <div className="w-16 h-16 bg-red-500 rounded-full animate-ping absolute opacity-20"></div>
                    <span className="text-red-500 font-bold text-xl animate-bounce">INCOMING TRANSMISSION</span>
                    <span className="text-sm text-red-300 font-mono border border-red-900 bg-black/50 px-2 py-1 rounded">ORIGIN: {caller.name.toUpperCase()}</span>
                 </div>
              )}
              {appState === AppState.CONNECTED && (
                 <div className="flex flex-col items-center gap-1">
                    <span className={`${isGlitching ? 'text-red-500' : 'text-cyan-300'} font-bold tracking-widest text-xs transition-colors`}>{isGlitching ? 'SIGNAL CRITICAL' : 'LINK ESTABLISHED'}</span>
                    <span className="text-cyan-600 text-[10px]">{caller.name}</span>
                 </div>
              )}
           </div>
        </div>

        {appState === AppState.IDLE && (
          <div className="mobile-contact-rail">
            {coreContacts.map(renderMobileContactCard)}
            {personalContacts.map(renderMobileContactCard)}
            {unlockedContacts.map(renderMobileContactCard)}
            {personalContacts.length === 0 && (
              <button className="mobile-contact-card mobile-add-card" onClick={() => setEditingContactId(PERSONAL_ANCHOR_SLOTS[0].id)}>
                <span className="mobile-contact-name">+ Ordinary Anchor</span>
                <span className="mobile-contact-level">Mom · Friend · Classmate</span>
              </button>
            )}
          </div>
        )}

        {appState===AppState.IDLE&&<div className="mobile-quick-actions">
          <button onClick={openGiftPanel}>🎁 <span>Gift Locker · 礼物舱</span></button>
          <button onClick={()=>setShowGameSelector(true)}>🎮 <span>Mini Games · 小游戏</span></button>
          <button onClick={()=>setShowAvatarEditor(true)}>✦ <span>{userApiKey?'Identity Matrix':'Set Access · 配置口令'}</span></button>
        </div>}
        <div className="mobile-tab-panel">
          {mobileTab === 'contacts' && (
            <div>
              <h2>━━ Core Contacts ━━</h2>
              <input value={contactSearch} onChange={e => setContactSearch(e.target.value)} placeholder="Search directory..." />
              <div className="mobile-directory-list">
                {filteredDirectoryContacts.map(contact => (
                  <LongPressButton key={contact.id} onClick={() => callContact(contact.id)} onLongPress={() => toggleFavorite(contact.id)} className="mobile-directory-row">
                    <div><strong>{favoriteContacts.includes(contact.id) ? '★ ' : ''}{contact.name}</strong><span>{relationshipLabel(contact.id)}</span></div>
                    <small>{CORE_CONTACT_IDS.includes(contact.id) ? 'Core Contacts' : contact.id.startsWith('personal_anchor') ? 'Ordinary Anchors' : 'Unlocked Contacts'}</small>
                  </LongPressButton>
                ))}
              </div>
              <h2>━━ Ordinary Anchors ━━</h2>
              <div className="mobile-anchor-grid">
                {PERSONAL_ANCHOR_SLOTS.map(slot => (
                  <button key={slot.id} onClick={() => setEditingContactId(slot.id)}>
                    <strong>{customContacts[slot.id]?.name || slot.label}</strong>
                    <span>{customContacts[slot.id]?.persona ? 'Edit ordinary contact' : 'Add family / friend / classmate'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {mobileTab === 'events' && (
            <div>
              <h2>━━ Event Signals ━━</h2>
              <p className="mobile-panel-copy">Random callers become active contacts after 3 answered transmissions. Current trace: {recentSignalLog.length || 0} partial signals.</p>
              {recentSignalLog.map(contact => <p key={contact.id} className="mobile-event-row">{contact.name}<span>{incomingCounts[contact.id] || 0}/{CONTACT_UNLOCK_THRESHOLD}</span></p>)}
            </div>
          )}
          {mobileTab === 'memory' && (
            <div>
              <h2>━━ Memory Core ━━</h2>
              <p className="mobile-panel-copy">Relationship memory is stored locally in this browser. It keeps the characters familiar without uploading your personal history to this site.</p>
              <button className="mobile-settings-button" onClick={openGiftPanel}>🎁 礼物与库存 / Gift Locker</button>
              {allDirectoryContacts.slice(0, 8).map(contact => <p key={contact.id} className="mobile-event-row">{contact.name}<span>{relationshipLabel(contact.id)}</span></p>)}
            </div>
          )}
          {mobileTab === 'settings' && (
            <div>
              <h2>━━ Settings ━━</h2>
              <label className="mobile-engine-label">VOICE ENGINE / 语音引擎<select aria-label="Mobile voice engine" value={voiceProvider} onChange={e=>changeVoiceProvider(e.target.value as VoiceProvider)}>{VOICE_PROVIDERS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
              <button className="mobile-settings-button" onClick={() => setShowAvatarEditor(true)}>{userApiKey ? 'Access set / Edit Identity' : 'Set personal access secret'}</button>
              <button className="mobile-settings-button" onClick={() => fileInputRef.current?.click()}>Send Image to a Contact</button>
              <button className="mobile-settings-button" onClick={openGiftPanel}>🎁 礼物与库存 / Gift Locker</button>
              <button className="mobile-settings-button" onClick={() => setShowGameSelector(true)}>Start Mini Game</button>
            </div>
          )}
        </div>

        <p className="mobile-fan-notice">{WORLD.notice}</p>
        <div className="mobile-scroll-spacer" aria-hidden="true" />

        <div className="desktop-panels w-full max-w-5xl px-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.9fr] gap-4">
            <section className="border border-cyan-800/70 bg-black/50 backdrop-blur-md rounded-2xl p-4 shadow-[0_0_30px_rgba(0,180,255,0.12)]">
              <div className="flex items-center justify-between gap-3 border-b border-cyan-900/70 pb-3 mb-3">
                <div>
                  <h2 className="font-['Audiowide'] text-cyan-300 tracking-[0.18em] text-sm md:text-base">{WORLD.directoryTitle}</h2>
                  <p className="text-[10px] text-cyan-700 uppercase tracking-widest">Call trusted contacts · ordinary anchors · unlocked transmissions</p>
                </div>
                <button
                  onClick={() => setShowAvatarEditor(true)}
                  className={`px-3 py-2 rounded-lg border text-[10px] font-bold tracking-widest ${userApiKey ? 'border-cyan-500/60 text-cyan-200 bg-cyan-950/40' : 'border-yellow-500/70 text-yellow-200 bg-yellow-950/50 animate-pulse'}`}
                >
                  {userApiKey ? 'ACCESS SET' : 'SET ACCESS'}
                </button>
              </div>

              {appState === AppState.IDLE && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                    {coreContacts.map(contact => (
                      <button
                        key={contact.id}
                        onClick={() => callContact(contact.id)}
                        className={`group min-h-[92px] rounded-xl border p-3 text-left transition-all hover:-translate-y-1 hover:shadow-[0_0_25px_rgba(34,211,238,0.25)] ${contactTone(contact.id)}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.25em] opacity-60">Core Contact</p>
                            <p className="font-['Audiowide'] text-sm leading-tight mt-1">{contact.name.replace('Unknown (', '').replace(')', '')}</p>
                          </div>
                          <span className="text-[10px] border border-current/30 rounded-full px-2 py-0.5 opacity-70">LV {scores[contact.id] || 1}</span>
                        </div>
                        <p className="text-[10px] mt-3 opacity-70 leading-snug">Voice link ready. Tap to call.</p>
                      </button>
                    ))}
                  </div>

                  <div className="rounded-xl border border-pink-500/20 bg-pink-950/10 p-3 mb-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="font-['Audiowide'] text-pink-200 text-xs tracking-[0.18em]">ORDINARY ANCHORS</p>
                        <p className="text-[10px] text-pink-300/50 uppercase tracking-widest">Max 3. Family/friends only. They highlight your hidden life.</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {PERSONAL_ANCHOR_SLOTS.map(slot => {
                        const data = customContacts[slot.id];
                        const ready = Boolean(data?.name);
                        return (
                          <div key={slot.id} className={`rounded-xl border p-3 ${ready ? contactTone(slot.id) : 'border-gray-700/70 bg-gray-950/50 text-gray-400'}`}>
                            <p className="text-[9px] uppercase tracking-[0.22em] opacity-60">{slot.label}</p>
                            <p className="font-bold text-sm mt-1 truncate">{ready ? data.name : 'Empty Slot'}</p>
                            <p className="text-[10px] opacity-60 mt-1 h-8 leading-snug">{ready ? (data.persona || 'Ordinary person who knows your daily life.') : slot.hint}</p>
                            <div className="flex gap-2 mt-3">
                              <button
                                onClick={() => ready ? callContact(slot.id) : setEditingContactId(slot.id)}
                                className="flex-1 rounded-lg border border-current/40 px-2 py-1.5 text-[10px] font-bold hover:bg-white/10 transition"
                              >
                                {ready ? 'CALL' : 'ADD'}
                              </button>
                              <button
                                onClick={() => setEditingContactId(slot.id)}
                                className="rounded-lg border border-current/20 px-2 py-1.5 text-[10px] hover:bg-white/10 transition"
                              >
                                EDIT
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <button onClick={openGiftPanel} className="rounded-xl border border-amber-400/50 bg-amber-950/25 p-3 text-amber-200 hover:bg-amber-900/40 transition"><div className="text-2xl mb-1">🎁</div><p className="text-[10px] font-bold tracking-widest">GIFT LOCKER</p></button>
                    <button onClick={() => setShowGameSelector(true)} className="rounded-xl border border-green-400/50 bg-green-950/25 p-3 text-green-200 hover:bg-green-900/40 hover:-translate-y-0.5 transition">
                      <div className="flex justify-center mb-1"><GamepadIcon /></div>
                      <p className="text-[10px] font-bold tracking-widest">MINI GAME</p>
                    </button>
                    <button onClick={() => fileInputRef.current?.click()} className="rounded-xl border border-blue-400/50 bg-blue-950/25 p-3 text-blue-200 hover:bg-blue-900/40 hover:-translate-y-0.5 transition">
                      <div className="flex justify-center mb-1"><CameraIcon /></div>
                      <p className="text-[10px] font-bold tracking-widest">SEND IMAGE</p>
                    </button>
                    <button onClick={() => setShowAvatarEditor(true)} className="rounded-xl border border-cyan-400/50 bg-cyan-950/25 p-3 text-cyan-200 hover:bg-cyan-900/40 hover:-translate-y-0.5 transition">
                      <div className="flex justify-center mb-1"><UserIcon /></div>
                      <p className="text-[10px] font-bold tracking-widest">IDENTITY</p>
                    </button>
                  </div>
                </>
              )}

              {appState === AppState.INCOMING_CALL && (
                <div className="rounded-2xl border border-red-500/70 bg-red-950/30 p-5 text-center shadow-[0_0_45px_rgba(239,68,68,0.18)]">
                  <p className="font-['Audiowide'] text-red-300 tracking-[0.25em] animate-pulse">INCOMING TRANSMISSION</p>
                  <p className="text-2xl text-white mt-2">{caller.name}</p>
                  <p className="text-xs text-red-200/70 mt-2 line-clamp-2">{caller.currentScenario || caller.adventure || 'Signal content encrypted.'}</p>
                  <div className="flex justify-center gap-4 mt-5">
                    <button onClick={handleAnswerCall} className="px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-['Audiowide'] tracking-widest shadow-[0_0_30px_rgba(249,115,22,0.35)]">ANSWER</button>
                    <button onClick={() => setAppState(AppState.IDLE)} className="px-6 py-3 rounded-xl border border-red-500/60 text-red-200 hover:bg-red-900/40 font-['Audiowide'] tracking-widest">DECLINE</button>
                  </div>
                </div>
              )}

              {(appState === AppState.CONNECTED || appState === AppState.CONNECTING) && (
                <div className="rounded-2xl border border-cyan-500/60 bg-cyan-950/20 p-5 text-center">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-cyan-500">Active Link</p>
                  <p className="text-xl text-cyan-100 mt-1">{caller.name}</p>
                  <p className="text-[10px] text-cyan-600 mt-1">{appState === AppState.CONNECTING ? 'Materializing audio channel...' : 'Signal locked. Speak naturally.'}</p>
                  <div className="flex justify-center gap-4 mt-5">
                    <button onClick={handleEndCall} className="px-6 py-3 rounded-xl bg-red-900/80 border border-red-400 text-red-100 hover:bg-red-800 font-['Audiowide'] tracking-widest">SEVER LINK</button>
                    <button onClick={() => fileInputRef.current?.click()} className="px-4 py-3 rounded-xl border border-cyan-400/60 text-cyan-100 hover:bg-cyan-900/40 font-['Audiowide'] tracking-widest text-xs">SEND IMAGE</button>
                    {appState===AppState.CONNECTED&&<button onClick={()=>setShowGameSelector(true)} className="px-4 py-3 rounded-xl border border-green-500/60 text-green-200 text-xs">🎮 MINI GAME</button>}
                    {appState===AppState.CONNECTED&&<button onClick={openGiftPanel} className="px-4 py-3 rounded-xl border border-amber-500/60 text-amber-200 text-xs">🎁 GIFT</button>}
                  </div>
                </div>
              )}
            </section>

            <aside className="border border-blue-800/60 bg-black/45 backdrop-blur-md rounded-2xl p-4 shadow-[0_0_30px_rgba(59,130,246,0.1)] max-h-[44vh] overflow-y-auto">
              <h2 className="font-['Audiowide'] text-blue-200 tracking-[0.18em] text-sm">SIGNAL LOG</h2>
              <p className="text-[10px] text-blue-400/60 uppercase tracking-widest mt-1">Random callers join your directory after 3 answered calls.</p>

              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-[10px] text-cyan-400 uppercase tracking-[0.22em] mb-2">Unlocked Contacts</p>
                  {unlockedContacts.length === 0 ? (
                    <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-3 text-[11px] text-gray-500 leading-relaxed">
                      No random caller has reached 3 answered calls yet. Let the universe interrupt you a few more times.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {unlockedContacts.map(contact => (
                        <button key={contact.id} onClick={() => callContact(contact.id)} className="w-full rounded-xl border border-blue-500/40 bg-blue-950/20 p-3 text-left hover:bg-blue-900/40 transition">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-blue-100 truncate">{contact.name}</span>
                            <span className="text-[9px] text-blue-400">{incomingCounts[contact.id] || 0} CALLS</span>
                          </div>
                          <p className="text-[10px] text-blue-300/50 mt-1 uppercase tracking-widest">Saved to directory</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[10px] text-orange-300 uppercase tracking-[0.22em] mb-2">Almost Traceable</p>
                  {recentSignalLog.length === 0 ? (
                    <div className="rounded-xl border border-gray-800 bg-gray-950/40 p-3 text-[11px] text-gray-500">No partial traces yet.</div>
                  ) : (
                    <div className="space-y-2">
                      {recentSignalLog.map(contact => {
                        const count = incomingCounts[contact.id] || 0;
                        return (
                          <div key={contact.id} className="rounded-xl border border-orange-500/25 bg-orange-950/10 p-3">
                            <div className="flex justify-between gap-2 text-xs">
                              <span className="text-orange-100 truncate">{contact.name}</span>
                              <span className="text-orange-300">{count}/{CONTACT_UNLOCK_THRESHOLD}</span>
                            </div>
                            <div className="h-1.5 bg-black/60 rounded-full overflow-hidden mt-2 border border-orange-900/40">
                              <div className="h-full bg-orange-400 transition-all" style={{ width: `${Math.min(100, (count / CONTACT_UNLOCK_THRESHOLD) * 100)}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>

          <div className="mt-3 flex flex-wrap justify-between gap-2 text-[10px] text-cyan-700 font-mono uppercase tracking-widest">
            <span>FREQ: {isGlitching ? 'DRIFTING...' : (appState === AppState.CONNECTED ? 'LOCKED' : 'SCANNING')}</span>
            <span>Hidden identity protocol: ordinary contacts remain ordinary.</span>
          </div>
        </div>
      </div>

      <nav className="mobile-bottom-dock" aria-label="Mobile navigation">
        <button className={mobileTab === 'contacts' ? 'active' : ''} onClick={() => setMobileTab('contacts')}>📞<span>通讯录</span></button>
        <button aria-label="Gift locker" onClick={openGiftPanel}>🎁<span>礼物</span></button>
        <button className={mobileTab === 'events' ? 'active' : ''} onClick={() => setMobileTab('events')}>🌌<span>事件</span></button>
        <button className={mobileTab === 'memory' ? 'active' : ''} onClick={() => setMobileTab('memory')}>🧠<span>记忆</span></button>
        <button className={mobileTab === 'settings' ? 'active' : ''} onClick={() => setMobileTab('settings')}>⚙<span>设置</span></button>
      </nav>
    </div>
  );
};
export default App;
