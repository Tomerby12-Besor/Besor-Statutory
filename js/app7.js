/* ================= drawings for the planner (AutoCAD / Civil 3D) =================
   DXF 2007 (AC1021): UTF-8 so Hebrew layer names and text survive, true colours, hatch transparency.
   Units are metres, coordinates are ITM (EPSG:2039). js/app9.js turns the same drawings into DWG. */
const dxfClean=s=>String(s??'').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e]+/g,' ').replace(/\s+/g,' ').trim();
const dxfLayerName=s=>dxfClean(s).replace(/[<>\/\\":;?*|=`,']/g,'-').slice(0,120)||'0';
/* XDATA strings are limited to 255 bytes */
function dxfX(s){s=dxfClean(s);const e=new TextEncoder();while(e.encode(s).length>250)s=s.slice(0,-1);return s}
function dxfDoc(){
 const layers=new Map(),blocks=new Map(),ents=[];let hn=0x100;const h=()=>(hn++).toString(16).toUpperCase(),n=v=>(+v).toFixed(3);
 const MS='1F',PS='1B';
 const open=r=>{const c=r.map(p=>[+p[0],+p[1]]),a=c[0],b=c.at(-1);if(c.length>1&&a[0]===b[0]&&a[1]===b[1])c.pop();return c};
 const xd=x=>x&&x.length?[1001,'XPLAN',...x.flatMap(s=>[1000,dxfX(s)])]:[];
 /* colour of one entity: ACI number or [r,g,b]; nothing = ByLayer */
 const col=c=>c==null?[]:Array.isArray(c)?[420,(c[0]<<16)|(c[1]<<8)|c[2]]:[62,c];
 const head=(t,l,c,own=MS)=>[0,t,5,h(),330,own,100,'AcDbEntity',8,l,...col(c)];
 const ring0=r=>{const c=open(r);return c.length?[...c,c[0]]:c};
 const loops=rs=>rs.flatMap(c=>[92,signedCW([...c,c[0]])?3:18,72,0,73,1,93,c.length,...c.flatMap(p=>[10,n(p[0]),20,n(p[1])]),97,0]);
 return {
  layer(name,o={}){name=dxfLayerName(name);if(!layers.has(name))layers.set(name,{rgb:o.rgb||null,aci:o.aci||7,off:!!o.off,lt:o.lt||'Continuous',lw:o.lw||25});return name},
  /* closed polygons the Mavat way: the last point repeats the first one, no "close" flag; w = constant width in metres */
  poly(l,rings,x,c,w=0){(rings||[]).forEach(r=>{const p=ring0(r);if(p.length<4)return;ents.push(...head('LWPOLYLINE',l,c),100,'AcDbPolyline',90,p.length,70,0,43,w.toFixed(3));p.forEach(q=>ents.push(10,n(q[0]),20,n(q[1])));ents.push(...xd(x))})},
  hatch(l,rings,x,c){const rs=(rings||[]).map(open).filter(c=>c.length>=3);if(!rs.length)return;
   ents.push(...head('HATCH',l,c),100,'AcDbHatch',10,'0.0',20,'0.0',30,'0.0',210,'0.0',220,'0.0',230,'1.0',2,'SOLID',70,1,71,0,91,rs.length,...loops(rs),75,0,76,1,98,0,...xd(x))},
  /* parallel lines: fams = [[angle, spacing, offset], ...] in metres */
  lines(l,rings,fams,c,lw,name='MAVAT'){const rs=(rings||[]).map(open).filter(c=>c.length>=3);if(!rs.length||!fams.length)return;
   ents.push(...head('HATCH',l,c),...(lw?[370,lw]:[]),100,'AcDbHatch',10,'0.0',20,'0.0',30,'0.0',210,'0.0',220,'0.0',230,'1.0',2,name,70,0,71,0,91,rs.length,...loops(rs),75,0,76,2,52,'0.0',41,'1.0',77,0,78,fams.length,
    ...fams.flatMap(([a,s,o=0])=>{const t=a*Math.PI/180,S=Math.sin(t),C=Math.cos(t),f=v=>v.toFixed(6);return [53,a.toFixed(1),43,f(-o*S),44,f(o*C),45,f(-s*S),46,f(s*C),79,0]}),98,0)},
  text(l,p,ht,s,c){s=dxfClean(s);if(!s)return;ents.push(...head('TEXT',l,c),100,'AcDbText',10,n(p[0]),20,n(p[1]),30,'0.0',40,n(ht),1,s,7,'XPLAN',72,1,11,n(p[0]),21,n(p[1]),31,'0.0',100,'AcDbText',73,2)},
  /* open line / single point, for the framework-plan layers */
  line(l,pts,x,c){if(pts.length<2)return;ents.push(...head('LWPOLYLINE',l,c),100,'AcDbPolyline',90,pts.length,70,0,43,'0.0');pts.forEach(p=>ents.push(10,n(p[0]),20,n(p[1])));ents.push(...xd(x))},
  /* blocks: shapes = polylines around 0,0; tags = [{tag,y,ht,hide}] become attributes */
  block(name,shapes,tags=[]){if(!blocks.has(name))blocks.set(name,{shapes,tags,rec:h(),b:h(),e:h()});return name},
  insert(l,name,p,sc,vals={},rot=0,c){const B=blocks.get(name),T=B.tags;ents.push(...head('INSERT',l,c),100,'AcDbBlockReference',...(T.length?[66,1]:[]),2,name,10,n(p[0]),20,n(p[1]),30,'0.0',41,n(sc),42,n(sc),43,n(sc),50,(+rot||0).toFixed(2));
   if(!T.length)return;
   T.forEach(t=>ents.push(...head('ATTRIB',l,c),100,'AcDbText',10,n(p[0]),20,n(p[1]+t.y*sc),30,'0.0',40,n(t.ht*sc),1,dxfClean(vals[t.tag]),7,'XPLAN',72,1,11,n(p[0]),21,n(p[1]+t.y*sc),31,'0.0',100,'AcDbAttribute',280,0,2,t.tag,70,t.hide?1:0,74,2));
   ents.push(...head('SEQEND',l))},
  get size(){return ents.length},get off(){return [...layers].filter(([,o])=>o.off).map(([k])=>k)},
  toString(bb,allOn,mm=2.5){
   const cx=(bb[0]+bb[2])/2,cy=(bb[1]+bb[3])/2,ht=Math.max(bb[3]-bb[1],(bb[2]-bb[0])/1.6,10)*1.15;
   const table=(name,hd,recs)=>[0,'TABLE',2,name,5,hd,330,0,100,'AcDbSymbolTable',70,recs.length,...(name==='DIMSTYLE'?[100,'AcDbDimStyleTable']:[]),...recs.flat(),0,'ENDTAB'];
   const rec=(type,hd,own,sub,...rest)=>[0,type,type==='DIMSTYLE'?105:5,hd,330,own,100,'AcDbSymbolTableRecord',100,sub,...rest];
   const lt=(hd,name,desc,pat)=>rec('LTYPE',hd,'5','AcDbLinetypeTableRecord',2,name,70,0,3,desc,72,65,73,pat.length,40,pat.reduce((s,v)=>s+Math.abs(v),0).toFixed(3),...pat.flatMap(v=>[49,v.toFixed(3),74,0]));
   const lay=(hd,name,o)=>rec('LAYER',hd,'2','AcDbLayerTableRecord',2,name,70,0,62,o.off&&!allOn?-o.aci:o.aci,...(!o.rgb?[]:[420,(o.rgb[0]<<16)|(o.rgb[1]<<8)|o.rgb[2]]),6,o.lt,370,o.lw,390,'F');
   const layRecs=[lay('10','0',{aci:7,lt:'Continuous',lw:-3})];layers.forEach((o,k)=>layRecs.push(lay(h(),k,o)));
   const blk=(own,b,e,name,paper,flag=0,body=[])=>[0,'BLOCK',5,b,330,own,100,'AcDbEntity',...(paper?[67,1]:[]),8,'0',100,'AcDbBlockBegin',2,name,70,flag,10,'0.0',20,'0.0',30,'0.0',3,name,1,'',...body,0,'ENDBLK',5,e,330,own,100,'AcDbEntity',...(paper?[67,1]:[]),8,'0',100,'AcDbBlockEnd'];
   const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1021',9,'$DWGCODEPAGE',3,'ANSI_1255',9,'$INSBASE',10,'0.0',20,'0.0',30,'0.0',9,'$EXTMIN',10,n(bb[0]),20,n(bb[1]),30,'0.0',9,'$EXTMAX',10,n(bb[2]),20,n(bb[3]),30,'0.0',
     9,'$LTSCALE',40,'1.0',9,'$INSUNITS',70,6,9,'$MEASUREMENT',70,1,9,'$LUNITS',70,2,9,'$HANDSEED',5,'@SEED@',0,'ENDSEC',
    0,'SECTION',2,'CLASSES',0,'ENDSEC',0,'SECTION',2,'TABLES',
    ...table('VPORT','8',[rec('VPORT','29','8','AcDbViewportTableRecord',2,'*Active',70,0,10,'0.0',20,'0.0',11,'1.0',21,'1.0',12,n(cx),22,n(cy),13,'0.0',23,'0.0',14,'10.0',24,'10.0',15,'10.0',25,'10.0',16,'0.0',26,'0.0',36,'1.0',17,'0.0',27,'0.0',37,'0.0',40,n(ht),41,'1.6',42,'50.0',43,'0.0',44,'0.0',50,'0.0',51,'0.0',71,0,72,1000,73,1,74,3,75,0,76,0,77,0,78,0)]),
    ...table('LTYPE','5',[lt('14','ByBlock','',[]),lt('15','ByLayer','',[]),lt('16','Continuous','Solid line',[]),...Object.entries(MAVAT_LT).map(([k,v])=>lt(h(),k,'Mavat',v.map(q=>q*mm)))]),
    ...table('LAYER','2',layRecs),
    ...table('STYLE','3',[rec('STYLE','11','3','AcDbTextStyleTableRecord',2,'Standard',70,0,40,'0.0',41,'1.0',50,'0.0',71,0,42,'2.5',3,'arial.ttf',4,''),rec('STYLE','12','3','AcDbTextStyleTableRecord',2,'XPLAN',70,0,40,'0.0',41,'1.0',50,'0.0',71,0,42,'2.5',3,'arial.ttf',4,'')]),
    ...table('VIEW','6',[]),...table('UCS','7',[]),
    ...table('APPID','9',[rec('APPID','18','9','AcDbRegAppTableRecord',2,'ACAD',70,0),rec('APPID','19','9','AcDbRegAppTableRecord',2,'XPLAN',70,0)]),
    ...table('DIMSTYLE','A',[rec('DIMSTYLE','27','A','AcDbDimStyleTableRecord',2,'Standard',70,0)]),
    ...table('BLOCK_RECORD','1',[rec('BLOCK_RECORD',MS,'1','AcDbBlockTableRecord',2,'*Model_Space',340,'22'),rec('BLOCK_RECORD',PS,'1','AcDbBlockTableRecord',2,'*Paper_Space',340,'1E'),...[...blocks].map(([k,B])=>rec('BLOCK_RECORD',B.rec,'1','AcDbBlockTableRecord',2,k,340,'0'))]),
    0,'ENDSEC',0,'SECTION',2,'BLOCKS',...blk(MS,'20','21','*Model_Space'),...blk(PS,'1C','1D','*Paper_Space',true),...[...blocks].flatMap(([k,B])=>blk(B.rec,B.b,B.e,k,false,B.tags.length?2:0,[
     ...B.shapes.flatMap(q=>[...head('LWPOLYLINE','0',null,B.rec),100,'AcDbPolyline',90,q.length,70,0,43,'0.0',...q.flatMap(p=>[10,n(p[0]),20,n(p[1])])]),
     ...B.tags.flatMap(t=>[...head('ATTDEF','0',null,B.rec),100,'AcDbText',10,'0.0',20,n(t.y),30,'0.0',40,n(t.ht),1,'',7,'XPLAN',72,1,11,'0.0',21,n(t.y),31,'0.0',100,'AcDbAttributeDefinition',280,0,3,t.tag,2,t.tag,70,t.hide?1:0,74,2])])),0,'ENDSEC',0,'SECTION',2,'ENTITIES'];
   const plot=['100','AcDbPlotSettings',1,'',2,'none_device',4,'',6,'',40,'0.0',41,'0.0',42,'0.0',43,'0.0',44,'0.0',45,'0.0',46,'0.0',47,'0.0',48,'0.0',49,'0.0',140,'0.0',141,'0.0',142,'1.0',143,'1.0',70,1024,72,1,73,0,74,5,7,'',75,16,147,'1.0',148,'0.0',149,'0.0'];
   const layout=(hd,name,tab,br)=>[0,'LAYOUT',5,hd,330,'1A',...plot,100,'AcDbLayout',1,name,70,1,71,tab,10,'0.0',20,'0.0',11,'420.0',21,'297.0',12,'0.0',22,'0.0',32,'0.0',14,'0.0',24,'0.0',34,'0.0',15,'0.0',25,'0.0',35,'0.0',146,'0.0',13,'0.0',23,'0.0',33,'0.0',16,'1.0',26,'0.0',36,'0.0',17,'0.0',27,'1.0',37,'0.0',76,0,330,br];
   const dict=(hd,own,...kv)=>[0,'DICTIONARY',5,hd,330,own,100,'AcDbDictionary',281,1,...kv.flatMap(([k,v])=>[3,k,350,v])];
   const tail=[0,'ENDSEC',0,'SECTION',2,'OBJECTS',...dict('C','0',['ACAD_GROUP','D'],['ACAD_LAYOUT','1A'],['ACAD_PLOTSTYLENAME','E']),...dict('D','C'),...dict('1A','C',['Model','22'],['Layout1','1E']),
    0,'ACDBDICTIONARYWDFLT',5,'E',330,'C',100,'AcDbDictionary',281,1,3,'Normal',350,'F',100,'AcDbDictionaryWithDefault',340,'F',0,'ACDBPLACEHOLDER',5,'F',330,'E',
    ...layout('22','Model',0,MS),...layout('1E','Layout1',1,PS),0,'ENDSEC',0,'EOF'];
   out[out.indexOf('@SEED@')]=h();
   const parts=[];for(const a of [out,ents,tail])for(let i=0;i<a.length;i+=2)parts.push(a[i]+'\r\n'+a[i+1]+'\r\n');
   return parts.join('')}}}
/* a point well inside the polygon: middle of the widest interior span over a few horizontal cuts, central cuts preferred */
function insidePt(g){let best=null;(g.type==='Polygon'?[g.coordinates]:g.coordinates).forEach(p=>{
 let lo=Infinity,hi=-Infinity;p[0].forEach(c=>{lo=Math.min(lo,c[1]);hi=Math.max(hi,c[1])});
 for(const k of [5,4,6,3,7,2,8,1,9]){const y=lo+(hi-lo)*(k/10+.00137),xs=[];
  p.forEach(r=>{for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}});
  xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){const w=Math.min(xs[i+1]-xs[i],(hi-lo)*3);if(!best||w>best.w*1.15)best={w,p:[(xs[i]+xs[i+1])/2,y]}}}});
 return best}
