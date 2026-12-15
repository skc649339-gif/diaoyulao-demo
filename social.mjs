import { types, methods, pieces, feed, fresh } from './club.mjs';
import { member, switchRole, club, sanitize } from './local.mjs';
import { spots } from './data.mjs';
import { mount } from './viewer.mjs';

const app=document.querySelector('main'),dialog=document.querySelector('dialog');
const safe=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const option=(key,name)=>`<option value="${key}">${name}</option>`;
const areas=()=>spots.map(s=>option(s.id,s.name)).join('');
const technique=()=>methods.map(k=>option(k,k)).join('');
const labels={like:'点赞',save:'收藏'};
const filter={type:'',spot:'',method:'',saved:false};
let state=fresh(),album,dispose,problem='';
const posts=filters=>feed(state,member(),album.entries(),filters);
const signed=()=>member()?'本机钓友 · 退出':'游客 · 进入演示';
const account=()=>`<button class="identity" data-role>${signed()}</button>`;
const intro=name=>`<header><h1>${name}</h1><small>演示</small>${account()}</header>`;
export const readOnly=()=>`<div class="placeholder"><h1>游客只读</h1>
  <p>仅可浏览获准的演示内容。进入本机演示后，可使用此浏览器内的个人记录。</p>
  <button class="action" data-role>进入本机演示</button></div>`;

export async function initClub(hooks) {
  album=hooks;
  try {state=(await club()).state;} catch {problem='本机数据读取失败，请重开。';}
}
export function unmount() {dispose?.();dispose=null;}

function tools(post) {
  if (!member()) return '<p class="note">游客只读 · 获准的演示内容</p>';
  const comments=state.comments.filter(c=>c.id===post.id&&!state.blocked.includes(c.author));
  const liked=state.likes.includes(post.id),saved=state.saved.includes(post.id);
  return `<div class="operations" data-post="${post.id}">
    <button data-op="like" aria-pressed="${liked}">${liked?'已赞':'点赞'}</button>
    <button data-op="comment">评论 ${comments.length||''}</button>
    <button data-op="save" aria-pressed="${saved}">${saved?'已收藏':'收藏'}</button>
    ${post.author==='我'?'':'<button data-op="report">举报</button><button data-op="block">屏蔽</button>'}
    ${post.gear?.kind==='kit'?'<button data-op="copy">复制为私密草稿</button>':''}
    </div>
    ${comments.map(c=>`<p class="comment"><b>${c.author}</b>　${safe(c.text)}</p>`).join('')}`;
}

function details(g) {
  return `<details class="specs"><summary>${g.parts.length} 件 · 展开配置</summary>
    ${g.parts.map(p=>`<div class="piece">
      ${p.image?`<img alt="部件照片" src="${album.url(p.image)}">`:''}
      <div><b>${pieces[p.id][0]} · ${safe(p.name)}</b>
      <p>${safe(p.note)}${p.budget?'　预算 ¥'+safe(p.budget):''}</p></div></div>`).join('')}</details>`;
}

function card(p) {
  const area=spots.find(s=>s.id===p.spot)?.name;
  const image=p.image?album.url(p.image):p.art?'art/'+p.art+(p.art==='gear'?'.png':'.svg'):'';
  return `<article class="panel post" data-key="${p.id}">
    <div class="byline"><b>${p.author}</b> · ${types[p.type]}<small>演示</small></div>
    <p class="note">${area||'不限钓点'} · ${p.method}</p>
    ${p.gear&&p.gear.title!==p.text?`<h3>${safe(p.gear.title)}</h3>`:''}
    <p>${safe(p.text)}</p>
    ${image?`<img class="postpic ${p.art==='gear'?'contain':''}" alt="演示配图" src="${image}">`:''}
    ${p.gear?details(p.gear):''}
    ${tools(p)}
    </article>`;
}

export function savedGear() {
  const saved=posts({saved:true}).filter(p=>p.gear);
  return `<div class="saved-gear"><p role="alert"></p>${saved.map(card).join('')||
    '<section class="panel"><h2>装备收藏</h2><p>暂无收藏，去装备柜看看。</p><a class="action" href="#kit">逛装备柜</a></section>'}</div>`;
}

