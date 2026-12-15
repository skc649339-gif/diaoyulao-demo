import {savedGear} from './social.mjs';
import {methods} from './club.mjs';
import { species, spots } from './data.mjs';
import { atSpot, bookFor, community, localTime, revise, saveTrip } from './journal.mjs';
import { journal, sanitize } from './local.mjs';

const app=document.querySelector('main');
const dialog=document.querySelector('dialog');
let local=[], site='lake', section='book', unavailable=false;
const urls=[];
const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const starText=n=>n?'★'.repeat(n):'资料不足';
const label=r=>r.empty?'空军':r.fish||'待确认鱼种';
const date=r=>r.observed.slice(0,16).replace('T',' ');
const options=()=>spots.map(s=>`<option value="${s.id}">${s.name} · 演示</option>`).join('');
const warning='<aside role="alert">无法读取本机记录。请检查浏览器存储后重开。</aside>';
const imageUrl=blob=>{
  const url=URL.createObjectURL(blob);
  urls.push(url);
  return url;
};
export function release() {
  for (const url of urls.splice(0)) URL.revokeObjectURL(url);
}
export async function init() {
  try {local=await journal();} catch {unavailable=true;}
}
export const all=()=>community(local);
export const hooks={entries:()=>local,replace:entries=>{local=entries;},url:imageUrl,saved:collection};

export function book(spot,icon) {
  const {stats,cards,total,progress}=bookFor(spot,local);
  return `<section class="panel guide">
    <h2>本点图鉴<small>演示</small></h2>
    <p class="summary">${total?'点亮 '+progress+' / '+total+' 种':'暂无可计入进度的鱼种'}<span>个人点亮 ${cards.filter(c=>c.unlocked).length} 种</span></p>
    <p class="note">近 90 天 · ${stats.start} 至 ${stats.end}<br>${stats.trips} 个有效钓次 · ${stats.people} 位钓友 · ${stats.version}</p>
    <details><summary>怎么看星级与进度？</summary>
      <p>演示统计含授权空军。青岚另有 20 次十月合成档案。满 20 次、5 人且该鱼有 2 人实拍，才按出现钓次占比显示星级。</p>
      <p>从 1 到 5 星依次为至少 35%、15%、5%、2% 和低于 2% 的正比例。星级只表示记录频度。灰卡不计进度，仍可保留个人鱼获。未上报不代表当地没有。</p>
    </details>
    <div class="species">${cards.map(c=>`<article class="${c.style}">
      <button data-species="${c.id}" data-place="${spot}">
      ${c.first?`<img alt="" src="${imageUrl(c.first.image)}">`:icon('fish')}
      <b>${c.name}</b><span>${c.state}</span>
      ${c.stars?`<em aria-label="${c.stars} 星">${starText(c.stars)}</em>`:''}
      ${c.unlocked?'<i>已点亮</i>':''}</button></article>`).join('')}</div>
    <p class="note">点鱼种看别名、来源与复核状态。仅为虚构水域演示。</p>
  </section>`;
}

function showSpecies(id,place) {
  const {cards,stats}=bookFor(place,local);
  const c=cards.find(c=>c.id===id);
  const ref=c.ref;
  dialog.innerHTML=`<h2 id="title">${c.name}<small>演示</small></h2>
    <p>${atSpot(place).name} · ${c.state} ${c.stars?starText(c.stars):''}</p>
    <p>别名「${c.alias}」<br>${ref.names}</p>
    <p>水域资料 · ${ref.source||'无当地来源'}<br>${ref.reviewed?'演示复核 · 更新于 '+ref.updated:'未复核 · 资料不足'}</p>
    <p>近 90 天，出现 ${c.hits} / ${stats.trips} 次，${c.anglers} 位上报者。</p>
    ${c.first?`<img class="portrait" src="${imageUrl(c.first.image)}" alt="首获"><p>已点亮 · 首获 ${date(c.first)}</p>`:''}
    <p class="note">均为模拟数据，未核实杭州实际分布。</p><button class="action">关闭</button>`;
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.showModal();
}

