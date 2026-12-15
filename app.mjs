import { cutoff, spots } from './data.mjs';
import { mountMap } from './map.mjs';
import { publicMap } from './mapdata.mjs';
import { summarize } from './stats.mjs';

import {member} from './local.mjs';
import {communityPage,cabinet,initClub,readOnly,unmount} from './social.mjs';
import { hooks, all, init, book, sharedPosts, register, collection, release } from './album.mjs';

const app = document.querySelector('main');
const nav = document.querySelector('nav');
const dialog = document.querySelector('dialog');
const icons = {
  pin:'M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 0 1 15 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  community:'M3 12a9 9 0 1 1 4 7.5L3 21l1.1-4.6A9 9 0 0 1 3 12Zm5 0h.1m3.9 0h.1m3.9 0h.1',
  publish:'M12 5v14M5 12h14',
  kit:'M3 10a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9H3Zm5-2V5h8v3M3 13h18m-12-1v3m6-3v3',
  saved:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
  search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15 15l6 6',
  next:'m9 6 6 6-6 6', back:'m14 5-7 7 7 7', close:'M6 6l12 12M6 18 18 6',
  fish:'M3 12q6-10 14-2l5-3-1.5 5 1.5 5-5-3q-8 8-14-2ZM8 11h.2M10 7l3-3 2 5',
  wave:'M2 9q2.5 3 5 0t5 0 5 0 5 0M2 15q2.5 3 5 0t5 0 5 0 5 0'
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`;
const routes = {pin:'钓点',community:'社区',publish:'发布',kit:'装备',saved:'收藏'};
const tabs = {reports:'近期鱼情',book:'该点图鉴',posts:'该点帖子'};
const clock = new Intl.DateTimeFormat('zh-CN', {
  month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Shanghai'
});
const stamp = ms => clock.format(ms).replace('/','-');
const endTime = cutoff.slice(0,16).replace('T',' ');
let query = '', selected = 'reports', days = 7, spot, stats;
let returnTo,homeMap,detailMap,highlight;
const mapContent='<div class="pins"></div><span class="map-status" role="status"></span>';
const demoLabel='<p class="map-key">演示钓点·虚构 <span>虚线圈仅示野点范围</span></p>';
function openPoint(id) {
  returnTo='.spot[href="#'+id+'"]';
  highlight=id;
  location.hash=id;
}
function closeMap() {
  detailMap?.destroy();
  dialog.querySelector('.locate')?.remove();
  detailMap=undefined;
}
dialog.addEventListener('close',()=>{if(!dialog.open)closeMap();});

function search() {
  const term = query.trim();
  const matches = spots.filter(s => [s.name,s.type,s.area,s.feature,'杭州'].some(t => t.includes(term)));
  homeMap.update(publicMap(matches,!term),highlight);
  app.querySelector('.map-key span').hidden=!!term;
  app.querySelector('#total').textContent = matches.length + ' 处';
  app.querySelector('#list').innerHTML = matches.map(s => {
    const info = summarize(all(),s.id,7,cutoff);
    return `<a class="spot" href="#${s.id}">
      <img alt="" src="art/${s.id}.svg"><span class="copy">
      <strong>${s.name}<small>演示</small></strong>
      <span>${s.area} · ${s.type} · ${s.feature.split(' · ')[0]}</span>
      <em>${icon('wave')}近 7 天${info.reports ? ' '+info.reports+' 条报告' : '暂无报告'}</em>
      </span>${icon('next')}</a>`;
  }).join('') || '<p class="empty">没有匹配的演示钓点</p><button class="action" id="reset">查看全部钓点</button>';
}

function home() {
  homeMap?.destroy();
  app.innerHTML = `
    <header><img width="38" height="38" src="art/mark.svg" alt="">
    <h1>钓鱼佬</h1><small>演示</small><span>${icon('pin')}杭州</span></header>
    <label class="search">${icon('search')}<input type="search" maxlength="60" aria-label="搜索钓点、水域或城区" placeholder="搜索钓点、水域或城区"></label>
    <div class="explore">
      <section class="map-wrap" aria-label="杭州钓点地图">
        <div class="map">${mapContent}</div>${demoLabel}
      </section>
      <section class="locations">
      <h2>杭州钓点<span id="total" role="status"></span></h2>
      <div id="list"></div>
      <footer>虚构钓点与合成记录，无需定位。<br>
      截至 ${endTime} · 北京时间</footer></section>
    </div>`;
  homeMap=mountMap(app.querySelector('.map'),openPoint);
  const input = app.querySelector('input');
  input.value = query;
  input.oninput = () => { query=input.value; highlight=undefined; search(); };
  search();
}

function line(entry) {
  return `<b>${entry.name}</b><span>报告 ${entry.count} 尾</span><time>${stamp(entry.ms)}</time>`;
}

function reports() {
  stats = summarize(all(),spot.id,days,cutoff);
  const { start,reports,trips,people,enough,recent,rows } = stats;
  const results = enough ? rows.map((r,i) => `
    <button data-group="${i}"><b>${i+1}　${r.name}</b><span>报告 ${r.count} 尾 · ${r.people} 位钓友</span>
    <time>截至 ${endTime}</time>${icon('next')}</button>`).join('') :
    recent.map((r,i) => `<button data-item="${i}">${line(r)}${icon('next')}</button>`).join('');
  return `
    <section class="panel">
      <h2>鱼情榜<small>演示</small></h2>
      <div class="switch" role="group" aria-label="统计窗口">
        ${[7,30].map(n=>`<button data-days="${n}" aria-pressed="${days===n}">近 ${n} 天</button>`).join('')}
      </div>
      <p class="period">${start} 至 ${endTime} · 北京时间</p>
      <div class="metrics">
        <span><strong>${reports}</strong>有效报告</span><span><strong>${trips}</strong>渔获钓次</span>
        <span><strong>${people}</strong>独立钓友</span>
      </div>
      ${enough ? '' : '<aside><b>样本不足</b> 满 5 个渔获钓次且有 3 位钓友才展示排名。</aside>'}
      <h3>${enough ? '按报告尾数排序' : '最近公开记录'} · 演示</h3>
      <div class="entries ${enough?'ranking':''}">${results || '<p class="empty">近 7 天暂无公开记录，试试近 30 天。</p>'}</div>
      <p class="note">点条目定位钓点并看演示证据。尾数来自模拟上报，不代表水域鱼量。</p>
    </section>
    <section class="clue"><h3>外站推荐线索<small>演示</small></h3>
      <p>${spot.clue}</p><p class="note">虚构来源 · ${spot.name} · ${spot.date} · 不计入统计</p></section>`;
}

function posts() {
  return `<article class="panel"><h2>水边手记<small>演示帖</small></h2>
    <p class="note">${spot.name} · 模拟钓友 · 2026-${spot.date}</p>
    <p>${spot.post}</p></article>${sharedPosts(spot.id)}`;
}

function detail(focus) {
  release();
  app.innerHTML = `
    <div class="detail">
      <div class="hero ${spot.id}">
        <a class="back" href="#pin" aria-label="返回钓点">${icon('back')}</a>
        <div><h1>${spot.name}<small>演示</small></h1>
        <p>杭州 · ${spot.area} · ${spot.type}　${spot.feature}</p></div>
      </div>
      <div class="body"><div class="tabs" role="group" aria-label="钓点详情">
        ${Object.entries(tabs).map(([key,label])=>`
          <button data-tab="${key}" aria-pressed="${key===selected}">${label}</button>`).join('')}
      </div>
      <div aria-live="polite">${({reports,book:()=>book(spot.id,icon),posts})[selected]()}</div></div>
    </div>`;
  if (focus) app.querySelector(focus).focus({preventScroll:true});
}

function evidence(entries) {
  closeMap();
  highlight=spot.id;
  dialog.innerHTML = `<h2 id="title">鱼获证据帖<small>演示</small></h2>
    <p>${spot.name} · 近 ${days} 天</p>
    <div class="map locate">${mapContent}</div>
    <p class="map-key">演示钓点·虚构 <a href="#pin">展开地图 →</a></p>
    ${entries.map(r=>`<div class="proof">${line(r)}</div>`).join('')}
    <p class="note">合成记录，模拟照片及鱼种核验。仅展示授权公开内容。<br>统计截止 ${endTime}（北京时间）</p>
    <button class="action" autofocus>关闭</button>`;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.showModal();
  const showPoint=()=>dialog.close();
  const map=dialog.querySelector('.map');
  detailMap=mountMap(map,showPoint);
  detailMap.update(publicMap([spot],false),spot.id);
  map.addEventListener('click',event=>{
    if(event.target.closest('.pin')) { event.preventDefault(); showPoint(); }
  });
}

function route() {
  homeMap?.destroy();
  homeMap=undefined;
  closeMap();
  unmount();
  release();
  if (dialog.open) dialog.close();
  const key = location.hash.slice(1);
  spot = spots.find(s => s.id===key);
  const active = Object.hasOwn(routes,key) ? key : 'pin';
  nav.innerHTML = Object.entries(routes).map(([key,name])=>`
    <a href="#${key}" ${active===key?'aria-current="page"':''}>
    ${icon(key)}${name}</a>`).join('');
  if (spot) {
    selected = 'reports';
    days = 7;
    detail();
  } else if (active==='pin') home();
  else if (active==='community') communityPage();
  else if (active==='kit') cabinet();
  else if (!member()) app.innerHTML=readOnly();
  else if (active==='publish') register();
  else if (active==='saved') collection('',icon);
  document.title = (spot?.name ?? routes[active]) + ' · 钓鱼佬演示';
  window.scrollTo(0,0);
  if (!spot && active==='pin' && returnTo) {
    app.querySelector(returnTo)?.focus();
    returnTo = undefined;
  } else app.focus({preventScroll:true});
}

app.addEventListener('click', event => {
  const el = event.target.closest('a,button');
  if (!el) return;
  if (el.matches('.spot,.pin')) {
    returnTo='.'+el.classList[0]+'[href="'+el.hash+'"]';
    highlight=el.hash.slice(1);
  }
  if (el.id==='reset') { query=''; home(); app.querySelector('input').focus(); }
  const {tab,days:windowDays,item,group} = el.dataset;
  if (tab) { selected=tab; detail('[data-tab="'+tab+'"]'); }
  if (windowDays) { days=Number(windowDays); detail('[data-days="'+days+'"]'); }
  if (item!==undefined) evidence([stats.recent[item]]);
  if (group!==undefined) evidence(stats.rows[group].evidence);
});
await init();
await initClub(hooks);
window.addEventListener('hashchange', route);
window.addEventListener('pagehide',()=>{homeMap?.destroy();closeMap();});
window.addEventListener('pageshow',e=>{if(e.persisted) route();});
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {
  const warning = document.createElement('p');
  warning.textContent = '离线准备失败，请联网重试。';
  document.body.prepend(warning);
});
