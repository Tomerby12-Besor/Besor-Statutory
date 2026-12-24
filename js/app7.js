/* ================= DXF export (AutoCAD / Civil 3D) =================
   DXF 2007 (AC1021): UTF-8 so Hebrew layer names and text survive, true colours, hatch transparency.
   Units are metres, coordinates are ITM (EPSG:2039). js/app9.js turns the same drawings into DWG. */
const dxfClean=s=>String(s??'').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e]+/g,' ').replace(/\s+/g,' ').trim();
const dxfLayerName=s=>dxfClean(s).replace(/[<>\/\\":;?*|=`,']/g,'-').slice(0,120)||'0';
/* XDATA strings are limited to 255 bytes */
function dxfX(s){s=dxfClean(s);const e=new TextEncoder();while(e.encode(s).length>250)s=s.slice(0,-1);return s}
function dxfDoc(){
 const layers=new Map(),ents=[];let hn=0x100;const h=()=>(hn++).toString(16).toUpperCase(),n=v=>(+v).toFixed(3);
 const MS='1F',PS='1B';
 const open=r=>{const c=r.map(p=>[+p[0],+p[1]]),a=c[0],b=c.at(-1);if(c.length>1&&a[0]===b[0]&&a[1]===b[1])c.pop();return c};
 const xd=x=>x&&x.length?[1001,'XPLAN',...x.flatMap(s=>[1000,dxfX(s)])]:[];
 const head=(t,l)=>[0,t,5,h(),330,MS,100,'AcDbEntity',8,l];
 return {
  layer(name,o={}){name=dxfLayerName(name);if(!layers.has(name))layers.set(name,{rgb:o.rgb||[0,0,0],aci:o.aci||7,off:!!o.off,lt:o.dash?'XPLAN_DASH':'Continuous',lw:o.lw||25});return name},
  poly(l,rings,x){(rings||[]).forEach(r=>{const c=open(r);if(c.length<2)return;ents.push(...head('LWPOLYLINE',l),100,'AcDbPolyline',90,c.length,70,1,43,'0.0');c.forEach(p=>ents.push(10,n(p[0]),20,n(p[1])));ents.push(...xd(x))})},
  hatch(l,rings,x){const rs=(rings||[]).map(open).filter(c=>c.length>=3);if(!rs.length)return;
   ents.push(...head('HATCH',l),440,0x02000000|140,100,'AcDbHatch',10,'0.0',20,'0.0',30,'0.0',210,'0.0',220,'0.0',230,'1.0',2,'SOLID',70,1,71,0,91,rs.length);
   rs.forEach(c=>{ents.push(92,signedCW([...c,c[0]])?3:18,72,0,73,1,93,c.length);c.forEach(p=>ents.push(10,n(p[0]),20,n(p[1])));ents.push(97,0)});
   ents.push(75,0,76,1,98,0,...xd(x))},
  text(l,p,ht,s){s=dxfClean(s);if(!s)return;ents.push(...head('TEXT',l),100,'AcDbText',10,n(p[0]),20,n(p[1]),30,'0.0',40,n(ht),1,s,7,'XPLAN',72,1,11,n(p[0]),21,n(p[1]),31,'0.0',100,'AcDbText',73,2)},
  /* open line / single point, for the framework-plan layers */
  line(l,pts,x){if(pts.length<2)return;ents.push(...head('LWPOLYLINE',l),100,'AcDbPolyline',90,pts.length,70,0,43,'0.0');pts.forEach(p=>ents.push(10,n(p[0]),20,n(p[1])));ents.push(...xd(x))},
  point(l,p,x){ents.push(...head('POINT',l),100,'AcDbPoint',10,n(p[0]),20,n(p[1]),30,'0.0',...xd(x))},
  get size(){return ents.length},get off(){return [...layers].filter(([,o])=>o.off).map(([k])=>k)},
  toString(bb,allOn){
   const cx=(bb[0]+bb[2])/2,cy=(bb[1]+bb[3])/2,ht=Math.max(bb[3]-bb[1],(bb[2]-bb[0])/1.6,10)*1.15;
   const table=(name,hd,recs)=>[0,'TABLE',2,name,5,hd,330,0,100,'AcDbSymbolTable',70,recs.length,...(name==='DIMSTYLE'?[100,'AcDbDimStyleTable']:[]),...recs.flat(),0,'ENDTAB'];
   const rec=(type,hd,own,sub,...rest)=>[0,type,type==='DIMSTYLE'?105:5,hd,330,own,100,'AcDbSymbolTableRecord',100,sub,...rest];
   const lt=(hd,name,desc,pat)=>rec('LTYPE',hd,'5','AcDbLinetypeTableRecord',2,name,70,0,3,desc,72,65,73,pat.length,40,pat.reduce((s,v)=>s+Math.abs(v),0).toFixed(1),...pat.flatMap(v=>[49,v.toFixed(1),74,0]));
   const lay=(hd,name,o)=>rec('LAYER',hd,'2','AcDbLayerTableRecord',2,name,70,0,62,o.off&&!allOn?-o.aci:o.aci,...(name==='0'?[]:[420,(o.rgb[0]<<16)|(o.rgb[1]<<8)|o.rgb[2]]),6,o.lt,370,o.lw,390,'F');
   const layRecs=[lay('10','0',{aci:7,lt:'Continuous',lw:-3})];layers.forEach((o,k)=>layRecs.push(lay(h(),k,o)));
   const blk=(own,b,e,name,paper)=>[0,'BLOCK',5,b,330,own,100,'AcDbEntity',...(paper?[67,1]:[]),8,'0',100,'AcDbBlockBegin',2,name,70,0,10,'0.0',20,'0.0',30,'0.0',3,name,1,'',0,'ENDBLK',5,e,330,own,100,'AcDbEntity',...(paper?[67,1]:[]),8,'0',100,'AcDbBlockEnd'];
   const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1021',9,'$DWGCODEPAGE',3,'ANSI_1255',9,'$INSBASE',10,'0.0',20,'0.0',30,'0.0',9,'$EXTMIN',10,n(bb[0]),20,n(bb[1]),30,'0.0',9,'$EXTMAX',10,n(bb[2]),20,n(bb[3]),30,'0.0',
     9,'$LTSCALE',40,'1.0',9,'$INSUNITS',70,6,9,'$MEASUREMENT',70,1,9,'$LUNITS',70,2,9,'$HANDSEED',5,'@SEED@',0,'ENDSEC',
    0,'SECTION',2,'CLASSES',0,'ENDSEC',0,'SECTION',2,'TABLES',
    ...table('VPORT','8',[rec('VPORT','29','8','AcDbViewportTableRecord',2,'*Active',70,0,10,'0.0',20,'0.0',11,'1.0',21,'1.0',12,n(cx),22,n(cy),13,'0.0',23,'0.0',14,'10.0',24,'10.0',15,'10.0',25,'10.0',16,'0.0',26,'0.0',36,'1.0',17,'0.0',27,'0.0',37,'0.0',40,n(ht),41,'1.6',42,'50.0',43,'0.0',44,'0.0',50,'0.0',51,'0.0',71,0,72,1000,73,1,74,3,75,0,76,0,77,0,78,0)]),
    ...table('LTYPE','5',[lt('14','ByBlock','',[]),lt('15','ByLayer','',[]),lt('16','Continuous','Solid line',[]),lt('17','XPLAN_DASH','Dashed',[12,-6])]),
    ...table('LAYER','2',layRecs),
    ...table('STYLE','3',[rec('STYLE','11','3','AcDbTextStyleTableRecord',2,'Standard',70,0,40,'0.0',41,'1.0',50,'0.0',71,0,42,'2.5',3,'arial.ttf',4,''),rec('STYLE','12','3','AcDbTextStyleTableRecord',2,'XPLAN',70,0,40,'0.0',41,'1.0',50,'0.0',71,0,42,'2.5',3,'arial.ttf',4,'')]),
    ...table('VIEW','6',[]),...table('UCS','7',[]),
    ...table('APPID','9',[rec('APPID','18','9','AcDbRegAppTableRecord',2,'ACAD',70,0),rec('APPID','19','9','AcDbRegAppTableRecord',2,'XPLAN',70,0)]),
    ...table('DIMSTYLE','A',[rec('DIMSTYLE','27','A','AcDbDimStyleTableRecord',2,'Standard',70,0)]),
    ...table('BLOCK_RECORD','1',[rec('BLOCK_RECORD',MS,'1','AcDbBlockTableRecord',2,'*Model_Space',340,'22'),rec('BLOCK_RECORD',PS,'1','AcDbBlockTableRecord',2,'*Paper_Space',340,'1E')]),
    0,'ENDSEC',0,'SECTION',2,'BLOCKS',...blk(MS,'20','21','*Model_Space'),...blk(PS,'1C','1D','*Paper_Space',true),0,'ENDSEC',0,'SECTION',2,'ENTITIES'];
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
const DXF_RGB={ok:[31,111,209],proc:[224,123,0],rej:[140,140,140],nat:[122,63,160]},DXF_ACI={ok:5,proc:30,rej:8,nat:6};
function buildDXF({rings,area,plans,cells,parcels,gush=[],colors,ht}){
 const d=dxfDoc(),clip=g=>{if(!area)return g;try{const x=turf.intersect(Fe(g),area);return x?x.geometry:null}catch(e){return g}};
 /* labels go inside my boundary when the shape reaches it, so they are visible where the user works */
 /* many plans often share one small area: stack colliding labels downwards (layers that start off are stacked on their own) */
 const placed={};
 const label=(layer,g,s,sz,grp='on')=>{const q=insidePt(clip(g)||g);if(!q||q.w<sz)return;const L=placed[grp]=placed[grp]||[],w=dxfClean(s).length*sz*.65;let [x,y]=q.p;
  for(let k=0;k<200;k++){const o=L.find(b=>Math.abs(b.x-x)<(b.w+w)/2&&Math.abs(b.y-y)<(b.h+sz)*.7);if(!o)break;y=o.y-(o.h+sz)*.71}
  L.push({x,y,w,h:sz});d.text(layer,[x,y],sz,s)};
 const G=r=>esriToGeo({rings:r},c=>c);
 /* fills first, so every line stays on top of them */
 cells.forEach(c=>{const col=c.rgb||colors[String(c.code)]||[200,200,200];
  d.hatch(d.layer(`XPLAN_ייעוד_${c.st}_${c.code}_${c.use}`,{rgb:col,off:!c.on}),c.rings,[`תכנית: ${c.pl}`,`ייעוד: ${c.use}`,`תא שטח: ${c.num}`,`סטטוס: ${c.status}`])});
 parcels.forEach(f=>{const a=f.properties;d.poly(d.layer('XPLAN_חלקות',{rgb:[122,74,0],aci:34,lw:13}),ringsForShp(f.geometry),[`גוש: ${a.GUSH_NUM}`,`חלקה: ${a.PARCEL}`,`שטח רשום (מ"ר): ${a.LEGAL_AREA??''}`])});
 gush.forEach(f=>d.poly(d.layer('XPLAN_גושים',{rgb:[255,0,0],aci:1,lw:50}),ringsForShp(f.geometry),[`גוש: ${f.properties.GUSH_NUM}`]));
 cells.forEach(c=>d.poly(d.layer(`XPLAN_ייעוד_${c.st}_קווים`,{rgb:[90,90,90],aci:8,lw:13,off:!c.on}),c.rings,[`תכנית: ${c.pl}`,`ייעוד: ${c.use}`,`תא שטח: ${c.num}`]));
 const kind=x=>x.nat?'nat':x.cat,kn=x=>x.src==='index'?'ארצית-מחוזית (מפת מפתח)':x.src==='rami'&&!x.nat?CATN[x.cat]+' (תכנית ישנה)':x.nat?'ארצית-מחוזית':x.src==='nikuz'?'מפעל ניקוז':CATN[x.cat];
 plans.forEach(x=>{const k=kind(x);d.poly(d.layer(`XPLAN_קו כחול_${kn(x)}`,{rgb:DXF_RGB[k],aci:DXF_ACI[k],lw:35,dash:x.nat,off:x.src==='index'}),x.ringsITM,[`תכנית: ${x.pl_number}`,`שם: ${x.pl_name}`,`מצב: ${CATN[x.cat]}`,`שלב: ${x.stage}`,`תאריך: ${x.date}`,`קישור: ${x.pl_url||''}`])});
 d.poly(d.layer('XPLAN_גבול התכנית',{rgb:[208,2,27],aci:1,lw:70}),rings,[bndName]);
 parcels.forEach(f=>label(d.layer('XPLAN_חלקות_טקסט',{rgb:[122,74,0],aci:34}),f.geometry,`${f.properties.GUSH_NUM}/${f.properties.PARCEL}`,ht*.7));
 gush.forEach(f=>label(d.layer('XPLAN_גושים_טקסט',{rgb:[255,0,0],aci:1}),f.geometry,`גוש ${f.properties.GUSH_NUM}`,ht*1.2));
 cells.forEach(c=>label(d.layer(`XPLAN_ייעוד_${c.st}_טקסט`,{rgb:[60,60,60],aci:8,off:!c.on}),G(c.rings),c.use,ht*.8,c.on?'on':c.st));
 plans.forEach(x=>{const k=kind(x);label(d.layer(`XPLAN_קו כחול_${kn(x)}_טקסט`,{rgb:DXF_RGB[k],aci:DXF_ACI[k],off:x.src==='index'}),G(x.ringsITM),x.pl_number,ht,x.src==='index'?'idx':'on')});
 const bb=[Infinity,Infinity,-Infinity,-Infinity];rings.forEach(r=>r.forEach(([x,y])=>{bb[0]=Math.min(bb[0],x);bb[1]=Math.min(bb[1],y);bb[2]=Math.max(bb[2],x);bb[3]=Math.max(bb[3],y)}));
 return {d,bb}}
async function dxfCells(p){
 const ids=(await ags(4,{...p,where:'mavat_code not in (999)',returnIdsOnly:true})).objectIds||[],out=[],B=useJsonp?40:100,by={};
 plans.forEach(x=>{if(x.src==='xplan')by[x.pl_number]=x.cat});
 for(let i=0;i<ids.length;i+=B){prog(5+65*i/ids.length);setStatus(`שולף ייעודי קרקע ${Math.min(i+B,ids.length)} מתוך ${ids.length}…`);
  const j=await ags(4,{objectIds:ids.slice(i,i+B).join(','),outFields:'pl_number,mavat_code,mavat_name,num,station_desc',returnGeometry:true,outSR:2039,geometryPrecision:2});
  (j.features||[]).forEach(f=>{const a=f.attributes,r=f.geometry&&f.geometry.rings;if(!r||!r.length)return;
   const mine=selfNum&&a.pl_number===selfNum,cat=by[a.pl_number];
   out.push({rings:r,pl:a.pl_number,code:a.mavat_code,use:a.mavat_name||'',num:a.num??'',status:a.station_desc||'',st:mine?'התכנית שלי':cat==='ok'?'מאושר':cat==='proc'?'בהליך':'אחר',on:cat==='ok'&&!mine})})}
 return out}
/* everything the drawings need; `miss` collects what could not be fetched */
async function gatherCad({lu=true,par=true}={}){
 const miss=[],det=plans.filter(isDetailed),detNum=new Set(det.map(x=>x.pl_number));let cells=[],parcels=[],gush=[];prog(3);
 if(lu){try{cells=(await dxfCells(lastP)).filter(c=>detNum.has(c.pl));if(!cells.length)miss.push('XPLAN לא החזיר ייעודי קרקע')}catch(e){console.warn(e);miss.push('ייעודי קרקע לא נשלפו')}
  /* older plans go underneath: outline plans first, then detailed ones by date, then XPLAN's */
  cells=det.filter(x=>x.src==='rami').sort((a,b)=>(b.outline-a.outline)||a.dateSort-b.dateSort).flatMap(x=>x.cells.map(c=>({...c,status:x.stage,st:(x.cat==='ok'?'מאושר':x.cat==='proc'?'בהליך':'אחר')+(x.outline?' ישן מתאר':' ישן'),on:x.cat==='ok'}))).concat(cells)}
 if(par){setStatus('שולף גושים וחלקות…');prog(72);
  try{parcels=await fetchParcelsITM(lastP.geometry,lastP.distance?{distance:lastP.distance,units:lastP.units}:{});if(!parcels.length)miss.push('לא נמצאו חלקות')}catch(e){console.warn(e);miss.push('חלקות לא נשלפו')}
  try{gush=await fetchGushITM(lastP.geometry)}catch(e){console.warn(e);miss.push('גושים לא נשלפו')}}
 const colors=cells.some(c=>!c.rgb)?await luColors():{};
 if(cells.some(c=>!c.rgb)&&!Object.keys(colors).length)miss.push('צבעי XPLAN לא נשלפו והמילוי אפור');
 const geoPlans=det.filter(x=>x.ringsITM&&x.ringsITM.length),noGeo=det.length-geoPlans.length;
 if(noGeo)miss.push(`${noGeo} תכניות ללא גבול גיאומטרי לא נכללו`);
 return {rings:bndRingsITM,area:myArea(),plans:geoPlans,cells,parcels,gush,colors,ht:2.5*$('dxSc').value/1000,miss}}
$('dxf').onclick=async()=>{
 const btn=$('dxf');btn.disabled=true;setStatus('אוסף את התכניות המפורטות…');
 try{const m=await gatherCad({lu:$('dxLu').checked,par:$('dxPar').checked});
  setStatus('בונה קובץ DXF…');prog(88);await sleep(30);
  const {d,bb}=buildDXF(m);dl(new Blob([d.toString(bb)],{type:'application/dxf'}),`XPLAN - ${safe(bndName)} - ${stamp()}.dxf`);
  setStatus(`קובץ ה-DXF מוכן: ${m.plans.length} תכניות מפורטות, ${m.cells.length} תאי ייעוד, ${m.parcels.length} חלקות`+(m.miss.length?' · שימו לב: '+m.miss.join(', '):''));
 }catch(e){console.error(e);setStatus('שגיאה ביצירת קובץ ה-DXF: '+e.message,true)}
 prog(null);btn.disabled=false};
