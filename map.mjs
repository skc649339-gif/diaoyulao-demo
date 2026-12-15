// Application-facing lifecycle. Keep the schematic interactive until the
// provider confirms its first render. Runtime configuration is never precached.
export async function settings(read=()=>import('./map-config.mjs'),online=navigator.onLine) {
  if(!online) return {reason:'离线'};
  try {
    const cfg=(await read()).default;
    if(!cfg || typeof cfg.key!=='string' || !/^[a-zA-Z0-9]{32}$/.test(cfg.key) ||
      Object.keys(cfg).some(k=>!['key','serviceHost'].includes(k))) return {reason:'未配置'};
    if(cfg.serviceHost && (cfg.serviceHost!=='/_AMapService'||location.protocol!=='https:'))
      return {reason:'配置无效'};
    return {key:cfg.key,serviceHost:cfg.serviceHost?location.origin+cfg.serviceHost:''};
  } catch { return {reason:'未配置'}; }
}

export function schematic(rows,focus) {
  const count={bay:1,lake:2,reed:3};
  return rows.map(r=>r.kind==='area'
    ? '<span class="wild-area" role="img" aria-label="演示野点 · 余杭区模糊范围"></span>'
    : `<a class="pin ${r.id}" href="#${r.id}" aria-label="演示地图 · ${r.name}"
        ${r.id===focus?'aria-current="location"':''}><span>${r.name}</span><b>${count[r.id]}</b></a>`).join('');
}

// Do not retry a failed provider each time a report or the home page opens.
// Manual reload starts a new attempt. A temporary offline event is separate.
let unavailable;

// One independent, sandboxed renderer per visible map. Only the sanitized
// projection, selected demo id and map configuration cross the MessagePort.
export function mountMap(host,onSelect) {
  const pins=host.querySelector('.pins'),status=host.querySelector('.map-status');
  let live=true,frame,port,timeout,config,rows=[],focus;
  const ready=statusText=>{
    status.textContent=statusText;
    host.setAttribute('aria-label','演示钓点·虚构，'+statusText);
  };
  function detach() {
    clearTimeout(timeout);
    timeout=null;
    port?.close();
    port=null;
    frame?.remove();
    frame=null;
    host.removeAttribute('data-live');
    pins.hidden=false;
  }
  function fallback(reason) {
    if(config?.key && reason!=='离线') unavailable=reason;
    detach();
    ready(reason+' · 使用示意图');
  }
  function update(next,selected) {
    rows=next;
    focus=selected;
    pins.innerHTML=schematic(rows,focus);
    port?.postMessage({type:'draw',rows,focus});
  }
  function message({data}) {
    if(!live || !frame) return;
    if(data?.type==='ready') {
      clearTimeout(timeout);
      pins.hidden=true;
      host.dataset.live='yes';
      ready('高德地图 · 不可导航');
    } else if(data?.type==='error') fallback('加载失败');
    else if(data?.type==='select' && rows.some(r=>r.kind==='point' && r.id===data.id)) onSelect(data.id);
  }
  function connect() {
    const current=document.createElement('iframe');
    current.title='高德地图 · 演示钓点';
    current.setAttribute('sandbox','allow-scripts');
    current.referrerPolicy='no-referrer';
    current.src=new URL('mapframe.html',import.meta.url);
    current.onload=()=>{
      if(!live || current!==frame || port) return;
      const channel=new MessageChannel();
      port=channel.port1;
      port.onmessage=message;
      // The sandbox has an opaque origin. Send only to this exact child.
      current.contentWindow.postMessage({type:'start',config,rows,focus},'*',[channel.port2]);
    };
    current.onerror=()=>{ if(current===frame) fallback('加载失败'); };
    frame=current;
    host.append(frame);
  }
  const offline=()=>fallback('离线');
  window.addEventListener('offline',offline);
  ready('示意图 · 不可导航');
  timeout=setTimeout(()=>fallback('等待超时'),12000);
  if(unavailable) fallback(unavailable);
  else settings().then(value=>{
    if(!live || !navigator.onLine || !timeout) return;
    config=value;
    if(config.reason) fallback(config.reason);
    else connect();
  });
  if(!navigator.onLine) offline();
  return {update,destroy(){
    live=false;
    window.removeEventListener('offline',offline);
    detach();
  }};
}