/* ---------- whole detailed plans ----------
   Every plan is taken in full, not only the part near my boundary, and the blue line comes at the source's own accuracy:
   the outline kept for the map (app2) is generalised by up to 2 m and must never reach a drawing. */
const LATIN={א:'a',ב:'b',ג:'g',ד:'d',ה:'h',ו:'v',ז:'z',ח:'ch',ט:'t',י:'y',כ:'k',ך:'k',ל:'l',מ:'m',ם:'m',נ:'n',ן:'n',ס:'s',ע:'e',פ:'p',ף:'p',צ:'tz',ץ:'tz',ק:'q',ר:'r',ש:'sh',ת:'t'};
/* Mavat file names: Latin letters and digits, no spaces */
const latinNum=s=>String(s).replace(/[א-ת]/g,c=>LATIN[c]||'').replace(/[^\w]+/g,'-').replace(/^-+|-+$/g,'')||'plan';
async function pool(jobs,k=3){let i=0;const out=[];await Promise.all(Array.from({length:Math.min(k,jobs.length)},async()=>{while(i<jobs.length){const j=i++;out[j]=await jobs[j]()}}));return out}
/* XPLAN often answers a heavy query with an error and then succeeds: a missing batch would leave a plan incomplete, so try again */
async function agsTry(layer,p){for(let k=0;;k++){try{return await ags(layer,p)}catch(e){if(k>1)throw e;await sleep(2500*(k+1))}}}
async function agsAll(layer,where,fields,tick){
 const ids=(await agsTry(layer,{where,returnIdsOnly:true})).objectIds||[],B=useJsonp?40:layer===0||layer===2?1000:500,parts=[];for(let i=0;i<ids.length;i+=B)parts.push(ids.slice(i,i+B));let done=0;
 return (await pool(parts.map(p=>async()=>{const f=(await agsTry(layer,{objectIds:p.join(','),outFields:fields,returnGeometry:true,outSR:2039,geometryPrecision:3})).features||[];
  if(f.length!==p.length)throw new Error(`התקבלו ${f.length} מתוך ${p.length} ישויות`);done+=p.length;if(tick)tick(done,ids.length);return f}))).flat()}
