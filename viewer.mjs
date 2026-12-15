import {pieces} from './club.mjs';

// Fingerprints of the unmodified assembly and five partId files from the same review.
const hashes={
  "line": "7cc2ed4fd16cf7a822b8d16018be1e8badb52e1e2ba79b30c271d42b18becbc6",
  "lure": "9edd107d59969136007f10e4e520bd969e1f163e45703d3ffc06388deea7a838",
  "reel": "aeb316d584b36413b5962259b3aa39ffd801eb96e9f7eee4dc4f02a2937e14b3",
  "rod": "b121cadbb097bfb70ab63d1660921191a4a29313d0defebc1eb178220e6f0ef1",
  "setup": "d41ee99fcbaa998530a9096006d6626bb5086565c13720df93f388cb8934ef3e",
  "weight": "94b297f667dfac18a64485b859875087211388dc12d73d52306acbdb9176aa93"
};
const keys=Object.keys(pieces);
const names=k=>k==='setup'?'整套':pieces[k][1];
const anchors={
  rod:[.95,.032,0],reel:[.39,-.09,.025],line:[1.56,.047,0],
  weight:[2.167,-.07,-.004],lure:[2.21,-.191,-.007]
};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

// Only this reviewed flat, embedded glTF 2.0 subset is supported. No URL imports.
export function parseModel(buffer,key) {
  const view=new DataView(buffer),u=i=>view.getUint32(i,true);
  if (u(0)!==0x46546c67 || u(4)!==2 || u(8)!==buffer.byteLength || u(16)!==0x4e4f534a)
    throw Error('无效 GLB');
  const g=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,u(12))));
  const offset=28+u(12);
  if (u(offset-4)!==0x004e4942 || g.buffers.length!==1 || g.buffers[0].uri)
    throw Error('需要内嵌模型');
  const expected=key==='setup'?keys:[key];
  if (g.nodes.length!==expected.length || !expected.every(k=>g.nodes.some(n=>n.extras?.partId===k&&n.name===k)))
    throw Error('部件不匹配');
  function read(i) {
    const a=g.accessors[i],b=g.bufferViews[a.bufferView];
    const T=a.componentType===5126?Float32Array:Uint16Array;
    return new T(buffer,offset+(a.byteOffset||0)+(b.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
  }
  const data=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for (const node of g.nodes) for (const p of g.meshes[node.mesh].primitives) {
    const points=read(p.attributes.POSITION),normal=read(p.attributes.NORMAL);
    const rgb=g.materials[p.material].pbrMetallicRoughness.baseColorFactor.slice(0,3).map(x=>x**.45);
    for (const i of read(p.indices)) {
      const pos=points.slice(i*3,i*3+3);
      for (let j=0;j<3;j++) {
        min[j]=Math.min(min[j],pos[j]);
        max[j]=Math.max(max[j],pos[j]);
      }
      data.push(...pos,...normal.slice(i*3,i*3+3),...rgb,keys.indexOf(node.extras.partId)+1);
    }
  }
  return {data:new Float32Array(data),mid:min.map((x,i)=>(x+max[i])/2),span:max.map((x,i)=>x-min[i])};
}

async function model(key) {
  if (!Object.hasOwn(hashes,key)) throw Error('没有对应模型');
  const url=new URL('./models/'+key+'.glb',import.meta.url);
  const cache=await caches.open('diaoyulao-gear-'+hashes.setup);
  const hit=await cache.match(url);
  const response=hit||await fetch(url,{credentials:'omit',redirect:'error'});
  if (!response.ok) throw Error('资源不可用');
  const bytes=await response.arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
    x=>x.toString(16).padStart(2,'0')).join('');
  if (digest!==hashes[key]) {
    if(hit) await cache.delete(url);
    throw Error('模型校验失败');
  }
  const parsed=parseModel(bytes,key);
  if (!hit) await cache.put(url,new Response(bytes)).catch(()=>{});
  return parsed;
}

