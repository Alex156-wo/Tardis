import React, {useEffect,useState} from 'react';
import {GIFT_ITEMS,giftItem,giftBonus,scoreOf} from '../services/gifts.mjs';
type Contact={id:string;name:string};
type Props={state:any;contacts:Contact[];initialRecipient:string;lockedRecipient?:string;feedback:string;onSend:(id:string,contactId:string)=>void;onReceiveTest?:(id:string,contactId:string)=>void;onClose:()=>void};
const categories=[['all','全部'],['clothes','衣服'],['food','食物'],['other','纪念品'],['rare','稀有']];
export function GiftPanel({state,contacts,initialRecipient,lockedRecipient,feedback,onSend,onReceiveTest,onClose}:Props){
  const [selected,setSelected]=useState(initialRecipient);
  const [filter,setFilter]=useState('all');
  const [testItem,setTestItem]=useState(GIFT_ITEMS.find(i=>i.rare)?.id||GIFT_ITEMS[0].id);
  const recipient=lockedRecipient||contacts.find(c=>c.id===selected)?.id||contacts[0]?.id||'';
  const name=(id:string)=>contacts.find(c=>c.id===id)?.name||id;
  const total=GIFT_ITEMS.reduce((n,i)=>n+(state.inventory[i.id]||0),0);
  const items=GIFT_ITEMS.filter(i=>filter==='all'||(filter==='rare'?i.rare:i.category===filter));
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[onClose]);
  return <div className="gift-modal-shell" role="dialog" aria-modal="true" aria-label="礼物与库存" style={{position:'fixed',inset:0,zIndex:1000,background:'rgba(2,6,23,.94)',display:'flex',justifyContent:'center',alignItems:'center',padding:12}}>
    <div className="gift-modal-card w-full max-w-3xl bg-slate-950 border border-cyan-700 rounded-2xl shadow-2xl text-slate-100" style={{maxHeight:'92dvh',overflowY:'auto',overscrollBehavior:'contain'}}>
      <header className="gift-modal-header sticky top-0 z-10 bg-slate-950 border-b border-cyan-900 p-4 flex justify-between items-center">
        <div><h2 className="font-bold text-lg text-cyan-200">🎁 时空礼物舱 / GIFT LOCKER</h2><p className="text-xs text-slate-400 mt-1">库存 {total} 件 · 本地存档 · 仅游戏虚拟物品</p></div>
        <button type="button" className="border border-slate-700 px-3 py-2 rounded-lg text-sm" onClick={onClose}>关闭</button>
      </header>
      <div className="p-4 space-y-4">
        <div className="rounded-xl border border-cyan-900 p-3 bg-cyan-950/20">
          <label className="text-xs text-cyan-300 block mb-2" htmlFor="gift-recipient">赠送对象</label>
          <select id="gift-recipient" value={recipient} disabled={!!lockedRecipient} onChange={e=>setSelected(e.target.value)} className="w-full rounded-md border border-slate-700 bg-slate-900 p-2 text-sm">
            {contacts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <p className="mt-2 text-sm text-pink-300">♥ 好感度 {recipient?scoreOf(state,recipient):0}/10 {lockedRecipient?'· 当前通话角色':''}</p>
          <p className="mt-1 text-xs text-slate-400">每次赠送消耗一件。对应角色的稀有礼物 +3，其余 +1，最高10点。有效通话可能收到角色回赠。</p>
        </div>
        {feedback&&<p role="status" className="p-3 text-sm border border-cyan-800 bg-cyan-950/40 rounded-lg text-cyan-100">{feedback}</p>}
        <nav aria-label="物品类别" className="flex flex-wrap gap-2">{categories.map(([id,label])=><button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)} className={'text-xs px-3 py-2 rounded-full border '+(filter===id?'bg-cyan-900 border-cyan-500':'bg-slate-900 border-slate-700 text-slate-400')}>{label}</button>)}</nav>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {items.map(i=>{const count=state.inventory[i.id]||0;const bonus=giftBonus(i.id,recipient);return <article key={i.id} className={'rounded-xl p-3 border flex flex-col gap-2 '+(i.rare?'border-amber-800 bg-amber-950/20':'border-slate-700 bg-slate-900/60')}>
            <div className="flex justify-between items-center"><span className="text-3xl" aria-hidden="true">{i.icon}</span><span className={'text-xs '+(count?'text-slate-200':'text-slate-500')}>× {count}</span></div>
            <strong className="text-sm leading-snug">{i.name}</strong><span className="text-[11px] text-slate-400">{i.en}</span>
            {i.rare&&<span className="text-xs text-amber-300">稀有 · {name(i.favorite)} 喜爱</span>}
            <button type="button" disabled={!count||!recipient} onClick={()=>onSend(i.id,recipient)} className="mt-auto border border-cyan-700 rounded-lg px-2 py-2 text-xs text-cyan-100 bg-cyan-950 disabled:opacity-35 disabled:cursor-not-allowed">{count?'赠送 · +'+bonus+' ♥':'暂无库存'}</button>
          </article>;})}
        </div>
        <section className="border-t border-slate-800 pt-4"><h3 className="text-sm font-bold text-cyan-200">来往记录</h3>
          {!state.history.length?<p className="text-xs text-slate-500 mt-2">还没有礼物记录。</p>:<div className="space-y-2 mt-2">{state.history.slice(-12).reverse().map((e:any,n:number)=>{const item=giftItem(e.itemId);return <div key={e.at+'-'+n} className="text-xs rounded-lg bg-slate-900 p-3"><span className="text-cyan-100">{e.direction==='sent'?'你 → '+name(e.contactId):name(e.contactId)+' → 你'} · {item?.icon} {item?.name}</span><span className="block text-slate-400 mt-1">{new Date(e.at).toLocaleString()} {e.direction==='sent'?' · 实际好感度 +'+e.actual+' · 库存 -1':' · 库存 +1'}</span></div>;})}</div>}
        </section>
        {onReceiveTest&&<section className="border border-dashed border-amber-800 rounded-xl p-3 space-y-2"><p className="text-xs font-bold text-amber-300">本地开发测试 · 不调用 API</p><p className="text-xs text-slate-400">模拟所选联系人回赠物品，验证稀有库存与好感度。仅 npm run dev 可见。</p><div className="flex flex-wrap gap-2"><select aria-label="测试回赠物品" className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded p-2 text-xs" value={testItem} onChange={e=>setTestItem(e.target.value)}>{GIFT_ITEMS.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select><button type="button" disabled={!recipient} onClick={()=>onReceiveTest(testItem,recipient)} className="border border-amber-800 bg-amber-950 px-3 py-2 rounded text-xs text-amber-200">模拟回赠</button></div></section>}
      </div>
    </div>
  </div>;
}
