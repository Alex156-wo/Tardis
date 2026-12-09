
import React, { useEffect, useRef, useState } from 'react';
import { SPRITE_PALETTE, SPRITE_ROWS, SPRITE_ALPHABET } from './travelerSprite';
import { HAIRSTYLES, OUTFITS, EXPRESSIONS, ACCESSORIES, hairIndex, outfitIndex, expressionIndex, validAccessories, validImported, drawBackHair, drawFrontHair, drawOutfit, drawExpression, drawAccessories, type AccessoryId, type ImportedAccessory } from './avatarWardrobe';

export interface AvatarConfig {
  gender: 'male' | 'female';
  skinTone: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  hairStyle: number;
  outfit?: number;
  expression?: number;
  accessories?: AccessoryId[];
  importedAccessory?: ImportedAccessory;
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
  outfit: 0,
  expression: 0,
  accessories: [],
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
    const hair=hairIndex(config.hairStyle), outfit=outfitIndex(config.outfit), expression=expressionIndex(config.expression);
    const imported=validImported(config.importedAccessory);
    const accessories=validAccessories(config.accessories);
    const importedImage=imported ? new Image() : null;
    let disposed=false;
    const draw = (bob: number, blink: boolean) => {
      ctx.clearRect(0,0,48,88);
      const paint = (x:number,y:number,color:string) => {
        ctx.fillStyle=color; ctx.fillRect(x+4,y+bob+1,1,1);
      };
      drawBackHair(paint,hair,palette);
      for(let y=0;y<SPRITE_ROWS.length;y++){
        const row=SPRITE_ROWS[y];
        for(let x=0;x<row.length;x++){
          const i=SPRITE_ALPHABET.indexOf(row[x]);
          if(i<0||i>=palette.length)continue;
          if(hair===1 && y<17 && (x<5||x>35)) continue;
          // Recolor the brown outline/highlights of the hair, but not the skin or eyes.
          const source=SPRITE_PALETTE[i];
          let color=palette[i];
          if(y<22&&source[0]===0&&i>=12&&i<=22)color=palette[24+Math.min(7,Math.max(0,Math.round((i-12)*.7)))];
          // Preserve source garment contours, use the selected dye with its original shading.
          paint(x,y,color);
        }
      }
      drawOutfit(paint,outfit,palette);
      drawFrontHair(paint,hair,palette);
      drawExpression(paint,expression,palette,blink);
      drawAccessories(paint,accessories);
      if(imported&&importedImage?.complete&&importedImage.naturalWidth>0){
        const h=Math.max(1,Math.round(imported.width*importedImage.naturalHeight/importedImage.naturalWidth));
        ctx.drawImage(importedImage,imported.x,imported.y+bob,imported.width,h);
      }
    };
    if(importedImage&&imported){
      importedImage.onload=()=>{if(!disposed)draw(0,false);};
      importedImage.src=imported.data;
    }
    draw(0,false);
    if(!animate)return()=>{disposed=true;if(importedImage)importedImage.onload=null;};
    let raf=0,last=-1;
    const tick=(now:number)=>{
      const step=Math.floor(now/180)%24;
      if(step!==last){last=step;draw(Math.floor(step/4)%2,step===21);}
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return()=>{disposed=true;cancelAnimationFrame(raf);if(importedImage)importedImage.onload=null;};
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
    
    const update = (key: keyof AvatarConfig, value: any) => {
        onChange({ ...config, [key]: value });
    };

    const [importError,setImportError]=useState('');
    const importEpoch=useRef(0);
    const latestConfig=useRef(config);
    latestConfig.current=config;
    useEffect(()=>()=>{importEpoch.current++;},[]);
    const custom=validImported(config.importedAccessory);
    const addAccessory=async(file:File|undefined)=>{
      if(!file)return;
      const epoch=++importEpoch.current;
      setImportError('');
      if(file.type!=='image/png'||file.size>2*1024*1024){setImportError('请选择不超过2MB的透明 PNG 图片。');return;}
      const url=URL.createObjectURL(file);
      try{
        const img=new Image(); img.src=url; await img.decode();
        if(img.naturalWidth<1||img.naturalHeight<1||img.naturalWidth>2048||img.naturalHeight>2048)throw new Error('图片尺寸需在2048×2048以内。');
        const factor=Math.min(1,96/Math.max(img.naturalWidth,img.naturalHeight));
        const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
        const ctx=canvas.getContext('2d');if(!ctx)throw new Error('无法读取图片。');ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL('image/png'); if(data.length>180000)throw new Error('配饰压缩后仍然过大，请尝试较小的像素图片。');
        if(epoch!==importEpoch.current)return;
        onChange({...latestConfig.current,importedAccessory:{data,x:12,y:4,width:24,name:file.name.slice(0,80)}});
      }catch(e){if(epoch===importEpoch.current)setImportError(e instanceof Error?e.message:'导入失败。');}
      finally{URL.revokeObjectURL(url);}
    };
    const skinTones = ['#ffdbac', '#f1c27d', '#e0ac69', '#8d5524', '#c68642', '#3e2723'];
    const hairColors = ['#5a3030', '#27222b', '#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#8e44ad', '#2c3e50', '#ecf0f1', '#e67e22'];
    const clothesColors = ['#3e3f5b', '#4d3032', '#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#34495e', '#ffffff', '#000000'];

    return (
        <div className="absolute inset-0 z-50 bg-black/90 flex flex-col items-center justify-center animate-fade-in p-4">
            <div className="relative w-full max-w-3xl max-h-[90dvh] overflow-y-auto bg-gray-900 border-2 border-cyan-500 rounded-xl p-6 shadow-[0_0_30px_rgba(34,211,238,0.3)]">
                <h2 className="text-2xl font-['Audiowide'] text-cyan-400 mb-6 text-center tracking-widest">IDENTITY MATRIX</h2>
                
                <div className="flex flex-col md:flex-row gap-6 items-start justify-center mb-6">
                    <div className="flex flex-col items-center gap-3 w-full md:w-2/5 md:sticky md:top-0">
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
                    
                    <div className="space-y-4 w-full md:w-3/5">
                        {/* Gender */}
                        <div className="flex gap-2 justify-center">
                            <button onClick={() => update('gender', 'male')} className={`px-4 py-1 rounded border ${config.gender === 'male' ? 'bg-cyan-600 border-cyan-400' : 'border-gray-600 text-gray-400'}`}>MALE</button>
                            <button onClick={() => update('gender', 'female')} className={`px-4 py-1 rounded border ${config.gender === 'female' ? 'bg-pink-600 border-pink-400' : 'border-gray-600 text-gray-400'}`}>FEMALE</button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <WardrobeSelect label="发型 / HAIR" value={hairIndex(config.hairStyle)} options={HAIRSTYLES} onChange={n=>update('hairStyle',n)} />
                          <WardrobeSelect label="服装 / OUTFIT" value={outfitIndex(config.outfit)} options={OUTFITS} onChange={n=>update('outfit',n)} />
                          <WardrobeSelect label="表情 / EXPRESSION" value={expressionIndex(config.expression)} options={EXPRESSIONS} onChange={n=>update('expression',n)} />
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs text-cyan-300">配饰 / ACCESSORIES · 可叠加</p>
                          <div className="grid grid-cols-2 gap-2">
                          {ACCESSORIES.map(([id,label])=><label key={id} className="flex items-center gap-2 text-xs text-cyan-100 border border-cyan-900 rounded p-2 cursor-pointer">
                            <input type="checkbox" checked={validAccessories(config.accessories).includes(id)} onChange={e=>{const before=validAccessories(config.accessories);update('accessories',e.target.checked?[...before,id]:before.filter(a=>a!==id));}} />
                            <span>{label}</span>
                          </label>)}
                          </div>
                        </div>
                        <div className="border border-cyan-800 rounded-lg p-3 space-y-3 bg-black/30">
                          <p className="text-sm text-cyan-300 font-bold">自定义配饰 / CUSTOM PNG</p>
                          <p className="text-xs text-gray-400">上传透明背景 PNG（≤2 MB，建议 16–96 像素）。在头像上实时移动、缩放。图片只保存在你的浏览器，不上传服务器。</p>
                          <input aria-label="导入自定义配饰" type="file" accept="image/png" className="block w-full text-xs text-cyan-100 file:bg-cyan-900 file:text-white file:border-0 file:rounded file:px-3 file:py-2" onChange={e=>{void addAccessory(e.currentTarget.files?.[0]);e.currentTarget.value='';}} />
                          {importError&&<p role="alert" className="text-red-300 text-xs">{importError}</p>}
                          {custom&&<>
                            <div className="flex gap-2 items-center justify-between"><span className="text-xs text-cyan-100 break-all">{custom.name}</span><button onClick={()=>{importEpoch.current++;update('importedAccessory',undefined);}} className="text-xs text-red-300 underline shrink-0">移除</button></div>
                            {([['x','横向位置',-32,48],['y','纵向位置',-32,88],['width','大小',4,64]] as const).map(([key,label,min,max])=><label key={key} className="block text-xs text-cyan-200">{label} · {custom[key]}<input type="range" min={min} max={max} step={1} value={custom[key]} onChange={e=>update('importedAccessory',{...custom,[key]:Number(e.target.value)})} className="w-full accent-cyan-400" /></label>)}
                            <button onClick={()=>update('importedAccessory',{...custom,x:12,y:4,width:24})} className="text-xs text-cyan-400 underline">重置位置与尺寸</button>
                          </>}
                        </div>

                        {/* Colors */}
                        <ColorPicker label="SKIN" colors={skinTones} selected={config.skinTone} onSelect={(c) => update('skinTone', c)} />
                        <ColorPicker label="HAIR" colors={hairColors} selected={config.hairColor} onSelect={(c) => update('hairColor', c)} />
                        <ColorPicker label="COAT / 外套颜色" colors={clothesColors} selected={config.shirtColor} onSelect={(c) => update('shirtColor', c)} />
                        <ColorPicker label="PANTS / 裤子颜色" colors={clothesColors} selected={config.pantsColor} onSelect={(c) => update('pantsColor', c)} />
                    </div>
                </div>

                <button onClick={onClose} className="w-full py-3 bg-cyan-700 hover:bg-cyan-600 text-white font-['Audiowide'] rounded border border-cyan-400 tracking-widest shadow-[0_0_15px_rgba(34,211,238,0.5)]">
                    CONFIRM IDENTITY
                </button>
            </div>
        </div>
    );
};

const WardrobeSelect = ({label,value,options,onChange}:{label:string;value:number;options:readonly string[];onChange:(n:number)=>void})=>(<label className="block text-xs text-cyan-300">{label}<select value={value} onChange={e=>onChange(Number(e.target.value))} className="mt-1 w-full bg-gray-950 border border-cyan-800 rounded p-2 text-xs text-cyan-100">{options.map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label>);

const ColorPicker = ({ label, colors, selected, onSelect }: { label: string, colors: string[], selected: string, onSelect: (c: string) => void }) => (
    <div className="space-y-1">
        <span className="text-[10px] text-cyan-500 font-mono tracking-wider">{label}</span>
        <div className="flex flex-wrap gap-1">
            {colors.map(c => (
                <button 
                    key={c} 
                    onClick={() => onSelect(c)}
                    className={`w-6 h-6 rounded-sm border ${selected === c ? 'border-white scale-110' : 'border-transparent opacity-70'} transition-all`}
                    aria-label={label+' '+c}
                    aria-pressed={selected===c}
                    style={{ backgroundColor: c }}
                />
            ))}
        </div>
    </div>
);
