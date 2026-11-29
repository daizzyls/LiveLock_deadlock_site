"use strict";
/* ================= API-СЛОЙ ================= */
const API="https://api.deadlock-api.com", LANG="russian";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nf=n=>Number(n||0).toLocaleString("ru-RU");
const mmss=s=>Math.floor(s/60)+":"+String(Math.round(s%60)).padStart(2,"0");
const pick=(o,ks,d=null)=>{for(const k of ks){if(o&&o[k]!=null)return o[k]}return d};
const cache=new Map();
async function api(path,ttl=3600e3){
  const hit=cache.get(path);
  if(hit&&Date.now()-hit.t<ttl)return hit.p;
  const p=(async()=>{
    for(let a=0;;a++){
      const r=await fetch(API+path);
      if(r.status===503||r.status===429){
        if(a>=2)throw new Error("API перегружен — подожди минуту и обнови.");
        await new Promise(res=>setTimeout(res,Math.min(8,+r.headers.get("Retry-After")||3)*1000));continue;
      }
      if(!r.ok)throw new Error("API "+r.status+" · "+path);
      return r.json();
    }
  })();
  cache.set(path,{t:Date.now(),p}); p.catch(()=>cache.delete(path)); return p;
}
const S={heroes:[],heroById:new Map(),itemById:new Map(),itemByClass:new Map(),shop:[],upgradeMap:new Map(),meta:null,ranks:null,loaded:false,mp:{},hs:{}};
async function loadCore(){
  if(S.loaded)return;
  const [heroes,items]=await Promise.all([
    api("/v1/assets/heroes?language="+LANG,6*3600e3),
    api("/v1/assets/items?language="+LANG,6*3600e3)
  ]);
  S.heroes=heroes.filter(h=>h.player_selectable&&!h.disabled&&!h.in_development&&h.images?.top_bar_vertical_image)
                 .sort((a,b)=>a.name.localeCompare(b.name,"ru"));
  S.heroes.forEach(h=>S.heroById.set(h.id,h));
  items.forEach(i=>{S.itemById.set(i.id,i);S.itemByClass.set(i.class_name,i);});
  S.shop=items.filter(i=>i.type==="upgrade"&&i.shopable&&(i.cost??0)>0);
  S.upgradeMap=new Map();
  for(const i of S.shop)for(const c of i.component_items||[]){
    const k=String(c);
    if(!S.upgradeMap.has(k))S.upgradeMap.set(k,[]);
    S.upgradeMap.get(k).push(i);
  }
  S.loaded=true;
}
async function loadMeta(){
  if(S.meta)return S.meta;
  const rows=await api("/v1/analytics/hero-stats",3600e3);
  const base=rows.some(r=>r.bucket===0)?rows.filter(r=>r.bucket===0):rows;
  S.meta=new Map(base.map(r=>[r.hero_id,r])); return S.meta;
}
async function loadRanks(){
  if(S.ranks)return S.ranks;
  const r=await api("/v1/assets/ranks",24*3600e3);
  S.ranks=new Map(r.map(x=>[x.tier,x])); return S.ranks;
}
/* санитайзер игровых описаний */
function clean(html){
  const t=document.createElement("template");
  t.innerHTML=String(html??"").replace(/\{[a-z_]+:[^}]*\}/gi,"");
  t.content.querySelectorAll("script,style,iframe,object,embed,link,meta").forEach(n=>n.remove());
  t.content.querySelectorAll("img").forEach(im=>{
    const src=im.getAttribute("src")||"";
    if(src.startsWith("https://assets-bucket.deadlock-api.com")){
      [...im.attributes].forEach(a=>{if(a.name!=="src")im.removeAttribute(a.name)});
      im.setAttribute("class","inline-ico");
    }else im.remove();
  });
  const ok=new Set(["SPAN","B","I","EM","STRONG","BR","IMG"]);
  t.content.querySelectorAll("*").forEach(el=>{
    if(el.tagName==="IMG")return;
    [...el.attributes].forEach(a=>{if(!(el.tagName==="SPAN"&&a.name==="class"))el.removeAttribute(a.name)});
    if(!ok.has(el.tagName))el.replaceWith(...el.childNodes);
  });
  return t.innerHTML;
}
function toast(msg,type="ok"){
  const t=document.createElement("div");t.className="toast toast--"+type;t.textContent=msg;
  $("#toasts").append(t);setTimeout(()=>t.remove(),4200);
}
const loaderHTML=()=>`<div class="loader"><div class="spinner"></div>ЗАГРУЗКА ДАННЫХ</div>`;
const emptyHTML=t=>`<div class="empty">${esc(t)}</div>`;
const errorHTML=e=>`<div class="errbox panel"><h2>Что-то сломалось</h2>
  <p class="sec-sub">${esc(e.message||e)}</p><br><button class="btn btn--gold" onclick="route()">Повторить</button></div>`;

