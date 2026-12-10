// Reusable inventory engine. The active world supplies the catalog.
export function createGiftLedger(GIFT_ITEMS,GIFT_KEY='tardis_gifts_v1'){
const MAX_SCORE=10, MAX_STOCK=999;
function giftItem(id){return GIFT_ITEMS.find(i=>i.id===id);}

function safeScore(value){const n=Number(value);return Number.isInteger(n)?Math.min(MAX_SCORE,Math.max(0,n)):1;}

function createGiftState(legacy={}){return {version:1,inventory:Object.fromEntries(GIFT_ITEMS.map(i=>[i.id,i.rare?0:1])),scores:Object.fromEntries(Object.entries(legacy).map(([id,s])=>[id,safeScore(s)])),history:[]};}

function readGiftState(storage,contacts=[]){const raw=storage.getItem(GIFT_KEY);if(raw===null){const legacy={};for(const id of contacts){const value=storage.getItem("relationship_score_"+id);if(value!==null)legacy[id]=safeScore(value);}return createGiftState(legacy);}
const data=JSON.parse(raw);if(data?.version!==1||!data.inventory||!data.scores||!Array.isArray(data.history))throw Error("Gift save is invalid; no changes were made.");
const inventory={};for(const i of GIFT_ITEMS){const n=data.inventory[i.id];inventory[i.id]=Number.isInteger(n)&&n>=0&&n<=MAX_STOCK?n:0;}const scores={};for(const id of contacts){if(Object.hasOwn(data.scores,id))scores[id]=safeScore(data.scores[id]);else{const old=storage.getItem("relationship_score_"+id);if(old!==null)scores[id]=safeScore(old);}}
const history=data.history.filter(e=>e&&giftItem(e.itemId)&&contacts.includes(e.contactId)&&["sent","received"].includes(e.direction)&&Number.isFinite(e.at)).slice(-80).map(e=>({itemId:e.itemId,contactId:e.contactId,direction:e.direction,at:e.at,bonus:e.bonus===3?3:e.bonus===1?1:0,actual:Number.isInteger(e.actual)?Math.max(0,Math.min(3,e.actual)):0}));return {version:1,inventory,scores,history};}

function scoreOf(s,id){return Object.hasOwn(s.scores,id)?safeScore(s.scores[id]):1;}

function addAffinity(s,id,delta){return {...s,scores:{...s.scores,[id]:safeScore(scoreOf(s,id)+delta)}};}

function giftBonus(id,contactId){const i=giftItem(id);return i?.favorite===contactId?3:1;}

function sendGift(s,id,contactId,at=Date.now()){const i=giftItem(id);if(!i||!contactId||!Number.isInteger(s.inventory[id])||s.inventory[id]<1)return {ok:false,reason:"库存不足或物品无效"};const bonus=giftBonus(id,contactId);const next=addAffinity(s,contactId,bonus);const event={itemId:id,contactId,direction:"sent",at,bonus,actual:scoreOf(next,contactId)-scoreOf(s,contactId)};return {ok:true,event,state:{...next,inventory:{...s.inventory,[id]:s.inventory[id]-1},history:[...s.history,event].slice(-80)}};}

function receiveGift(s,id,contactId,at=Date.now()){if(!giftItem(id)||!contactId||!Number.isInteger(s.inventory[id])||s.inventory[id]>=MAX_STOCK)return {ok:false,reason:"物品无效或库存已满"};const event={itemId:id,contactId,direction:"received",at,bonus:0,actual:0};return {ok:true,event,state:{...s,inventory:{...s.inventory,[id]:s.inventory[id]+1},history:[...s.history,event].slice(-80)}};}

function pickReturnGift(s,random=Math.random){if(random()>=0.4)return null;const rare=random()<0.2;const eligible=GIFT_ITEMS.filter(i=>i.rare===rare&&s.inventory[i.id]<MAX_STOCK);if(!eligible.length)return null;return eligible[Math.min(eligible.length-1,Math.floor(random()*eligible.length))].id;}

function giftContext(s,contactId){const events=s.history.filter(e=>e.contactId===contactId).slice(-8);if(!events.length)return "";return "\nVerified in-game gift history (these transfers really happened in the inventory; never invent a transfer):\n"+events.map(e=>{const item=giftItem(e.itemId);return e.direction==="sent"?"The user sent you "+item.en+(e.bonus===3?" (your favorite gift).":"."):"You sent the user "+item.en+".";}).join("\n")+"\nAcknowledge relevant gifts naturally in character; do not claim to transfer new items simply by saying so.";}

return {giftItem,safeScore,createGiftState,readGiftState,scoreOf,addAffinity,giftBonus,sendGift,receiveGift,pickReturnGift,giftContext};
}
