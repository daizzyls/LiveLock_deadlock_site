/* ================= АККАУНТ В ТОПБАРЕ ================= */
const STEAM_ICO=`<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-10 9.6l5.4 2.2a2.8 2.8 0 0 1 1.6-.5l2.4-3.5v-.1a3.8 3.8 0 1 1 3.8 3.8h-.1l-3.4 2.5c0 .1 0 .2 0 .3a2.8 2.8 0 0 1-5.6.4L2.4 15A10 10 0 1 0 12 2zm-4.7 13.2 1.2.5a2.1 2.1 0 1 0 1.1-2.7l1.3.5a1.6 1.6 0 1 1-1.2 2.9l-2.4-1.2zm9.9-5.5a2.5 2.5 0 1 0-2.5 2.5 2.5 2.5 0 0 0 2.5-2.5zm-4.4 0a1.9 1.9 0 1 1 1.9 1.9 1.9 1.9 0 0 1-1.9-1.9z"/></svg>`;
async function renderAccount(){
  const box=$("#account"); const s=getSession();
  if(!s){box.innerHTML=`<button class="btn btn--steam" onclick="steamLogin()">${STEAM_ICO} ВОЙТИ ЧЕРЕЗ STEAM</button>`;return;}
  box.innerHTML=`<div class="acct"><button class="acct__btn" id="acctbtn"><span class="acct__name">id ${s.accountId}</span> ▾</button>
    <div class="acct__menu" id="acctmenu">
      <a class="acct__item" href="#/player/${s.accountId}">Мой профиль</a>
      <a class="acct__item" href="#/player/${s.accountId}/matches">Мои матчи</a>
      <button class="acct__item" onclick="openAuth()">Сменить аккаунт</button>
      <button class="acct__item acct__item--danger" onclick="logout()">Выйти</button>
    </div></div>`;
  $("#acctbtn").onclick=e=>{e.stopPropagation();$("#acctmenu").classList.toggle("show");};
  try{
    const p=(await api("/v1/players/steam?account_ids="+s.accountId,600e3))[0];
    if(p&&getSession()?.accountId===s.accountId){
      $("#acctbtn").innerHTML=`<img class="acct__ava" src="${p.avatar}" alt=""><span class="acct__name">${esc(p.personaname)}</span> ▾`;
    }
  }catch{}
}
document.addEventListener("click",e=>{if(!e.target.closest(".acct"))$("#acctmenu")?.classList.remove("show");});
window.renderAccount=renderAccount;

