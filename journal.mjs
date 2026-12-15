import { cutoff, species, spots, references, archive, records } from './data.mjs';
import { eligible } from './stats.mjs';

export const version='频度 v1';
export const community = local => [...records,...archive,...local];
export const atSpot = id => spots.find(s=>s.id===id);
export const canonical = name => species.find(s=>s.name===name || s.alias===name);
export const localTime = cutoff.slice(0,16);
const seen = (r,site,id) => r.spot===site && canonical(r.fish)?.id===id;

export function frequency(rows,site,until=cutoff) {
  const {valid,...window}=eligible(rows,site,90,until);
  const bySpecies={};
  for (const {id} of species) {
    const group=valid.filter(r=>r.species===id);
    const hits=new Set(group.map(r=>r.trip)).size;
    const anglers=new Set(group.map(r=>r.angler)).size;
    const n=window.trips;
    let stars=null;
    if (n>=20 && window.people>=5 && anglers>=2) {
      const x=hits*100;
      stars=x>=35*n?1:x>=15*n?2:x>=5*n?3:x>=2*n?4:5;
    }
    bySpecies[id]={hits,anglers,stars};
  }
  return {...window,version,bySpecies};
}

function finding(ref) {
  return ref?.reviewed && ref.source?.trim() && /^\d{4}-\d\d-\d\d$/.test(ref.updated)
    ? ref.finding : 'unknown';
}

export function bookFor(site,local,rows=community(local),refs=references) {
  const stats=frequency(rows,site);
  const cards=species.map(fish=>{
    const ref=refs.find(r=>r.spot===site && r.species===fish.id);
    const known=finding(ref);
    const info=stats.bySpecies[fish.id];
    const mine=local.filter(r=>seen(r,site,fish.id) && r.angler==='me' &&
      r.source==='own' && r.photo && r.verified && r.status==='valid')
      .sort((a,b)=>Date.parse(a.observed)-Date.parse(b.observed));
    const conflict=known==='conflict' || (known==='absent' && (info.hits>0 || mine.length>0 ||
      local.some(r=>seen(r,site,fish.id) && r.status==='review' && r.source==='own' && r.photo)));
    const visible=known==='present' && info.stars!==null;
    const unlocked=mine.length>0 && !conflict && known!=='absent';
    const state=conflict?'待校对':known==='absent'?'当地无此鱼':
      !visible?'资料不足':unlocked?'已解锁':'未获得';
    return {...fish,ref,...info,stars:visible?info.stars:null,visible,state,unlocked,
      first:unlocked?mine[0]:null,style:!visible?'gray':unlocked?'color':'shadow'};
  });
  return {stats,cards,total:cards.filter(c=>c.visible).length,
    progress:cards.filter(c=>c.visible && c.unlocked).length};
}

export function saveTrip(local,form) {
  const {spot,observed,id,empty}=form;
  if (!id || !atSpot(spot)) throw Error('请选择演示钓点');
  const old=local.find(r=>r.id===id);
  if (old && old.status!=='draft') throw Error('已保存，请勿重复登记');
  const previous=local.filter(r=>r.id!==id);
  const time=Date.parse(observed);
  if (!Number.isFinite(time) || time>Date.parse(cutoff) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\+08:00$/.test(observed))
    throw Error('请核对北京时间，不能晚于演示时钟');
  const sameDay=previous.filter(r=>r.spot===spot && r.observed.slice(0,10)===observed.slice(0,10));
  const trip=spot+'-'+observed.slice(0,10);
  if (!form.trip || (form.trip!=='new' && form.trip!==trip))
    throw Error('请核对钓点、钓次和日期');
  if (sameDay.some(r=>r.empty || empty)) throw Error('当天已有登记，空军不能与其他记录并存');
  if (!empty && (!form.photo || !form.image)) throw Error('请先拍照或选图');
  if (!empty && previous.some(r=>r.photo===form.photo)) throw Error('这张照片已经登记，不能重复使用');
  if (!empty && (!Number.isSafeInteger(form.count) || form.count<1))
    throw Error('请填写正整数尾数');
  if (!form.confirmed) throw Error('请手动确认出钓信息');
  const fish=empty?null:canonical(form.fish);
  const own=empty || form.source==='own';
  const ref=references.find(r=>r.spot===spot && r.species===fish?.id);
  const conflict=['absent','conflict'].includes(finding(ref));
  const status=empty?'valid':!fish?'draft':!own?'forwarded':conflict?'review':'valid';
  const row={id,spot,trip,observed,angler:'me',empty,source:own?'own':'forwarded',
    fish:fish?.name??'',count:empty?0:form.count,gear:form.gear?.trim().slice(0,60)??'',
    method:form.method||'',photo:empty?'':form.photo,image:empty?null:form.image,status,verified:status==='valid',
    public:false,authorized:false};
  if (fish && row.verified) {
    const {stats,cards}=bookFor(spot,previous);
    const card=cards.find(c=>c.id===fish.id);
    row.snapshot={version,stars:card.stars,asOf:cutoff,trips:stats.trips,hits:card.hits};
  }
  return [row,...previous];
}

// Both permissions are explicit after a private save. Statistics never expose a private row.
export function revise(local,id,changes) {
  const row=local.find(r=>r.id===id);
  if (!row) throw Error('记录不存在，请刷新');
  if (changes.remove) return local.filter(r=>r.id!==id);
  if (row.status!=='valid' || !row.verified || row.source!=='own')
    throw Error('此记录仅可私密保存');
  return local.map(r=>r!==row?r:{...r,public:!!changes.public,
    authorized:!!changes.public && !!changes.authorized});
}
