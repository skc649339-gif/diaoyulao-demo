// GCJ-02 [经度, 纬度]。杭州公开水面附近的虚构展示点，不是实测钓位。
const demos=new Map([
  ['bay', [120.140,30.245]],
  ['lake',[119.955,30.366]],
  ['reed',[120.302,30.277]]
]);
// Fixed shared district symbol, independent of the position or number of records.
const regions=new Map([['余杭区',{center:[120.02,30.30],radius:4800}]]);
export const demoRegions=[{kind:'wild',area:'余杭区',visibility:'public'}];

// Only explicit public features cross the map boundary. Never round a private
// location, derive a bounding box from it, or copy a source object to a layer.
export function project(rows) {
  const features=new Map();
  for(const row of rows) {
    if(row.visibility!=='public' || row.private || row.shared===false) continue;
    if(row.kind==='wild') {
      const region=regions.get(row.area);
      if(region) features.set('area:'+row.area,
        {kind:'area',area:row.area,center:[...region.center],radius:region.radius});
    } else if(row.kind==='demo' && demos.has(row.id)) {
      features.set(row.id,{kind:'point',id:row.id,position:[...demos.get(row.id)]});
    }
  }
  return [...features.values()];
}

export function publicMap(spots,showArea) {
  const features=project([
    ...spots.filter(s=>s.kind!=='wild' && !s.private && s.shared!==false &&
      (!s.visibility || s.visibility==='public')).map(s=>({kind:'demo',id:s.id,visibility:'public'})),
    ...(showArea?demoRegions:[])
  ]);
  return features.map(f=>f.kind==='point'?{...f,name:spots.find(s=>s.id===f.id).name}:f);
}
