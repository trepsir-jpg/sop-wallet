import { initCosmosWallet } from "./cosmos-wallet.js";
import * as cosmos from "./cosmos-core.js";

const menu=document.querySelector(".menu-toggle"),header=document.querySelector(".topbar");
if(menu&&header){menu.addEventListener("click",()=>{const open=header.classList.toggle("menu-open");menu.setAttribute("aria-expanded",String(open));menu.textContent=open?"×":"☰";});header.querySelectorAll("nav a").forEach(a=>a.addEventListener("click",()=>{header.classList.remove("menu-open");menu.setAttribute("aria-expanded","false");menu.textContent="☰";}));}

const CFG=window.SOP_CONFIG||{};
const panel=document.querySelector("#wallet-tools");
if(panel)initCosmosWallet(panel);
document.querySelector(".admin-area")?.setAttribute("hidden","");
const list=document.querySelector("#explorer-list");
if(list){
 const status=document.querySelector("#explorer-status"),button=document.querySelector("#explorer-refresh");
 const set=(id,value)=>{const n=document.querySelector(id);if(n)n.textContent=value;};
 async function get(url){const r=await fetch(url,{cache:"no-store"});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.message||"RPC request failed: "+r.status);return d;}
 async function load(){
  button.disabled=true;status.textContent="Подключение к SOP Chain…";
  try{
   const rpc=String(CFG.rpc||"").replace(/\/+$/,"");if(!rpc)throw new Error("Публичный RPC SOP testnet пока не опубликован.");
   const info=await get(rpc+"/cosmos/base/tendermint/v1beta1/node_info");
   const chain=info.default_node_info?.network||"unknown";if(chain!=="sop-testnet-1")throw new Error("Неверная сеть: "+chain+". Ожидается sop-testnet-1.");
   const latest=await get(rpc+"/cosmos/base/tendermint/v1beta1/blocks/latest");
   const height=Number(latest.block?.header?.height||0);
   set("#explorer-network",chain);set("#explorer-height",String(height));set("#explorer-blocks",String(height));set("#explorer-valid","RPC отвечает");
   const frag=document.createDocumentFragment();
   for(let h=height;h>Math.max(0,height-12);h--){
    const b=h===height?latest:await get(rpc+"/cosmos/base/tendermint/v1beta1/blocks/"+h);
    const txs=await get(rpc+"/cosmos/tx/v1beta1/txs?events=tx.height%3D"+h+"&order_by=ORDER_BY_DESC&pagination.limit=100").catch(()=>({tx_responses:[]}));
    const card=document.createElement("article");card.className="explorer-block";
    const head=document.createElement("div");head.className="explorer-block-head";
    const num=document.createElement("b");num.textContent="Блок #"+h;
    const time=document.createElement("time");time.textContent=b.block?.header?.time?new Date(b.block.header.time).toLocaleString("ru-RU"):"Время недоступно";
    head.append(num,time);
    const hash=document.createElement("code");hash.textContent=b.block_id?.hash||"Hash недоступен";
    const count=document.createElement("span");count.textContent=(txs.tx_responses?.length||0)+" транзакций";
    card.append(head,hash,count);
    (txs.tx_responses||[]).slice(0,8).forEach(tx=>{const p=document.createElement("p");p.className="explorer-tx";p.textContent=(Number(tx.code)===0?"Подтверждена":"Отклонена")+" · "+tx.txhash;card.append(p);});
    frag.append(card);
   }
   list.replaceChildren(frag);status.textContent="Данные получены напрямую из Cosmos SDK / CometBFT RPC.";
  }catch(e){set("#explorer-network","—");set("#explorer-height","—");set("#explorer-blocks","—");set("#explorer-valid","Нет данных");list.replaceChildren();const empty=document.createElement("div");empty.className="explorer-empty";empty.textContent=e.message;list.append(empty);status.textContent="Обозреватель ждёт публичный SOP testnet RPC.";}
  finally{button.disabled=false;}
 }
 button?.addEventListener("click",load);load();
}
