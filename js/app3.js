/* ---------- exports ---------- */
const stamp=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const safe=s=>(s||'תכנית').replace(/[\\/:*?"<>|]/g,'_').slice(0,60);
function dl(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
const ordered=list=>[...list].sort((a,b)=>(b.dateSort||0)-(a.dateSort||0));
const allPlans=()=>plans;
function buildWB(plans=allPlans()){
 const row=x=>({'מספר תכנית':x.pl_number,'שם תכנית':x.pl_name,'מצב':CATN[x.cat],'ארצית/מחוזית':x.nat?'כן':'','שלב':x.stage,'סטטוס':x.station_desc,'תאריך':x.date,'סוג תכנית':x.type,
  'יישוב':x.town,'ועדה':x.ja_concat,'ייעוד בחפיפה':x.luOver,'ייעודי התכנית':x.pl_landuse_string,'% מהתכנית בתחום':x.ovPct==null?'':+x.ovPct.toFixed(2),'שטח תכנית (דונם)':x.area,
  'פרסום אישור ברשומות':fmtD(x.pl_date_8),'הפקדה':fmtD(x.depositing_date),'עדכון אחרון':fmtD(x.last_update_date),'מטרות':(x.pl_objectives||'').replace(/\s*\^\s*/g,' | '),'קישור מבא"ת':x.pl_url});
 const wb=XLSX.utils.book_new();wb.Workbook={Views:[{RTL:true}]};
 const sheet=(list,name)=>{const ws=XLSX.utils.json_to_sheet(list.map(row));ws['!cols']=[14,40,12,8,18,16,11,24,14,20,40,30,10,10,12,12,12,60,40].map(w=>({wch:w}));
  list.forEach((x,i)=>{const c=ws[XLSX.utils.encode_cell({r:i+1,c:18})];if(c&&x.pl_url)c.l={Target:x.pl_url}});ws['!autofilter']={ref:ws['!ref']||'A1'};XLSX.utils.book_append_sheet(wb,ws,name)};
 const sum=[['תחום',bndName],['תאריך שליפה',fmtD(Date.now())],['מרחק חיץ (מ\')',+$('buf').value||0],['מקור','XPLAN – מנהל התכנון, שכבת קווים כחולים'],[],['מאושרות',plans.filter(x=>x.cat==='ok'&&!x.nat).length],['בהליכי תכנון',plans.filter(x=>x.cat==='proc'&&!x.nat).length],['נדחו / אחר',plans.filter(x=>x.cat==='rej'&&!x.nat).length],['ארציות / מחוזיות',plans.filter(x=>x.nat).length],['סה"כ',plans.length]];
 const ws0=XLSX.utils.aoa_to_sheet(sum);ws0['!cols']=[{wch:20},{wch:60}];XLSX.utils.book_append_sheet(wb,ws0,'סיכום');
 sheet(ordered(plans.filter(x=>x.cat==='ok'&&!x.nat)),'מאושרות');sheet(ordered(plans.filter(x=>x.cat==='proc'&&!x.nat)),'בהליכי תכנון');
 sheet(ordered(plans.filter(x=>x.nat)),'ארציות ומחוזיות');sheet(ordered(plans),'כל התכניות');
 return wb}
$('xlsx').onclick=()=>XLSX.writeFile(buildWB(),`תכניות XPLAN - ${safe(bndName)} - ${stamp()}.xlsx`);
$('gj').onclick=()=>{const fc={type:'FeatureCollection',features:plans.filter(x=>x.geo).map(x=>({type:'Feature',geometry:x.geo,properties:{pl_number:x.pl_number,pl_name:x.pl_name,category:CATN[x.cat],national:x.nat,stage:x.stage,status:x.station_desc,date:x.date,type:x.type,town:x.town,landuse_overlap:x.luOver,overlap_pct:x.ovPct==null?null:+x.ovPct.toFixed(2),area_dunam:x.area,mavat:x.pl_url}}))};
 dl(new Blob([JSON.stringify(fc)],{type:'application/geo+json'}),`תכניות XPLAN - ${safe(bndName)} - ${stamp()}.geojson`)};
$('doc').onclick=()=>{
 const th='style="border:1px solid #777;background:#dde6ee;padding:4px 6px;font-weight:bold"',td='style="border:1px solid #777;padding:4px 6px;vertical-align:top"';
 const tbl=(list,title,n)=>!list.length?`<p>${esc(title)}: לא נמצאו תכניות.</p>`:`<p style="font-weight:bold">טבלה ${n}: ${esc(title)}</p><table style="border-collapse:collapse;width:100%;font-size:10pt" dir="rtl"><tr><th ${th}>מספר תכנית</th><th ${th}>שם</th><th ${th}>תאריך</th><th ${th}>סטטוס</th><th ${th}>ייעוד בחפיפה</th><th ${th}>יישוב</th></tr>`+
  list.map(x=>`<tr><td ${td}>${esc(x.pl_number)}</td><td ${td}>${esc(x.pl_name)}</td><td ${td}>${esc(x.date)}</td><td ${td}>${esc(x.cat==='ok'?'מאושרת':x.stage)}</td><td ${td}>${esc(x.luOver)}</td><td ${td}>${esc(x.town)}</td></tr>`).join('')+'</table>';
 const nat=ordered(plans.filter(x=>x.nat)),ok=ordered(plans.filter(x=>x.cat==='ok'&&!x.nat)),pr=ordered(plans.filter(x=>x.cat==='proc'&&!x.nat));
 const html=`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>נספח סטטוטורי</title>
<style>body{font-family:Calibri,Arial;font-size:11pt;direction:rtl}h1{font-size:16pt}h2{font-size:13pt}</style></head><body dir="rtl">
<h1>נספח סטטוטורי – ${esc(bndName)}</h1><p>רשימת התכניות החלות בתחום התכנית, כפי שנשלפה מאתר XPLAN של מנהל התכנון בתאריך ${fmtD(Date.now())}${+$('buf').value?` (כולל חיץ של ${+$('buf').value} מ')`:''}.</p>
<h2>תכניות מתאר ארציות ומחוזיות</h2>${tbl(nat,'תכניות ארציות ומחוזיות בחפיפה לתכנית',1)}
<h2>תכניות מקומיות ומפורטות מאושרות</h2>${tbl(ok,'תכניות מאושרות בחפיפה לתכנית',2)}
<h2>תכניות בהליכי תכנון</h2>${tbl(pr,'תכניות בהליכי תכנון בחפיפה לתכנית',3)}
<p style="font-size:9pt;color:#555">מקור: XPLAN, שכבת קווים כחולים ושכבת ייעודי קרקע. יש לאמת מול מבא"ת לפני הגשה.</p></body></html>`;
 dl(new Blob(['﻿'+html],{type:'application/msword'}),`נספח סטטוטורי - טבלאות - ${safe(bndName)} - ${stamp()}.doc`)};

/* ---------- ArcGIS Pro package (Shapefiles in ITM + .lyrx symbology) ---------- */
const PRJ='PROJCS["Israel_TM_Grid",GEOGCS["GCS_Israel",DATUM["D_Israel",SPHEROID["GRS_1980",6378137.0,298.257222101]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",219529.584],PARAMETER["False_Northing",626907.39],PARAMETER["Central_Meridian",35.20451694444445],PARAMETER["Scale_Factor",1.0000067],PARAMETER["Latitude_Of_Origin",31.73439361111111],UNIT["Meter",1.0]]';
/* recs: {rings} (type 5, polygons), {rings: paths} (type 3, lines) or {pt} (type 1) */
function shpWrite(recs,type=5){
 let bb=[Infinity,Infinity,-Infinity,-Infinity];if(type===1)recs=recs.map(r=>({...r,rings:[[r.pt]]}));
 const sizes=recs.map(r=>!r.rings||!r.rings.length?4:type===1?20:44+4*r.rings.length+16*r.rings.reduce((s,x)=>s+x.length,0));
 const shpLen=100+sizes.reduce((s,x)=>s+8+x,0),shxLen=100+8*recs.length;
 const shp=new DataView(new ArrayBuffer(shpLen)),shx=new DataView(new ArrayBuffer(shxLen));
 const rbb=r=>{const b=[Infinity,Infinity,-Infinity,-Infinity];r.rings.forEach(ring=>ring.forEach(([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y}));return b};
 const boxes=recs.map(r=>r.rings&&r.rings.length?rbb(r):null);
 boxes.forEach(b=>{if(!b)return;bb=[Math.min(bb[0],b[0]),Math.min(bb[1],b[1]),Math.max(bb[2],b[2]),Math.max(bb[3],b[3])]});
 if(!isFinite(bb[0]))bb=[0,0,0,0];
 [[shp,shpLen],[shx,shxLen]].forEach(([v,len])=>{v.setInt32(0,9994);v.setInt32(24,len/2);v.setInt32(28,1000,true);v.setInt32(32,type,true);bb.forEach((x,i)=>v.setFloat64(36+8*i,x,true))});
 let o=100;
 recs.forEach((r,i)=>{shx.setInt32(100+8*i,o/2);shx.setInt32(104+8*i,sizes[i]/2);shp.setInt32(o,i+1);shp.setInt32(o+4,sizes[i]/2);o+=8;
  if(sizes[i]===4){shp.setInt32(o,0,true);o+=4;return}
  shp.setInt32(o,type,true);
  if(type===1){shp.setFloat64(o+4,r.pt[0],true);shp.setFloat64(o+12,r.pt[1],true);o+=20;return}
  const n=r.rings.reduce((s,x)=>s+x.length,0);
  boxes[i].forEach((x,k)=>shp.setFloat64(o+4+8*k,x,true));shp.setInt32(o+36,r.rings.length,true);shp.setInt32(o+40,n,true);o+=44;
  let start=0;r.rings.forEach(ring=>{shp.setInt32(o,start,true);o+=4;start+=ring.length});
  r.rings.forEach(ring=>ring.forEach(([x,y])=>{shp.setFloat64(o,x,true);shp.setFloat64(o+8,y,true);o+=16}))});
 return {shp:shp.buffer,shx:shx.buffer}}
function dbfWrite(rows,fields){
 const enc=new TextEncoder(),hl=32+32*fields.length+1,rl=1+fields.reduce((s,f)=>s+f.l,0);
 const buf=new Uint8Array(hl+rl*rows.length+1),v=new DataView(buf.buffer),d=new Date();
 buf[0]=3;buf[1]=d.getFullYear()-1900;buf[2]=d.getMonth()+1;buf[3]=d.getDate();v.setUint32(4,rows.length,true);v.setUint16(8,hl,true);v.setUint16(10,rl,true);
 fields.forEach((f,i)=>{const b=32+32*i;for(let k=0;k<f.n.length;k++)buf[b+k]=f.n.charCodeAt(k);buf[b+11]=f.t.charCodeAt(0);buf[b+16]=f.l;buf[b+17]=f.d||0});
 buf[hl-1]=0x0D;let o=hl;
 rows.forEach(r=>{buf[o++]=0x20;fields.forEach((f,i)=>{const val=r[i];buf.fill(0x20,o,o+f.l);
  if(f.t==='C'){let b=enc.encode(val==null?'':String(val).replace(/\s+/g,' ').trim());if(b.length>f.l){let L=f.l;while(L>0&&(b[L]&0xC0)===0x80)L--;b=b.slice(0,L)}buf.set(b,o)}
  else if(f.t==='N'){const s=(val==null||val===''||isNaN(val))?'':Number(val).toFixed(f.d||0);if(s.length<=f.l){const b=enc.encode(s);buf.set(b,o+f.l-b.length)}}
  else if(f.t==='D'&&val){const t=new Date(val);buf.set(enc.encode(''+t.getUTCFullYear()+String(t.getUTCMonth()+1).padStart(2,'0')+String(t.getUTCDate()).padStart(2,'0')),o)}
  o+=f.l})});
 buf[o]=0x1A;return buf.buffer}
function addShp(folder,name,recs,fields,type=5){const {shp,shx}=shpWrite(recs,type);folder.file(name+'.shp',shp);folder.file(name+'.shx',shx);
 folder.file(name+'.dbf',dbfWrite(recs.map(r=>fields.map(f=>f.g(r.p))),fields));folder.file(name+'.prj',PRJ);folder.file(name+'.cpg','UTF-8')}
const F=(n,t,l,g,d)=>({n,t,l,g,d});
/* CIM helpers for .lyrx */
const rgb=(c,a=100)=>({type:'CIMRGBColor',values:[c[0],c[1],c[2],a]});
const polySym=(fill,line,w=.4)=>({type:'CIMSymbolReference',symbol:{type:'CIMPolygonSymbol',symbolLayers:[
 {type:'CIMSolidStroke',enable:true,capStyle:'Round',joinStyle:'Round',lineStyle3D:'Strip',miterLimit:10,width:w,color:rgb(line)},
 ...(fill?[{type:'CIMSolidFill',enable:true,color:rgb(fill)}]:[])]}});
function lyrx(name,dataset,renderer,transparency,displayField){
 const uri='CIMPATH=xplan/'+dataset+'.xml';
 return JSON.stringify({type:'CIMLayerDocument',version:'2.9.0',build:32739,layers:[uri],layerDefinitions:[{type:'CIMFeatureLayer',name,uRI:uri,
  sourceModifiedTime:{type:'TimeInstant'},useSourceMetadata:true,expanded:true,layerType:'Operational',showLegends:true,visibility:true,displayCacheType:'Permanent',
  maxDisplayCacheAge:5,showPopups:true,serviceLayerID:-1,refreshRate:-1,refreshRateUnit:'esriTimeUnitsSeconds',blendingMode:'Alpha',transparency:transparency||0,
  autoGenerateFeatureTemplates:true,featureElevationExpression:'0',
  featureTable:{type:'CIMFeatureTable',displayField,editable:true,dataConnection:{type:'CIMStandardDataConnection',workspaceConnectionString:'DATABASE=.',workspaceFactory:'Shapefile',dataset:dataset+'.shp',datasetType:'esriDTFeatureClass'},studyAreaSpatialRel:'esriSpatialRelUndefined',searchOrder:'esriSearchOrderSpatial'},
  htmlPopupEnabled:true,selectable:true,featureCacheType:'Session',renderer,scaleSymbols:true,snappable:true}]},null,1)}
const uvr=(field,heading,classes,def)=>({type:'CIMUniqueValueRenderer',defaultLabel:'אחר',defaultSymbol:def,defaultSymbolPatch:'Default',fields:[field],
 groups:[{type:'CIMUniqueValueGroup',heading,classes:classes.map(c=>({type:'CIMUniqueValueClass',label:c.label,patch:'Default',symbol:c.sym,values:[{type:'CIMUniqueValue',fieldValues:[String(c.value)]}],visible:true}))}],
 useDefaultSymbol:true,polygonSymbolColorTarget:'Fill'});
async function layerInfo(l){if(!useJsonp){try{return await (await fetch(SVC+l+'?f=json')).json()}catch(e){useJsonp=true}}return jsonp(SVC+l,{})}

let lastP=null;
/* AutoCAD colour number -> rgb, for the entity layers */
function aciRGB(n){if(n<10)return [[0,0,0],[255,0,0],[255,255,0],[0,255,0],[0,255,255],[0,0,255],[255,0,255],[0,0,0],[128,128,128],[192,192,192]][n];if(n>249)return [51,91,132,173,214,255].map(v=>[v,v,v])[n-250];
 const h=(Math.floor(n/10)-1)*15/60,k=n%10,v=[255,204,153,127,76][k>>1],lo=k%2?v/2:0,i=Math.floor(h),f=h-i,up=lo+(v-lo)*f,dn=v-(v-lo)*f;return [[v,up,lo],[dn,v,lo],[lo,v,up],[lo,dn,v],[up,lo,v],[v,lo,dn]][i%6].map(Math.round)}
/* the Mavat look of a land use as an ArcGIS symbol: stripes, thin lines or cross-hatch over a solid ground */
function luSym({p,c,f}){const stroke=(col,w)=>({type:'CIMSolidStroke',enable:true,capStyle:'Butt',joinStyle:'Miter',lineStyle3D:'Strip',miterLimit:10,width:w,color:rgb(col)}),h=(col,rot,w,sep,off)=>({type:'CIMHatchFill',enable:true,lineSymbol:{type:'CIMLineSymbol',symbolLayers:[stroke(col,w)]},rotation:rot,separation:sep,offsetX:off||0}),L=[stroke([0,63,255],.4)];
 if(f)L.push({...stroke(f,3),effects:[{type:'CIMGeometricEffectOffset',method:'Mitered',offset:-1.7,option:'Fast'}]});
 if(p==='t')c.slice(1).forEach((q,i)=>L.push(h(q,45,8,8*c.length,8*(i+1)*Math.SQRT2)));else if(p==='l')L.push(h(c[1],45,1,10));else if(p==='c')L.push(h(c[1],45,1.4,12),h(c[1],-45,1.4,12));
 L.push({type:'CIMSolidFill',enable:true,color:rgb(c[0])});return {type:'CIMSymbolReference',symbol:{type:'CIMPolygonSymbol',symbolLayers:L}}}
const linSym=(c,w)=>({type:'CIMSymbolReference',symbol:{type:'CIMLineSymbol',symbolLayers:[{type:'CIMSolidStroke',enable:true,capStyle:'Round',joinStyle:'Round',lineStyle3D:'Strip',miterLimit:10,width:w,color:rgb(c)}]}});
const PLAN_F=[F('PL_NUMBER','C',40,o=>o.num),F('PL_NAME','C',254,o=>o.x.pl_name),F('CATEGORY','C',30,o=>CATN[o.x.cat]),F('STAGE','C',80,o=>o.x.stage),F('STATUS','C',80,o=>o.x.station_desc),F('SUBTYPE','C',100,o=>o.x.type),F('TOWN','C',100,o=>o.x.town),F('COMMITTEE','C',150,o=>o.x.ja_concat),
 F('LANDUSES','C',254,o=>o.x.pl_landuse_string),F('AREA_DUN','N',16,o=>o.x.area,3),F('AREA_M2','N',16,o=>o.fit?o.fit.blue:null,2),F('OVER_PCT','N',8,o=>o.x.ovPct,2),F('DATE_APPR','D',8,o=>o.x.pl_date_8),F('DATE_DEPO','D',8,o=>o.x.depositing_date),F('LAST_UPD','D',8,o=>o.x.last_update_date),F('DATE_TXT','C',30,o=>o.x.date),
 F('OBJECTIVE','C',254,o=>(o.x.pl_objectives||'').replace(/\s*\^\s*/g,' | ')),F('MAVAT_URL','C',120,o=>o.x.pl_url),F('SOURCE','C',12,o=>o.x.src)];
const CELL_F=[F('PL_NUMBER','C',40,a=>a.o.num),F('PL_CAT','C',30,a=>CATN[a.o.x.cat]),F('PL_STATUS','C',80,a=>a.status),F('MAVAT_CODE','N',6,a=>a.code,0),F('MAVAT_NAME','C',150,a=>a.use),F('CELL_NUM','C',30,a=>a.num),F('AREA_M2','N',16,a=>Math.abs(a.rings.reduce((s,r)=>s+sgnA(r),0)),2),F('LEGAL_DUN','N',16,a=>a.legal,3)];
const ENT_F=[F('PL_NUMBER','C',40,a=>a.o.num),F('PL_CAT','C',30,a=>CATN[a.o.x.cat]),F('MAVAT_CODE','N',6,a=>a.code,0),F('MAVAT_NAME','C',150,a=>a.name),F('MAVAT_LYR','C',30,a=>(entDef(a,a.pt)||{}).layer||''),F('MAVAT_BLK','C',30,a=>(entDef(a,a.pt)||{}).block||''),F('ROTATION','N',8,a=>a.rot,1)];
/* gvul / plan / entity layers of some plans, each with its symbology; tail = '' for all, _NNN for one plan */
function shpSet(dir,items,tail){const cells=items.flatMap(o=>o.cells.map(c=>({...c,o}))),pick=(k,pt)=>items.flatMap(o=>o[k].map(e=>({...e,o,pt:pt?e.g:undefined,rings:pt?undefined:e.g})));
 const lay=(nm,recs,f,type,sty)=>{if(!recs.length)return;addShp(dir,nm+tail,recs.map(r=>({rings:r.rings,pt:r.pt,p:r})),f,type);if(sty)dir.file(nm+tail+'.lyrx',sty(nm+tail,recs))};
 const uniq=(recs,sym)=>{const by=new Map();recs.forEach(r=>{if(r.code!=null&&!by.has(String(r.code)))by.set(String(r.code),r)});return [...by].sort((a,b)=>a[0]-b[0]).map(([v,r])=>({value:v,label:`${v} ${r.use||r.name||''}`,sym:sym(r)}))};
 lay('gvul',items.filter(o=>o.blue.length).map(o=>({...o,rings:o.blue})),PLAN_F,5,n=>lyrx('קווים כחולים',n,uvr('CATEGORY','מצב התכנית',[{value:CATN.ok,label:CATN.ok,sym:polySym(null,[0,102,204],2)},{value:CATN.proc,label:CATN.proc,sym:polySym(null,[224,123,0],2)},{value:CATN.rej,label:CATN.rej,sym:polySym(null,[140,140,140],1.4)}],polySym(null,[90,90,90],1)),0,'PL_NUMBER'));
 lay('plan',cells,CELL_F,5,(n,r)=>lyrx('ייעודי קרקע',n,uvr('MAVAT_CODE','ייעוד קרקע',uniq(r,c=>+c.code===999||(!tail&&+c.code===995)?polySym(null,[0,63,255],.4):luSym(c.fill)),polySym([210,210,210],[120,120,120],.3)),0,'MAVAT_NAME'));
 const aci=(e)=>aciRGB((entDef(e)||{aci:8}).aci);
 lay('entity_poly',pick('polys'),ENT_F,5,(n,r)=>lyrx('הוראות נוספות - תחומים',n,uvr('MAVAT_CODE','הוראה',uniq(r,e=>polySym(null,aci(e),1.5)),polySym(null,[120,120,120],1)),0,'MAVAT_NAME'));
 lay('entity_line',pick('lines'),ENT_F,3,(n,r)=>lyrx('הוראות נוספות - קווים',n,uvr('MAVAT_CODE','הוראה',uniq(r,e=>linSym(aci(e),1.2)),linSym([120,120,120],1)),0,'MAVAT_NAME'));
 lay('entity_point',pick('pts',true),ENT_F,1)}
$('pro').onclick=async()=>{
 const btn=$('pro');btn.disabled=true;
 try{
  const m=await gatherCad(),zip=new JSZip(),dir=zip.folder('XPLAN_'+((bndName.match(/[0-9][0-9\-\/]{3,}/)||['package'])[0].replace(/\//g,'_')));
  setStatus('בונה Shapefiles…');prog(80);await sleep(20);
  addShp(dir,'boundary',[{rings:m.rings,p:{name:bndName}}],[F('NAME','C',254,p=>p.name)]);
  dir.file('boundary.lyrx',lyrx('גבול התכנית שלי','boundary',{type:'CIMSimpleRenderer',patch:'Default',symbol:polySym(null,[208,2,27],2.5)},0,'NAME'));
  /* oldest first, so newer approved plans are drawn on top */
  shpSet(dir,[...m.items].reverse(),'');
  if(m.parcels.length)addShp(dir,'parcels',m.parcels.map(f=>({rings:ringsForShp(f.geometry),p:f.properties})),[F('GUSH_NUM','N',10,a=>a.GUSH_NUM,0),F('PARCEL','N',10,a=>a.PARCEL,0),F('LEGAL_AREA','N',16,a=>a.LEGAL_AREA,2)]);
  if(m.gush.length)addShp(dir,'gush',m.gush.map(f=>({rings:ringsForShp(f.geometry),p:f.properties})),[F('GUSH_NUM','N',10,a=>a.GUSH_NUM,0)]);
  m.items.forEach(o=>shpSet(dir.folder('כל תכנית בנפרד').folder(o.dir),[o],'_'+o.file));
  dir.file('plans_table.xlsx',XLSX.write(buildWB(plans.filter(isDetailed)),{type:'array',bookType:'xlsx'}));
  const N=packNotes(m);
  dir.file('קראו אותי.txt','\ufeff'+[`תכנית: ${bndName}`,`הופק: ${stamp()}`,'רשת ישראל החדשה (ITM, EPSG:2039), יחידות במטרים.','',
   'בתיקייה הראשית, כל התכניות יחד:','- boundary: גבול התכנית שלכם',`- gvul: קווים כחולים של ${m.items.length} תכניות מפורטות, עם מצב, שלב, תאריכים וקישור למבא"ת`,`- plan: ${cnt(m,'cells')} תאי שטח של כל התכניות, עם קוד ושם ייעוד לפי מבא"ת`,'- entity_poly, entity_line, entity_point: תחומים, קווי בניין וסמלים. בשדה MAVAT_LYR שם השכבה לפי מבא"ת','- parcels, gush: חלקות וגושים באזור התכנית שלכם','- plans_table.xlsx: טבלת התכניות','','בתיקייה "כל תכנית בנפרד" יש אותן שכבות לכל תכנית בנפרד.','',
   'צבעים ב-ArcGIS Pro: גררו את ה-shp למפה, לחצן ימני על השכבה > Symbology > תפריט החלונית > Import symbology, ובחרו את קובץ ה-lyrx באותו שם.','בשכבת plan המשותפת תכניות חופפות זו לזו. סננו לפי PL_NUMBER או PL_CAT.',...N.lines].join('\r\n'));
  setStatus('אורז קובץ zip…');prog(95);
  dl(await zip.generateAsync({type:'blob',compression:'DEFLATE'}),`תכניות מפורטות SHP - ${safe(bndName)} - ${stamp()}.zip`);
  setStatus(`חבילת ה-SHP מוכנה: ${m.items.length} תכניות מפורטות שלמות, ${cnt(m,'cells')} תאי שטח`+(m.miss.length?' · שימו לב: '+m.miss.join(', '):''));
 }catch(e){console.error(e);setStatus('שגיאה ביצירת החבילה: '+e.message,true)}
 prog(null);btn.disabled=false};

/* ================= expropriation estimate ================= */
/* all geometry work here is in ITM metres (turf clipping is coordinate-agnostic; areas by shoelace) */
const GROUPS=[['stream','תחום נחל קיים (לא מופקע)','#8ecae6'],['pub','ציבורי קיים','#2a9d8f'],['agr','חקלאי','#e9c46a'],['open','פתוח / שמור','#6a994e'],['dev','סחיר / בנוי','#e76f51'],['oth','מגבלות / אחר','#9c89b8'],['none','ללא מידע מקוון','#adb5bd']];
const GN=Object.fromEntries(GROUPS.map(g=>[g[0],g[1]])),GC=Object.fromEntries(GROUPS.map(g=>[g[0],g[2]]));
function groupOf(name){const n=name||'';
 /* whole-word "נחל" only: "נחלה" (an agricultural holding) is not a stream */
 if(/(^|[\s\/,(-])נחל(ים)?($|[\s\/,)-])|תעלת נחל|תעלה|תעלות|ערוץ|רצועת נחל|ניקוז/.test(n))return 'stream';
 if(/דרך|מסיל|רכבת|שצ"?פ|ציבור|חני|מתקנים הנדסיים|מתקן|תשתי|שביל|כיכר|ככר|קו חשמל|בית עלמין|בית קברות|גשר|מחלף|מאגר|מים|ביוב|נת"צ/.test(n))return 'pub';
 if(/חקלא/.test(n))return 'agr';
 if(/יער|ייעור|שמור|גן לאומי|פארק|נוף|נופי|נופש מטרופוליני|פתוח|חוף|טבע/.test(n))return 'open';
 if(/עירוני|מגורים|תעסוק|תעשי|מסחר|מלונ|תיירות|נופש|משק|דיור|תדלוק|מבנים|מרכז|משרד|מעונות|אכסון|ספורט/.test(n))return 'dev';
 return 'oth'}
const ringA=r=>{let s=0;for(let i=0;i<r.length-1;i++)s+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return Math.abs(s)/2};
const areaG=g=>!g?0:(g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]).reduce((s,p)=>s+ringA(p[0])-p.slice(1).reduce((t,x)=>t+ringA(x),0),0);
const Fe=g=>({type:'Feature',properties:{},geometry:g});
const mapCoords=(g,fn)=>g&&({type:g.type,coordinates:g.type==='Polygon'?g.coordinates.map(r=>r.map(fn)):g.coordinates.map(p=>p.map(r=>r.map(fn)))});
const fcToITM=fc=>fc.features.map(f=>({...f,geometry:mapCoords(f.geometry,c=>toITM(c))}));
const dun=m2=>(m2/1000).toLocaleString('he-IL',{maximumFractionDigits:m2<10000?2:1});
function unionAll(feats){let u=null;for(const f of feats){if(!f||!f.geometry)continue;try{u=u?turf.union(u,f):Fe(f.geometry)}catch(e){console.warn('union',e)}}return u}
function ringsForShp(g){const out=[];(g.type==='Polygon'?[g.coordinates]:g.coordinates).forEach(p=>p.forEach((r,i)=>{let x=r;const cw=signedCW(x);if((i===0&&!cw)||(i>0&&cw))x=x.slice().reverse();out.push(x)}));return out}
function esriGeomParam(g){
 const rings=ringsForShp(g);
 if(!useJsonp)return JSON.stringify({rings,spatialReference:{wkid:2039}});
 for(const tol of [0,1,3,10,25,50,100]){const s=JSON.stringify({rings:rings.map(r=>dp(r,tol).map(c=>[Math.round(c[0]),Math.round(c[1])])),spatialReference:{wkid:2039}});if(encodeURIComponent(s).length<6000)return s}
 throw new Error('שטח ההפקעה מורכב מדי לשליפה מקובץ מקומי')}
const eSet=(t,err)=>{$('eStatus').textContent=t;$('eStatus').style.color=err?'#b00020':''};
const eProg=p=>{$('eBar').style.display=p==null?'none':'block';$('eBar').firstElementChild.style.width=(p||0)+'%'};
const eMode=()=>document.querySelector('input[name=esrc]:checked').value;
let ePlanCells=[], eFileArea=null, parcelsITM=null, ownITM=null, EX=null;
function eState(){const m=eMode();$('esPlan').hidden=m!=='plan';$('esFile').hidden=m!=='file';
 $('eGo').disabled=!(m==='plan'?ePlanCells.some(c=>c.on):m==='file'?!!eFileArea:!!boundary)}
document.querySelectorAll('input[name=esrc]').forEach(r=>r.onchange=eState);
$('ePlBtn').onclick=async()=>{const n=$('ePl').value.trim();if(!n)return;
 try{eSet('טוען את ייעודי התכנית '+n+'…');
  const j=await ags(4,{where:`pl_number='${n.replace(/'/g,"''")}'`,outFields:'mavat_code,mavat_name,num,station_desc',returnGeometry:true,outSR:2039,geometryPrecision:2});
  const cells=(j.features||[]).filter(f=>f.geometry&&+f.attributes.mavat_code!==999);
  if(!cells.length)throw new Error('לתכנית אין ייעודי קרקע בשכבה המקוונת של XPLAN. אפשר להשתמש בקובץ של שטח ההפקעה או בכל תחום התכנית.');
  const by={};cells.forEach(f=>{const a=f.attributes,k=a.mavat_name||'?';(by[k]=by[k]||{name:k,code:a.mavat_code,geoms:[],area:0}).geoms.push(esriToGeo(f.geometry,c=>c))});
  ePlanCells=Object.values(by).map(u=>({...u,area:u.geoms.reduce((s,g)=>s+areaG(g),0),on:true}));
  $('ePlUses').innerHTML=ePlanCells.map((u,i)=>`<label><input type="checkbox" data-i="${i}" checked> ${esc(u.name)} <span class="hint">— ${dun(u.area)} ד'</span></label>`).join('');
  $('ePlUses').querySelectorAll('input').forEach(cb=>cb.onchange=()=>{ePlanCells[+cb.dataset.i].on=cb.checked;eState()});
  eSet(`נטענו ${cells.length} תאי שטח. סמנו אילו ייעודים מופקעים.`);eState()}catch(e){ePlanCells=[];$('ePlUses').innerHTML='';eSet(e.message,true);eState()}};
$('ePl').onkeydown=e=>{if(e.key==='Enter')$('ePlBtn').click()};
$('eFile').onchange=async e=>{try{const {fc,name}=await readPolysWGS(e.target.files);eFileArea=fcToITM(fc);$('eFileInfo').textContent=`✓ ${name} · ${eFileArea.length} פוליגונים · ${dun(eFileArea.reduce((s,f)=>s+areaG(f.geometry),0))} ד'`}catch(err){eFileArea=null;$('eFileInfo').textContent='שגיאה: '+err.message}eState()};
const pick=(keys,re)=>keys.find(k=>re.test(k))||'';
const fillSel=(sel,keys,def,blank)=>{sel.innerHTML=(blank?`<option value="">${blank}</option>`:'')+keys.map(k=>`<option ${k===def?'selected':''}>${esc(k)}</option>`).join('')};
$('pFile').onchange=async e=>{try{const {fc,name}=await readPolysWGS(e.target.files);parcelsITM=fcToITM(fc);const keys=Object.keys(parcelsITM[0].properties||{});
  fillSel($('pG'),keys,pick(keys,/^gush(_?num|_?no)?$|גוש/i),'שדה גוש');fillSel($('pP'),keys,pick(keys,/^(parcel|helka)(_?num|_?no)?$|חלקה/i),'שדה חלקה');fillSel($('pA'),keys,pick(keys,/legal_?area|שטח.?רשום/i),'שטח רשום (אין)');
  $('pFields').hidden=false;$('pInfo').textContent=`✓ ${name} · ${parcelsITM.length} חלקות`}catch(err){parcelsITM=null;$('pFields').hidden=true;$('pInfo').textContent='שגיאה: '+err.message}};
$('oFile').onchange=async e=>{try{const {fc,name}=await readPolysWGS(e.target.files);ownITM=fcToITM(fc);const keys=Object.keys(ownITM[0].properties||{});
  fillSel($('oF'),keys,pick(keys,/own|baal|בעל|type|סוג/i)||keys[0]);$('oF').hidden=false;$('oInfo').textContent=`✓ ${name} · ${ownITM.length} פוליגונים`}catch(err){ownITM=null;$('oF').hidden=true;$('oInfo').textContent='שגיאה: '+err.message}};

const exLayer=L.featureGroup();lc.addOverlay(exLayer,'אומדן הפקעה');
$('eGo').onclick=async()=>{
 $('eGo').disabled=true;eProg(3);EX=null;$('eRes').innerHTML='';exLayer.clearLayers();
 try{
  /* 1. expropriation area */
  eSet('מכין את שטח ההפקעה…');
  const m=eMode();let feats;
  if(m==='plan')feats=ePlanCells.filter(u=>u.on).flatMap(u=>u.geoms.map(Fe));
  else if(m==='file')feats=eFileArea;
  else feats=fcToITM(boundary);
  const area=unionAll(feats);if(!area)throw new Error('שטח ההפקעה ריק');
  const total=areaG(area.geometry);
  /* 2. approved land-use cells under it */
  const self=(m==='plan'?$('ePl').value.trim():'')||selfNum;
  const where="station_desc='אישור' and mavat_code not in (995,999)"+(self?` and pl_number not in ('${self.replace(/'/g,"''")}')`:'');
  const q={geometry:esriGeomParam(area.geometry),geometryType:'esriGeometryPolygon',inSR:2039,spatialRel:'esriSpatialRelIntersects',where};
  eSet('מאתר ייעודי קרקע מאושרים…');eProg(8);
  const ids=(await ags(4,{...q,returnIdsOnly:true})).objectIds||[];
  const cells=[],B=useJsonp?40:100;
  for(let i=0;i<ids.length;i+=B){eProg(8+40*i/Math.max(1,ids.length));eSet(`שולף ייעודי קרקע ${Math.min(i+B,ids.length)} מתוך ${ids.length}…`);
   const j=await ags(4,{objectIds:ids.slice(i,i+B).join(','),outFields:'pl_number,pl_name,mavat_code,mavat_name,last_update_date',returnGeometry:true,outSR:2039,maxAllowableOffset:0.5,geometryPrecision:2});
   cells.push(...(j.features||[]).filter(f=>f.geometry))}
  /* 3. rank plans: latest approval first */
  const nums=[...new Set(cells.map(f=>f.attributes.pl_number))],rank={};
  for(let i=0;i<nums.length;i+=40){const j=await ags(1,{where:'pl_number in ('+nums.slice(i,i+40).map(n=>`'${String(n).replace(/'/g,"''")}'`).join(',')+')',outFields:'pl_number,pl_date_8,pl_date_advertise,open_date,last_update_date',returnGeometry:false});
   (j.features||[]).forEach(f=>{const a=f.attributes;rank[a.pl_number]=a.pl_date_8||a.pl_date_advertise||a.open_date||a.last_update_date||0})}
  cells.sort((a,b)=>(rank[b.attributes.pl_number]||b.attributes.last_update_date||0)-(rank[a.attributes.pl_number]||a.attributes.last_update_date||0));
  /* 4. painter: newest plan claims its part first */
  let rest=area,fails=0;const pieces=[];
  for(let i=0;i<cells.length&&rest;i++){if(i%10===0){eProg(50+40*i/cells.length);eSet(`מחשב חפיפות ${i+1} מתוך ${cells.length}…`);await new Promise(r=>setTimeout(r))}
   const a=cells[i].attributes,cf=Fe(esriToGeo(cells[i].geometry,c=>c));let piece;
   try{piece=turf.intersect(cf,rest)}catch(e){fails++;continue}
   if(!piece)continue;const ar=areaG(piece.geometry);if(ar<0.5)continue;
   pieces.push({g:piece.geometry,use:a.mavat_name||'?',code:a.mavat_code,plan:a.pl_number,plName:a.pl_name,area:ar,grp:groupOf(a.mavat_name),src:'plan'});
   try{rest=turf.difference(rest,cf)}catch(e){fails++}}
  /* 4b. where no online detailed plan applies: general designation from the southern district plan compilation (TMM 4/14/23 etc.) */
  if(rest&&areaG(rest.geometry)>=0.5){eSet('משלים ייעוד כללי מתמ"מ מחוזית…');eProg(88);
   try{const j=await ags('compilation_tmm_darom/MapServer/8',{...q,where:'1=1',outFields:'TYPE_NAME,PLAN_NAME,DATE_DEC',returnGeometry:true,outSR:2039,maxAllowableOffset:1,geometryPrecision:1});
    const dt=s=>{const m=/(\d+)\/(\d+)\/(\d+)/.exec(s||'');return m?Date.UTC(+m[3],m[2]-1,+m[1]):0};
    const tf=(j.features||[]).filter(f=>f.geometry).sort((a,b)=>dt(b.attributes.DATE_DEC)-dt(a.attributes.DATE_DEC));
    for(const f of tf){if(!rest)break;const a=f.attributes,cf=Fe(esriToGeo(f.geometry,c=>c));let piece;
     try{piece=turf.intersect(cf,rest)}catch(e){fails++;continue}
     if(!piece)continue;const ar=areaG(piece.geometry);if(ar<0.5)continue;
     pieces.push({g:piece.geometry,use:String(a.TYPE_NAME||'').trim(),code:null,plan:String(a.PLAN_NAME||'').replace(/\s+/g,''),plName:'',area:ar,grp:groupOf(a.TYPE_NAME),src:'tmm'});
     try{rest=turf.difference(rest,cf)}catch(e){fails++}}
   }catch(e){console.warn(e);toast('לא ניתן היה להשלים ייעוד מתמ"מ')}}
  if(rest){const ar=areaG(rest.geometry);if(ar>=0.5)pieces.push({g:rest.geometry,use:'ללא ייעוד במערכת המקוונת',code:null,plan:'',plName:'',area:ar,grp:'none',src:'none'})}
  /* 5. parcels + ownership */
  let parcels=null,own=null;
  const bbox=g=>turf.bbox(Fe(g)),hit=(a,b)=>!(a[2]<b[0]||b[2]<a[0]||a[3]<b[1]||b[3]<a[1]);
  const aB=bbox(area.geometry);
  const psrc=document.querySelector('input[name=psrc]:checked').value;let parSrc=null,gF,pF,lF;
  if(psrc==='auto'){eSet('שולף גושים וחלקות ממפ"י…');eProg(90);try{parSrc=await fetchParcelsITM(q.geometry);gF='GUSH_NUM';pF='PARCEL';lF='LEGAL_AREA'}catch(e){console.warn(e);toast('לא ניתן היה לשלוף חלקות. אפשר להעלות קובץ.')}}
  else if(psrc==='file'&&parcelsITM){parSrc=parcelsITM;gF=$('pG').value;pF=$('pP').value;lF=$('pA').value}
  if(parSrc){eSet('מחשב חלקות…');eProg(92);parcels=[];
   for(const f of parSrc){if(!f.geometry||!hit(bbox(f.geometry),aB))continue;let x;try{x=turf.intersect(Fe(f.geometry),area)}catch(e){fails++;continue}
    if(!x)continue;const ar=areaG(x.geometry);if(ar<1)continue;const pa=areaG(f.geometry),xb=bbox(x.geometry);
    const byUse={};pieces.forEach(p=>{if(!hit(bbox(p.g),xb))return;try{const y=turf.intersect(Fe(p.g),x);if(y){const k=ukey(p);byUse[k]=(byUse[k]||0)+areaG(y.geometry)}}catch(e){}});
    const mainE=Object.entries(byUse).sort((a,b)=>b[1]-a[1])[0],main=mainE?[mainE[0].split('|')[0]]:null;
    const pr=f.properties||{},legal=lF?+pr[lF]||null:null;
    parcels.push({gush:gF?pr[gF]:'',helka:pF?pr[pF]:'',reg:pr.STATUS_TEX||'',loc:pr.LOCALITY_N||'',legal,parcelArea:pa,exp:ar,pct:100*ar/pa,main:main?main[0]:'',byUse,g:x.geometry})}
   parcels.sort((a,b)=>b.exp-a.exp)}
  if(ownITM){const oF=$('oF').value,acc={};eSet('מחשב בעלויות…');
   /* per owner value, area by land use, so existing-stream land can be left out at display time */
   for(const f of ownITM){if(!f.geometry||!hit(bbox(f.geometry),aB))continue;let x;try{x=turf.intersect(Fe(f.geometry),area)}catch(e){fails++;continue}if(!x)continue;
    const k=String((f.properties||{})[oF]??'—'),xb=bbox(x.geometry),by=acc[k]=acc[k]||{};
    pieces.forEach(p=>{if(!hit(bbox(p.g),xb))return;try{const y=turf.intersect(Fe(p.g),x);if(y){const u=ukey(p);by[u]=(by[u]||0)+areaG(y.geometry)}}catch(e){}})}
   own={field:oF,acc}}
  EX={total,pieces,parcels,own,fails,src:m==='plan'?'ייעודי התכנית '+self+': '+ePlanCells.filter(u=>u.on).map(u=>u.name).join(', '):m==='file'?'קובץ שטח הפקעה':'כל תחום התכנית',area:area.geometry,nCells:cells.length};
  renderEX();drawEX();eSet(`הושלם. ${cells.length} תאי ייעוד מאושרים נבדקו`+(fails?` · ${fails} פעולות חיתוך נכשלו ודולגו`:''));
 }catch(e){console.error(e);eSet(e.message||String(e),true)}
 eProg(null);eState()};

const SRCN={plan:'תכנית מקוונת',tmm:'תמ"מ מחוזית (ייעוד כללי)',none:'—'};
const ukey=p=>p.use+'|'+p.src;