/* how well a blue line sits on its land-use cells: area difference (m2) and the farthest blue-line corner from any cell edge (m) */
function fitOf(blue,cells){const net=rs=>Math.abs(rs.reduce((s,r)=>s+sgnA(r),0)),A=net(blue),C=cells.reduce((s,c)=>s+net(c.rings),0),G=20,M=new Map(),k=(a,b)=>a+'_'+b;
 cells.forEach(c=>c.rings.forEach(r=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/G)),seen=new Set();
  for(let t=0;t<=n;t++){const q=k(Math.floor((a[0]+(b[0]-a[0])*t/n)/G),Math.floor((a[1]+(b[1]-a[1])*t/n)/G));if(!seen.has(q)){seen.add(q);(M.get(q)||M.set(q,[]).get(q)).push([a,b])}}}}));
 const ds=[];blue.forEach(r=>r.forEach(p=>{let d=G;const X=Math.floor(p[0]/G),Y=Math.floor(p[1]/G);
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)(M.get(k(X+i,Y+j))||[]).forEach(([a,b])=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)):0;d=Math.min(d,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy))});ds.push(d)}));
 return {blue:A,cells:C,diff:C-A,far:ds.length?ds.reduce((m,v)=>Math.max(m,v),0):null,gap:ds.reduce((m,v)=>v<=FIT_TOL?Math.max(m,v):m,0),off:ds.filter(d=>d>.02).length,n:ds.length}}