// Built-in synthetic artwork lets the user try the complete file path without a real photo.
async function samplePicture(number) {
  const c=document.createElement('canvas');
  c.width=640;c.height=360;
  const ctx=c.getContext('2d');
  const g=ctx.createLinearGradient(0,0,640,360);
  g.addColorStop(0,'#125449');g.addColorStop(1,'#64cdb9');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,640,360);
  ctx.fillStyle='#ffffff55';
  for (let i=0;i<28;i++) {
    ctx.beginPath();ctx.arc((number*67+i*87)%640,(i*53)%360,3+i%14,0,2*Math.PI);ctx.fill();
  }
  ctx.fillStyle=['#ffd586','#ffdeda','#e4f5cf'][number%3];
  ctx.beginPath();ctx.ellipse(297,172,152,70,0,0,2*Math.PI);ctx.fill();
  ctx.beginPath();ctx.moveTo(410,172);ctx.lineTo(508,100);ctx.lineTo(508,240);ctx.fill();
  ctx.fillStyle='#193938';
  ctx.beginPath();ctx.arc(203,156,10,0,2*Math.PI);ctx.fill();
  ctx.fillStyle='white';ctx.font='24px sans-serif';
  ctx.fillText('演示鱼获  '+number,26,320);
  return new Promise(resolve=>c.toBlob(resolve));
}

export function register(draft) {
  release();
  if (unavailable) { app.innerHTML=warning;return; }
  const existing=[...new Map(local.map(r=>[r.trip,r])).values()];
  const id=draft?.id??crypto.randomUUID();
  let picture=draft?.image?{image:draft.image,photo:draft.photo}:null;
  app.innerHTML=`<div class="register"><header><h1>出钓登记</h1><small>本机演示</small></header>
    <form>
      <section class="panel">
        <h2>这次收获如何？</h2>
        <div class="switch"><button type="button" data-empty="no" aria-pressed="true">有鱼获</button>
        <button type="button" data-empty="yes" aria-pressed="false">空军</button></div>
        <div id="pictures">
          <div id="preview">仅用演示图体验<br>本机去除照片元数据</div>
          <div class="pair"><button type="button" id="camera">拍照</button><button type="button" id="choose">选图</button></div>
          <input hidden type="file" id="capture" capture="environment" accept="image/jpeg,image/png,image/webp">
          <input hidden type="file" id="library" accept="image/jpeg,image/png,image/webp">
          <button type="button" class="sample">使用一张合成演示图</button>
          <label>照片来源<select name="source"><option value="own">本人本点实拍（模拟）</option>
            <option value="forwarded">他人照片或转发图</option></select></label>
        </div>
        <p class="note">仅保存在此浏览器，不上传。清除站点数据会移除记录。</p>
      </section>
      <section class="panel">
        <h2>确认出钓信息</h2>
        <label>钓点<select name="spot" required><option value="">选择演示钓点</option>${options()}</select></label>
        <label>钓次<select name="trip" required><option value="new">按出钓日新建或合并</option>
          ${existing.map(r=>`<option value="${r.trip}">${atSpot(r.spot).name} · ${r.observed.slice(0,10)}</option>`).join('')}</select></label>
        <label>出钓 / 拍摄时间（北京时间）<input name="when" type="datetime-local" required max="${localTime}"></label>
        <p class="note">演示截止 ${localTime.replace('T',' ')}。同点同日算一个钓次。</p>
        <div id="fishFields">
          <label>鱼种<select name="fish"><option value="">未确认 · 存草稿</option>${species.map(s=>`<option value="${s.name}">${s.name}（${s.alias}）</option>`).join('')}</select></label>
          <label>报告尾数<input name="count" inputmode="numeric" type="number" min="1" step="1" required></label>
        </div>
        <label>钓法<select name="method"><option value="">未标注</option>${methods.map(m=>`<option>${m}</option>`).join('')}</select></label>
        <label>装备（可选）<input name="gear" maxlength="60" placeholder="例如 3.6 米手竿"></label>
        <label class="check"><input type="checkbox" name="confirmed" required>我已核对照片来源与出钓信息</label>
        <div role="alert"></div>
        <button class="action" type="submit">私密保存</button>
        <p class="note">保存后可在个人记录内单独授权演示公开和统计。</p>
      </section>
    </form></div>`;
  const form=app.querySelector('form'),f=form.elements,submit=form.querySelector('[type=submit]');
  const alert=form.querySelector('[role=alert]'),preview=form.querySelector('#preview');
  let empty=false;
  f.when.value=draft?.observed.slice(0,16)??localTime;
  f.count.value=draft?.count??1;
  f.spot.value=draft?.spot??'';
  f.gear.value=draft?.gear??'';
  f.method.value=draft?.method??'';
  f.source.value=draft?.source??'own';
  function previewImage() {
    preview.innerHTML=`<img src="${imageUrl(picture.image)}" alt="已去元数据的照片预览">`;
  }
  if (picture) previewImage();
  form.oninput=e=>{ if(e.target!==f.confirmed) f.confirmed.checked=false; };
  f.trip.onchange=()=>{
    const trip=existing.find(r=>r.trip===f.trip.value);
    if (trip) {f.spot.value=trip.spot;f.when.value=trip.observed.slice(0,16);}
  };
  form.querySelectorAll('[data-empty]').forEach(b=>b.onclick=()=>{
    empty=b.dataset.empty==='yes';
    f.confirmed.checked=false;
    for (const el of form.querySelectorAll('[data-empty]')) el.setAttribute('aria-pressed',el===b);
    for (const el of form.querySelectorAll('#pictures,#fishFields')) el.hidden=empty;
    f.count.disabled=empty;
    alert.textContent='';
  });
  let generation=0;
  async function choose(file) {
    if (!file) return;
    const seq=++generation;
    f.confirmed.checked=false;
    picture=null;
    submit.disabled=true;
    preview.textContent='正在本机处理…';
    try {
      const next=await sanitize(file);
      if (seq!==generation || !form.isConnected) return;
      picture=next;
      previewImage();
      alert.textContent='';
    } catch(error) { if (seq===generation) preview.textContent=error.message; }
    finally { if(seq===generation) submit.disabled=false; }
  }
  for (const [button,input] of [['camera','capture'],['choose','library']]) {
    form.querySelector('#'+button).onclick=()=>f[input].click();
    f[input].onchange=()=>{choose(f[input].files[0]);f[input].value='';};
  }
  form.querySelector('.sample').onclick=async()=>choose(await samplePicture(Date.now()%100000));
  form.onsubmit=async event=>{
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled=true;
    const fields={id,empty,spot:f.spot.value,trip:f.trip.value,observed:f.when.value+':00+08:00',
      source:f.source.value,fish:f.fish.value,count:Number(f.count.value),gear:f.gear.value,method:f.method.value,
      confirmed:f.confirmed.checked,...picture};
    try {
      local=await journal(before=>{
        if (draft && !before.some(r=>r.id===draft.id)) throw Error('草稿已移除，请重新登记');
        return saveTrip(before,fields);
      });
      if (!form.isConnected) return;
      section='cards';
      site=fields.spot;
      if (location.hash==='#saved') collection('已私密保存');
      else { notice='已私密保存';location.hash='saved'; }
    } catch(error) {alert.textContent=error.message;submit.disabled=false;}
  };
}