function program(gl) {
  const p=gl.createProgram();
  function shader(type,code) {
    const s=gl.createShader(type);
    gl.shaderSource(s,code);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error('着色器不可用');
    gl.attachShader(p,s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 pos,normal,color;
    attribute float part;
    uniform vec3 mid,scale;
    uniform mat3 rotation;
    varying vec3 rgb,n;
    varying float group;
    void main(){
      gl_Position=vec4((rotation*(pos-mid))*scale,1.);
      n=rotation*normal;rgb=color;group=part;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying vec3 rgb,n;
    varying float group;
    uniform bool pick;
    void main(){
      vec3 norm=normalize(n);
      float diffuse=abs(dot(norm,normalize(vec3(-.4,.8,.6))));
      float gloss=pow(abs(dot(norm,normalize(vec3(-.3,.5,1.)))),24.);
      vec3 shade=rgb*(.65+.65*diffuse)+vec3(.37*gloss);
      gl_FragColor=pick?vec4(group/255.,0.,0.,1.):vec4(shade,1.);
    }`);
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error('WebGL 程序不可用');
  gl.useProgram(p);
  return p;
}

export function mount(root) {
  const canvas=root.querySelector('canvas'),poster=root.querySelector('.poster');
  const status=root.querySelector('[role=status]'),spots=root.querySelector('.hotspots');
  const buttons=root.querySelectorAll('[data-part]'),tools=root.querySelector('.tools');
  let active=false,gl,pipe,buffer,mesh,selected='setup',yaw,pitch,zoom,frame,seq=0,disposed=false;
  let observer;
  const touches=new Map();
  function setPart(k) {
    selected=k;
    buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.part===k));
    root.querySelector('.spec').textContent=k==='setup'?'通用演示 · 非在售型号':pieces[k].slice(1).join(' · ');
  }
  function fallback() {
    active=false;
    ++seq;
    root.dataset.mode='static';
    canvas.hidden=tools.hidden=spots.hidden=true;
    poster.hidden=false;
    status.textContent='3D 暂不可用，已显示示意图和部件目录。';
    root.querySelector('[data-open]').hidden=false;
  }
  function reset() {
    yaw=selected==='reel'?.55:-.12;
    pitch=selected==='reel'?.29:-.16;
    zoom=1;
    redraw();
  }
  async function load(key) {
    setPart(key);
    if (!active) return;
    const token=++seq;
    root.dataset.mode='loading';
    spots.hidden=true;
    tools.hidden=true;
    poster.hidden=false;
    canvas.hidden=true;
    status.textContent='正在读取本地模型…';
    try {
      const next=await model(key);
      if (token!==seq || disposed) return;
      mesh=next;
      gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
      root.dataset.mode='webgl';
      root.dataset.model=key;
      status.textContent=names(key)+' · 拖动旋转，双指缩放';
      poster.hidden=true;
      canvas.hidden=tools.hidden=false;
      reset();
    } catch { if(token===seq && !disposed) fallback(); }
  }
  function open() {
    try {
      gl=canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:true});
      if(!gl || gl.isContextLost()) throw Error('WebGL 不可用');
      if (!pipe) {
        pipe=program(gl);
        gl.enable(gl.DEPTH_TEST);
        buffer=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        ['pos','normal','color','part'].forEach((attr,i)=>{
          const id=gl.getAttribLocation(pipe,attr);
          gl.enableVertexAttribArray(id);
          gl.vertexAttribPointer(id,i===3?1:3,gl.FLOAT,false,40,i*12);
        });
      }
      active=true;
      root.querySelector('[data-open]').hidden=true;
      load('setup');
    } catch {fallback();}
  }
  function redraw() {
    if (!frame && !disposed) frame=requestAnimationFrame(()=>{frame=0;draw();});
  }
  function draw(pick=false) {
    if (!active||!mesh||canvas.hidden||disposed) return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w||!h) return;
    const dpr=Math.min(3,Math.max(2,devicePixelRatio));
    if (canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) {
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    const long=['setup','rod','line'].includes(selected);
    const roll=long?Math.atan2(h,w)*.88:-.24;
    const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
    const cr=Math.cos(roll),sr=Math.sin(roll);
    const basis=[cr*c-sr*v*s,sr*c+cr*v*s,-u*s,-sr*u,cr*u,v,cr*s+sr*v*c,sr*s-cr*v*c,u*c];
    const scale=zoom*(long?Math.min(w*.88/cr,h*.83/sr)/mesh.span[0]:
      Math.min(w,h)*.85/Math.max(...mesh.span));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const uniform=name=>gl.getUniformLocation(pipe,name);
    gl.uniform1i(uniform('pick'),pick?1:0);
    gl.uniform3fv(uniform('mid'),mesh.mid);
    gl.uniformMatrix3fv(uniform('rotation'),false,basis);
    gl.uniform3f(uniform('scale'),2*scale/w,2*scale/h,-.8/Math.max(...mesh.span));
    gl.drawArrays(gl.TRIANGLES,0,mesh.data.length/10);
    if (pick) return;
    root.dataset.zoom=zoom.toFixed(3);
    root.dataset.angle=yaw.toFixed(3);
    spots.hidden=selected!=='setup';
    if (!spots.hidden) for (const b of spots.querySelectorAll("button")) {
      const key=b.dataset.hot;
      const p=anchors[key].map((n,i)=>n-mesh.mid[i]);
      const project=j=>scale*p.reduce((t,x,i)=>t+x*basis[3*i+j],0);
      const x=w/2+project(0),y=h/2-project(1);
      b.hidden=x<0||y<0||x>w||y>h;
      const dx={rod:-37,reel:39,line:-32,weight:-32,lure:-16}[key];
      const dy={rod:-15,reel:17,line:-21,weight:-27,lure:34}[key];
      const left=clamp(x+dx-28,1,w-57),top=clamp(y+dy-22,0,h-44);
      b.style.left=left+'px';b.style.top=top+'px';
      const dot=b.nextElementSibling;
      dot.hidden=b.hidden;
      dot.style.left=x+'px';dot.style.top=y+'px';
    }
  }
  function hit(x,y) {
    if(!active||selected!=='setup')return;
    draw(true);
    const rect=canvas.getBoundingClientRect(),data=new Uint8Array(9*9*4);
    gl.readPixels(clamp(Math.round((x-rect.left)*canvas.width/rect.width)-4,0,canvas.width-9),
      clamp(Math.round((rect.bottom-y)*canvas.height/rect.height)-4,0,canvas.height-9),
      9,9,gl.RGBA,gl.UNSIGNED_BYTE,data);
    draw();
    for(let i=0;i<data.length;i+=4) if(data[i+3]===255&&keys[data[i]-1]){
      load(keys[data[i]-1]);break;
    }
  }
  function magnify(ratio) {zoom=clamp(zoom*ratio,.55,5);redraw();}
  function distance() {
    const [a,b]=touches.values();
    return b?Math.hypot(a.x-b.x,a.y-b.y):0;
  }
  let moved=false;
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    moved=touches.size>0;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  canvas.onpointermove=e=>{
    const pt=touches.get(e.pointerId);
    if (!pt) return;
    const before=distance(),dx=e.clientX-pt.x,dy=e.clientY-pt.y;
    if (!moved && Math.hypot(dx,dy)<5) return;
    moved=true;
    pt.x=e.clientX;pt.y=e.clientY;
    if (before) magnify(distance()/before);
    else {yaw+=dx*.012;pitch+=dy*.012;redraw();}
  };
  canvas.onpointerup=e=>{
    if(!moved && touches.has(e.pointerId)) hit(e.clientX,e.clientY);
    touches.delete(e.pointerId);
  };
  canvas.onpointercancel=e=>touches.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.002));};
  canvas.addEventListener('webglcontextlost',fallback);
  root.querySelector('[data-open]').onclick=open;
  buttons.forEach(b=>b.onclick=()=>load(b.dataset.part));
  spots.innerHTML=keys.map(k=>`<button data-hot="${k}">${pieces[k][0]}</button><i aria-hidden="true"></i>`).join('');
  for(const b of spots.querySelectorAll('button')) b.onclick=b.nextElementSibling.onclick=()=>load(b.dataset.hot);
  tools.querySelector('[data-reset]').onclick=reset;
  tools.querySelector('[data-return]').onclick=()=>load('setup');
  tools.querySelector('[data-in]').onclick=()=>magnify(1.25);
  tools.querySelector('[data-out]').onclick=()=>magnify(.8);
  observer=new ResizeObserver(redraw);
  observer.observe(canvas);
  setPart('setup');
  return ()=>{
    disposed=true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    canvas.removeEventListener('webglcontextlost',fallback);
    if (buffer) gl.deleteBuffer(buffer);
    if (pipe) gl.deleteProgram(pipe);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  };
}