const sgnA=r=>{let s=0;for(let i=0;i+1<r.length;i++)s+=(r[i][0]-r[0][0])*(r[i+1][1]-r[0][1])-(r[i+1][0]-r[0][0])*(r[i][1]-r[0][1]);return s/2};
/* XPLAN's cells and blue line can differ by a few centimetres. The blue line is the plan's legal limit, so cell corners within TOL of it (the plan's own gap, never above FIT_TOL)
   are moved onto it, and its own corners are added to the cell edges that run along it. Returns the largest move (m). */
const FIT_TOL=.25;
/* moving corners can pinch a sliver off a cell: cut loops under 1 m2 that close on a corner already passed */
function noLoops(r){const o=[],at=new Map();for(const p of r){const q=p[0]+'_'+p[1],i=at.get(q);if(i!=null&&Math.abs(sgnA([...o.slice(i),p]))<1){while(o.length>i+1){const d=o.pop();at.delete(d[0]+'_'+d[1])}continue}at.set(q,o.length);o.push(p)}return o}
function alignCells(blue,cells,TOL){const G=5,V=new Map(),E=new Map(),k=(a,b)=>a+'_'+b,put=(M,q,v)=>(M.get(q)||M.set(q,[]).get(q)).push(v),near=(M,x,y)=>{const o=[];const X=Math.floor(x/G),Y=Math.floor(y/G);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const a=M.get(k(X+i,Y+j));if(a)o.push(...a)}return o};
 const on=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)):0,q=[a[0]+t*dx,a[1]+t*dy];return {q,t,d:Math.hypot(p[0]-q[0],p[1]-q[1])}},cellsOf=(a,b,f)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/G));const seen=new Set();for(let t=0;t<=n;t++){const q=k(Math.floor((a[0]+(b[0]-a[0])*t/n)/G),Math.floor((a[1]+(b[1]-a[1])*t/n)/G));if(!seen.has(q)){seen.add(q);f(q)}}};
 blue.forEach(r=>{for(let i=0;i+1<r.length;i++){put(V,k(Math.floor(r[i][0]/G),Math.floor(r[i][1]/G)),r[i]);cellsOf(r[i],r[i+1],q=>put(E,q,[r[i],r[i+1]]))}});
 let max=0;const snap=p=>{let b=null,d=TOL;near(V,p[0],p[1]).forEach(v=>{const e=Math.hypot(v[0]-p[0],v[1]-p[1]);if(e<d){d=e;b=v}});if(!b)near(E,p[0],p[1]).forEach(([a,c])=>{const o=on(p,a,c);if(o.d<d){d=o.d;b=o.q}});if(!b||d<.0005)return b&&d===0?b:p;max=Math.max(max,d);return [+b[0].toFixed(3),+b[1].toFixed(3)]};
 cells.forEach(c=>{c.rings=c.rings.map(r=>{const s=r.slice(0,-1).map(snap),o=[];if(s.length<3)return r;s.push(s[0]);
   for(let i=0;i+1<s.length;i++){const a=s[i],b=s[i+1];if(a[0]===b[0]&&a[1]===b[1])continue;o.push(a);const add=new Map(),seen=new Set();
    cellsOf(a,b,q=>{const [X,Y]=q.split('_').map(Number);for(let x=X-1;x<X+2;x++)for(let y=Y-1;y<Y+2;y++){const z=k(x,y);if(seen.has(z))continue;seen.add(z);(V.get(z)||[]).forEach(v=>{if((v[0]===a[0]&&v[1]===a[1])||(v[0]===b[0]&&v[1]===b[1]))return;const e=on(v,a,b);if(e.t>0&&e.t<1&&e.d<2*TOL)add.set(k(v[0],v[1]),[e.t,v,e.d])})}});
    [...add.values()].sort((x,y)=>x[0]-y[0]).forEach(([,v,d])=>{max=Math.max(max,d);o.push(v)})}
   const c=noLoops(o);if(c.length<3)return r;c.push(c[0]);return c})});
 return max}
