
import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { SPRITE_PALETTE, SPRITE_ROWS, SPRITE_ALPHABET } from './travelerSprite';

export interface AvatarConfig {
  gender: 'male' | 'female';
  skinTone: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  hairStyle: number;
  name?: string; // New field for user name
}

interface PixelAvatarProps {
  config: AvatarConfig;
  scale?: number;
  animate?: boolean;
}

export const DEFAULT_AVATAR: AvatarConfig = {
  gender: 'female',
  skinTone: '#ffdbac',
  hairColor: '#5a3030',
  shirtColor: '#3e3f5b',
  pantsColor: '#4d3032',
  hairStyle: 1,
  name: 'Traveler'
};

// The artwork uses an indexed palette rather than an external image URL.
// Recolor only the selected material; outlines, scarf and buttons stay intact.
const anchorColors = [[0,0,0],[90,48,48],[249,188,136],[62,63,91],[77,48,50]];
const hexRgb = (hex: string, fallback: number[]) => {
  const value = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '';
  return value ? [1,3,5].map(i=>parseInt(value.slice(i,i+2),16)) : fallback;
};
const clamp = (n: number) => Math.max(0,Math.min(255,Math.round(n)));

export const PixelAvatar: React.FC<PixelAvatarProps> = ({ config, scale = 4, animate = false }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = 48;
    canvas.height = 88;
    ctx.imageSmoothingEnabled = false;
    const colors = [
      anchorColors[0],hexRgb(config.hairColor,anchorColors[1]),
      hexRgb(config.skinTone,anchorColors[2]),hexRgb(config.shirtColor,anchorColors[3]),
      hexRgb(config.pantsColor,anchorColors[4])
    ];
    const palette = SPRITE_PALETTE.map(([group,r,g,b]) => {
      const source = [r,g,b];
      if (!group) return 'rgb('+source.join(',')+')';
      const anchor = anchorColors[group], target = colors[group];
      const light = (r*.2126+g*.7152+b*.0722)/(anchor[0]*.2126+anchor[1]*.7152+anchor[2]*.0722);
      const mapped = source.map((v,i)=>clamp(target[i]*light + (v-anchor[i]*light)*.38));
      return 'rgb('+mapped.join(',')+')';
    });
    const draw = (bob: number, blink: boolean) => {
      ctx.clearRect(0,0,48,88);
      const pixel = (x:number,y:number,index:number) => {
        if(index<0||index>=palette.length)return;
        ctx.fillStyle=palette[index];ctx.fillRect(x+4,y+bob+1,1,1);
      };
      // Optional longer side locks and bun behind the base sprite.
      const hair = ((Number(config.hairStyle)||0)%4+4)%4;
      if(hair===0||hair===2){
        const length=hair===2?51:35;
        for(let y=20;y<length;y++){
          for(let x=4;x<=10;x++) if(x>=5+(y%5===0?1:0)) pixel(x,y,x===5||x===10?30:(x===7?24:28));
          for(let x=29;x<=35;x++) if(x<=34-(y%5===0?1:0)) pixel(x,y,x===34||x===29?30:(x===31?24:28));
        }
      }
      if(hair===3){
        for(let y=0;y<10;y++) for(let x=13;x<26;x++)
          if(((x-19.5)/6.5)**2+((y-4.5)/4.5)**2<=1)pixel(x,y,y<3?24:29);
      }
      for(let y=0;y<SPRITE_ROWS.length;y++){
        const row=SPRITE_ROWS[y];
        for(let x=0;x<row.length;x++){
          const index=SPRITE_ALPHABET.indexOf(row[x]);
          if(index<0)continue;
          // Make the short cut a little tidier, without removing the face.
          if(hair===1 && y<17 && (x<5||x>35)) continue;
          pixel(x,y,index);
        }
      }
      if(blink){
        // Brief, restrained blink over each eye.
        for(const [x,y,w] of [[13,25,5],[24,23,5]]){
          for(let i=0;i<w;i++)pixel(x+i,y,34);
        }
      }
    };
    draw(0,false);
    if(!animate)return;
    let raf=0,last=-1;
    const tick=(now:number)=>{
      const step=Math.floor(now/180)%24;
      if(step!==last){last=step;draw(Math.floor(step/4)%2,step===21);}
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(raf);
  },[config,animate]);

  return <canvas ref={canvasRef} className="pixel-art" aria-label={config.name || 'Traveler avatar'} style={{ imageRendering:'pixelated',width:Math.round(20*scale),height:Math.round(36.67*scale),maxWidth:'100%',objectFit:'contain' }} />;
};

interface AvatarEditorProps {
    config: AvatarConfig;
    onChange: (newConfig: AvatarConfig) => void;
    onClose: () => void;
    apiKey: string;
    onApiKeyChange: (key: string) => void;
}