let notice='', fishIcon;
const statuses={draft:'草稿',review:'待复核',forwarded:'转发 · 不点亮',valid:'个人鱼卡'};
function journalCard(r) {
  const info=r.snapshot;
  return `<article class="panel keepsake" data-id="${r.id}">
    <h2>${label(r)}<small>${r.empty?'出钓记录':statuses[r.status]}</small></h2>
    <div class="memory">
      ${r.image?`<img alt="演示记录照片" src="${imageUrl(r.image)}">`:''}
      <div><p>${atSpot(r.spot).name} · ${r.count} 尾</p>
      <time>${date(r)}</time>
      ${info?`<p class="snapshot">保存时 · ${starText(info.stars)}</p>`:''}
      ${r.gear?`<p class="note">装备 · ${safe(r.gear)}</p>`:''}</div>
    </div>
    ${r.kit?`<details class="specs snapshot-kit"><summary>绑定快照 · ${safe(r.kit.title)} v${r.kit.version}</summary>
      ${r.kit.parts.map(p=>`<div class="piece">${p.image?`<img alt="历史部件图" src="${imageUrl(p.image)}">`:''}
        <p>${safe(p.name)} · ${safe(p.note)} ${p.budget?'¥'+safe(p.budget):''}</p></div>`).join('')}</details>`:''}
    ${r.status==='review'?'<aside>与演示资料冲突，私密待复核，不点亮、不统计。</aside>':''}
    <p class="note">${r.public?'本机模拟公开':'仅自己可见'} · ${r.authorized?'已授权统计':'不计入公共统计'}</p>
    <div class="pair">
    ${r.status==='draft'?'<button data-edit>继续登记</button>':''}
    ${r.verified?'<button data-share>公开与统计</button>':''}
    <button data-remove>删除</button></div>
  </article>`;
}