function list() {
  const rows=posts(filter);
  app.querySelector('#stream').innerHTML=rows.map(card).join('')||'<p class="empty">没有符合条件的演示帖子</p>';
}
export function communityPage(message='') {
  app.innerHTML=`<div class="club">${intro('社区')}
    <div class="categories">
      ${['全部',...types].map((name,i)=>`<button data-kind="${i?i-1:''}">${name}</button>`).join('')}
    </div>
    <div class="filters"><select aria-label="钓点筛选" name="spot">${option('','全部钓点')+areas()}</select>
    <select aria-label="钓法筛选" name="method">${option('','全部钓法')+technique()}</select></div>
    ${member()?'<div class="pair"><button data-saved>只看收藏</button><button data-write>发演示帖</button></div>':
      '<p class="note">游客只读。进入本机演示可互动，不会向外发布。</p>'}
    <p role="status">${message}</p><p role="alert">${problem}</p><section id="stream"></section></div>`;
  function update() {
    for(const b of app.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed',b.dataset.kind===filter.type);
    app.querySelector('[data-saved]')?.setAttribute('aria-pressed',filter.saved);
    list();
  }
  app.querySelectorAll('select').forEach(el=>{
    el.value=filter[el.name];
    el.onchange=()=>{filter[el.name]=el.value;update();};
  });
  app.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{filter.type=b.dataset.kind;update();});
  const saved=app.querySelector('[data-saved]');
  if(saved) saved.onclick=()=>{filter.saved=!filter.saved;update();};
  update();
}

export function cabinet(message='') {
  unmount();
  const show=posts({}).find(p=>p.id==='showcase');
  app.innerHTML=`<section class="cabinet">${intro('装备柜')}
    ${member()?'<div class="pair"><button data-new="single">＋ 晒单件</button><button data-new="kit">＋ 晒整套</button></div>':''}
    <p role="status">${message}</p><p role="alert">${problem}</p>
    ${show?`<section class="viewer panel" data-mode="static">
      <h2>溪流路亚 · 五件套<small>示意模型</small></h2>
      <div class="scene">
        <img class="poster" src="art/gear.png" alt="路亚套装完整静态示意">
        <canvas hidden aria-label="钓具模型，可拖动旋转，或使用下方部件目录"></canvas>
        <div class="hotspots" hidden></div><button data-open>打开 3D</button>
      </div>
      <div class="tools" hidden><button data-return>回整套</button><button data-out aria-label="缩小">−</button>
        <button data-in aria-label="放大">＋</button><button data-reset>重置</button></div>
      <p role="status">按需加载 · 使用下方目录查看部件</p>
      <div class="directory">${['setup',...Object.keys(pieces)].map(k=>`<button data-part="${k}">${k==='setup'?'整套':pieces[k][0]}</button>`).join('')}</div>
      <p class="spec" aria-live="polite"></p>
      ${details(show.gear)}${tools(show)}</section>`:'<p class="empty">该装备示例已隐藏</p>'}
    <div id="my-gear">${state.gear.map(g=>`<article class="panel gear" data-gear="${g.id}">
      <h2>${safe(g.title)}<small>v${g.version}</small></h2>
      <p class="note">${g.published?'已模拟公开':'私密草稿'} · ${g.kind==='kit'?'整套':'单件'} · ${g.method}</p>
      ${details(g)}<div class="pair"><button data-modify>编辑装备</button>
      ${g.kind==='kit'?'<button data-bind>绑定历史鱼卡</button>':''}</div></article>`).join('')}</div>
    </section>`;
  if (show) dispose=mount(app.querySelector('.viewer'));
}