export const AvatarEditor: React.FC<AvatarEditorProps> = ({ config, onChange, onClose, apiKey, onApiKeyChange }) => {
    
    const closeRef=useRef(onClose);
    closeRef.current=onClose;
    useEffect(()=>{
      const oldBody=document.body.style.overflow;
      const oldRoot=document.documentElement.style.overflow;
      document.body.style.overflow='hidden';
      document.documentElement.style.overflow='hidden';
      const key=(e:KeyboardEvent)=>{if(e.key==='Escape')closeRef.current();};
      window.addEventListener('keydown',key);
      return()=>{document.body.style.overflow=oldBody;document.documentElement.style.overflow=oldRoot;window.removeEventListener('keydown',key);};
    },[]);
    const update = (key: keyof AvatarConfig, value: any) => {
        onChange({ ...config, [key]: value });
    };

    const skinTones = ['#ffdbac', '#f1c27d', '#e0ac69', '#8d5524', '#c68642', '#3e2723'];
    const hairColors = ['#5a3030', '#27222b', '#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#8e44ad', '#2c3e50', '#ecf0f1', '#e67e22'];
    const clothesColors = ['#3e3f5b', '#4d3032', '#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#34495e', '#ffffff', '#000000'];

    return createPortal(
        <div className="identity-modal-shell" role="dialog" aria-modal="true" aria-labelledby="identity-heading">
            <div className="identity-modal-card relative w-full max-w-md bg-gray-900 border-2 border-cyan-500 rounded-xl shadow-[0_0_30px_rgba(34,211,238,0.3)]">
                <header className="identity-modal-header">
                  <h2 id="identity-heading" className="font-['Audiowide'] text-cyan-400 text-center tracking-widest">IDENTITY MATRIX</h2>
                  <button type="button" aria-label="Close identity editor" onClick={onClose}>×</button>
                </header>
                <div className="identity-modal-body">
                
                <div className="flex flex-col md:flex-row gap-8 items-center justify-center mb-6">
                    <div className="flex flex-col items-center gap-4 w-full md:w-1/2">
                        <div className="p-4 bg-cyan-900/30 rounded-lg border border-cyan-700">
                            <PixelAvatar config={config} scale={5} animate={true} />
                        </div>
                        
                        {/* NAME INPUT */}
                        <div className="w-full">
                            <label className="text-[10px] text-cyan-500 font-mono tracking-wider block mb-1">DESIGNATION (NAME)</label>
                            <input 
                                type="text" 
                                value={config.name || ''} 
                                onChange={(e) => update('name', e.target.value)}
                                placeholder="Enter Name..."
                                className="w-full bg-black/50 border border-cyan-700 rounded px-2 py-1 text-cyan-300 font-mono text-sm focus:border-cyan-400 outline-none uppercase"
                            />
                        </div>

                         {/* API KEY INPUT */}
                         <div className="w-full pt-4 border-t border-cyan-900/50 mt-2">
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-[10px] text-yellow-500 font-mono tracking-wider block">QUANTUM KEY (PERSONAL ACCESS SECRET)</label>
                                <span className="text-[8px] text-gray-500">🔒 SESSION ONLY</span>
                            </div>
                            <input 
                                type="password" autoComplete="off" spellCheck={false} 
                                value={apiKey} 
                                onChange={(e) => onApiKeyChange(e.target.value)}
                                placeholder="Enter TARDIS_ACCESS_TOKEN..."
                                className="w-full bg-black/50 border border-yellow-700/50 rounded px-2 py-1 text-yellow-300 font-mono text-sm focus:border-yellow-400 outline-none"
                            />
                            <p className="text-[8px] text-gray-500 mt-1">Use your personal deployment secret, NOT a provider API key. The provider key stays on your own server.</p>
                        </div>
                    </div>
                    
                    <div className="space-y-4 w-full md:w-1/2">
                        {/* Gender */}
                        <div className="flex gap-2 justify-center">
                            <button onClick={() => update('gender', 'male')} className={`px-4 py-1 rounded border ${config.gender === 'male' ? 'bg-cyan-600 border-cyan-400' : 'border-gray-600 text-gray-400'}`}>MALE</button>
                            <button onClick={() => update('gender', 'female')} className={`px-4 py-1 rounded border ${config.gender === 'female' ? 'bg-pink-600 border-pink-400' : 'border-gray-600 text-gray-400'}`}>FEMALE</button>
                        </div>

                         {/* Hair Style */}
                         <div className="flex items-center justify-between bg-black/50 p-2 rounded">
                            <span className="text-xs text-cyan-300">HAIR STYLE</span>
                            <div className="flex gap-2">
                                <button onClick={() => update('hairStyle', (config.hairStyle + 3) % 4)} className="text-cyan-400 font-bold">&lt;</button>
                                <span className="w-4 text-center">{config.hairStyle + 1}</span>
                                <button onClick={() => update('hairStyle', (config.hairStyle + 1) % 4)} className="text-cyan-400 font-bold">&gt;</button>
                            </div>
                        </div>

                        {/* Colors */}
                        <ColorPicker label="SKIN" colors={skinTones} selected={config.skinTone} onSelect={(c) => update('skinTone', c)} />
                        <ColorPicker label="HAIR" colors={hairColors} selected={config.hairColor} onSelect={(c) => update('hairColor', c)} />
                        <ColorPicker label="SHIRT" colors={clothesColors} selected={config.shirtColor} onSelect={(c) => update('shirtColor', c)} />
                        <ColorPicker label="PANTS" colors={clothesColors} selected={config.pantsColor} onSelect={(c) => update('pantsColor', c)} />
                    </div>
                </div>

                </div>
                <footer className="identity-modal-footer"><button onClick={onClose} className="w-full py-3 bg-cyan-700 hover:bg-cyan-600 text-white font-['Audiowide'] rounded border border-cyan-400 tracking-widest shadow-[0_0_15px_rgba(34,211,238,0.5)]">
                    CONFIRM IDENTITY
                </button></footer>
            </div>
        </div>, document.body
    );
};

const ColorPicker = ({ label, colors, selected, onSelect }: { label: string, colors: string[], selected: string, onSelect: (c: string) => void }) => (
    <div className="space-y-1">
        <span className="text-[10px] text-cyan-500 font-mono tracking-wider">{label}</span>
        <div className="flex flex-wrap gap-1">
            {colors.map(c => (
                <button 
                    key={c} 
                    onClick={() => onSelect(c)}
                    className={`w-6 h-6 rounded-sm border ${selected === c ? 'border-white scale-110' : 'border-transparent opacity-70'} transition-all`}
                    style={{ backgroundColor: c }}
                />
            ))}
        </div>
    </div>
);
