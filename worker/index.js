const COOKIE = "sop_session";
const ADMIN = "trepsir-jpg";
const enc = new TextEncoder();
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const random = n => crypto.getRandomValues(new Uint8Array(n));
async function hash(value) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value)))].map(x=>x.toString(16).padStart(2,"0")).join(""); }
function cookie(req, name) { const item = (req.headers.get("Cookie") || "").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"=")); return item ? item.slice(name.length+1) : ""; }
function setCookie(value, maxAge) { return `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`; }
async function session(req, env) {
  const token = cookie(req, COOKIE);
  if (!token) return null;
  const row = await env.DB.prepare("SELECT s.user_id, u.login, u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(await hash(token), Date.now()).first();
  return row || null;
}
async function body(req) { try { return await req.json(); } catch { throw new Error("Invalid JSON"); } }
async function ensureSchema(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, role TEXT NOT NULL DEFAULT 'user', created_at INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS balances (address TEXT PRIMARY KEY, amount TEXT NOT NULL DEFAULT '0', nonce INTEGER NOT NULL DEFAULT 0, frozen INTEGER NOT NULL DEFAULT 0)"),
    db.prepare("CREATE TABLE IF NOT EXISTS blocks (height INTEGER PRIMARY KEY, timestamp INTEGER NOT NULL, previous_hash TEXT NOT NULL, hash TEXT NOT NULL, transactions TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)"),
    db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES ('paused','false'),('supply','0')")
  ]);
  const genesis = await db.prepare("SELECT height FROM blocks WHERE height=0").first();
  if (!genesis) {
    const data = { height: 0, timestamp: Date.now(), previousHash: "0".repeat(64), transactions: [{type:"genesis", message:"SOP Chain cloud test network"}] };
    const h = await hash(JSON.stringify(data));
    await db.prepare("INSERT INTO blocks(height,timestamp,previous_hash,hash,transactions) VALUES(0,?,?,?,?)").bind(data.timestamp,data.previousHash,h,JSON.stringify(data.transactions)).run();
  }
}
async function addBlock(db, transactions) {
  const last = await db.prepare("SELECT height,hash FROM blocks ORDER BY height DESC LIMIT 1").first();
  const timestamp = Date.now(), height = last.height + 1, previousHash = last.hash;
  const hashValue = await hash(JSON.stringify({height,timestamp,previousHash,transactions}));
  await db.prepare("INSERT INTO blocks(height,timestamp,previous_hash,hash,transactions) VALUES(?,?,?,?,?)").bind(height,timestamp,previousHash,hashValue,JSON.stringify(transactions)).run();
  return {height,timestamp,previousHash,hash:hashValue,transactions};
}
export default {
  async fetch(req, env) {
    try {
      await ensureSchema(env.DB);
      const url = new URL(req.url), path = url.pathname;
      if (req.method === "OPTIONS") return new Response(null,{status:204,headers:{ "access-control-allow-origin": url.origin, "access-control-allow-credentials":"true", "access-control-allow-methods":"GET,POST,OPTIONS", "access-control-allow-headers":"content-type" }});
      if (path === "/auth/github") {
        const state = b64url(random(24));
        return new Response(null,{status:302,headers:{location:"https://github.com/login/oauth/authorize?"+new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,redirect_uri:env.GITHUB_CALLBACK_URL,scope:"read:user",state}),"set-cookie":"sop_oauth_state="+state+"; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600"}});
      }
      if (path === "/auth/callback") {
        const code=url.searchParams.get("code"), state=url.searchParams.get("state");
        if (!code || !state || state!==cookie(req,"sop_oauth_state")) return json({error:"OAuth state check failed"},400);
        const tokenRes=await fetch("https://github.com/login/oauth/access_token",{method:"POST",headers:{"accept":"application/json","content-type":"application/json"},body:JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code})});
        const tokenData=await tokenRes.json();
        if (!tokenData.access_token) return json({error:"GitHub authorization failed"},401);
        const userRes=await fetch("https://api.github.com/user",{headers:{authorization:"Bearer "+tokenData.access_token,"user-agent":"SOP-Wallet","accept":"application/vnd.github+json"}});
        const gh=await userRes.json();
        if (!gh.login) return json({error:"Could not verify GitHub account"},401);
        const id=String(gh.id), login=String(gh.login).toLowerCase(), role=login===ADMIN?"admin":"user";
        await env.DB.prepare("INSERT INTO users(id,login,role,created_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET login=excluded.login,role=excluded.role").bind(id,login,role,Date.now()).run();
        const raw=b64url(random(32)), expires=Date.now()+7*24*60*60*1000;
        await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").bind(await hash(raw),id,expires).run();
        return new Response(null,{status:302,headers:{location:"/", "set-cookie":setCookie(raw,7*24*60*60)+", sop_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"}});
      }
      if (path === "/auth/logout" && req.method==="POST") return json({ok:true},200,{"set-cookie":setCookie("",0)});
      if (path === "/auth/me") { const user=await session(req,env); return json({authenticated:!!user,user:user?{login:user.login,role:user.role}:null}); }
      if (path === "/health") { const last=await env.DB.prepare("SELECT height,hash FROM blocks ORDER BY height DESC LIMIT 1").first(); return json({network:"SOP-CLOUD-TESTNET",status:"experimental",height:last.height,adminLogin:ADMIN,note:"Experimental test network. SOP has no monetary value."}); }
      if (path === "/chain") { const rows=await env.DB.prepare("SELECT height,timestamp,previous_hash AS previousHash,hash,transactions FROM blocks ORDER BY height").all(); return json(rows.results.map(x=>({...x,transactions:JSON.parse(x.transactions)}))); }
      if (path.startsWith("/balance/")) { const address=decodeURIComponent(path.slice(9)); const row=await env.DB.prepare("SELECT amount,nonce FROM balances WHERE address=?").bind(address).first(); return json({address,balanceAtomic:row?.amount||"0",nonce:row?.nonce||0}); }
      const user=await session(req,env);
      if (path==="/transactions" && req.method==="POST") {
        const tx=await body(req), {from,to,amount,nonce,publicKey,signature}=tx;
        if (!/^sop1[a-f0-9]{40}$/.test(from||"") || !/^sop1[a-f0-9]{40}$/.test(to||"") || !Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(nonce)) return json({error:"Invalid transaction fields"},400);
        if (await env.DB.prepare("SELECT value FROM settings WHERE key='paused'").first().then(x=>x.value==="true")) return json({error:"Transfers are paused"},400);
        const sender=await env.DB.prepare("SELECT amount,nonce,frozen FROM balances WHERE address=?").bind(from).first();
        const receiver=await env.DB.prepare("SELECT frozen FROM balances WHERE address=?").bind(to).first();
        if (sender?.frozen || receiver?.frozen) return json({error:"Address is frozen"},400);
        const pub=Uint8Array.from(atob(publicKey),c=>c.charCodeAt(0));
        const digest=await crypto.subtle.digest("SHA-256",pub);
        const derived="sop1"+[...new Uint8Array(digest).slice(0,20)].map(x=>x.toString(16).padStart(2,"0")).join("");
        if (derived!==from || nonce!==(sender?.nonce||0) || BigInt(sender?.amount||"0")<BigInt(amount)) return json({error:"Invalid sender, nonce or balance"},400);
        const key=await crypto.subtle.importKey("spki",pub,{name:"Ed25519"},false,["verify"]);
        const payload=JSON.stringify({from,to,amount,nonce,publicKey});
        const sig=Uint8Array.from(atob(signature),c=>c.charCodeAt(0));
        if (!await crypto.subtle.verify({name:"Ed25519"},key,sig,enc.encode(payload))) return json({error:"Invalid signature"},400);
        const newFrom=(BigInt(sender.amount)-BigInt(amount)).toString(), newTo=(BigInt(receiver?.amount||"0")+BigInt(amount)).toString();
        await env.DB.batch([
          env.DB.prepare("INSERT INTO balances(address,amount,nonce) VALUES(?,?,?) ON CONFLICT(address) DO UPDATE SET amount=excluded.amount,nonce=excluded.nonce").bind(from,newFrom,nonce+1),
          env.DB.prepare("INSERT INTO balances(address,amount,nonce) VALUES(?,?,0) ON CONFLICT(address) DO UPDATE SET amount=excluded.amount").bind(to,newTo),
        ]);
        const block=await addBlock(env.DB,[{type:"transfer",from,to,amount:String(amount),nonce,publicKey,signature}]);
        return json({transaction:tx,block},201);
      }
      if (path.startsWith("/admin/")) {
        if (!user || user.role!=="admin" || user.login!==ADMIN) return json({error:"Admin access required"},403);
        if (path==="/admin/state") {
          const supply=await env.DB.prepare("SELECT value FROM settings WHERE key='supply'").first();
          const paused=await env.DB.prepare("SELECT value FROM settings WHERE key='paused'").first();
          const txs=await env.DB.prepare("SELECT height,timestamp,transactions FROM blocks ORDER BY height DESC LIMIT 100").all();
          const frozen=await env.DB.prepare("SELECT address FROM balances WHERE frozen=1").all();
          return json({paused:paused.value==="true",totalSupply:supply.value,frozenAddresses:frozen.results.map(x=>x.address),transactions:txs.results.flatMap(b=>JSON.parse(b.transactions).map(t=>({block:b.height,timestamp:b.timestamp,...t})))});
        }
        const data=await body(req);
        if (path==="/admin/mint") {
          if (!/^sop1[a-f0-9]{40}$/.test(data.address||"") || !Number.isSafeInteger(data.amount)||data.amount<=0) return json({error:"Invalid address or amount"},400);
          const row=await env.DB.prepare("SELECT frozen FROM balances WHERE address=?").bind(data.address).first();
          if (row?.frozen) return json({error:"Address is frozen"},400);
          const current=await env.DB.prepare("SELECT amount FROM balances WHERE address=?").bind(data.address).first();
          const supply=await env.DB.prepare("SELECT value FROM settings WHERE key='supply'").first();
          const next=(BigInt(current?.amount||"0")+BigInt(data.amount)).toString(), total=(BigInt(supply.value)+BigInt(data.amount)).toString();
          await env.DB.batch([env.DB.prepare("INSERT INTO balances(address,amount) VALUES(?,?) ON CONFLICT(address) DO UPDATE SET amount=excluded.amount").bind(data.address,next),env.DB.prepare("UPDATE settings SET value=? WHERE key='supply'").bind(total)]);
          const block=await addBlock(env.DB,[{type:"admin_mint",to:data.address,amount:String(data.amount),unit:"atomic SOP"}]);
          return json({block,totalSupply:total},201);
        }
        if (path==="/admin/freeze") {
          if (!/^sop1[a-f0-9]{40}$/.test(data.address||"")) return json({error:"Invalid address"},400);
          await env.DB.prepare("INSERT INTO balances(address,frozen) VALUES(?,?) ON CONFLICT(address) DO UPDATE SET frozen=excluded.frozen").bind(data.address,data.frozen?1:0).run();
          const block=await addBlock(env.DB,[{type:data.frozen?"admin_freeze":"admin_unfreeze",address:data.address}]);
          return json({block},201);
        }
        if (path==="/admin/settings") {
          await env.DB.prepare("UPDATE settings SET value=? WHERE key='paused'").bind(data.paused?"true":"false").run();
          const block=await addBlock(env.DB,[{type:"admin_settings",paused:!!data.paused}]);
          return json({paused:!!data.paused,block},201);
        }
      }
      return json({error:"Not found"},404);
    } catch (e) { return json({error:e.message||"Server error"},500); }
  }
};