function cards() {
  const fish=local.filter(r=>r.snapshot);
  const count=new Set(fish.map(r=>r.spot+'-'+r.fish)).size;
  return `<p class="summary">鱼卡 ${fish.length} 张 · 点亮 ${count} 项</p>
    <p class="note">同钓点同鱼种只点亮一次。草稿、空军与待复核记录单独保留，不计鱼卡。</p>
    ${local.map(journalCard).join('')||'<p class="empty">还没有出钓记录</p>'}
    <a href="#publish" class="action">登记出钓</a>`;
}

export function collection(message='',icon=fishIcon) {
  fishIcon=icon;
  release();
  app.innerHTML=`<div class="collection"><header><h1>我的收藏</h1><small>本机演示</small></header>
    <div class="switch">${[['book','本点图鉴'],['cards','我的鱼卡'],['gear','装备收藏']].map(([key,name])=>
      `<button data-section="${key}" aria-pressed="${section===key}">${name}</button>`).join('')}</div>
    <p role="status">${message||notice}</p>
    ${unavailable?warning:section==='book'?`<select aria-label="本点图鉴钓点" id="site">${options()}</select>${book(site,icon)}`:
      section==='cards'?cards():savedGear()}
    </div>`;
  notice='';
  window.scrollTo(0,0);
  const picker=app.querySelector('#site');
  if (picker) {
    picker.value=site;
    picker.onchange=()=>{site=picker.value;collection();};
  }
}

function settings(row,remove) {
  dialog.innerHTML=`<h2 id="title">${remove?'删除这条记录？':'公开与统计'}<small>本机演示</small></h2>
    <p>${label(row)} · ${date(row)}</p>
    ${remove?'<p>同时删除本机图片与对应鱼卡，无法撤销。</p>':`
    <label class="check"><input type="checkbox" id="show" ${row.public?'checked':''}>模拟公开到社区</label>
    <label class="check"><input type="checkbox" id="allow" ${row.authorized?'checked':''}>允许计入公开统计</label>
    <p class="note">仅此浏览器。关闭公开会同步撤回统计。已去除照片元数据，画面仍可能包含隐私。</p>`}
    <p role="alert"></p>
    <div class="pair"><button autofocus id="cancel">取消</button><button id="apply">${remove?'确认删除':'保存设置'}</button></div>`;
  const show=dialog.querySelector('#show'),allow=dialog.querySelector('#allow');
  if (!remove) {
    show.onchange=()=>{
      allow.disabled=!show.checked;
      if (allow.disabled) allow.checked=false;
    };
    show.onchange();
  }
  dialog.querySelector('#cancel').onclick=()=>dialog.close();
  const apply=dialog.querySelector('#apply');
  apply.onclick=async()=>{
    apply.disabled=true;
    const changes=remove?{remove}:{public:show.checked,authorized:allow.checked};
    try {
      local=await journal(before=>revise(before,row.id,changes));
      dialog.close();
      if (location.hash==='#saved') collection(remove?'已删除并重新统计':'已更新本机设置');
    } catch(error) {
      dialog.querySelector('[role=alert]').textContent=error.message;
      apply.disabled=false;
    }
  };
  dialog.showModal();
}

export function sharedPosts(place) {
  return local.filter(r=>r.public && r.status==='valid' && r.spot===place).map(r=>`
    <article class="panel shared"><h2>${label(r)} · ${r.count} 尾<small>模拟公开</small></h2>
    ${r.image?`<img class="portrait" alt="去元数据的演示鱼获" src="${imageUrl(r.image)}">`:''}
    <time>${date(r)}</time></article>`).join('');
}

app.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if (!button) return;
  const d=button.dataset;
  if (d.species) showSpecies(d.species,d.place);
  if (d.section) {section=d.section;collection();}
  const id=button.closest('[data-id]')?.dataset.id;
  if (!id) return;
  const row=local.find(r=>r.id===id);
  if ('edit' in d) {register(row);window.scrollTo(0,0);}
  if ('remove' in d || 'share' in d) settings(row,'remove' in d);
});
