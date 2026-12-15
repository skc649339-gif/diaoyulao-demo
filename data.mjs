// The clock and every record belong to one frozen, fictional Hangzhou demo.
export const cutoff = '2026-12-14T18:00:00+08:00';
export const species = [
  ['01','鲫鱼','鲫瓜子'], ['02','鲤鱼','鲤子'], ['03','白条','餐条'],
  ['04','草鱼','草鲩'], ['05','鳊鱼','扁鱼'], ['06','青鱼','乌青'],
  ['07','鲢鱼','白鲢'], ['08','鳙鱼','花鲢'], ['09','翘嘴鲌','翘嘴'],
  ['10','黄颡鱼','黄辣丁'], ['11','乌鳢','黑鱼'], ['12','鳜鱼','桂鱼']
].map(([id,name,alias]) => ({id,name,alias}));

export const spots = [
  {id:'bay', name:'柳湾浅滩', area:'西湖区', type:'河湾', feature:'柳岸 · 浅水',
    post:'柳树下的水面起了小波纹，收竿时晚霞刚好落在水上。', date:'12-13',
    clue:'有钓友提到弯道旁的水草，尚待核实。'},
  {id:'lake', name:'青岚湖畔', area:'余杭区', type:'湖泊', feature:'山影 · 开阔水面',
    post:'山影倒映在湖面，今天换了两次浮漂，最后安静等到了鱼口。', date:'12-10',
    clue:'有人分享了湖面起雾的见闻，未核实。'},
  {id:'reed', name:'芦花溪口', area:'萧山区', type:'溪流', feature:'芦苇 · 缓流',
    post:'风吹芦苇沙沙响。今天只带了手竿，记下这次安静的出钓。', date:'11-26',
    clue:'旧帖里提到过芦苇荡，时效不明。'}
];

// id, spot, angler, observed in Shanghai, species (alias or canonical), reported fish.
// A photo key simulates checked evidence. No photograph, EXIF or real location exists.
export const records = [
  ['b01','bay','A','12-14 15:20','鲫鱼',3],
  ['b02','bay','B','12-13 08:10','餐条',2],
  ['b03','bay','A','12-11 16:30','鲤鱼',1],
  ['b04','bay','B','12-09 13:06','鲫瓜子',2],
  ['b05','bay','A','12-08 00:00','白条',1],
  ['b06','bay','B','12-07 23:59','鲤子',8],
  ['b07','bay','A','11-29 11:46','草鱼',2],
  ['b08','bay','B','11-15 00:00','扁鱼',3],
  ['l01','lake','B','12-10 12:50','青鱼',1],
  ['l02','lake','A','12-08 06:10','鲢鱼',3],
  ['l03','lake','B','12-03 16:40','鳙鱼',2],
  ['l04','lake','A','11-20 14:30','翘嘴',4],
  ['r01','reed','A','11-26 16:48','黄辣丁',1],
  ['r02','reed','B','11-22 10:00','黑鱼',1],
  ['r03','reed','A','11-16 08:20','鳜鱼',2]
].map(([id,spot,angler,time,fish,count]) => ({
  id, spot, angler, observed:'2026-'+time.replace(' ','T')+':00+08:00', fish, count,
  trip:id, photo:id, source:'own', verified:true, authorized:true, public:true, status:'valid'
}));

// Local simulation only. These are fictional exercise sources, not fauna claims.
// A missing review stays unknown even if there are no reports.
export const references = spots.flatMap(spot => species.map(fish => {
  const appeared = spot.id==='lake' && ['06','07'].includes(fish.id);
  const absent = spot.id==='lake' && fish.id==='12';
  return {
    spot:spot.id, species:fish.id,
    names:'A 段合成词表 #'+fish.id+' · 名称与别名未作实地复核',
    finding:appeared?'present':absent?'absent':'unknown',
    source:appeared?'青岚演示档案 · 10 月模拟实拍组 '+fish.id:
      absent?'青岚演示档案 · 虚构封闭水域全量清点 #12':'',
    reviewed:appeared||absent, updated:appeared||absent?'2026-11-14':''
  };
}));

// Additional B-only archive, older than both of A's report windows.
export const archive = Array.from({length:20}, (_,i)=>{
  const id='history'+i;
  const empty=i>=10;
  return {id,spot:'lake',angler:'sim'+(i%5),trip:id,
    observed:'2026-10-'+String(i+1).padStart(2,'0')+'T12:00:00+08:00',
    empty,fish:empty?'':i<7?'青鱼':'鲢鱼',photo:empty?'':id,count:empty?0:1,
    source:'own',verified:true,authorized:true,public:true,status:'valid'};
});
