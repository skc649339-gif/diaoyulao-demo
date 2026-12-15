import { spots } from './data.mjs';

export const types=['钓点鱼情','鱼获晒图','空军复盘','装备讨论'];
export const methods=['手竿','路亚','海竿'];
export const pieces={
  rod:['竿','碳纹路亚竿','分离握把、轮座与导环'],
  reel:['轮','纺车轮','线杯、抛线架与摇臂'],
  line:['线','末端线组','主线与末端连接环'],
  weight:['配重','水滴配重','水滴形主体与连接环'],
  lure:['饵','铜色假饵','鱼形拟饵与两组钩']
};
const model={id:'showcase',author:'小舟',version:1,published:true,kind:'kit',
  title:'溪流路亚 · 五件套',method:'路亚',spot:'lake',
  parts:Object.entries(pieces).map(([id,[,name,note]])=>({id,name,note,budget:''}))};
const seeds=[
  ['water','阿柳',0,'bay','手竿','岸边起风后换了短漂，傍晚水面渐渐平静。','bay'],
  ['catch','小舟',1,'lake','路亚','收竿前的最后一口。轻轻摘钩，留张纪念。','fish'],
  ['blank','阿柳',2,'reed','手竿','今天空军。中途换了三个位置，下次试试多等一会儿。','reed'],
  ['showcase','小舟',3,'lake','路亚','出钓前，把这套轻装拆开看看。','gear']
].map(([id,author,type,spot,method,text,art])=>({id,author,type,spot,method,text,art,
  approved:true,gear:id==='showcase'?model:null}));

export function fresh() {
  return {posts:[],gear:[],likes:[],saved:[],reports:[],blocked:[],comments:[]};
}

export function allowed(state,member,entries=[]) {
  const catches=member?entries.filter(r=>r.public && r.verified && r.status==='valid').map(r=>({
    id:'trip-'+r.id,type:r.empty?2:1,author:'我',spot:r.spot,method:r.method||'未标注',
    image:r.image,text:r.empty?'这次没有鱼获，记录一次空军。':r.fish+' · '+r.count+' 尾',
    trip:r.id
  })):[];
  const gear=member?state.gear.filter(g=>g.published).map(g=>({
    id:g.id,author:g.author,type:3,spot:g.spot,method:g.method,text:g.title,gear:g,
    image:g.parts.find(p=>p.image)?.image
  })):[];
  const all=member?[...state.posts,...gear,...catches,...seeds]:seeds.filter(p=>p.approved);
  return all.filter(p=>!state.reports.some(r=>r.id===p.id) && !state.blocked.includes(p.author));
}

export function feed(state,member,entries,filter={}) {
  return allowed(state,member,entries).filter(p=>
    (!filter.spot || p.spot===filter.spot) && (!filter.method || p.method===filter.method) &&
    (filter.type==null || filter.type==='' || p.type===Number(filter.type)) &&
    (!filter.saved || (member && state.saved.includes(p.id))));
}

function field(value,max=60) {
  return String(value??'').trim().slice(0,max);
}
function checkSite(action) {
  if (action.spot && !spots.some(s=>s.id===action.spot)) throw Error('请选择演示钓点');
  if (!methods.includes(action.method)) throw Error('请选择钓法');
}
function gearVersion(action,previous) {
  checkSite(action);
  const title=field(action.title);
  const parts=action.parts.map(p=>{
    if (!Object.hasOwn(pieces,p.id)) throw Error('请核对部件类别');
    const name=field(p.name),note=field(p.note,180),budget=field(p.budget,12);
    if (!name && !p.image) throw Error('请为每个部件填写名称或选择图片');
    if (budget && !/^\d{1,8}(\.\d{1,2})?$/.test(budget)) throw Error('请核对预算金额');
    return {id:p.id,name:name||pieces[p.id][0],note,budget,image:p.image||null};
  });
  if (!title || !parts.length || new Set(parts.map(p=>p.id)).size!==parts.length)
    throw Error('请填写名称并选择不同的部件');
  if (action.kind==='single'?parts.length!==1:action.kind!=='kit'||parts.length<2)
    throw Error('单件选 1 件，整套至少选 2 件，手竿可只配线');
  return {id:action.id,author:'我',title,kind:action.kind,spot:action.spot,method:action.method,
    version:(previous?.version??0)+1,parts,published:action.published===true};
}

// Pure data boundary shared by the application and regression fixtures.
// Only simulated approved entries are readable by a visitor. Nothing is uploaded.
export function apply(state,entries,member,a) {
  if (!member) throw Error('游客只读，请先进入本机演示');
  const posts=allowed(state,member,entries);
  const post=posts.find(p=>p.id===a.id);
  const own=state.gear.find(g=>g.id===a.id);
  if (a.op==='gear') {
    if (!a.id || (post && !own) || (own && own.author!=='我') || (own?.version??0)!==a.version)
      throw Error('装备版本已变更，请重新打开');
    const item=gearVersion(a,own);
    return {...state,gear:[item,...state.gear.filter(g=>g.id!==item.id)]};
  }
  if (a.op==='write') {
    checkSite(a);
    const text=field(a.text,320);
    if (!types[a.type] || !text || (a.type!==3&&!a.spot) || (a.type===1&&!a.image))
      throw Error('请补充正文、演示钓点或鱼获图片');
    if (!a.id || post) throw Error('请勿重复发布');
    return {...state,posts:[{id:a.id,author:'我',type:a.type,text,spot:a.spot,
      method:a.method,image:a.image||null},...state.posts]};
  }
  if (a.op==='bind') {
    const row=entries.find(r=>r.id===a.trip);
    if (!row?.snapshot || row.angler!=='me'||row.status!=='valid'||row.kit)
      throw Error('只可为尚未绑定的本人已确认鱼卡保存一次快照');
    if (!own || own.kind!=='kit' || own.author!=='我' || own.version!==a.version)
      throw Error('请核对套装版本');
    row.kit=structuredClone(own);
    return state;
  }
  if (!post) throw Error('内容不可用');
  if (a.op==='copy') {
    if (post.gear?.kind!=='kit' || !a.newId || state.gear.some(g=>g.id===a.newId))
      throw Error('请选择可复制的整套装备');
    const draft={...structuredClone(post.gear),id:a.newId,title:post.gear.title+' · 副本',
      version:1,author:'我',published:false};
    return {...state,gear:[draft,...state.gear]};
  }
  if (a.op==='like'||a.op==='save') {
    const key=a.op==='like'?'likes':'saved',values=new Set(state[key]);
    if(!values.delete(a.id)) values.add(a.id);
    return {...state,[key]:[...values]};
  }
  if (a.op==='comment') {
    const text=field(a.text,160);
    if (!text) throw Error('请输入评论');
    return {...state,comments:[...state.comments,{id:a.id,author:'我',text}]};
  }
  if (post.author==='我') throw Error('不能举报或屏蔽自己的内容');
  if (a.op==='report' && field(a.reason))
    return {...state,reports:[...state.reports,{id:a.id,reason:field(a.reason)}]};
  if (a.op==='block') return {...state,blocked:[...state.blocked,post.author]};
  throw Error('操作无效');
}