function error(err) {
  const target=dialog.open?dialog:app;
  const el=target.querySelector('[role=alert]');
  if (el) {el.textContent=err.message;el.scrollIntoView({block:'center'});}
}
async function commit(action,message) {
  const next=await club(action);
  state=next.state;
  album.replace(next.entries);
  if(dialog.open)dialog.close();
  switch(location.hash) {
    case '#saved':album.saved(message);break;
    case '#kit':
      if (['like','save','copy','comment'].includes(action.op)) {
        const panel=app.querySelector('.viewer');
        panel.querySelectorAll('.operations,.comment').forEach(e=>e.remove());
        panel.insertAdjacentHTML('beforeend',tools(posts({}).find(p=>p.id==='showcase')));
        app.querySelector('.cabinet>[role=status]').textContent=message;
        if(action.op==='copy')cabinet(message);
      } else cabinet(message);
      if(['copy','gear'].includes(action.op))app.querySelector('.gear')?.scrollIntoView({block:'center'});
      break;
    case '#community':
      communityPage(message);
      if(!['report','block','write'].includes(action.op)){
        const target=app.querySelector('[data-key="'+action.id+'"]');
        target?.scrollIntoView({block:'center'});
      }
  }
}

function modal(title,body,action,confirm='确认') {
  dialog.innerHTML=`<form class="editor"><h2 id="title">${title}<small>本机演示</small></h2>
    ${body}<p role="alert"></p><div class="pair"><button type="button" data-cancel>取消</button>
    <button type="submit">${confirm}</button></div></form>`;
  const form=dialog.querySelector('form');
  form.querySelector('[data-cancel]').onclick=()=>dialog.close();
  form.onsubmit=async e=>{
    e.preventDefault();
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    try {await action(form,e.submitter);} catch(err) {error(err);}
    finally {submit.disabled=false;}
  };
  dialog.showModal();
  return form;
}
async function picture(input,existing=null) {
  const file=input.files[0];
  return file?(await sanitize(file)).image:existing;
}
const fileInput='<input type="file" accept="image/jpeg,image/png,image/webp">';
const locationFields=`<label>关联钓点<select name="spot">${option('','不限钓点')+areas()}</select></label>
  <label>钓法<select name="method">${technique()}</select></label>`;

function compose() {
  modal('发演示帖',`<label>类别<select name="type">${types.map((t,i)=>option(i,t)).join('')}</select></label>
    ${locationFields}<label>正文<textarea required name="body" maxlength="320"></textarea></label>
    <label>配图（鱼获晒图必填）${fileInput}</label>
    <p class="note">装备讨论可不选钓点。仅本机可见，不计入鱼情或图鉴。</p>`,async form=>{
    const f=form.elements;
    const image=await picture(form.querySelector('[type=file]'));
    if (!form.isConnected||!dialog.open) return;
    await commit({op:'write',id:crypto.randomUUID(),type:Number(f.type.value),text:f.body.value,
      spot:f.spot.value,method:f.method.value,image},'已发布本机演示帖');
    Object.assign(filter,{spot:'',method:'',type:'',saved:false});
    communityPage('已发布本机演示帖');
  },'模拟发布');
}