let cadC=null;
/* everything both packages need; `miss` collects what could not be fetched */
async function gatherCad(){
 if(cadC&&cadC.src===plans&&cadC.bnd===bndRingsITM)return cadC.m;
 const miss=[],det=plans.filter(isDetailed),xp=det.filter(x=>x.src==='xplan'),items=new Map();
 det.forEach(x=>{const k=x.pl_number,o=items.get(k);if(o){o.xs.push(x);return}
  items.set(k,{x,xs:[x],num:k,blue:x.src==='rami'?x.ringsITM:[],pts:[],lines:[],polys:[],
   cells:x.src!=='rami'?[]:x.cells.map(c=>({rings:c.rings,code:c.mv||null,use:c.use,num:c.num??'',legal:null,status:x.stage}))})});
 let whole=true;
 if(xp.length){const where=`pl_number in (${[...new Set(xp.map(x=>x.pl_number))].map(n=>`'${n.replace(/'/g,"''")}'`).join(',')})`,of=f=>items.get(f.attributes.pl_number);
  setStatus('שולף קווים כחולים בדיוק מלא…');prog(4);
  /* by plan number: XPLAN renumbers its objectids when it is refreshed, so ids from the search may point to other plans */
  const blue=await agsAll(1,where,'pl_number');
  blue.forEach(f=>{const o=of(f);if(o&&f.geometry&&f.geometry.rings)o.blue=o.blue.concat(f.geometry.rings)});
  setStatus('שולף את כל תאי השטח של התכניות…');prog(8);
  (await agsAll(4,where,'pl_number,mavat_code,mavat_name,num,legal_area,station_desc',(a,b)=>{prog(8+32*a/b);setStatus(`שולף תאי שטח ${a} מתוך ${b}…`)})).forEach(f=>{const o=of(f),a=f.attributes,r=f.geometry&&f.geometry.rings;
   if(o&&r&&r.length)o.cells.push({rings:r,code:a.mavat_code,use:a.mavat_name||'',num:a.num??'',legal:a.legal_area,status:a.station_desc||''})});
  const E=[[3,'polys','תחומים'],[2,'lines','קווים'],[0,'pts','סמלים']];let done=0;
  for(const [l,k,nm] of E){try{(await agsAll(l,where,'pl_number,mavat_code,mavat_name'+(l?'':',rotation'),(a,b)=>{prog(40+10*(done+a/b));setStatus(`שולף ${nm} ${a} מתוך ${b}…`)})).forEach(f=>{const o=of(f),a=f.attributes,g=f.geometry;if(!o||!g)return;
     o[k].push({code:a.mavat_code,name:a.mavat_name||'',rot:a.rotation||0,g:g.rings||g.paths||[g.x,g.y]})})}catch(e){console.warn(e);whole=false;miss.push(`שכבת ה${nm} של התכניות לא נשלפה (${e.message})`)}done++}}
 let parcels=[],gush=[];setStatus('שולף גושים וחלקות…');prog(71);
 try{parcels=await fetchParcelsITM(lastP.geometry,lastP.distance?{distance:lastP.distance,units:lastP.units}:{});if(!parcels.length)miss.push('לא נמצאו חלקות')}catch(e){console.warn(e);whole=false;miss.push('חלקות לא נשלפו')}
 try{gush=await fetchGushITM(lastP.geometry)}catch(e){console.warn(e);whole=false;miss.push('גושים לא נשלפו')}
 const colors=[...items.values()].some(o=>o.cells.some(c=>c.code!=null&&!MAVAT_LU[c.code]))?await luColors():{};
 const rank='ok proc rej',list=[...items.values()].sort((a,b)=>rank.indexOf(a.x.cat)-rank.indexOf(b.x.cat)||(b.x.dateSort||0)-(a.x.dateSort||0)),used=new Set(),out=[];
 for(const o of list){if(!o.blue.length&&!o.cells.length){miss.push(`${o.num}: אין גבול ואין ייעודי קרקע במקור`);continue}
  let f=latinNum(o.num);while(used.has(f))f+='-2';used.add(f);o.file=f;o.dir=fileT(o.num)+(o.x.cat==='ok'?'':o.x.cat==='proc'?' (בהליך)':' (נדחתה או אחר)');
  if(!o.cells.length)miss.push(`${o.num}: אין ייעודי קרקע במקור, יש קו כחול בלבד`);
  const un=o.cells.filter(c=>c.code==null).length;if(un)miss.push(`${o.num}: ל-${un} תאי שטח אין במקור ייעוד שניתן לזהות לפי מבא"ת, והם באפור`);
  o.cells.forEach(c=>{const m=c.code!=null&&mavatLU(c.code);c.fill=m||(colors[String(c.code)]?{p:'s',c:[colors[String(c.code)]],f:null}:{p:'s',c:[[205,205,205]],f:null})});
  if(!o.blue.length&&o.cells.length<=400){/* no outline at the source: take it from the cells */
   try{const u=unionAll(o.cells.map(c=>Fe(esriToGeo({rings:c.rings},q=>q))));if(u){o.blue=ringsForShp(u.geometry);o.made=true}}catch(e){console.warn(e)}}
  if(!o.blue.length||o.made)miss.push(`${o.num}: ב-XPLAN אין קו כחול לתכנית`+(o.made?', והוא נבנה מהיקף תאי השטח שלה':''));
  /* a plan that mostly refers to other plans' land uses is kept apart: it would only cover the drawing */
  {let all=0,w=0;o.cells.forEach(c=>{const a=Math.abs(c.rings.reduce((s,r)=>s+sgnA(r),0));all+=a;if(WIDE_CODES.has(+c.code))w+=a});o.wide=all>0&&w/all>=.8;o.wideShare=all?w/all:0}
  o.fit=o.cells.length&&o.blue.length?fitOf(o.blue,o.cells):null;
  if(o.fit&&!o.made){const tol=Math.min(FIT_TOL,o.fit.gap+.01);o.moved=0;for(let k=0;k<4&&o.fit.gap>.005;k++){o.moved=Math.max(o.moved,alignCells(o.blue,o.cells,tol));o.fit=fitOf(o.blue,o.cells)}}out.push(o)}
 const m={items:out,rings:bndRingsITM,parcels,gush,scale:+$('dxSc').value,miss};if(whole)cadC={src:plans,bnd:bndRingsITM,m};return m}
