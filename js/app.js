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
    <div class="build__author mono">${author?`<img src="${author.avatar}" alt="">`:""}${esc(author?.personaname||("id "+b.author_account_id))}</div>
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
function parseInput(raw){
  const s=raw.trim();
  const pr=s.match(/steamcommunity\.com\/profiles\/(\d{17})/);
  if(pr)return{id:Number(BigInt(pr[1])-76561197960265728n)};
  const van=s.match(/steamcommunity\.com\/id\/([^/?#]+)/);
  if(van)return{q:van[1]};
  if(/^7656\d{13}$/.test(s))return{id:Number(BigInt(s)-76561197960265728n)};
  if(/^\d{1,10}$/.test(s))return{id:+s};
  return{q:s};
}
function recentGet(){try{return JSON.parse(localStorage.getItem("sv_recent")||"[]")}catch{return[]}}
function recentPush(p){
  const r=recentGet().filter(x=>x.id!==p.id); r.unshift(p);
  try{localStorage.setItem("sv_recent",JSON.stringify(r.slice(0,6)))}catch{}
}
function renderSearch(){
  const recent=recentGet();
  $("#view").innerHTML=`<section class="section" style="max-width:760px">
    <p class="kicker">// досье</p>
    <h1 class="sec-title">Найти <span class="grad">игрока</span></h1>
    <p class="sec-sub">Ник, SteamID64, ссылка на профиль или account_id.</p>
    <form class="toolbar" id="pform">
      <div class="field grow"><input id="pq" placeholder="например junie или 76561198014121635" autocomplete="off"></div>
      <button class="btn btn--gold" type="submit">Искать</button>
    </form>
    <p class="hint">поиск по нику ищет среди игроков, которых видел API · vanity-ссылки /id/… ищутся как ник</p>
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
async function renderPlayer(id){
  const [profiles,rank,stats,matches,ranks]=await Promise.all([
    api("/v1/players/steam?account_ids="+id,600e3),
    api("/v1/players/"+id+"/rank",300e3).catch(()=>null),
    api("/v1/players/hero-stats?account_ids="+id,300e3).catch(()=>[]),
    api("/v1/players/"+id+"/match-history",300e3).catch(()=>[]),
    loadRanks().catch(()=>new Map())
  ]);
  const p=profiles[0]; if(!p)throw new Error("Профиль не найден");
  recentPush({id,name:p.personaname,avatar:p.avatar});
  const total=stats.reduce((a,s)=>({m:a.m+s.matches_played,w:a.w+s.wins,k:a.k+s.kills,d:a.d+s.deaths,a:a.a+s.assists,
    t:a.t+s.time_played,nw:a.nw+s.networth_per_min*s.time_played,dmg:a.dmg+s.damage_per_min*s.time_played}),
    {m:0,w:0,k:0,d:0,a:0,t:0,nw:0,dmg:0});
  const top=[...stats].sort((a,b)=>b.matches_played-a.matches_played).slice(0,8);
  const ri=rank?ranks.get(rank.rank):null;
  const badge=ri?.images?.["subrank"+rank.subrank+"_webp"]||ri?.images?.large_webp||"";
  const roman=["I","II","III","IV","V","VI"][rank?.subrank-1]||"";
  const ms=[...matches].sort((a,b)=>b.start_time-a.start_time).slice(0,15);
  const matchRow=m=>{
    const h=S.heroById.get(m.hero_id);
    const win=m.player_match_outcome===1, loss=m.player_match_outcome===2;
    const pill=m.abandoned_time_s>0?`<span class="pill pill--draw">ЛИВ</span>`
      :win?`<span class="pill pill--win">ПОБЕДА</span>`:loss?`<span class="pill pill--loss">ПОРАЖЕНИЕ</span>`
      :`<span class="pill pill--draw">НИЧЬЯ</span>`;
    const date=new Date(m.start_time*1000).toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit"});
    const delta=m.ranked_delta!=null?`<span class="${m.ranked_delta>=0?"delta-up":"delta-down"}">${m.ranked_delta>=0?"+":""}${m.ranked_delta}</span>`:"";
    return `<div class="mrow">${pill}
      <img src="${h?.images?.icon_image_small_webp||""}" title="${esc(h?.name||"hero "+m.hero_id)}" alt="">
      <span class="kda">${m.player_kills}/${m.player_deaths}/${m.player_assists}</span>
      <span class="mono" style="color:var(--mut)">ур. ${m.hero_level}</span>
      ${m.ranked_display_badge!=null?`<span class="chip chip--violet">RANKED ${delta}</span>`:""}
      <span class="meta"><span class="soul">◈</span> ${nf(m.net_worth)} · ${mmss(m.match_duration_s)} · ${date}</span>
    </div>`;
  };
  $("#view").innerHTML=`<section class="section">
    <a class="back" href="#/player">← поиск игрока</a>
    <div class="profile">
      <aside class="panel pcard">
        <div class="avatar-wrap"><div class="avatar-ring"></div><img class="avatar" src="${p.avatarfull}" alt=""></div>
        <h2>${esc(p.personaname)}</h2>
        ${badge?`<img class="rankimg" src="${badge}" alt="ранг">`:""}
        ${ri?`<div class="rankname">${esc(ri.name)} ${roman}</div>`:`<div class="rankname" style="color:var(--mut)">ранг неизвестен</div>`}
        <p class="mono" style="color:var(--mut)">account_id ${id}</p>
        <a class="btn btn--ghost" href="${p.profileurl}" target="_blank" rel="noopener">Steam ↗</a>
      </aside>
      <div style="display:grid;gap:18px">
        <div class="stat-tiles">
          <div class="stat-tile"><b>${nf(total.m)}</b><span>МАТЧЕЙ</span></div>
          <div class="stat-tile"><b>${total.m?(total.w/total.m*100).toFixed(1):0}%</b><span>ВИНРЕЙТ</span></div>
          <div class="stat-tile"><b>${(total.k/Math.max(1,total.d)).toFixed(2)}</b><span>K/D</span></div>
          <div class="stat-tile"><b>${nf(p.matches_played_last_30d)}</b><span>ЗА 30 ДНЕЙ</span></div>
        </div>
        <div class="panel">
          <div class="kicker">топ герои · ${total.t?Math.round(total.nw/total.t):0} душ/мин · ${total.t?Math.round(total.dmg/total.t):0} урона/мин</div>
          ${top.length?`<table class="ptable"><tbody>${top.map(s=>{
            const h=S.heroById.get(s.hero_id), wr=s.wins/s.matches_played*100;
            return `<tr><td><a class="hcell" href="#/hero/${s.hero_id}"><img src="${h?.images?.icon_image_small_webp||""}" alt="">${esc(h?.name||"?")}</a></td>
              <td>${s.matches_played} игр</td>
              <td><div class="wrbar"><b style="width:${Math.min(100,wr)}%"></b></div></td>
              <td class="gold mono">${wr.toFixed(0)}%</td>
              <td class="mono">${(s.kills/s.matches_played).toFixed(1)}/${(s.deaths/s.matches_played).toFixed(1)}/${(s.assists/s.matches_played).toFixed(1)}</td></tr>`;
          }).join("")}</tbody></table>`:emptyHTML("Нет данных по героям")}
        </div>
        <div class="panel">
          <div class="kicker">последние матчи</div>
          ${ms.length?ms.map(matchRow).join(""):emptyHTML("Матчей нет в базе")}
          ${total.m===0?`<p class="hint">Игрок не делился матчами. Чтобы его матчи попадали в базу, поставь ingest-инструмент с deadlock-api.com.</p>`:""}
        </div>
      </div>
    </div></section>`;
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
  const builds=await api("/v1/builds?limit=60",3600e3);
  const list=builds||[];
  const cards=list.map(b=>`<div class="panel build">
    <div class="build__head"><h3>${esc(b.hero_build?.name||"Билд")}</h3><span class="chip chip--gold">♥ ${nf(b.num_favorites||0)}</span></div>
    <div class="build__author mono">герой #${b.hero_build?.hero_id??b.hero_id??"?"}</div>
    ${b.hero_build?.description?`<p class="build__desc">${esc(b.hero_build.description.slice(0,240))}</p>`:""}
    <div class="bcat__row">${(b.hero_build?.details?.mod_categories||[]).map(c=>(c.mods||[]).map(m=>{
      const it=S.itemById.get(m.ability_id);
      return it?`<img data-tip="${it.id}" src="${it.shop_image_webp||it.shop_image}" title="${esc(it.name)}${m.annotation?" — "+esc(m.annotation):""}">`:"";
    }).join("")).join("")}</div>
    <a class="btn btn--ghost" href="#/hero/${b.hero_build?.hero_id??b.hero_id??1}" style="margin-top:12px">к герою →</a>
  </div>`).join("");
  $("#view").innerHTML=`<section class="section">
    <p class="kicker">// библиотека</p>
    <h1 class="sec-title">Библиотека <span class="grad">билдов</span></h1>
    <p class="sec-sub">Все билды игроков, которые есть в Deadlock — по данным API.</p>
    <div style="display:grid;gap:14px;margin-top:24px;max-width:860px">${cards||`<div class="empty">Билдов пока нет</div>`}</div>
  </section>`;
}
/* ================= РОУТЕР ================= */
const routes=[
  [/^#\/hero\/(\d+)$/,m=>renderHero(+m[1])],
  [/^#\/player\/(\d+)$/,m=>renderPlayer(+m[1])],
  [/^#\/items$/,()=>renderItems()],
  [/^#\/builds$/,()=>renderLibrary()],
  [/^#\/player$/,()=>renderSearch()],
  [/^#\/meta$/,()=>renderMeta()],
  [/^#\/heroes$/,()=>renderHeroes()],
];
async function route(){
  hideTip(); closeModal();
  const h=location.hash||"#/heroes";
  let navKey=h;
  if(h.startsWith("#/hero"))navKey="#/heroes";
  else if(h.startsWith("#/player"))navKey="#/player";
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
window.addEventListener("hashchange",route);
route();