function edit(kind,old) {
  const form=modal(old?'编辑装备':kind==='kit'?'晒整套':'晒单件',`
    <label>名称<input name="heading" maxlength="60" required></label>${locationFields}
    <p class="note">${kind==='kit'?'任选至少两件，手竿可只配线':'任选一件'}。仅展示图片或文字，不加载外链。</p>
    ${Object.entries(pieces).map(([id,[type,name]])=>`
      <fieldset data-piece="${id}"><label class="check"><input name="piece" type="${kind==='kit'?'checkbox':'radio'}" value="${id}">${type}</label>
      <div hidden><label>型号或名称<input class="model" maxlength="60" placeholder="可自填文字"></label>
        <button type="button" data-catalog>使用演示型号 · ${name}</button>
        <label>部件图（可选）${fileInput}</label><label>使用心得<input class="memo" maxlength="180"></label>
        <label>预算（元，可选）<input class="price" inputmode="decimal" maxlength="12"></label>
      </div></fieldset>`).join('')}
    <label class="check"><input type="checkbox" name="publish">保存后模拟公开到社区</label>
    <p class="note">不勾选则仅保存私密草稿。公开时会显示已填的配置、图片和预算。</p>`,
    async form=>{
      const parts=[];
      for (const field of form.querySelectorAll('fieldset')) {
        if (!field.querySelector('[name=piece]').checked) continue;
        const id=field.dataset.piece;
        const prev=old?.parts.find(p=>p.id===id);
        parts.push({id,name:field.querySelector('.model').value,note:field.querySelector('.memo').value,
          budget:field.querySelector('.price').value,image:await picture(field.querySelector('[type=file]'),prev?.image)});
      }
      if(!form.isConnected||!dialog.open)return;
      const f=form.elements;
      await commit({op:'gear',id:old?.id??crypto.randomUUID(),version:old?.version??0,kind,
        title:f.heading.value,spot:f.spot.value,method:f.method.value,parts,published:f.publish.checked},
        f.publish.checked?'装备已模拟公开':'已保存私密草稿');
    },'保存装备');
  const f=form.elements;
  if (old) {
    f.heading.value=old.title; f.method.value=old.method; f.spot.value=old.spot;
    f.publish.checked=old.published;
  }
  const fields=form.querySelectorAll('fieldset');
  function refresh() {
    fields.forEach(el=>el.querySelector('div').hidden=!el.querySelector('[name=piece]').checked);
  }
  fields.forEach(el=>{
    const id=el.dataset.piece;
    const before=old?.parts.find(p=>p.id===id);
    const pick=el.querySelector('[name=piece]');
    pick.checked=Boolean(before);
    pick.onchange=refresh;
    el.querySelector('[data-catalog]').onclick=()=>{el.querySelector('.model').value=pieces[id][1];};
    if (before) {
      el.querySelector('.model').value=before.name;
      el.querySelector('.memo').value=before.note;
      el.querySelector('.price').value=before.budget;
      if (before.image) el.querySelector('[type=file]').after('留空保留现图');
    }
  });
  refresh();
}

function bind(item) {
  const eligible=album.entries().filter(r=>r.snapshot&&!r.kit);
  modal('绑定历史鱼卡',`<p>${safe(item.title)} · v${item.version}</p>
    <p class="note">只存当前配置快照，不更改鱼卡的公开范围。绑定后不随装备修改。</p>
    <label>选择鱼获<select required name="trip">${option('',eligible.length?'请选择':'请先登记一条未绑定的鱼获')+
      eligible.map(r=>option(r.id,r.fish+' · '+spots.find(s=>s.id===r.spot).name+' · '+r.observed.slice(0,16).replace('T',' '))).join('')}</select></label>`,
    form=>commit({op:'bind',id:item.id,version:item.version,trip:form.elements.trip.value},'已保存套装快照，请到我的鱼卡查看'),'保存快照');
}

app.addEventListener('click',async event=>{
  const b=event.target.closest('button');
  if (!b)return;
  const d=b.dataset;
  if ('role' in d) {switchRole();return;}
  if(!member()) return;
  if ('write' in d) compose();
  if (d.new) edit(d.new);
  const item=state.gear.find(g=>g.id===b.closest('[data-gear]')?.dataset.gear);
  if (item && 'modify' in d) edit(item.kind,item);
  if (item && 'bind' in d) bind(item);
  if(!d.op)return;
  const id=b.closest('[data-post]').dataset.post;
  const op=d.op;
  if (op==='comment') modal('写评论','<textarea aria-label="评论内容" required maxlength="160"></textarea>',
    form=>commit({op,id,text:form.querySelector('textarea').value},'已保存评论'));
  else if (op==='report') modal('举报帖子','<p>本机记录举报并隐藏此帖，不发送给外部平台。</p><label>原因<select name="reason"><option>内容不实</option><option>暴露隐私</option><option>广告或骚扰</option></select></label>',
    form=>commit({op,id,reason:form.elements.reason.value},'已在本机举报并隐藏此帖'));
  else if (op==='block') modal('屏蔽作者','<p>在本机隐藏该作者的帖子与互动。</p>',
    ()=>commit({op,id},'已在本机屏蔽该作者'));
  else {
    b.disabled=true;
    try {await commit({op,id,newId:crypto.randomUUID()},op==='copy'?'已复制到装备柜 · 私密草稿':'已更新'+labels[op]);}
    catch(err) {error(err);}
    finally {b.disabled=false;}
  }
});
