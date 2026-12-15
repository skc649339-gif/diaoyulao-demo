import {fresh,apply} from './club.mjs';

const identity='diaoyulao-local-member';
export const member=()=>sessionStorage.getItem(identity)==='yes';
export function switchRole() {
  if(member()) sessionStorage.removeItem(identity);
  else sessionStorage.setItem(identity,'yes');
  location.reload();
}
// IndexedDB only stores a freshly encoded picture, never a File, URL or input metadata.
export async function sanitize(file) {
  if (!file || file.size>12*1024*1024 || !/^image\/(png|jpeg|webp)$/.test(file.type))
    throw Error('请选 12 MB 以内的 JPEG、PNG 或 WebP');
  const img=new Image();
  const src=URL.createObjectURL(file);
  try {
    img.src=src;
    await img.decode();
    const factor=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.fillStyle='white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const image=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.87));
    if (!image || image.type!=='image/jpeg') throw Error();
    const bytes=new Uint8Array(await image.arrayBuffer());
    // Refuse output with APP1 metadata even if the encoder changes.
    if (bytes.some((b,i)=>b===255 && bytes[i+1]===225)) throw Error();
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const photo=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
    return {image,photo};
  } catch {
    throw Error('图片无法安全处理，请换一张 JPEG 或 PNG');
  } finally { URL.revokeObjectURL(src); }
}

let db;
function open() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('diaoyulao-p0-local',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('journal');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}

export async function journal(change) {
  if (!member()) {
    if (change) throw Error('游客只读');
    return [];
  }
  db??=await open();
  return new Promise((resolve,reject)=>{
    let result;
    const tx=db.transaction('journal',change?'readwrite':'readonly');
    const store=tx.objectStore('journal');
    const read=store.get('entries');
    read.onsuccess=()=>{
      try {
        const before=read.result??[];
        result=change?change(before):before;
        if (change) {
          if (!member()) throw Error('游客只读');
          store.put(result,'entries');
        }
      } catch(error) {
        tx.abort();
        reject(error);
      }
    };
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(Error(tx.error?.name==='QuotaExceededError'?'本机存储空间不足':'本机存储操作失败，请重试'));
  });
}

// Store gear and comments alongside the existing B journal. Binding and version
// checks happen in one transaction, without a schema or entry-key migration.
export async function club(action) {
  if (!member()) {
    if (action) throw Error('游客只读');
    return {state:fresh(),entries:[]};
  }
  db??=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('journal',action?'readwrite':'readonly');
    const store=tx.objectStore('journal');
    const posts=store.get('club'),trips=store.get('entries');
    let result;
    trips.onsuccess=()=>{
      try {
        const entries=trips.result??[];
        let state=posts.result??fresh();
        if (action) {
          state=apply(state,entries,member(),action);
          store.put(state,'club');
          if(action.op==='bind') store.put(entries,'entries');
        }
        result={state,entries};
      } catch(error) {tx.abort();reject(error);}
    };
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(Error('本机写入失败，未保存。请检查存储空间。'));
  });
}