const bbOf=list=>{const b=[Infinity,Infinity,-Infinity,-Infinity];list.forEach(rs=>rs.forEach(r=>r.forEach(([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y})));return b};
const bbItem=o=>bbOf([o.blue,...o.cells.map(c=>c.rings)]);

/* ---------- drawing ---------- */
/* Mavat fill in metres: solid ground, bands of close parallel lines for the striped uses, thin lines for the others */
function fillCell(d,l,c,mm,own){const {p,c:cs,f}=c.fill,x=[`ייעוד: ${c.use}`,`קוד: ${c.code??''}`,`תא שטח: ${c.num}`];if(+c.code===999||(own&&+c.code===995))return;
 const W=3.2*mm;
 /* restrictions over other plans' land uses: in the joint drawing only coloured bands, so what lies underneath stays visible */
 if(own&&+c.code===996){d.lines(l,c.rings,[[45,2*W,0],[45,2*W,.3*mm],[45,2*W,.6*mm]],cs[0],30,'MAVAT_LINES');return}
 d.hatch(l,c.rings,x,own?cs[0]:null);
 if(p==='t'){const P=W*cs.length,N=8;cs.slice(1).forEach((q,i)=>d.lines(l,c.rings,Array.from({length:N},(_,k)=>[45,P,W*(i+1)+W*(k+.5)/N]),q,40,'MAVAT_STRIPES'))}
 else if(p==='l')d.lines(l,c.rings,[[45,4*mm,0],[45,4*mm,.25*mm]],cs[1],30,'MAVAT_LINES');
 else if(p==='c')d.lines(l,c.rings,[[45,5*mm,0],[45,5*mm,.25*mm],[135,5*mm,0],[135,5*mm,.25*mm]],cs[1],30,'MAVAT_CROSS');
 if(f){const w=1.1*mm;c.rings.forEach(r=>{const q=insetRing(r,w/2);if(q)d.poly(l,[q],null,f,w)})}}
/* a ring moved by w into the cell; null when the cell is too small for a frame */
function insetRing(r,w){const c=dp(r,w/8),A=sgnA(r);if(c.length<4||Math.abs(A)<w*w*60)return null;const n=c.length-1,s=signedCW(r)?1:-1,o=[];
 for(let i=0;i<n;i++){const a=c[(i-1+n)%n],b=c[i],e=c[i+1],u=[b[0]-a[0],b[1]-a[1]],v=[e[0]-b[0],e[1]-b[1]],lu=Math.hypot(...u)||1,lv=Math.hypot(...v)||1,n1=[u[1]/lu*s,-u[0]/lu*s],n2=[v[1]/lv*s,-v[0]/lv*s],k=1+n1[0]*n2[0]+n1[1]*n2[1],z=w/Math.max(k,.5);o.push([b[0]+(n1[0]+n2[0])*z,b[1]+(n1[1]+n2[1])*z])}
 o.push(o[0]);return Math.sign(sgnA(o))===Math.sign(A)?o:null}
const entDef=(e,pt)=>{const v=(pt?MAVAT_PT:MAVAT_ENT)[e.code],t=v&&v.split('|');return !t?null:pt?{layer:t[0],block:t[1],aci:+t[2]}:{layer:t[0],aci:+t[1],lw:+t[2],lt:t[3]&&t[3][0]!=='#'?'mv_'+t[3]:null,ras:t[3]&&t[3][0]==='#'?t[3].slice(1).split(';').map(q=>q.split(',').map(Number)):null}};
/* dimension blocks (23505) come from XPLAN without their number, so in a drawing they are only clutter; the Shapefiles keep them */
const drawnPts=o=>o.pts.filter(e=>+e.code!==23505&&e.code!=null);
/* codes with no Mavat layer keep their XPLAN code and name */
const entLayer=(e,D)=>D?D.layer:`xplan_${e.code}_${e.name}`;
const N12=Array.from({length:13},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
const SHAPES={tree:[N12,[[-.5,0],[.5,0]],[[0,-.5],[0,.5]]],pub:[[[-1,-1],[1,-1],[1,.4],[0,1.2],[-1,.4],[-1,-1]]],oth:[[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]],[[-1,-1],[1,1]],[[-1,1],[1,-1]]]};
/* the same ring can close one cell and open the hole of its neighbour: draw it once */
const ringKey=r=>{let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;r.forEach(p=>{x=Math.min(x,p[0]);y=Math.min(y,p[1]);X=Math.max(X,p[0]);Y=Math.max(Y,p[1])});return [x,y,X,Y,Math.abs(sgnA(r))].map(v=>v.toFixed(1)).join()};
/* parts: gvul / plan / entity follow the Mavat files; fill, names, view add what helps the eye. pre = one set of layers per plan, for the joint drawing */
function drawPlan(d,o,mm,parts,pre){
 const has=k=>parts.includes(k),off=!!pre&&o.x.cat!=='ok',L=(mv,he,a)=>pre?d.layer(`${o.num} ${he}`,{aci:7,lw:a.lw,off:a.keep?false:off}):d.layer(mv,a),C=a=>pre?a:null,info=[`תכנית: ${o.num}`,`שם: ${o.x.pl_name}`,`מצב: ${o.x.stage||CATN[o.x.cat]}`];
 if(has('fill'))[...o.cells].sort((a,b)=>Math.abs(sgnA(b.rings[0]))-Math.abs(sgnA(a.rings[0]))).forEach(c=>fillCell(d,pre?L('','ייעודי קרקע',{}):d.layer(`ייעוד_${c.code??'ישן'}_${c.use}`,{rgb:c.fill.c[0]}),c,mm,!!pre));
 if(has('entity')){
  o.polys.forEach(e=>{const D=entDef(e),l=L(entLayer(e,D),'הוראות נוספות',{aci:D?D.aci:8,lw:D?D.lw:25,lt:D&&D.lt}),x=[...info.slice(0,1),`הוראה: ${e.name}`];
   if(D&&D.ras&&has('view'))d.lines(l,e.g,D.ras.map(([a,s])=>[a,s*mm]),C(D.aci),18);d.poly(l,e.g,x,C(D?D.aci:8))});
  o.lines.forEach(e=>{const D=entDef(e),l=L(entLayer(e,D),'הוראות נוספות',{aci:D?D.aci:8,lw:D?D.lw:25,lt:D&&D.lt});e.g.forEach(p=>d.line(l,p,[info[0],`הוראה: ${e.name}`],C(D?D.aci:8)))});
  drawnPts(o).forEach(e=>{const D=entDef(e,true),b=D?D.block:'xplan_'+e.code;d.block(b,SHAPES[/^(takira|thaataka|tshimur)$/.test(b)?'tree':b==='spublic'?'pub':'oth']);
   d.insert(L(D?D.layer:`xplan_${e.code}_${e.name}`,'הוראות נוספות',{aci:7}),b,e.g,1.4*mm,{},0,D?D.aci:8)})}
 if(has('plan')){const seen=new Set(),l=L('pcell','תאי שטח',{aci:160,lw:18}),t=L('scellno','מספרי תאים',{aci:7});
  o.cells.forEach(c=>c.rings.forEach((r,i)=>{const k=ringKey(r);if(seen.has(k))return;seen.add(k);d.poly(l,[r],i?null:[info[0],`ייעוד: ${c.use}`,`תא שטח: ${c.num}`],C(160))}));
  d.block('cellno',[],[{tag:'CELLNO',y:.75,ht:1},{tag:'CODE',y:-.75,ht:.75},{tag:'AREA',y:-2,ht:.75,hide:true}]);
  o.cells.forEach(c=>{const g=esriToGeo({rings:c.rings},q=>q),q=g&&insidePt(g);if(!q)return;const s=String(c.num||'0'),ht=Math.max(.15*mm,Math.min(2*mm,q.w/(Math.max(s.length,String(c.code??'').length)+1)));
   d.insert(t,'cellno',q.p,ht,{CELLNO:s,CODE:c.code??'',AREA:Math.abs(c.rings.reduce((z,r)=>z+sgnA(r),0)).toFixed(1)});
   if(has('names')&&!(pre&&/^99[59]$/.test(c.code))){const h=1.8*mm;if(q.w>dxfClean(c.use).length*h*.62)d.text(L('שמות ייעודים','שמות ייעודים',{aci:7}),[q.p[0],q.p[1]-ht*1.5-h],h,c.use)}})}
 if(has('gvul')&&o.blue.length){if(!pre)d.poly(d.layer('pgvul1',{aci:253,lw:25}),o.blue,info);
  if(has('view'))d.poly(L('pgvul2','קו כחול',{aci:152,lw:100,keep:true}),o.blue,info,C(o.x.cat==='ok'?152:o.x.cat==='proc'?30:8))}
 return info}
const drawMine=(d,m)=>d.poly(d.layer('גבול התכנית שלי',{rgb:[208,2,27],aci:1,lw:140}),m.rings,[bndName]);
const mmOf=m=>m.scale/1000;
function buildPlan(m,o,parts,mine){const d=dxfDoc();drawPlan(d,o,mmOf(m),parts);if(mine)drawMine(d,m);return {d,bb:bbItem(o),mm:mmOf(m)}}
/* the joint drawing: older plans below, newer approved plans on top; plans that are not approved start switched off except their blue line */
function buildAll(m,{lu=true,par=false}={}){const d=dxfDoc(),mm=mmOf(m),L=mainOf(m).reverse();
 for(const p of lu?[['fill'],['entity','view'],['plan','names']]:[])L.forEach(o=>drawPlan(d,o,mm,p,true));
 L.forEach(o=>drawPlan(d,o,mm,['gvul','view'],true));
 const names=[];L.forEach(o=>{const g=o.blue.length&&esriToGeo({rings:o.blue},c=>c),q=g&&insidePt(g);if(!q)return;const ht=6*mm;let [x,y]=q.p;const w=o.num.length*ht*.65;for(let k=0;k<60&&names.some(b=>Math.abs(b.x-x)<(b.w+w)/2&&Math.abs(b.y-y)<ht*1.4);k++)y-=ht*1.5;names.push({x,y,w});
  d.text(d.layer('מספרי תכניות',{aci:7}),[x,y],ht,o.num,o.x.cat==='ok'?152:o.x.cat==='proc'?30:8)});
 if(par)drawParcels(d,m,mm);drawMine(d,m);
 return {d,bb:bbOf([m.rings,...L.map(o=>o.blue)]),mm}}
/* blocks and parcels on the Mavat parcel-file layers */
function drawParcels(d,m,mm){const t=[{tag:'NUM',y:0,ht:1}];d.block('1601',[],t);d.block('1603',[],t);
 m.parcels.forEach(f=>{const a=f.properties;d.poly(d.layer('1602',{aci:34,lw:13}),ringsForShp(f.geometry),[`גוש: ${a.GUSH_NUM}`,`חלקה: ${a.PARCEL}`,`שטח רשום (מ"ר): ${a.LEGAL_AREA??''}`])});
 m.gush.forEach(f=>d.poly(d.layer('1601',{aci:1,lw:50}),ringsForShp(f.geometry),[`גוש: ${f.properties.GUSH_NUM}`]));
 m.parcels.forEach(f=>{const q=insidePt(f.geometry);if(q)d.insert(d.layer('1603',{aci:34}),'1603',q.p,Math.min(2*mm,q.w/3),{NUM:f.properties.PARCEL})});
 m.gush.forEach(f=>{const q=insidePt(f.geometry);if(q)d.insert(d.layer('1601',{aci:1}),'1601',q.p,4*mm,{NUM:f.properties.GUSH_NUM})})}
function buildParcels(m){const d=dxfDoc(),mm=mmOf(m);drawParcels(d,m,mm);drawMine(d,m);return {d,bb:bbOf([m.rings]),mm}}
function buildMine(m){const d=dxfDoc();d.poly(d.layer('pgvul1',{aci:253,lw:25}),m.rings,[bndName]);return {d,bb:bbOf([m.rings]),mm:mmOf(m)}}
const mainOf=m=>m.items.filter(o=>!o.wide),wideOf=m=>m.items.filter(o=>o.wide);
const WIDE_DIR='תכניות רוחביות',ONE_DIR='כל תכנית בנפרד',dirOf=o=>o.wide?WIDE_DIR:ONE_DIR;
const cnt=(m,k)=>mainOf(m).reduce((s,o)=>s+o[k].length,0);
/* one line per plan: what it holds, and whether its blue line sits on its cells */
function fitLine(o){const f=o.fit;if(o.made)return `${o.num}: הקו הכחול נבנה מתאי השטח`;if(!f)return `${o.num}: אין מה להשוות`;const n=v=>Math.round(v).toLocaleString('en-US');
 return `${o.num}: קו כחול ${n(f.blue)} מ"ר, סכום תאי השטח ${n(f.cells)} מ"ר, הפרש ${n(f.diff)} מ"ר. `+(f.off?`${f.off} מתוך ${f.n} פינות של הקו הכחול אינן על קו של תא שטח (עד ${f.far>=20?'20 מ\' ויותר':f.far.toFixed(2)+' מ\''})`:'כל פינות הקו הכחול על קווי תאי השטח')+(o.moved>.01?`. תאי השטח הוצמדו לקו הכחול בהזזה של עד ${Math.ceil(o.moved*100)} ס"מ`:'')}
const FIT_NOTE=['התאמה בין הקו הכחול לייעודי הקרקע. הקו הכחול הוא בדיוק כפי שהוא ב-XPLAN. היכן שתאי השטח סטו ממנו במקור בפחות מ-25 ס"מ, הם הוצמדו אליו:'];
$('dxf').onclick=async()=>{
 const btn=$('dxf');btn.disabled=true;setStatus('אוסף את התכניות המפורטות…');
 try{const m=await gatherCad();m.scale=+$('dxSc').value;
  setStatus('בונה קובץ DXF…');prog(88);await sleep(30);
  const {d,bb,mm}=buildAll(m,{lu:$('dxLu').checked,par:$('dxPar').checked});dl(new Blob([d.toString(bb,false,mm)],{type:'application/dxf'}),`XPLAN - ${safe(bndName)} - ${stamp()}.dxf`);
  setStatus(`קובץ ה-DXF מוכן: ${mainOf(m).length} תכניות מפורטות שלמות, ${cnt(m,'cells')} תאי שטח, ${m.parcels.length} חלקות`+(wideOf(m).length?` · לא כולל ${wideOf(m).length} תכניות רוחביות, שנמצאות בחבילות DWG ו-SHP`:'')+(m.miss.length?' · שימו לב: '+m.miss.join(', '):''));
 }catch(e){console.error(e);setStatus('שגיאה ביצירת קובץ ה-DXF: '+e.message,true)}
 prog(null);btn.disabled=false};
