// Original, hand-authored pixel wardrobe overlays. All coordinates refer to the 48×88 avatar canvas.
export const HAIRSTYLES = ['短波波 / Bob','蓬松短发 / Tousled','及腰长发 / Long','丸子头 / Bun','低马尾 / Ponytail','双辫 / Braids','侧分卷发 / Waves','公主半扎发 / Half-up'] as const;
export const OUTFITS = ['星际旅行风衣 / Traveler','学院针织 / Academy','深夜礼服 / Evening','复古制服 / Uniform','冒险皮衣 / Explorer','星舰连帽外套 / Hoodie'] as const;
export const EXPRESSIONS = ['自然 / Natural','微笑 / Smile','害羞 / Blush','闭眼笑 / Happy','惊讶 / Surprise','冷淡 / Calm','俏皮眨眼 / Wink'] as const;
export const ACCESSORIES = [
  ['glasses','金丝圆眼镜 / Glasses'],['star','星星发夹 / Star clip'],['flower','山茶花 / Camellia'],
  ['earrings','珍珠耳饰 / Pearls'],['beret','贝雷帽 / Beret'],['headphones','复古耳机 / Headphones'],
  ['bow','丝绒蝴蝶结 / Bow'],['badge','星际胸针 / Brooch']
] as const;
export type AccessoryId = typeof ACCESSORIES[number][0];
export interface ImportedAccessory { data: string; x: number; y: number; width: number; name: string; }
type Draw = (x:number,y:number,color:string) => void;
type Palette = string[];
const index = (n: unknown,length:number,fallback=0) => typeof n==='number' && Number.isInteger(n) && n>=0 && n<length ? n : fallback;
export const hairIndex = (n:unknown) => index(n,HAIRSTYLES.length,1);
export const outfitIndex = (n:unknown) => index(n,OUTFITS.length);
export const expressionIndex = (n:unknown) => index(n,EXPRESSIONS.length);
export const validAccessories = (v:unknown): AccessoryId[] => Array.isArray(v) ? ACCESSORIES.map(a=>a[0]).filter(id=>v.includes(id)) : [];
export function validImported(v:unknown): ImportedAccessory | undefined {
  if(!v || typeof v!=='object')return;
  const a=v as ImportedAccessory;
  if(typeof a.data!=='string'||a.data.length>180000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(a.data))return;
  const bound=(n:number,lo:number,hi:number,fallback:number)=>Number.isFinite(n)?Math.max(lo,Math.min(hi,Math.round(n))):fallback;
  return {data:a.data,x:bound(a.x,-32,48,10),y:bound(a.y,-32,88,2),width:bound(a.width,4,64,24),name:typeof a.name==='string'?a.name.slice(0,80):'Custom PNG'};
}
const rect=(p:Draw,x:number,y:number,w:number,h:number,c:string)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)p(x+i,y+j,c);};
const glyph=(p:Draw,x:number,y:number,rows:string[],colors:Record<string,string>)=>{
  rows.forEach((row,j)=>[...row].forEach((ch,i)=>{if(colors[ch])p(x+i,y+j,colors[ch]);}));
};
const hairColors=(pal:Palette)=>({o:pal[31],d:pal[29],m:pal[26],l:pal[24],s:pal[27]});
export function drawBackHair(p:Draw,hair:number,pal:Palette){
  const c=hairColors(pal);
  // Each strand has its own dark contour, shaded middle and short highlights.
  const lock=(x:number,y:number,h:number,mirror=false,w=7)=>{
    for(let j=0;j<h;j++){
      const drift=hair===6?Math.round(Math.sin(j/3)*1.5):Math.floor(j/15);
      const taper=j>h-6?Math.floor((j-h+6)/2):0;
      for(let i=taper;i<w-taper;i++){
        const edge=i===taper||i===w-taper-1||j===h-1;
        const u=mirror?x-i-drift:x+i+drift;
        p(u,y+j,edge?c.o:i===2||i===3&&j%7<4?c.l:i===w-2?c.d:c.m);
      }
    }
  };
  if(hair===0){lock(2,18,20);lock(37,18,20,true);}
  if(hair===2){lock(1,20,40,false,9);lock(38,20,40,true,9);}
  if(hair===4){lock(34,19,35,false,5);lock(36,28,25,false,4);}
  if(hair===5){lock(1,21,34,false,6);lock(38,21,34,true,6);}
  if(hair===6){lock(1,15,30,false,8);lock(38,15,30,true,8);}
  if(hair===7){lock(1,18,32,false,7);lock(38,18,32,true,7);}
  if(hair===3)glyph(p,13,-1,['....oooo....','..ooddddoo..','.odmllmmddo.','odmlllmmdddo','odmmllmmdddo','.odmmmmmddo.','..odd ddoo..'.replace(' ', 'd'),'....oooo....'],c);
}
export function drawFrontHair(p:Draw,hair:number,pal:Palette){
  const c=hairColors(pal);
  if(hair===0) {
    glyph(p,5,20,['oom...','odm...','odm...','odm...','odm...','odm...','.od...','.oo...'],c);
    glyph(p,30,20,['...moo','...mdo','...mdo','...mdo','...mdo','...mdo','...do.','...oo.'],c);
  }
  if(hair===5){
    const braid=['.oo.','odmo','omlo','odmo','.oo.','omdo','olmo','odmo','.oo.','odmo','omlo','odmo','.oo.','omdo','olmo','odmo','.oo.','odmo','omlo','odmo','.oo.'];
    glyph(p,3,30,braid,c);glyph(p,33,30,braid.map(r=>[...r].reverse().join('')),c);
    rect(p,4,50,2,2,'#dc9d83');rect(p,34,50,2,2,'#dc9d83');
  }
  if(hair===4)glyph(p,33,22,['.oo.','odlo','omlo','.oo.'],c);
  if(hair===7)glyph(p,31,13,['.oo.','olmo','omlo','.oo.'],c);
}
export function drawOutfit(p:Draw,style:number,pal:Palette){
  const c=pal[41], light=pal[39], shadow=pal[44], outline=pal[46];
  const gold='#e4c18c',cream='#dfd1b3';
  // Leave the underlying tailored silhouette and hand/boot shading intact.
  if(style===1){ // knit vest over shirt
    glyph(p,11,35,['..CCCCCC..','..CWWWWC..','.CCWWWWCC.','.CCWddWCC.','.CCdLLdCC.','.CdLLLLdC.','.CdLdLdLC.','.CdLLLLdC.','.CdLdLdLC.','.CdLLLLdC.','.CdLLLLdC.','.CddddddC.'],{C:outline,W:cream,d:shadow,L:light});
    for(const x of [8,30]){for(let y=45;y<54;y+=3)rect(p,x,y,2,1,light);}
  }else if(style===2){ // evening lapels and jewelry
    glyph(p,12,35,['G.........G','.G.......G.','..G.....G..','...G...G...','....G.G....','.....G.....','.....o.....','.....o.....','....G.G....','...G...G...'],{G:gold,o:'#f4e6d0'});
    rect(p,15,53,9,2,outline);rect(p,18,53,3,2,gold);
  }else if(style===3){ // uniform epaulets and braiding
    for(const x of [8,28]){rect(p,x,40,4,1,outline);rect(p,x+1,41,3,1,gold);}
    for(let y=44;y<64;y+=5){rect(p,18,y,1,2,gold);rect(p,21,y,1,2,gold);rect(p,19,y+1,2,1,'#896a49');}
    rect(p,8,54,5,1,cream);rect(p,28,54,4,1,cream);
  }else if(style===4){ // leather explorer belt and satchel
    for(let y=43;y<=61;y++){const x=12+Math.floor((y-43)*.64);rect(p,x,y,2,1,'#4a2d26');p(x,y,'#b07d50');}
    glyph(p,26,58,['.oooooo.','odllllmo','odmggmmo','odmmmmmo','odmmmmmo','.oooooo.'],{o:'#342420',d:'#694536',l:'#bb885c',m:'#8c5f42',g:gold});
  }else if(style===5){ // hoodie cords and kangaroo pocket
    glyph(p,14,36,['.ll....ll.','.lm....ml.','..m....m..','..m....m..','..m....m..','..m....m..','..g....g..'],{l:light,m:cream,g:gold});
    glyph(p,12,54,['...ooooo...','..olllllo..','.ommmmmmmo.','ommmmmmmmmo','ommmmmmmmmo','.ooooooooo.'],{o:outline,l:light,m:c});
  }
}
export function drawExpression(p:Draw,style:number,pal:Palette,blink:boolean){
  const skin=pal[33],warm=pal[34],rose=pal[35],dark='#5a3132';
  const left=[14,25],right=[24,23];
  const closeEye=([x,y]:number[],smile:boolean)=>{
    rect(p,x-1,y-1,4,3,skin);
    for(let i=0;i<4;i++)p(x-1+i,y+(smile&&(i===0||i===3)?1:0),dark);
  };
  if(style===3||blink){closeEye(left,style===3);closeEye(right,style===3);}
  else if(style===6)closeEye(right,true);
  if(style===1||style===2||style===3||style===6){
    rect(p,17,28,6,2,skin);
    glyph(p,17,28,['s....s','.dddd.','..rr..'],{s:rose,d:dark,r:'#e7a18a'});
  }
  if(style===2){
    glyph(p,10,26,['.rr.','rRrr'],{r:warm,R:'#d98776'});glyph(p,26,25,['.rr.','rRrr'],{r:warm,R:'#d98776'});
  }else if(style===4){
    rect(p,17,28,6,2,skin);glyph(p,19,28,['.dd.','dr rd'.replace(' ',''),'.dd.'],{d:dark,r:rose});
  }else if(style===5){
    rect(p,17,28,6,2,skin);rect(p,18,29,4,1,'#90554a');
  }
}
export function drawAccessories(p:Draw,ids:AccessoryId[]){
  const has=(id:AccessoryId)=>ids.includes(id);
  const brass='#b48750',gold='#e5c98d',ink='#302637',pearl='#f5e6ce';
  if(has('beret'))glyph(p,5,0,['.......ooooooo.......','....ooodddddddooo....','..ooddmmmmmmmmdddoo..','.odmmllllllllmmmdddo.','odmmlllllllllmmmdddo','odmmmmmmmmmmmmmddddo','.oodddddddddddddooo.','...oooooooooooooo....'],{o:'#362439',d:'#6c374a',m:'#915269',l:'#bc8290'});
  if(has('headphones')){
    glyph(p,5,5,['...oooooooooooooooo....','..oddddddddddddddddo...','.odll............lldo..','odl................ldo.','od..................do.'],{o:ink,d:'#6b6779',l:'#a8a7be'});
    for(const x of [4,33])glyph(p,x,16,['.ooo.','odldo','odmdo','odmdo','odmdo','.ooo.'],{o:ink,d:'#545266',l:'#a8a7be',m:'#75869b'});
  }
  if(has('star'))glyph(p,7,12,['...g...','..gGg..','ggGGGgg','.gGGGg.','..gGg..','.g...g.'],{g:brass,G:gold});
  if(has('flower'))glyph(p,28,12,['..oo.oo..','.oPPoPPo.','oPPpPpPPo','.oPgggPo.','..ogGgo..','.oPgggPo.','oPPpPpPPo','.oPPoPPo.','..oo.oo..'],{o:'#843e55',P:'#f0b8bd',p:'#d78698',g:brass,G:gold});
  if(has('bow'))glyph(p,27,8,['oo...oo','oRo.oRo','oRrgrRo','.orgro.','..o.o..','.rr.rr.'],{o:'#4c2742',R:'#c1809a',r:'#94536e',g:gold});
  if(has('glasses')){
    const lens=['.gggg.','g....g','g....g','g....g','.gggg.'];glyph(p,11,22,lens,{g:gold});glyph(p,23,21,lens,{g:gold});
    rect(p,17,23,6,1,brass);p(10,23,brass);p(29,22,brass);
  }
  if(has('earrings')){
    for(const [x,y] of [[9,29],[30,27]]){p(x,y,brass);p(x,y+1,gold);rect(p,x,y+2,2,2,pearl);p(x+1,y+3,'#d9bd91');}
  }
  if(has('badge'))glyph(p,28,46,['..g..','.gGg.','gGBGg','.gGg.','..g..'],{g:brass,G:gold,B:'#497b9b'});
}
