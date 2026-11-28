"use strict";
/* ================= API-СЛОЙ ================= */
const API="https://api.deadlock-api.com", LANG="russian";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nf=n=>Number(n||0).toLocaleString("ru-RU");
const mmss=s=>Math.floor(s/60)+":"+String(Math.round(s%60)).padStart(2,"0");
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
const S={heroes:[],heroById:new Map(),itemById:new Map(),itemByClass:new Map(),shop:[],meta:null,ranks:null,loaded:false};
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
/* санитайзер игровых описаний: оставляем безопасные теги и иконки с CDN игры */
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

/* ================= ТУЛТИП ПРЕДМЕТА (как в игре) ================= */
const CATCOLOR={weapon:"var(--weapon)",vitality:"var(--vitality)",spirit:"var(--spirit)"};
const CATNAME={weapon:"Оружие",vitality:"Живучесть",spirit:"Дух"};
const normCat=i=>i.item_slot_type==="armor"?"vitality":i.item_slot_type==="tech"?"spirit":(i.item_slot_type||"weapon");
function propLine(p,big){
  if(!p||p.label==null)return"";
  if(p.disable_value!=null&&String(p.value)===String(p.disable_value))return"";
  const v=Number(p.value), cond=p.usage_flags?.includes("ConditionallyApplied");
  const neg=v<0&&(p.css_class==="damage"||p.negative_attribute);
  const sign=p.prefix==="{s:sign}"&&v>0?"+":"";
  const scale=big&&p.scale_function?.stat_scale?`<em class="tip__scale">+${p.scale_function.stat_scale}/ед. духа</em>`:"";
  return `<div class="tip-prop ${big?"big":""} ${cond?"cond":""}">
    ${p.icon?`<img src="${p.icon}" alt="">`:""}
    <b class="${neg?"neg":""}">${sign}${esc(p.value)}${esc(p.postfix||"")}</b>
    <span>${esc(p.label)}${cond?" · условно":""}</span>${scale}</div>`;
}
function tipHTML(it){
  const cat=normCat(it),color=CATCOLOR[cat];
  const active=it.is_active_item||(it.activation&&it.activation!=="passive");
  const props=it.properties||{};
  const secs=(it.tooltip_sections||[]).flatMap(s=>s.section_attributes||[]).map(a=>{
    const desc=a.loc_string?`<p class="tip__desc">${clean(a.loc_string)}</p>`:"";
    const big=(a.important_properties||[]).map(n=>propLine(props[n],true)).join("");
    const small=(a.properties||[]).map(n=>propLine(props[n],false)).join("");
    return `<section class="tip__sec">${desc}${big}${small}</section>`;
  }).join("");
  const comps=(it.component_items||[]).map(c=>{
    const ci=S.itemByClass.get(c);
    return ci?`<img src="${ci.shop_image_webp||ci.shop_image}" title="${esc(ci.name)}">`:esc(c);
  }).join('<span class="plus">+</span>');
  const tier=it.item_tier||1;
  return `<div class="tip" style="--cat:${color}">
    <header class="tip__head">
      <img class="tip__icon" src="${it.shop_image_webp||it.shop_image||it.image_webp||""}" alt="">
      <div><div class="tip__name">${esc(it.name)}</div>
        <div class="tip__sub mono">${active?"АКТИВНЫЙ":"ПАССИВНЫЙ"} · ${CATNAME[cat].toUpperCase()}</div></div>
      <div class="tip__cost"><span class="soul">◈</span> ${nf(it.cost)}</div>
    </header>
    <div class="tip__tier">${[1,2,3,4].map(t=>`<i class="${t<=tier?"on":""}"></i>`).join("")}</div>
    ${secs||`<section class="tip__sec"><p class="tip__desc">${clean(it.description?.desc||"")}</p></section>`}
    ${comps?`<footer class="tip__comp"><span class="mono">КОМПОНЕНТЫ</span><div>${comps}</div></footer>`:""}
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
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