/* ================= ВИД: ГЕРОИ ================= */
function heroCard(h){
  return `<a class="hero-card" href="#/hero/${h.id}">
    <img src="${h.images.top_bar_vertical_image_webp||h.images.top_bar_vertical_image}" alt="${esc(h.name)}" loading="lazy">
    <div class="hero-card__meta"><div class="hero-card__name">${esc(h.name)}</div>
    <div class="hero-card__role">${esc(h.description?.role||"")}</div></div></a>`;
}
function renderHeroes(){
  $("#view").innerHTML=`<section class="section">
    <p class="kicker">// ростер</p>
    <h1 class="sec-title">Все <span class="grad">герои</span></h1>
    <p class="sec-sub">Кликни по герою — способности, раскачка и популярные билды.</p>
    <div class="toolbar">
      <div class="field grow"><input id="hq" placeholder="Поиск героя…"></div>
      <select id="hs" class="mini-select">
        <option value="name">По имени</option><option value="easy">Сначала простые</option><option value="hard">Сначала сложные</option>
      </select>
    </div>
    <div class="hero-grid" id="hgrid"></div></section>`;
  const draw=()=>{
    const q=$("#hq").value.trim().toLowerCase(), s=$("#hs").value;
    let list=S.heroes.filter(h=>h.name.toLowerCase().includes(q)||(h.description?.role||"").toLowerCase().includes(q));
    if(s==="easy")list=[...list].sort((a,b)=>(a.complexity??0)-(b.complexity??0));
    if(s==="hard")list=[...list].sort((a,b)=>(b.complexity??0)-(a.complexity??0));
    $("#hgrid").innerHTML=list.map(heroCard).join("")||emptyHTML("Никого не нашли");
  };
  $("#hq").oninput=draw; $("#hs").onchange=draw; draw();
}
/* ================= ВИД: ГЕРОЙ ================= */
function abilityCard(a){
  const props=Object.entries(a.properties||{})
    .filter(([k,p])=>p.label&&Number(p.value)!==0&&String(p.value)!==String(p.disable_value))
    .sort((x,y)=>(y[1].tooltip_is_important?1:0)-(x[1].tooltip_is_important?1:0)).slice(0,5);
  const chips=props.map(([k,p])=>`<span class="ab-prop">${p.icon?`<img src="${p.icon}">`:""}<b>${esc(p.value)}${esc(p.postfix||"")}</b> ${esc(p.label)}</span>`).join("");
  const t2=a.description?.t2_desc, t3=a.description?.t3_desc;
  return `<div class="ab-card">
    <div class="ab-card__head"><img src="${a.image_webp||a.image}" alt=""><div class="ab-card__name">${esc(a.name)}</div></div>
    <p class="ab-card__desc">${clean(a.description?.desc||"")}</p>
    <div class="ab-props">${chips}</div>
    ${t2?`<div class="ab-tier"><i>T2</i><span>${esc(t2)}</span></div>`:""}
    ${t3?`<div class="ab-tier"><i>T3</i><span>${esc(t3)}</span></div>`:""}
  </div>`;
}
function orderHTML(row){
  const seen=new Set(), wr=(row.wins/(row.wins+row.losses)*100).toFixed(1);
  const cells=row.abilities.map((aid,i)=>{
    const a=S.itemById.get(aid); if(!a)return"";
    const unlock=!seen.has(aid); seen.add(aid);
    const t=row.avg_upgrade_times_s?.[i];
    return `<div class="ord__cell"><img class="${unlock?"unlocked":""}" src="${a.image_webp||a.image}" title="${esc(a.name)}">
      <span class="mono ${unlock?"gold":""}">${unlock?"анлок":"+"} ${t!=null?mmss(t):""}</span></div>`;
  }).join("");
  return `<div class="panel ord"><div class="kicker">${nf(row.matches)} матчей · винрейт порядка ${wr}%</div>
    <div class="ord__row">${cells}</div></div>`;
}
function stageHTML(h,stage,label){
  const arr=(h.popular_items?.[stage]||[]).slice().sort((a,b)=>b.pick_pct-a.pick_pct).slice(0,8);
  if(!arr.length)return"";
  return `<div class="panel stage"><div class="kicker">${label}</div><div class="stage__row">
    ${arr.map(p=>{const it=S.itemById.get(p.item_id);if(!it)return"";
      return `<div class="stage__it" data-tip="${it.id}"><img src="${it.shop_image_webp||it.shop_image}" alt="${esc(it.name)}">
        <span class="mono">${p.pick_pct.toFixed(0)}%</span></div>`;}).join("")}
  </div></div>`;
}
function buildCard(row,authorById){
  const b=row.hero_build, author=authorById.get(b.author_account_id);
  const cats=(b.details?.mod_categories||[]).map(c=>{
    const icons=(c.mods||[]).map(m=>{
      const it=S.itemById.get(m.ability_id); if(!it)return"";
      return `<img data-tip="${it.id}" src="${it.shop_image_webp||it.shop_image}" title="${esc(it.name)}${m.annotation?" — "+esc(m.annotation):""}">`;
    }).join("");
    if(!icons)return"";
    return `<div class="bcat"><div class="bcat__name">${esc(c.name||"Блок")}</div>
      ${c.description?`<div class="bcat__desc">${esc(c.description)}</div>`:""}
      <div class="bcat__row">${icons}</div></div>`;
  }).join("");
  const seen=new Set();
  const ord=(b.details?.ability_order?.currency_changes||[]).map(ch=>{
    const a=S.itemById.get(ch.ability_id); if(!a)return"";
    const unlock=!seen.has(ch.ability_id); seen.add(ch.ability_id);
    return `<img class="ordmini ${unlock?"u":""}" src="${a.image_webp||a.image}" title="${esc(a.name)} (${unlock?"анлок":"апгрейд"})">`;
  }).join("");
  const desc=(b.description||"").trim();
  return `<div class="panel build">
    <div class="build__head"><h3>${esc(b.name||"Билд")}</h3><span class="chip chip--gold">♥ ${nf(row.num_favorites)}</span></div>
    <div class="build__author mono">${author?`<img src="${author.avatar}" alt="">`:""}
      <a href="#/player/${b.author_account_id}">${esc(author?.personaname||("id "+b.author_account_id))}</a></div>
    ${desc?`<p class="build__desc">${esc(desc.slice(0,280))}${desc.length>280?"…":""}</p>`:""}
    ${cats}
    ${ord?`<div class="kicker" style="margin:14px 0 6px">раскачка автора</div><div class="ordmini-row">${ord}</div>`:""}
  </div>`;
}
async function renderHero(id){
  const h=S.heroById.get(id); if(!h)throw new Error("Герой не найден");
  const keys=["signature1","signature2","signature3",h.items.signature4?"signature4":"ultimate"];
  const abilities=keys.map(k=>S.itemByClass.get(h.items[k])).filter(Boolean);
  const [orders,builds,meta]=await Promise.all([
    api("/v1/analytics/ability-order-stats?hero_id="+id,6*3600e3).catch(()=>[]),
    api("/v1/builds?hero_id="+id+"&limit=20",3600e3).catch(()=>[]),
    loadMeta().catch(()=>new Map())
  ]);
  const topOrders=[...orders].sort((a,b)=>b.matches-a.matches).slice(0,3);
  const topBuilds=[...builds].sort((a,b)=>(b.num_favorites||0)-(a.num_favorites||0)).slice(0,5);
  const ids=[...new Set(topBuilds.map(b=>b.hero_build.author_account_id))];
  const authors=ids.length?await api("/v1/players/steam?account_ids="+ids.join(","),3600e3).catch(()=>[]):[];
  const authorById=new Map(authors.map(a=>[a.account_id,a]));
  const m=meta.get(id), wr=m?(m.wins/(m.wins+m.losses)*100).toFixed(1):null;
  const ui=h.colors?.ui?`rgb(${h.colors.ui.join(",")})`:"var(--gold)";
  $("#view").innerHTML=`<section class="section">
    <a class="back" href="#/heroes">← все герои</a>
    <div class="hero-head" style="background-image:url('${h.images.background_image_webp||h.images.background_image||""}')">
      <div class="hero-head__in">
        <p class="kicker">${esc(h.description?.role||"")}</p>
        <h1>${esc(h.name)}</h1>
        <p class="sec-sub">${esc(h.description?.playstyle||"")}</p>
        <div class="chips">
          ${(h.tags||[]).map(t=>`<span class="chip chip--violet">${esc(t)}</span>`).join("")}
          ${wr?`<span class="chip chip--gold">винрейт ${wr}%</span>`:""}
          <span class="chip">сложность ${"◆".repeat(h.complexity||1)}${"◇".repeat(Math.max(0,3-(h.complexity||1)))}</span>
        </div>
      </div>
    </div>
    <h2 class="h2" style="border-left:3px solid ${ui};padding-left:10px">Способности</h2>
    <div class="ab-grid">${abilities.map(abilityCard).join("")}</div>
    <h2 class="h2">Раскачка — топ по матчам</h2>
    ${topOrders.map(orderHTML).join("")||emptyHTML("Пока мало матчей для статистики прокачки")}
    <h2 class="h2">Популярные предметы по стадиям</h2>
    ${stageHTML(h,"early_game","Ранняя игра")}${stageHTML(h,"mid_game","Середина")}${stageHTML(h,"late_game","Поздняя игра")}
    <h2 class="h2">Билды сообщества <span class="mono" style="color:var(--mut)">· сортировка по ♥</span></h2>
    ${topBuilds.map(b=>buildCard(b,authorById)).join("")||emptyHTML("Билдов пока нет")}
  </section>`;
}
/* ================= ВИД: КАТАЛОГ ПРЕДМЕТОВ ================= */
let shopCat="weapon", shopQ="";
const RAIL_ICONS={
  weapon:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>`,
  vitality:`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>`,
  spirit:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 4l2.4 6.2L21 12l-6.6 1.8L12 20l-2.4-6.2L3 12l6.6-1.8z"/></svg>`,
  search:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/></svg>`
};
function signHTML(cat){
  if(cat==="weapon")return `<div class="sign sign--weapon"><div class="sign__board">
    <div class="sign__row"><span class="sign__wing">❯</span><h2>FAIRFAX</h2><span class="sign__wing">❮</span></div>
    <p>ARTILLERY BOUGHT AND SOLD</p></div></div>`;
  if(cat==="vitality")return `<div class="sign sign--vitality"><div class="sign__board"><h2>MPS</h2>
    <div class="sign__col"><span>MYSTIC · PHARMACEUTICAL · STORES</span>
    <em>Voted №1 pharmacy for <b>families</b> and <b>beasts</b></em></div></div></div>`;
  return `<div class="sign sign--spirit"><svg viewBox="0 0 320 96" class="sign__arc">
    <defs><path id="arcP" d="M18 78 Q160 8 302 78"/></defs>
    <text class="sign__arcT"><textPath href="#arcP" startOffset="50%">CURIOSITY</textPath></text>
    <text x="160" y="72" class="sign__arcS">CATALOG</text>
    <text x="160" y="90" class="sign__arcS2">№ 777</text></svg></div>`;
}
const SHOP_NOTES={weapon:"All's Fair!",vitality:"Open 24/7 — even for beasts",spirit:"Study guides — for celestial alchemy & forbidden linguistics"};
const NOTE_TIER={weapon:3,vitality:1,spirit:2};
function icardHTML(it){
  return `<button class="icard" data-tip="${it.id}" type="button">
    <span class="icard__art"><img src="${it.shop_image_webp||it.shop_image}" loading="lazy" alt="${esc(it.name)}"></span>
    <span class="icard__name">${esc(it.name)}</span></button>`;
}
function tboxHTML(t,items,cat){
  if(!items.length)return"";
  const dark=t===4;
  const note=NOTE_TIER[cat]===t?`<span class="tbox__note">${esc(SHOP_NOTES[cat])}</span>`:"";
  return `<section class="tbox ${dark?"tbox--dark":""}">
    <header class="tbox__head">
      <span class="ptag">${soulSVG}<span>$${nf(items[0]?.cost)}</span></span>
      <span class="tbox__tier">TIER ${t}</span>
      ${dark?`<em class="tbox__experts">Experts only</em>`:""}
    </header>
    <div class="tbox__grid">${items.map(icardHTML).join("")}${note}</div>
  </section>`;
}
function drawShop(){
  const cat=shopCat, q=shopQ.toLowerCase();
  const items=S.shop.filter(i=>normCat(i)===cat&&i.name.toLowerCase().includes(q));
  const byTier=t=>items.filter(i=>(i.item_tier||1)===t)
    .sort((a,b)=>(a.cost||0)-(b.cost||0)||a.name.localeCompare(b.name,"ru"));
  $("#catalog").className="catalog cat-"+cat;
  $("#sign").innerHTML=signHTML(cat);
  const t1=byTier(1),t2=byTier(2),t3=byTier(3),t4=byTier(4);
  $("#cgrid").innerHTML=(t1.length||t2.length||t3.length||t4.length)
    ?`<div class="catalog__col">${tboxHTML(1,t1,cat)}${tboxHTML(3,t3,cat)}</div>
      <div class="catalog__col">${tboxHTML(2,t2,cat)}${tboxHTML(4,t4,cat)}</div>`
    :`<div class="catalog__empty">На этой полке пусто… попробуй другой запрос</div>`;
  document.querySelectorAll(".rail__tab").forEach(b=>b.classList.toggle("active",b.dataset.c===cat));
}
function renderItems(){
  $("#view").innerHTML=`<section class="section section--shop">
    <p class="kicker">// арсенал</p>
    <h1 class="sec-title">Лавка <span class="grad">предметов</span></h1>
    <p class="sec-sub">Каталог как в игре: наведи на карточку — тултип, клик — закрепить.</p>
    <div class="catalog cat-${shopCat}" id="catalog">
      <div class="catalog__rail" id="rail">
        <button class="rail__tab rail__tab--weapon" data-c="weapon" title="Оружие">${RAIL_ICONS.weapon}</button>
        <button class="rail__tab rail__tab--vitality" data-c="vitality" title="Живучесть">${RAIL_ICONS.vitality}</button>
        <button class="rail__tab rail__tab--spirit" data-c="spirit" title="Дух">${RAIL_ICONS.spirit}</button>
        <button class="rail__tab rail__tab--search" data-c="search" title="Поиск">${RAIL_ICONS.search}</button>
      </div>
      <div class="catalog__wrap"><div class="catalog__sheet">
        <span class="doodle d1">✦</span><span class="doodle d2">◎</span><span class="doodle d3">✚</span>
        <div class="catalog__top">
          <div id="sign"></div>
          <label class="slip">${RAIL_ICONS.search}<input id="iq" placeholder="Поиск по лавке…" autocomplete="off"></label>
        </div>
        <div class="catalog__grid" id="cgrid"></div>
      </div></div>
    </div></section>`;
  $("#rail").onclick=e=>{
    const b=e.target.closest(".rail__tab"); if(!b)return;
    if(b.dataset.c==="search"){$("#iq").focus();return;}
    shopCat=b.dataset.c; drawShop();
  };
  $("#iq").oninput=e=>{shopQ=e.target.value.trim();drawShop();};
  drawShop();
}
/* ================= ВИД: ПОИСК ИГРОКА ================= */
function recentGet(){try{return JSON.parse(localStorage.getItem("sv_recent")||"[]")}catch{return[]}}
function recentPush(p){
  const r=recentGet().filter(x=>x.id!==p.id); r.unshift(p);
  try{localStorage.setItem("sv_recent",JSON.stringify(r.slice(0,6)))}catch{}
}
function renderSearch(){
  const recent=recentGet(), s=getSession();
  $("#view").innerHTML=`<section class="section" style="max-width:760px">
    <p class="kicker">// досье</p>
    <h1 class="sec-title">Найти <span class="grad">игрока</span></h1>
    <p class="sec-sub">Ник, SteamID64, ссылка на профиль или account_id. Или войди через Steam сверху.</p>
    <form class="toolbar" id="pform">
      <div class="field grow"><input id="pq" placeholder="например junie или 76561198014121635" autocomplete="off"></div>
      <button class="btn btn--gold" type="submit">Искать</button>
    </form>
    <p class="hint">поиск по нику ищет среди игроков, которых видел API · vanity-ссылки /id/… ищутся как ник</p>
    ${s?`<div class="pres"><a class="prow" href="#/player/${s.accountId}"><b>→ Мой профиль (id ${s.accountId})</b></a></div>`:""}
    ${recent.length?`<div class="kicker" style="margin-top:22px">недавние</div><div class="pres">${recent.map(r=>
      `<a class="prow" href="#/player/${r.id}"><img src="${r.avatar||""}" alt="">${esc(r.name)}<span class="mono">id ${r.id}</span></a>`).join("")}</div>`:""}
    <div id="pres"></div></section>`;
  $("#pform").onsubmit=async e=>{
    e.preventDefault();
    const v=$("#pq").value; if(!v.trim())return;
    const p=parseInput(v);
    if(p.id){location.hash="#/player/"+p.id;return;}
    $("#pres").innerHTML=loaderHTML();
    try{
      const list=await api("/v1/players/steam-search?search_query="+encodeURIComponent(p.q),600e3);
      $("#pres").innerHTML=list.length?`<div class="pres">${list.slice(0,12).map(x=>
        `<a class="prow" href="#/player/${x.account_id}"><img src="${x.avatarmedium||x.avatar}" alt="">
         <b>${esc(x.personaname)}</b><span class="mono">${x.matches_played_last_30d??0} игр / 30 дн</span></a>`).join("")}</div>`
        :emptyHTML("Никого не нашли — попробуй SteamID64 или ссылку на профиль");
    }catch(err){$("#pres").innerHTML=errorHTML(err);}
  };
}
/* ================= ВИД: ПРОФИЛЬ ================= */
function outcomePill(m){
  if(m.abandoned_time_s>0)return`<span class="pill pill--draw">ЛИВ</span>`;
  if(m.player_match_outcome===1)return`<span class="pill pill--win">ПОБЕДА</span>`;
  if(m.player_match_outcome===2)return`<span class="pill pill--loss">ПОРАЖЕНИЕ</span>`;
  return`<span class="pill pill--draw">НИЧЬЯ</span>`;
}
function matchRowHTML(m,pid){
  const h=S.heroById.get(m.hero_id);
  const date=new Date(m.start_time*1000).toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit"});
  const delta=m.ranked_delta!=null?`<span class="${m.ranked_delta>=0?"delta-up":"delta-down"}">${m.ranked_delta>=0?"+":""}${m.ranked_delta}</span>`:"";
  return `<a class="mrow" href="#/match/${m.match_id}" data-ctx="${pid}">${outcomePill(m)}
    <img src="${h?.images?.icon_image_small_webp||""}" title="${esc(h?.name||"hero "+m.hero_id)}" alt="">
    <span class="kda">${m.player_kills}/${m.player_deaths}/${m.player_assists}</span>
    <span class="mono" style="color:var(--mut)">ур. ${m.hero_level}</span>
    ${m.ranked_display_badge!=null?`<span class="chip chip--violet">RANKED ${delta}</span>`:""}
    <span class="meta"><span class="soul">◈</span> ${nf(m.net_worth)} · ${mmss(m.match_duration_s)} · ${date}</span>
  </a>`;
}
function streaks(matches){
  const sorted=[...matches].sort((a,b)=>b.start_time-a.start_time);
  let cur=0,curType=null,bestW=0,run=0;
  for(const m of sorted){
    const w=m.player_match_outcome===1;
    if(curType===null){curType=w;cur=1;}
    else if(w===curType)cur++;
    else break;
  }
  for(const m of sorted){ if(m.player_match_outcome===1){run++;bestW=Math.max(bestW,run);}else run=0; }
  return {cur,curType,bestW};
}
async function renderPlayer(id,tab){
  tab=tab||"overview";
  const [profiles,rank,stats,matches,ranks,region]=await Promise.all([
    api("/v1/players/steam?account_ids="+id,600e3),
    api("/v1/players/"+id+"/rank",300e3).catch(()=>null),
    api("/v1/players/hero-stats?account_ids="+id,300e3).catch(()=>[]),
    api("/v1/players/"+id+"/match-history",300e3).catch(()=>[]),
    loadRanks().catch(()=>new Map()),
    api("/v1/players/"+id+"/region",3600e3).catch(()=>null)
  ]);
  const p=profiles[0]; if(!p)throw new Error("Профиль не найден");
  recentPush({id,name:p.personaname,avatar:p.avatar});
  const total=stats.reduce((a,s)=>({m:a.m+s.matches_played,w:a.w+s.wins,k:a.k+s.kills,d:a.d+s.deaths,a:a.a+s.assists,
    t:a.t+s.time_played,nw:a.nw+s.networth_per_min*s.time_played,dmg:a.dmg+s.damage_per_min*s.time_played,
    acc:a.acc+(s.accuracy||0)*s.matches_played,crit:a.crit+(s.crit_shot_rate||0)*s.matches_played}),
    {m:0,w:0,k:0,d:0,a:0,t:0,nw:0,dmg:0,acc:0,crit:0});
  const ms=[...matches].sort((a,b)=>b.start_time-a.start_time);
  const soulsTotal=ms.reduce((s,m)=>s+(m.net_worth||0),0);
  const durAvg=ms.length?ms.reduce((s,m)=>s+(m.match_duration_s||0),0)/ms.length:0;
  const st=streaks(ms);
  const regionVal=pick(region,["region","name"],typeof region==="string"?region:null);
  const ri=rank?ranks.get(rank.rank):null;
  const badge=ri?.images?.["subrank"+rank.subrank+"_webp"]||ri?.images?.large_webp||"";
  const roman=["I","II","III","IV","V","VI"][rank?.subrank-1]||"";
  const sess=getSession();
  const tabs=[["overview","Обзор",""],["matches","Матчи",ms.length],["heroes","Герои",stats.length],
    ["mates","Тиммейты",""],["enemies","Соперники",""],["builds","Билды",""]];
  $("#view").innerHTML=`<section class="section">
    <a class="back" href="#/player">← поиск игрока</a>
    <div class="phead panel">
      <div class="avatar-wrap"><div class="avatar-ring"></div><img class="avatar" src="${p.avatarfull}" alt=""></div>
      <div class="phead__id">
        <h1>${esc(p.personaname)}</h1>
        <div class="phead__chips">
          ${sess?.accountId===id?`<span class="chip chip--green">ЭТО ВЫ</span>`:""}
          ${regionVal?`<span class="chip">${esc(regionVal)}</span>`:""}
          <span class="chip">id ${id}</span>
          <span class="chip">${nf(p.matches_played_last_30d)} игр / 30 дн</span>
        </div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn btn--ghost btn--sm" href="${p.profileurl}" target="_blank" rel="noopener">Steam ↗</a>
          ${sess?.accountId!==id?`<button class="btn btn--ghost btn--sm" onclick='openAuth("Вставь свой SteamID или ссылку — сохраним как твой профиль.")'>Это я</button>`:""}
        </div>
      </div>
      <div class="phead__rank">
        ${badge?`<img src="${badge}" alt="ранг">`:""}
        <div class="rankname">${ri?esc(ri.name)+" "+roman:"ранг неизвестен"}</div>
      </div>
    </div>
    <nav class="ptabs">${tabs.map(([k,l,c])=>
      `<a href="#/player/${id}${k==="overview"?"":"/"+k}" class="${tab===k?"active":""}">${l}${c!==""?` <span class="cnt">${c}</span>`:""}</a>`).join("")}</nav>
    <div id="ptab"></div>
  </section>`;
  const box=$("#ptab");
  if(tab==="overview"){
    const top=[...stats].sort((a,b)=>b.matches_played-a.matches_played).slice(0,5);
    box.innerHTML=`
      <div class="stat-tiles">
        <div class="stat-tile"><b>${nf(total.m)}</b><span>МАТЧЕЙ</span></div>
        <div class="stat-tile"><b>${total.m?(total.w/total.m*100).toFixed(1):0}%</b><span>ВИНРЕЙТ</span></div>
        <div class="stat-tile"><b>${(total.k/Math.max(1,total.d)).toFixed(2)}</b><span>K/D</span></div>
        <div class="stat-tile"><b>${nf(soulsTotal)}</b><span>ДУШ ВСЕГО</span></div>
        <div class="stat-tile"><b>${(total.t/3600).toFixed(0)}ч</b><span>В ИГРЕ</span></div>
        <div class="stat-tile"><b>${mmss(durAvg)}</b><span>СР. ДЛИТЕЛЬНОСТЬ</span></div>
        <div class="stat-tile"><b>${total.m?(total.acc/total.m*100).toFixed(0):0}%</b><span>ТОЧНОСТЬ</span></div>
        <div class="stat-tile"><b>${st.curType===null?"—":(st.curType?"+":"−")+st.cur}</b><span>ТЕКУЩАЯ СЕРИЯ</span></div>
      </div>
      <div class="panel" style="margin-top:16px">
        <div class="kicker">сводка</div>
        <div class="kv">
          <div><span>Убийств / смертей / ассистов</span><b>${nf(total.k)} / ${nf(total.d)} / ${nf(total.a)}</b></div>
          <div><span>Душ в минуту</span><b>${total.t?Math.round(total.nw/total.t):0}</b></div>
          <div><span>Урона в минуту</span><b>${total.t?Math.round(total.dmg/total.t):0}</b></div>
          <div><span>Крит-шанс</span><b>${total.m?(total.crit/total.m*100).toFixed(0):0}%</b></div>
          <div><span>Лучшая серия побед</span><b>${st.bestW}</b></div>
          <div><span>Героев сыграно</span><b>${stats.length}</b></div>
          <div><span>Матчей в базе истории</span><b>${nf(ms.length)}</b></div>
          <div><span>Последний матч</span><b>${ms[0]?new Date(ms[0].start_time*1000).toLocaleDateString("ru-RU"):"—"}</b></div>
        </div>
      </div>
      <div class="panel" style="margin-top:16px">
        <div class="kicker">топ герои · <a href="#/player/${id}/heroes" style="color:var(--gold)">все →</a></div>
        ${top.length?`<table class="ptable"><tbody>${top.map(s=>{
          const h=S.heroById.get(s.hero_id), wr=s.wins/s.matches_played*100;
          return `<tr><td><a class="hcell" href="#/hero/${s.hero_id}"><img src="${h?.images?.icon_image_small_webp||""}" alt="">${esc(h?.name||"?")}</a></td>
            <td>${s.matches_played} игр</td>
            <td><div class="wrbar"><b style="width:${Math.min(100,wr)}%"></b></div></td>
            <td class="gold mono">${wr.toFixed(0)}%</td>
            <td class="mono">${(s.kills/s.matches_played).toFixed(1)}/${(s.deaths/s.matches_played).toFixed(1)}/${(s.assists/s.matches_played).toFixed(1)}</td></tr>`;
        }).join("")}</tbody></table>`:emptyHTML("Нет данных по героям")}
      </div>
      <div class="panel" style="margin-top:16px">
        <div class="kicker">последние матчи · <a href="#/player/${id}/matches" style="color:var(--gold)">все ${nf(ms.length)} →</a></div>
        ${ms.slice(0,5).map(m=>matchRowHTML(m,id)).join("")||emptyHTML("Матчей нет в базе")}
        ${total.m===0?`<p class="hint">Игрок не делился матчами. Чтобы его матчи попадали в базу, поставь ingest-инструмент с deadlock-api.com.</p>`:""}
      </div>`;
  }
  else if(tab==="matches"){
    if(!S.mp[id])S.mp[id]={page:0,size:25,hero:"all",mode:"all",res:"all",sort:"new"};
    const stt=S.mp[id];
    const heroOpts=[...new Set(ms.map(m=>m.hero_id))].map(hid=>({hid,name:S.heroById.get(hid)?.name||"#"+hid}))
      .sort((a,b)=>a.name.localeCompare(b.name,"ru"));
    box.innerHTML=`<div class="panel">
      <div class="kicker">вся история · ${nf(ms.length)} матчей</div>
      <div class="pfilters">
        <select class="mini-select" id="fhero"><option value="all">Все герои</option>${heroOpts.map(o=>`<option value="${o.hid}">${esc(o.name)}</option>`).join("")}</select>
        <select class="mini-select" id="fmode"><option value="all">Все режимы</option><option value="ranked">Рейтинговые</option><option value="unranked">Обычные</option><option value="brawl">Street Brawl</option></select>
        <select class="mini-select" id="fres"><option value="all">Любой итог</option><option value="win">Победы</option><option value="loss">Поражения</option></select>
        <select class="mini-select" id="fsort"><option value="new">Сначала новые</option><option value="old">Сначала старые</option><option value="kills">По убийствам</option><option value="dur">По длительности</option></select>
        <select class="mini-select" id="fsize"><option value="25">25 / стр</option><option value="50">50 / стр</option><option value="100">100 / стр</option></select>
      </div>
      <div id="mlist"></div><div class="pager" id="mpager"></div>
    </div>`;
    $("#fhero").value=stt.hero;$("#fmode").value=stt.mode;$("#fres").value=stt.res;$("#fsort").value=stt.sort;$("#fsize").value=String(stt.size);
    const drawM=()=>{
      let list=ms.filter(m=>
        (stt.hero==="all"||m.hero_id===+stt.hero)&&
        (stt.mode==="all"||(stt.mode==="ranked"&&m.ranked_display_badge!=null)||(stt.mode==="unranked"&&m.ranked_display_badge==null&&m.game_mode!==4)||(stt.mode==="brawl"&&m.game_mode===4))&&
        (stt.res==="all"||(stt.res==="win"&&m.player_match_outcome===1)||(stt.res==="loss"&&m.player_match_outcome===2)));
      if(stt.sort==="old")list=[...list].reverse();
      if(stt.sort==="kills")list=[...list].sort((a,b)=>b.player_kills-a.player_kills);
      if(stt.sort==="dur")list=[...list].sort((a,b)=>b.match_duration_s-a.match_duration_s);
      const pages=Math.max(1,Math.ceil(list.length/stt.size));
      stt.page=Math.min(stt.page,pages-1);
      const slice=list.slice(stt.page*stt.size,(stt.page+1)*stt.size);
      $("#mlist").innerHTML=slice.map(m=>matchRowHTML(m,id)).join("")||emptyHTML("Под фильтры ничего не попало");
      $("#mpager").innerHTML=`
        <button data-act="prev" ${stt.page===0?"disabled":""}>← назад</button>
        <span class="info">стр. ${stt.page+1} / ${pages} · ${nf(list.length)} матчей</span>
        <button data-act="next" ${stt.page>=pages-1?"disabled":""}>вперёд →</button>`;
    };
    $("#mpager").onclick=e=>{
      const b=e.target.closest("button"); if(!b||b.disabled)return;
      stt.page+=b.dataset.act==="next"?1:-1; drawM();
      $("#ptab").scrollIntoView({behavior:"smooth",block:"start"});
    };
    $("#fhero").onchange=e=>{stt.hero=e.target.value;stt.page=0;drawM();};
    $("#fmode").onchange=e=>{stt.mode=e.target.value;stt.page=0;drawM();};
    $("#fres").onchange=e=>{stt.res=e.target.value;stt.page=0;drawM();};
    $("#fsort").onchange=e=>{stt.sort=e.target.value;stt.page=0;drawM();};
    $("#fsize").onchange=e=>{stt.size=+e.target.value;stt.page=0;drawM();};
    drawM();
  }
  else if(tab==="heroes"){
    if(!S.hs[id])S.hs[id]={key:"matches_played",dir:-1};
    const stt=S.hs[id];
    const cols=[["name","Герой"],["matches_played","Игры"],["wr","Винрейт"],["kda","K/D/A"],["networth_per_min","Душ/мин"],["damage_per_min","Урон/мин"],["accuracy","Точность"],["last_played","Последний"]];
    const val=(s,k)=>k==="name"?(S.heroById.get(s.hero_id)?.name||""):k==="wr"?s.wins/s.matches_played:k==="kda"?(s.kills+s.assists)/Math.max(1,s.deaths):s[k];
    const drawH=()=>{
      const list=[...stats].sort((a,b)=>{
        const va=val(a,stt.key),vb=val(b,stt.key);
        return (typeof va==="string"?va.localeCompare(vb,"ru"):va-vb)*stt.dir;
      });
      box.innerHTML=`<div class="panel"><div class="kicker">все герои игрока · клик по колонке — сортировка</div>
        <div style="overflow-x:auto"><table class="ptable htable"><thead><tr>${cols.map(([k,l])=>
          `<th data-k="${k}">${l}${stt.key===k?` <span class="arr">${stt.dir<0?"▼":"▲"}</span>`:""}</th>`).join("")}</tr></thead>
        <tbody>${list.map(s=>{
          const h=S.heroById.get(s.hero_id),wr=s.wins/s.matches_played*100;
          return `<tr><td><a class="hcell" href="#/hero/${s.hero_id}"><img src="${h?.images?.icon_image_small_webp||""}" alt="">${esc(h?.name||"?")}</a></td>
            <td>${s.matches_played}</td>
            <td><div class="wrbar" style="display:inline-block;width:70px;vertical-align:middle"><b style="width:${Math.min(100,wr)}%"></b></div> <span class="gold mono">${wr.toFixed(0)}%</span></td>
            <td class="mono">${(s.kills/s.matches_played).toFixed(1)}/${(s.deaths/s.matches_played).toFixed(1)}/${(s.assists/s.matches_played).toFixed(1)}</td>
            <td class="mono">${Math.round(s.networth_per_min)}</td>
            <td class="mono">${Math.round(s.damage_per_min)}</td>
            <td class="mono">${((s.accuracy||0)*100).toFixed(0)}%</td>
            <td class="mono">${new Date(s.last_played*1000).toLocaleDateString("ru-RU")}</td></tr>`;
        }).join("")}</tbody></table></div></div>`;
      box.querySelectorAll("th[data-k]").forEach(th=>th.onclick=()=>{
        const k=th.dataset.k;
        if(stt.key===k)stt.dir*=-1;else{stt.key=k;stt.dir=k==="name"?1:-1;}
        drawH();
      });
    };
    drawH();
  }
  else if(tab==="mates"||tab==="enemies"){
    box.innerHTML=loaderHTML();
    let rows=[];
    try{rows=await api(`/v1/players/${id}/${tab}-stats`,600e3);}catch{}
    rows=(rows||[]).map(r=>({...r,
      aid:pick(r,["account_id","accountId"]),
      m:pick(r,["matches_played","matches","games"],0),
      w:pick(r,["wins"],0)})).filter(r=>r.aid&&r.m>0)
      .sort((a,b)=>b.m-a.m).slice(0,30);
    if(!rows.length){box.innerHTML=`<div class="panel">${emptyHTML(tab==="mates"?"Нет данных о тиммейтах":"Нет данных о соперниках")}</div>`;return;}
    const ids=rows.map(r=>r.aid);
    const pros=await api("/v1/players/steam?account_ids="+ids.join(","),600e3).catch(()=>[]);
    const pm=new Map(pros.map(x=>[x.account_id,x]));
    box.innerHTML=`<div class="panel"><div class="kicker">${tab==="mates"?"чаще всего в одной команде":"чаще всего против"} · клик — профиль</div>
      <div class="pres" style="margin-top:6px">${rows.map(r=>{
        const pr=pm.get(r.aid), wr=r.m?(r.w/r.m*100).toFixed(0):0;
        return `<a class="prow" href="#/player/${r.aid}"><img src="${pr?.avatar||""}" alt="">
          <b>${esc(pr?.personaname||("id "+r.aid))}</b>
          <span class="mono">${r.m} игр · ${wr}% побед</span></a>`;
      }).join("")}</div></div>`;
  }
  else if(tab==="builds"){
    box.innerHTML=loaderHTML();
    let builds=[];
    try{builds=await api("/v1/builds/by-author/"+id,3600e3);}catch{}
    builds=(builds||[]).sort((a,b)=>(b.num_favorites||0)-(a.num_favorites||0));
    if(!builds.length){box.innerHTML=`<div class="panel">${emptyHTML("Игрок не публиковал билды")}</div>`;return;}
    const authorById=new Map([[id,p]]);
    box.innerHTML=`<div class="kicker">опубликованные билды · ${builds.length}</div>`+
      builds.map(b=>{
        const hid=b.hero_build?.hero_id;
        return (hid?`<div class="kicker" style="margin:14px 0 6px"><a href="#/hero/${hid}" style="color:var(--gold)">${esc(S.heroById.get(hid)?.name||"герой #"+hid)}</a></div>`:"")+buildCard(b,authorById);
      }).join("");
  }
}
/* ================= ВИД: МАТЧ ================= */
async function renderMatch(id){
  const ctx=+sessionStorage.getItem("sv_ctx")||getSession()?.accountId||null;
  let md=null;
  try{md=normalizeMatch(await api("/v1/matches/"+id+"/metadata",3600e3));}catch{}
  let ctxRow=null,ctxProfile=null;
  if(ctx){
    const hist=await api("/v1/players/"+ctx+"/match-history",300e3).catch(()=>[]);
    ctxRow=hist.find(m=>m.match_id===id)||null;
    ctxProfile=(await api("/v1/players/steam?account_ids="+ctx,600e3).catch(()=>[]))[0]||null;
  }
  const start=md?.start||ctxRow?.start_time, dur=md?.duration||ctxRow?.match_duration_s;
  const winner=md?.winner??ctxRow?.match_result;
  const mode=md?.match_mode??(ctxRow?.ranked_display_badge!=null?4:null);
  const gmode=md?.game_mode??ctxRow?.game_mode;
  const date=start?new Date(start*1000).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}):"—";
  let body="";
  if(md&&md.players.length){
    const ids=[...new Set(md.players.map(p=>p.account_id).filter(Boolean))];
    const pros=ids.length?await api("/v1/players/steam?account_ids="+ids.join(","),3600e3).catch(()=>[]):[];
    const pm=new Map(pros.map(x=>[x.account_id,x]));
    const teams=[0,1].map(t=>md.players.filter(p=>Number(p.team)===t).sort((a,b)=>b.souls-a.souls));
    const row=p=>{
      const h=S.heroById.get(p.hero_id), pr=pm.get(p.account_id);
      const me=p.account_id===ctx||p.account_id===getSession()?.accountId;
      return `<div class="trow ${me?"me":""}">
        <img class="hi" src="${h?.images?.icon_image_small_webp||""}" alt="">
        <span class="trow__who">${pr?`<img class="av" src="${pr.avatar}" alt="">`:""}
          ${p.account_id?`<a href="#/player/${p.account_id}">${esc(pr?.personaname||("id "+p.account_id))}</a>`:"<span>скрытый профиль</span>"}</span>
        <span class="kda mono">${p.kills}/${p.deaths}/${p.assists}</span>
        <span class="trow__num">◈ ${nf(p.souls)}</span>
        <span class="mono" style="color:var(--mut)">ур.${p.level}</span>
        ${p.items.length?`<span class="trow__items">${p.items.slice(0,16).map(iid=>{
          const it=S.itemById.get(+iid); return it?`<img data-tip="${it.id}" src="${it.shop_image_webp||it.shop_image}" alt="${esc(it.name)}">`:"";
        }).join("")}</span>`:""}
      </div>`;
    };
    body=`<div class="teams">${teams.map((t,i)=>`<div class="panel">
      <div class="team__head"><h3>Команда ${i+1}</h3>${winner===i?`<span class="pill pill--win">ПОБЕДА</span>`:winner!=null?`<span class="pill pill--loss">ПОРАЖЕНИЕ</span>`:""}</div>
      ${t.map(row).join("")||emptyHTML("Нет игроков")}</div>`).join("")}</div>`;
  }else if(ctxRow){
    const h=S.heroById.get(ctxRow.hero_id);
    body=`<div class="panel">
      <div class="kicker">полные данные матча недоступны в базе · показываем твою строку</div>
      <div class="trow me"><img class="hi" src="${h?.images?.icon_image_small_webp||""}" alt="">
        <span class="trow__who"><b>${esc(ctxProfile?.personaname||("id "+ctx))}</b></span>
        ${outcomePill(ctxRow)}
        <span class="kda mono">${ctxRow.player_kills}/${ctxRow.player_deaths}/${ctxRow.player_assists}</span>
        <span class="trow__num">◈ ${nf(ctxRow.net_worth)}</span>
        <span class="mono" style="color:var(--mut)">ур.${ctxRow.hero_level} · ${mmss(ctxRow.match_duration_s)}</span></div>
      <p class="hint">Метаданные старых матчей хранятся не всегда. Из профиля игрока доступны все его строки истории.</p>
    </div>`;
  }else{
    body=`<div class="panel">${emptyHTML("Матч не найден в базе. Открой его из истории матчей игрока.")}</div>`;
  }
  $("#view").innerHTML=`<section class="section">
    ${ctx?`<a class="back" href="#/player/${ctx}/matches">← к матчам ${esc(ctxProfile?.personaname||"игрока")}</a>`:`<a class="back" href="#/player">← поиск игрока</a>`}
    <div class="matchhead">
      <h1>Матч <span class="grad">#${id}</span></h1>
      <div class="matchhead__chips">
        <span class="chip">${date}</span>
        ${dur?`<span class="chip">${mmss(dur)}</span>`:""}
        ${mode===4?`<span class="chip chip--violet">RANKED</span>`:""}
        ${gmode===4?`<span class="chip chip--gold">STREET BRAWL</span>`:""}
      </div>
    </div>
    ${body}
  </section>`;
}
/* ================= ВИД: МЕТА ================= */
function fillTicker(rows){
  const s=rows.slice(0,12).map(r=>{
    const h=S.heroById.get(r.hero_id);
    return `<span><b>${esc(h?.name||"?")}</b> ${r.wr.toFixed(1)}%</span>`;
  }).join("");
  $("#tickerrow").innerHTML=s+s;
}
async function renderMeta(){
  const meta=await loadMeta();
  const rows=[...meta.values()].map(r=>({...r,wr:r.wins/(r.wins+r.losses)*100}))
    .filter(r=>S.heroById.has(r.hero_id)).sort((a,b)=>b.wr-a.wr);
  fillTicker(rows);
  const total=rows.reduce((s,r)=>s+r.matches,0);
  const tier=wr=>wr>=53?"S":wr>=51?"A":wr>=49?"B":wr>=47?"C":"D";
  $("#view").innerHTML=`<section class="section">
    <p class="kicker">// патч-мета</p>
    <h1 class="sec-title">Тир-лист <span class="grad">героев</span></h1>
    <p class="sec-sub">${nf(total)} матчей в базе · все ранги · винрейт за текущий период API</p>
    <div class="panel" style="margin-top:24px">
      ${rows.map((r,i)=>{
        const h=S.heroById.get(r.hero_id), t=tier(r.wr);
        return `<a class="metarow" href="#/hero/${r.hero_id}">
          <span class="mono" style="color:var(--mut);width:26px">${i+1}</span>
          <span class="tierlet t${t}">${t}</span>
          <img src="${h.images.icon_image_small_webp||h.images.icon_image_small}" alt="">
          <span class="nm">${esc(h.name)}</span>
          <div class="wrbar"><b style="width:${Math.max(4,Math.min(100,(r.wr-40)/20*100))}%"></b></div>
          <span class="pct">${r.wr.toFixed(1)}%</span>
          <span class="cnt">${nf(r.matches)} игр</span>
        </a>`;
      }).join("")}
    </div></section>`;
}
/* ================= ВИД: БИБЛИОТЕКА БИЛДОВ ================= */
async function renderLibrary(){
  const builds=await api("/v1/builds?limit=60",3600e3).catch(()=>[]);
  const ids=[...new Set((builds||[]).map(b=>b.hero_build?.author_account_id).filter(Boolean))];
  const pros=ids.length?await api("/v1/players/steam?account_ids="+ids.join(","),3600e3).catch(()=>[]):[];
  const pm=new Map(pros.map(x=>[x.account_id,x]));
  $("#view").innerHTML=`<section class="section">
    <p class="kicker">// библиотека</p>
    <h1 class="sec-title">Библиотека <span class="grad">билдов</span></h1>
    <p class="sec-sub">Билды игроков из самой игры. Автор — кликабельный профиль.</p>
    <div class="toolbar">
      <select id="bf" class="mini-select"><option value="all">Все герои</option>${S.heroes.map(h=>`<option value="${h.id}">${esc(h.name)}</option>`).join("")}</select>
      <select id="bs" class="mini-select"><option value="fav">По популярности</option><option value="new">По новизне</option></select>
    </div>
    <div id="blist" style="display:grid;gap:14px;max-width:860px"></div>
  </section>`;
  const draw=()=>{
    const f=$("#bf").value, s=$("#bs").value;
    let list=(builds||[]).filter(b=>f==="all"||b.hero_build?.hero_id===+f);
    list=[...list].sort((a,b)=>s==="fav"?(b.num_favorites||0)-(a.num_favorites||0):(b.hero_build?.last_updated_timestamp||0)-(a.hero_build?.last_updated_timestamp||0));
    $("#blist").innerHTML=list.map(b=>{
      const hid=b.hero_build?.hero_id;
      return (hid?`<div class="kicker" style="margin:6px 0 -6px"><a href="#/hero/${hid}" style="color:var(--gold)">${esc(S.heroById.get(hid)?.name||"герой #"+hid)}</a></div>`:"")+buildCard(b,pm);
    }).join("")||emptyHTML("Билдов пока нет");
  };
  $("#bf").onchange=draw; $("#bs").onchange=draw; draw();
}
/* ================= РОУТЕР ================= */
const routes=[
  [/^#\/hero\/(\d+)$/,m=>renderHero(+m[1])],
  [/^#\/match\/(\d+)$/,m=>renderMatch(+m[1])],
  [/^#\/player\/(\d+)(?:\/(matches|heroes|mates|enemies|builds))?$/,m=>renderPlayer(+m[1],m[2])],
  [/^#\/items$/,()=>renderItems()],
  [/^#\/builds$/,()=>renderLibrary()],
  [/^#\/player$/,()=>renderSearch()],
  [/^#\/meta$/,()=>renderMeta()],
  [/^#\/heroes$/,()=>renderHeroes()],
];
async function route(){
  hideTip(); closeModal(); closeAuth();
  const h=location.hash||"#/heroes";
  let navKey=h;
  if(h.startsWith("#/hero"))navKey="#/heroes";
  else if(h.startsWith("#/player")||h.startsWith("#/match"))navKey="#/player";
  else if(h.startsWith("#/builds"))navKey="#/builds";
  document.querySelectorAll(".nav a").forEach(a=>a.classList.toggle("active",a.getAttribute("href")===navKey));
  $("#view").innerHTML=loaderHTML();
  window.scrollTo({top:0});
  try{
    await loadCore();
    loadMeta().then(m=>{
      const rows=[...m.values()].map(r=>({...r,wr:r.wins/(r.wins+r.losses)*100}))
        .filter(r=>S.heroById.has(r.hero_id)).sort((a,b)=>b.wr-a.wr);
      fillTicker(rows);
    }).catch(()=>{});
    for(const[re,fn]of routes){const m=h.match(re);if(m){await fn(m);return;}}
    location.hash="#/heroes";
  }catch(e){$("#view").innerHTML=errorHTML(e);toast(e.message||"Ошибка","err");}
}
window.route=route;
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-ctx]");
  if(a)sessionStorage.setItem("sv_ctx",a.dataset.ctx);
});
window.addEventListener("hashchange",route);
handleSteamReturn();
renderAccount();
route();