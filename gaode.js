// Runs only in the isolated map frame. No app storage, account or location API.
(() => {
  let port,map,script,overlays=[],rows,focus,closed=false;
  function clear() {
    for(const {layer,click} of overlays) {
      if(click) layer.off('click',click);
      layer.setMap(null);
    }
    overlays=[];
  }
  function destroy() {
    if(closed) return;
    closed=true;
    try { clear(); } finally {
      map?.destroy();
      script?.remove();
      port?.close();
    }
  }
  function fail() {
    if(closed) return;
    port.postMessage({type:'error'});
    destroy();
  }
  function draw() {
    if(closed || !map) return;
    try {
      clear();
      for(const row of rows) {
        if(row.kind==='area') {
          const layer=new AMap.Circle({center:row.center,radius:row.radius,
            strokeColor:'#076452',strokeStyle:'dashed',fillColor:'#2fb393',fillOpacity:.18});
          overlays.push({layer});
          layer.setMap(map);
          continue;
        }
        const node=document.createElement('button');
        node.textContent=row.name;
        if(row.id===focus) node.setAttribute('aria-current','location');
        const layer=new AMap.Marker({position:row.position,title:row.name,
          content:node,anchor:'center',zIndex:row.id===focus?200:100});
        const click=()=>port.postMessage({type:'select',id:row.id});
        node.onkeydown=e=>{
          if(e.key==='Enter'||e.key===' ') { e.preventDefault(); click(); }
        };
        overlays.push({layer,click});
        layer.on('click',click);
        layer.setMap(map);
      }
      const selected=rows.find(r=>r.kind==='point' && r.id===focus);
      if(selected) map.setZoomAndCenter(13,selected.position);
      else if(overlays.length) map.setFitView(overlays.map(o=>o.layer),true,[40,54,40,54],13);
    } catch { fail(); }
  }
  function init() {
    if(closed || map) return;
    try {
      map=new AMap.Map('canvas',{viewMode:'2D',center:[120.13,30.29],zoom:10,resizeEnable:true});
      map.on('complete',()=>{ if(!closed) port.postMessage({type:'ready'}); });
      map.on('error',fail);
      draw();
    } catch { fail(); }
  }
  window.addEventListener('pagehide',destroy);
  window.addEventListener('message',function start(event) {
    if(parent===window || event.source!==parent || event.origin!==location.origin ||
      event.data?.type!=='start' || !event.ports[0] || port) return;
    window.removeEventListener('message',start);
    port=event.ports[0];
    const {config}=event.data;
    ({rows,focus}=event.data);
    port.onmessage=({data})=>{
      if(data.type==='draw') { ({rows,focus}=data); draw(); }
    };
    if(config.serviceHost) window._AMapSecurityConfig={serviceHost:config.serviceHost};
    window.onDemoMapReady=init;
    script=document.createElement('script');
    script.async=true;
    script.onerror=fail;
    script.src='https://webapi.amap.com/maps?v=2.0&key='+encodeURIComponent(config.key)+'&callback=onDemoMapReady';
    document.head.append(script);
  });
})();