/* ================= STEAM-ВХОД (OpenID) ================= */
const SESSION_KEY="sv_session";
function getSession(){try{return JSON.parse(localStorage.getItem(SESSION_KEY)||"null")}catch{return null}}
function setSession(s){try{localStorage.setItem(SESSION_KEY,JSON.stringify(s))}catch{} window.renderAccount&&renderAccount();}
function logout(){localStorage.removeItem(SESSION_KEY);window.renderAccount&&renderAccount();toast("Вы вышли из аккаунта");route();}
function steamLogin(){
  if(location.protocol==="file:"){openAuth("Steam-вход работает только на хостинге (http/https). Залей сайт на GitHub Pages / Netlify — или войди по SteamID / ссылке ниже.");return;}
  const ret=location.origin+location.pathname;
  const p=new URLSearchParams({
    "openid.ns":"http://specs.openid.net/auth/2.0",
    "openid.mode":"checkid_setup",
    "openid.return_to":ret,
    "openid.realm":location.origin+"/",
    "openid.identity":"http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id":"http://specs.openid.net/auth/2.0/identifier_select"
  });
  location.href="https://steamcommunity.com/openid/login?"+p.toString();
}
function handleSteamReturn(){
  const q=new URLSearchParams(location.search);
  const claimed=q.get("openid.claimed_id")||"";
  const m=claimed.match(/steamcommunity\.com\/openid\/id\/(\d{17})/);
  if(m){
    const sid=m[1], acc=Number(BigInt(sid)-76561197960265728n);
    setSession({steamid:sid,accountId:acc,ts:Date.now()});
    history.replaceState(null,"",location.pathname);
    toast("Вход через Steam выполнен","ok");
    location.hash="#/player/"+acc;
    return true;
  }
  if(q.get("openid.mode")==="cancel"){history.replaceState(null,"",location.pathname);toast("Вход через Steam отменён","err");}
  return false;
}
function parseInput(raw){
  const s=String(raw||"").trim();
  const pr=s.match(/steamcommunity\.com\/profiles\/(\d{17})/);
  if(pr)return{id:Number(BigInt(pr[1])-76561197960265728n)};
  const van=s.match(/steamcommunity\.com\/id\/([^/?#]+)/);
  if(van)return{q:van[1]};
  if(/^7656\d{13}$/.test(s))return{id:Number(BigInt(s)-76561197960265728n)};
  if(/^\d{1,10}$/.test(s))return{id:+s};
  return{q:s};
}
function openAuth(msg){
  $("#auth").innerHTML=`<div class="auth__box panel">
    <p class="kicker">// вход</p><h2 style="margin-bottom:10px">Свой профиль</h2>
    ${msg?`<p class="auth__msg">${esc(msg)}</p>`:""}
    <form id="authform" class="toolbar" style="margin:0">
      <div class="field grow"><input id="authid" placeholder="SteamID64 / ссылка / account_id" autocomplete="off"></div>
      <button class="btn btn--gold" type="submit">Войти</button>
    </form>
    <p class="hint">данные публичные — вход нужен только чтобы быстро открывать свой профиль</p>
    <button class="btn btn--ghost btn--sm" style="margin-top:10px" onclick="closeAuth()">Закрыть</button>
  </div>`;
  $("#auth").classList.add("show");
  $("#authform").onsubmit=e=>{
    e.preventDefault();
    const p=parseInput($("#authid").value);
    if(!p.id){toast("Не распознал SteamID — вставь ссылку на профиль или числовой ID","err");return;}
    setSession({accountId:p.id,manual:true,ts:Date.now()});
    closeAuth();toast("Профиль сохранён","ok");location.hash="#/player/"+p.id;
  };
  setTimeout(()=>$("#authid")?.focus(),50);
}
function closeAuth(){$("#auth").classList.remove("show");}
window.closeAuth=closeAuth;window.logout=logout;window.steamLogin=steamLogin;window.openAuth=openAuth;
$("#auth").addEventListener("click",e=>{if(e.target.id==="auth")closeAuth();});

/* ================= НОРМАЛИЗАЦИЯ МАТЧА ================= */
function normalizeMatch(md){
  const info=md?.match_info||md||{};
  const raw=pick(info,["players"],pick(md,["players"],[]))||[];
  const players=raw.map(p=>({
    account_id:pick(p,["account_id","accountId"]),
    hero_id:pick(p,["hero_id","heroId"]),
    team:pick(p,["team_id","team","player_team"],0),
    kills:pick(p,["kills","player_kills","total_kills"],0),
    deaths:pick(p,["deaths","player_deaths"],0),
    assists:pick(p,["assists","player_assists"],0),
    souls:pick(p,["net_worth","networth","souls"],0),
    level:pick(p,["hero_level","level"],0),
    damage:pick(p,["player_damage","total_player_damage","damage"],0),
    badge:pick(p,["ranked_display_badge","badge"]),
    items:(pick(p,["items","item_ids","mods"],[])||[])
      .map(x=>typeof x==="object"?pick(x,["ability_id","item_id","id"]):x).filter(Boolean)
  }));
  return {
    id:pick(info,["match_id","id"]),
    start:pick(info,["start_time","match_start_time"]),
    duration:pick(info,["duration_s","match_duration_s","duration"]),
    winner:pick(info,["winning_team","match_result","winner"]),
    game_mode:pick(info,["game_mode"]),
    match_mode:pick(info,["match_mode"]),
    players
  };
}

/* ================= ТУЛТИП ПРЕДМЕТА ================= */
const CATCOLOR={weapon:"var(--weapon)",vitality:"var(--vitality)",spirit:"var(--spirit)"};
const CATNAME={weapon:"Оружие",vitality:"Живучесть",spirit:"Дух"};
const normCat=i=>i.item_slot_type==="armor"?"vitality":i.item_slot_type==="tech"?"spirit":(i.item_slot_type||"weapon");
const soulSVG=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3.2 4.2 7 6.8 7 11.2A7 7 0 0 1 5 13.2C5 8.8 8.8 6.2 12 2z"/></svg>`;
const clockSVG=`<svg viewBox="0 0 24 24" fill="none" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>`;
const signOf=p=>p.prefix==="{s:sign}"&&Number(p.value)>0?"+":"";
const usableP=p=>p&&p.label!=null&&!(p.disable_value!=null&&String(p.value)===String(p.disable_value))&&Number(p.value)!==0;
function tipHTML(it){
  const cat=normCat(it), props=it.properties||{};
  const secs=(it.tooltip_sections||[]).flatMap(s=>s.section_attributes||[]);
  const impNames=new Set(secs.flatMap(a=>a.important_properties||[]));
  const normNames=secs.flatMap(a=>a.properties||[]);
  let mods=Object.entries(props).filter(([n,p])=>usableP(p)&&!impNames.has(n)&&(p.provided_property_type||p.prefix==="{s:sign}"));
  const elev=[...impNames].map(n=>props[n]).filter(usableP);
  const small=normNames.map(n=>props[n]).filter(usableP);
  if(!mods.length&&!elev.length&&!small.length)mods=Object.entries(props).filter(([n,p])=>usableP(p)).slice(0,4);
  const cd=props.AbilityCooldown, cdv=cd&&Number(cd.value)>0?Number(cd.value):null;
  const active=it.is_active_item||(it.activation&&it.activation!=="passive");
  const ups=(S.upgradeMap.get(it.class_name)||S.upgradeMap.get(String(it.id))||[]).slice(0,2);
  const desc=secs.find(a=>a.loc_string)?.loc_string||it.description?.desc||"";
  return `<div class="gtip" data-cat="${cat}">
    <header class="gtip__head">
      <div class="gtip__name">${esc(it.name)}</div>
      <div class="gtip__cost">${soulSVG}${nf(it.cost)}</div>
    </header>
    ${mods.length?`<div class="gtip__stats">${mods.map(([n,p])=>
      `<div class="gtip__stat">${signOf(p)}${esc(p.value)}${esc(p.postfix||"")} <b>${esc(p.label)}</b></div>`).join("")}</div>`:""}
    <div class="gtip__mode"><span>${active?"Активный":"Пассивный"}</span>
      ${cdv!=null?`<span class="gtip__cd">${clockSVG}${cdv}s</span>`:""}</div>
    <div class="gtip__body">
      ${desc?`<p class="gtip__desc">${clean(desc)}</p>`:""}
      ${elev.map(p=>`<div class="gtip__elev"><span class="row">${p.icon?`<img src="${p.icon}" alt="">`:""}<b>${signOf(p)}${esc(p.value)}${esc(p.postfix||"")}</b></span><span>${esc(p.label)}</span></div>`).join("")}
      ${small.map(p=>`<div class="gtip__small">${p.icon?`<img src="${p.icon}" alt="">`:""}<b>${signOf(p)}${esc(p.value)}${esc(p.postfix||"")}</b><span>${esc(p.label)}</span></div>`).join("")}
    </div>
    ${ups.length?`<footer class="gtip__up"><span class="lbl">УЛУЧШАЕТСЯ ДО:</span>
      ${ups.map(u=>`<span class="gtip__upitem"><img src="${u.shop_image_webp||u.shop_image}" alt="">${esc(u.name)}</span>`).join("")}</footer>`:""}
  </div>`;
}
const tipEl=$("#tip"); let tipFor=null;
function moveTip(e){
  const w=tipEl.offsetWidth,h=tipEl.offsetHeight;
  let x=e.clientX+18,y=e.clientY+16;
  if(x+w>innerWidth-10)x=e.clientX-w-18;
  if(y+h>innerHeight-10)y=innerHeight-h-10;
  tipEl.style.left=Math.max(10,x)+"px"; tipEl.style.top=Math.max(10,y)+"px";
}
function hideTip(){tipEl.classList.remove("show");tipFor=null;}
document.addEventListener("mouseover",e=>{
  const t=e.target.closest("[data-tip]"); if(!t)return;
  const it=S.itemById.get(+t.dataset.tip); if(!it)return;
  if(tipFor!==it.id){tipEl.innerHTML=tipHTML(it);tipFor=it.id;}
  tipEl.classList.add("show"); moveTip(e);
});
document.addEventListener("mousemove",e=>{if(tipEl.classList.contains("show"))moveTip(e);});
document.addEventListener("mouseout",e=>{
  const t=e.target.closest("[data-tip]");
  if(t&&(!e.relatedTarget||!t.contains(e.relatedTarget)))hideTip();
});
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-tip]");
  if(t){e.preventDefault();openModal(+t.dataset.tip);}
});
function openModal(id){
  const it=S.itemById.get(id); if(!it)return;
  $("#modal").innerHTML=`<div class="modal__box">${tipHTML(it)}<button class="modal__x" onclick="closeModal()">✕</button></div>`;
  $("#modal").classList.add("show"); hideTip();
}
function closeModal(){$("#modal").classList.remove("show");}
window.closeModal=closeModal;
$("#modal").addEventListener("click",e=>{if(e.target.id==="modal")closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal();closeAuth();}});