import * as core from "./cosmos-core.js";
import { generateMnemonic, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english";

const STORE = "sop_cosmos_keystore_v1";
const enc = new TextEncoder();
const dec = new TextDecoder();
const cfg = { prefix: "sop", chainId: "sop-testnet-1", denom: "usop", gasPrice: "0.025", gasAdjustment: 1.3 };
async function keyFromPassword(password, salt) {
  const material = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function encryptPhrase(phrase,password) {
  const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await keyFromPassword(password,salt);
  const bytes=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(phrase));
  return {v:1,salt:Array.from(salt),iv:Array.from(iv),data:Array.from(new Uint8Array(bytes))};
}
async function decryptPhrase(blob,password) {
  try {
    if(!blob || blob.v!==1) throw new Error();
    const key=await keyFromPassword(password,new Uint8Array(blob.salt));
    const bytes=await crypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(blob.iv)},key,new Uint8Array(blob.data));
    return dec.decode(bytes);
  } catch { throw new Error("Неверный пароль или повреждённое хранилище."); }
}
export function initCosmosWallet(panel) {
  const $=s=>panel.querySelector(s);
  const views={setup:$("#w-setup"),backup:$("#w-backup"),locked:$("#w-locked"),open:$("#w-open")};
  const status=$("#wallet-status"), balance=$("#wallet-balance");
  let account=null, pending=null, timer=0, rest=null;
  const say=(m,k="")=>{status.textContent=m;status.dataset.kind=k;};
  const show=n=>Object.entries(views).forEach(([k,v])=>v.hidden=k!==n);
  const stored=()=>{try{return JSON.parse(localStorage.getItem(STORE)||"null");}catch{return null;}};
  const guard=(id,fn)=>$("#"+id).addEventListener("click",async e=>{const b=e.currentTarget;b.disabled=true;try{await fn();}catch(err){say(err.message,"error");}finally{b.disabled=false;}});
  const getRest=()=>{const url=String(window.SOP_CONFIG?.rpc||"").trim();if(!url)throw new Error("RPC SOP testnet пока не опубликован. Адрес кошелька можно создать, но баланс и переводы пока недоступны.");return new core.CosmosRest(url);};
  const lock=(msg="Кошелёк заблокирован.")=>{account?.lock();account=null;clearTimeout(timer);$("#wallet-address").textContent="";$("#recipient-address").value="";$("#send-amount").value="";$("#w-unlock-pass").value="";balance.firstChild.textContent="0 ";show(stored()?"locked":"setup");say(msg);};
  const arm=()=>{clearTimeout(timer);if(account)timer=setTimeout(()=>lock("Автоблокировка через 5 минут бездействия."),300000);};
  async function refresh(){if(!account)return;rest=getRest();const [amount,info]=await Promise.all([rest.balance(account.address,cfg.denom),rest.nodeInfo()]);if(info.default_node_info?.network!==cfg.chainId)throw new Error("RPC сообщает другой chain ID. Подключение остановлено.");balance.firstChild.textContent=core.fromBase(amount)+" ";}
  async function openWallet(phrase){account=core.cosmosAccountFromMnemonic(phrase,cfg.prefix);$("#wallet-address").textContent=account.address;show("open");arm();try{await refresh();say("Кошелёк подключён к SOP testnet.","success");}catch(e){say(e.message,"warning");}}
  guard("w-create",async()=>{if(stored()&&!confirm("Заменить кошелёк на этом устройстве? Сначала сохрани старую секретную фразу."))return;const password=$("#w-pass").value;if(password.length<10)throw new Error("Пароль должен содержать минимум 10 символов.");pending={phrase:generateMnemonic(wordlist,128),password};$("#w-phrase-show").textContent=pending.phrase.split(" ").map((w,i)=>(i+1)+". "+w).join("\n");$("#w-saved").checked=false;$("#w-backup-done").disabled=true;show("backup");say("Запиши секретную фразу на бумаге.");});
  $("#w-saved").addEventListener("change",e=>$("#w-backup-done").disabled=!e.target.checked);
  guard("w-backup-done",async()=>{const p=pending;pending=null;localStorage.setItem(STORE,JSON.stringify(await encryptPhrase(p.phrase,p.password)));$("#w-phrase-show").textContent="";$("#w-pass").value="";await openWallet(p.phrase);});
  $("#w-import-toggle").addEventListener("click",()=>$("#w-import").hidden=!$("#w-import").hidden);
  guard("w-import-go",async()=>{const phrase=$("#w-phrase").value.trim().toLowerCase().replace(/\s+/g," "),password=$("#w-pass").value;if(!validateMnemonic(phrase,wordlist))throw new Error("Неверная BIP-39 фраза.");if(password.length<10)throw new Error("Пароль должен содержать минимум 10 символов.");localStorage.setItem(STORE,JSON.stringify(await encryptPhrase(phrase,password)));$("#w-phrase").value="";$("#w-pass").value="";await openWallet(phrase);});
  guard("w-unlock",async()=>{const phrase=await decryptPhrase(stored(),$("#w-unlock-pass").value);$("#w-unlock-pass").value="";await openWallet(phrase);});
  $("#w-forget").addEventListener("click",()=>{if(confirm("Удалить зашифрованный кошелёк с устройства? Убедись, что секретная фраза сохранена.")){localStorage.removeItem(STORE);lock("Кошелёк удалён с устройства.");}});
  $("#w-lock").addEventListener("click",()=>lock());
  $("#w-copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(account.address);say("Адрес скопирован.","success");}catch{say("Скопируй адрес вручную.","warning");}});
  panel.addEventListener("input",arm);
  guard("send-sop",async()=>{if(!account)return;arm();const to=$("#recipient-address").value.trim(),amount=core.toBase($("#send-amount").value.trim());if(amount<=0n)throw new Error("Сумма должна быть больше нуля.");rest=getRest();say("Проверка сети и расчёт комиссии…");const plan=await core.sendTokens({rest,account,cfg,to,amountBase:amount,memo:"SOP Wallet"});const fee=core.fromBase(plan.feeAmount);if(!confirm("Сеть: "+cfg.chainId+"\nПолучатель: "+to+"\nСумма: "+core.fromBase(amount)+" SOP\nКомиссия: "+fee+" SOP\nГаз: "+plan.gasLimit+"\n\nПодписать и отправить?"))return;const hash=await rest.broadcast(plan.sign());const tx=await rest.waitForTx(hash);if(Number(tx.code)!==0)throw new Error(tx.raw_log||"Транзакция отклонена.");await refresh();say("Перевод подтверждён. TX: "+hash,"success");});
  show(stored()?"locked":"setup");
  if(!String(window.SOP_CONFIG?.rpc||"").trim())say("Cosmos-кошелёк готов к созданию. Публичный RPC SOP testnet ещё не настроен.","warning");
  else {rest=getRest();rest.nodeInfo().then(i=>say("Узел: "+i.default_node_info.network,"success")).catch(e=>say(e.message,"warning"));}
}
