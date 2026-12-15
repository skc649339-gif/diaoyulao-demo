import { species } from './data.mjs';

const aliases = new Map(species.flatMap(s => [[s.name,s],[s.alias,s]]));
const shanghai = new Intl.DateTimeFormat('sv-SE', {
  year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Shanghai'
});
const day = ms => shanghai.format(ms);
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;

// Inputs are current records (one current authorization/status per catch).
// 'valid' requires review checks upstream, e.g. no anomalies or location conflicts.
export function eligible(records,spot,days,cutoff) {
  const end = Date.parse(cutoff);
  if (![7,30,90].includes(days) || !Number.isFinite(end)) throw Error('无效窗口');
  const start = day(end - (days-1)*86400000);
  const ids = new Set(), photos = new Set(), trips = new Set(), people = new Set();
  const valid = [];
  for (const r of records) {
    const fish = aliases.get(r.fish);
    const ms = Date.parse(r.observed);
    const empty = days===90 && r.empty===true && r.count===0 && !r.photo && !r.fish;
    if (r.spot !== spot || r.source !== 'own' || r.status !== 'valid' ||
        !r.verified || !r.authorized || !r.public || !r.angler || !r.trip || !r.id ||
        !Number.isFinite(ms) || ms > end || day(ms) < start || ids.has(r.id)) continue;
    if (!empty && (r.empty || !r.photo || photos.has(r.photo) || !fish ||
        !Number.isSafeInteger(r.count) || r.count <= 0)) continue;
    ids.add(r.id);
    const trip = JSON.stringify([spot,r.angler,day(ms)]);
    trips.add(trip);
    people.add(r.angler);
    if (empty) continue;
    photos.add(r.photo);
    valid.push({id:r.id,species:fish.id,name:fish.name,count:r.count,ms,trip,angler:r.angler});
  }
  return {start,end:day(end),cutoff,people:people.size,trips:trips.size,valid};
}

export function summarize(records, spot, days, cutoff) {
  if (![7,30].includes(days)) throw Error('无效窗口');
  const {valid,...window}=eligible(records,spot,days,cutoff);
  const enough = window.trips >= 5 && window.people >= 3;
  const groups = new Map(), recent = [];
  valid.sort((a,b) => b.ms-a.ms || cmp(a.id,b.id));
  for (const {angler,trip,...entry} of valid) {
    recent.push(entry);
    if (!enough) continue;
    const group = groups.get(entry.species) ?? {
      species:entry.species,name:entry.name,count:0,people:new Set(),evidence:[]
    };
    group.people.add(angler);
    group.count += entry.count;
    group.evidence.push(entry);
    groups.set(entry.species,group);
  }
  const rows = Array.from(groups.values(), g => ({
    ...g, people:g.people.size, cutoff
  })).sort((a,b) => b.count-a.count || b.people-a.people || cmp(a.species,b.species));
  return {...window,reports:valid.length,enough,rows,recent};
}
