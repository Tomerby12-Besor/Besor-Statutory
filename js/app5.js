/* ---- focus mode: once any plan is ticked, the map shows ONLY my plan + the ticked plans ---- */
let focusOn=false,luWasOn=false,focusLU=true;const focusOv=new Map();
const focusWhere=num=>JSON.stringify({4:`pl_number='${String(num).replace(/'/g,"''")}'`});
const focusImage=(num,o)=>new ViewImage(m=>viewExport(m,SVC,{layers:'show:4',layerDefs:focusWhere(num)}),o);
const LG_DEFAULT='<div><i style="background:var(--bnd)"></i>גבול התכנית</div><div><i style="background:var(--ok)"></i>מאושרת</div><div><i style="background:var(--proc)"></i>בהליכי תכנון</div><div><i style="background:var(--rej)"></i>נדחתה / אחר</div><div><i style="background:var(--nat)"></i>ארצית / מחוזית</div>';
function renderFocusBar(){const items=[...cmpSet.entries()].sort((a,b)=>(a[1].R.x.strength??1e9)-(b[1].R.x.strength??1e9));
 const ml=lg.getContainer();
 if(ml)ml.innerHTML=items.length?'<div><i style="background:var(--bnd)"></i><b>התכנית שלי</b></div>'+items.map(([,v])=>`<div><i style="background:${v.color}"></i><span class="ltr">${esc(v.R.x.pl_number)}</span></div>`).join('')+(focusLU?'<div class="hint" style="margin:2px 0 0">ייעודי קרקע בצבעי XPLAN</div>':''):LG_DEFAULT;
 $('focusBar').hidden=!items.length;if(!items.length)return;
 $('fbText').textContent=`מוצגות ${items.length===1?'תכנית אחת':items.length+' תכניות'} מול התכנית שלך`;
 $('fbChips').innerHTML=items.map(([id,v])=>`<span class="fchip" style="border-color:${v.color}"><i style="background:${v.color}"></i><b class="ltr">${esc(v.R.x.pl_number)}</b><button type="button" data-x="${esc(id)}" title="הסר" aria-label="הסר את ${esc(v.R.x.pl_number)}">×</button></span>`).join('');
 $('fbChips').querySelectorAll('button[data-x]').forEach(b=>b.onclick=()=>removeCmp(b.dataset.x))}
function drawCmpAll(fit){
 cmpLayer.clearLayers();focusOv.forEach(o=>map.removeLayer(o));focusOv.clear();
 if(!cmpSet.size){
  if(focusOn){focusOn=false;if(!map.hasLayer(plansLayer))plansLayer.addTo(map);if(luWasOn&&!map.hasLayer(LU))LU.addTo(map);$('luOn').checked=map.hasLayer(LU)}
  renderFocusBar();return}
 if(!focusOn){focusOn=true;luWasOn=map.hasLayer(LU);$('luOn').checked=focusLU}
 map.removeLayer(plansLayer);map.removeLayer(LU);if(map.hasLayer(exLayer))map.removeLayer(exLayer);
 const W=g=>mapCoords(g,toWGS),op=(+$('luOp').value||60)/100;
 /* weakest first, so the prevailing plan is drawn on top */
 const vis=[...cmpSet.values()].filter(v=>v.vis).sort((a,b)=>(b.R.x.strength??1e9)-(a.R.x.strength??1e9));
 vis.forEach((v,i)=>{const R=v.R,x=R.x,n=x.pl_number;
  if(focusLU&&x.src==='xplan'){const ov=focusImage(n,{pane:'lu',opacity:op,interactive:false,zIndex:10+i}).addTo(map);focusOv.set(n,ov)}
  /* older plans have no XPLAN picture: draw their own cells */
  if(focusLU&&x.src==='rami'&&x.cells.length){const ov=L.featureGroup(x.cells.map(c=>L.geoJSON(mapCoords(c.g,toWGS),{pane:'oldlu',interactive:false,style:{color:'#1f4fbf',weight:.4,fillColor:rgbCss(c.rgb),fillOpacity:op,opacity:op}})));ov.setOpacity=o=>ov.eachLayer(l=>l.setStyle({fillOpacity:o,opacity:o}));ov.addTo(map);focusOv.set(n,ov)}
  if(R.pg){const g=W(R.pg),noLU=!focusOv.has(n);
   L.geoJSON(g,{pane:'ex',interactive:false,style:{color:'#fff',weight:6,opacity:.85,fill:false}}).addTo(cmpLayer);
   L.geoJSON(g,{pane:'ex',style:{color:v.color,weight:3,fill:noLU,fillColor:v.color,fillOpacity:noLU?.18:0}}).bindTooltip(`${esc(n)} · ${esc(x.pl_name)}`,{sticky:true}).addTo(cmpLayer);
   try{const pt=turf.pointOnFeature(Fe(g)).geometry.coordinates;L.marker([pt[1],pt[0]],{pane:'ex',interactive:false,icon:L.divIcon({className:'plan-lbl',html:`<span style="background:${v.color}">${esc(n)}</span>`,iconSize:null})}).addTo(cmpLayer)}catch(e){}}});
 if(!map.hasLayer(cmpLayer))cmpLayer.addTo(map);bndLayer.eachLayer(l=>l.bringToFront&&l.bringToFront());
 renderFocusBar();
 if(fit){let b=bndLayer.getBounds();vis.forEach(v=>{if(v.R.ovG&&v.R.ov>=1)b=b.extend(L.geoJSON(W(v.R.ovG)).getBounds())});if(b.isValid())map.fitBounds(b,{padding:[40,40],maxZoom:17})}}
function cmpExcel(list,label){
 const wb=XLSX.utils.book_new();wb.Workbook={Views:[{RTL:true}]};
 const s1=XLSX.utils.json_to_sheet(list.map(R=>({'מספר תכנית':R.x.pl_number,'שם תכנית':R.x.pl_name,'מצב':CATN[R.x.cat],'שלב':R.x.stage,'תאריך':R.x.date,'סוג':R.x.type,
  'שטח חפיפה (דונם)':+(R.ov/1000).toFixed(3),'% מהתכנית שלי':+(R.aA?100*R.ov/R.aA:0).toFixed(2),'% מהתכנית האחרת':+(R.aP?100*R.ov/R.aP:0).toFixed(2),
  'ייעודים בתוך התכנית שלי':R.uses.map(u=>`${u.use} (${(u.area/1000).toFixed(2)} ד')`).join('; '),'קישור מבא"ת':R.x.pl_url||''})));
 s1['!cols']=[14,40,12,16,11,22,12,10,10,70,40].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,s1,'סיכום חפיפות');
 const rows2=[];list.forEach(R=>{const s=R.uses.reduce((t,u)=>t+u.area,0);R.uses.forEach(u=>rows2.push({'מספר תכנית':R.x.pl_number,'שם תכנית':R.x.pl_name,'ייעוד':u.use,'קוד ייעוד':u.code,'שטח (דונם)':+(u.area/1000).toFixed(3),'% מהחפיפה':+(100*u.area/s).toFixed(2)}))});
 if(rows2.length){const s2=XLSX.utils.json_to_sheet(rows2);s2['!cols']=[14,40,30,8,12,10].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,s2,'ייעודים בחפיפה')}
 const rows3=[];list.forEach(R=>(R.cross||[]).forEach(c=>rows3.push({'מספר תכנית':R.x.pl_number,'הייעוד בתכנית שלי':c.mine,'הייעוד בתכנית האחרת':c.theirs,'שטח (דונם)':+(c.area/1000).toFixed(3)})));
 if(rows3.length){const s3=XLSX.utils.json_to_sheet(rows3);s3['!cols']=[14,30,30,12].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,s3,'הצלבת ייעודים')}
 XLSX.writeFile(wb,list.length===1?`השוואה - ${safe(bndName)} מול ${safe(list[0].x.pl_number)} - ${stamp()}.xlsx`:`השוואה מול ${label||'כל התכניות'} - ${safe(bndName)} - ${stamp()}.xlsx`)}
$('cAll').onclick=async()=>{$('cAll').disabled=true;
 try{const cells=await getAreaCells();let mine=null;try{mine=await myCells()}catch(e){}
  const list=plans.filter(x=>x.ringsITM),out=[];
  for(let i=0;i<list.length;i++){cProg(55+45*i/list.length);cSet(`משווה ${i+1} מתוך ${list.length}…`);await new Promise(r=>setTimeout(r));out.push(compareCalc(list[i],cells,mine))}
  out.sort((a,b)=>b.ov-a.ov);cmpExcel(out);cSet(`הושלם: ${out.length} תכניות, ${out.filter(r=>r.ov>=1).length} מהן חופפות לתכנית שלך.`)}
 catch(e){console.error(e);cSet(e.message||String(e),true)}
 cProg(null);$('cAll').disabled=false};

/* ================= precedence ("strength") + interactive plan legend ================= */
const apprDate=x=>x.pl_date_8||x.pl_date_advertise||x.open_date||x.last_update_date||x.dateSort||0;
const STAGE_RANK={'הכרעה בהתנגדויות / אישור':6,'בהליך אישור':6,'העברה לממשלה לאישור':6,'הפקדה להתנגדויות/השגות':5,'הגשת הערות והשגות':5,'החלטת העברה להערות והשגות':4,'במילוי תנאים להפקדה':3,'בבדיקה תכנונית':2,'תסקיר סביבתי':1,'הכנת תכנית':1};
const LG_GROUPS=[['ok','מאושרות','מהמאוחרת (גוברת) למוקדמת'],['nik','מפעלי ניקוז מאושרים','לפי חוק הניקוז'],['proc','בהליכי תכנון','מהמתקדמת לפחות מתקדמת'],['rej','נדחו / אחר',''],['nat','ארציות ומחוזיות','מפות מפתח, לעיון']];
const lgGroup=x=>x.src==='nikuz'?'nik':x.src==='index'?'nat':x.nat?(x.ringsITM&&x.cat!=='rej'?x.cat:'nat'):x.cat;
/* rank: approved by approval date (later prevails), then drainage works, then in-process by stage, then the rest */
function rankStrength(){
 const g=Object.fromEntries(LG_GROUPS.map((x,i)=>[x[0],i]));
 const list=[...plans].sort((a,b)=>{const ga=g[lgGroup(a)],gb=g[lgGroup(b)];if(ga!==gb)return ga-gb;
  if(lgGroup(a)==='proc'){const s=(STAGE_RANK[b.station_desc]||0)-(STAGE_RANK[a.station_desc]||0);if(s)return s}
  return apprDate(b)-apprDate(a)});
 list.forEach((x,i)=>x.strength=i)}
let lgF='all';
const hlLayer=L.featureGroup().addTo(map);
function renderLegend(){
 if(!plans.length){$('lgList').innerHTML='';return}
 const vis=x=>lgF==='all'||(lgF==='det'?isDetailed(x)&&x.cat==='ok':lgF==='ok'?['ok','nik'].includes(lgGroup(x)):lgGroup(x)==='proc');
 const sorted=[...plans].sort((a,b)=>(a.strength??1e9)-(b.strength??1e9));let h='',shown=0;
 for(const [k,t,sub] of LG_GROUPS){const items=sorted.filter(x=>lgGroup(x)===k&&vis(x));if(!items.length)continue;shown+=items.length;
  h+=`<div class="lgh">${esc(t)} <span class="hint">· ${items.length}${sub?' · '+esc(sub):''}</span></div>`+items.map((x,i)=>{const on=cmpSet.has(x.id),c=on?cmpSet.get(x.id).color:null,can=!!x.ringsITM;
   const dot=on?`<span class="dot" style="background:${c}"></span>`:`<span class="dot" style="background:${x.nat?'var(--nat)':`var(--${x.cat})`}"></span>`;
   return `<div class="lgi${on?' on':''}${can?'':' na'}" data-id="${esc(x.id)}"><input type="checkbox" ${on?'checked':''} ${can?'':'disabled'} aria-label="הצג את ${esc(x.pl_number)} במפה"><span class="rk" title="סדר גוברות">${k==='nat'||k==='rej'?'':i+1}</span>
    <div class="nm">${dot}<b>${esc(x.pl_number)}</b><span title="${esc(x.pl_name)}">${esc(x.pl_name)}</span><span>${esc(x.stage||'')}${x.date?' · '+esc(x.date):''}</span></div>
    <span class="pc" title="% מהתכנית האחרת שבתוך התחום">${x.ovPct==null?'':x.ovPct<0.05?'גובלת':x.ovPct.toFixed(x.ovPct<1?1:0)+'%'}</span></div>`}).join('')}
 $('lgList').innerHTML=h||'<div class="hint" style="padding:10px 0">אין תכניות לסינון הזה</div>';
 $('lgCnt').textContent=`${cmpSet.size?cmpSet.size+' מסומנות · ':''}${shown} מוצגות`}
$('lgList').addEventListener('change',e=>{const it=e.target.closest('.lgi');if(!it||e.target.type!=='checkbox')return;e.target.checked?addCmp([it.dataset.id]):removeCmp(it.dataset.id)});
$('lgList').addEventListener('click',e=>{const it=e.target.closest('.lgi');if(!it||e.target.type==='checkbox')return;const x=plans.find(p=>p.id===it.dataset.id);
 if(!x)return;if(x.ringsITM&&!cmpSet.has(x.id)){addCmp([x.id]);return}if(x.geo)map.fitBounds(L.geoJSON(x.geo).getBounds(),{padding:[30,30],maxZoom:16})});
$('lgList').addEventListener('mouseover',e=>{const it=e.target.closest('.lgi');hlLayer.clearLayers();if(!it)return;const x=plans.find(p=>p.id===it.dataset.id);if(x&&x.geo)L.geoJSON(x.geo,{pane:'ex',interactive:false,style:{color:'#16303a',weight:4,fill:false}}).addTo(hlLayer)});
$('lgList').addEventListener('mouseleave',()=>hlLayer.clearLayers());
document.querySelectorAll('#lgCard .seg button').forEach(b=>b.onclick=()=>{lgF=b.dataset.f;document.querySelectorAll('#lgCard .seg button').forEach(x=>x.classList.toggle('on',x===b));renderLegend()});
const inArea=x=>x.ringsITM&&(x.ovPct||0)>=0.05;
$('lgAllOk').onclick=()=>addCmp(plans.filter(x=>inArea(x)&&['ok','nik'].includes(lgGroup(x))).map(x=>x.id));
$('lgAllProc').onclick=()=>addCmp(plans.filter(x=>inArea(x)&&lgGroup(x)==='proc').map(x=>x.id));
$('lgClear').onclick=()=>{clearCmpUI();render()};
$('fbAll').onclick=()=>{clearCmpUI();render();if(bndLayer.getLayers().length)map.fitBounds(bndLayer.getBounds(),{padding:[30,30]})};

/* ================= tabs ================= */
function showTab(t){document.querySelectorAll('.tabs [data-t]').forEach(b=>{const on=b.dataset.t===t;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
 document.querySelectorAll('.tabp').forEach(p=>p.hidden=p.id!=='tab-'+(t==='prop'?'sheet':t));if(t==='sheet'||t==='prop'){shInit();shMode(t)}}
document.querySelectorAll('.tabs [data-t]').forEach(b=>b.onclick=()=>showTab(b.dataset.t));

/* ================= blocks & parcels (national MAPI parcel layer, published by Esri Israel on ArcGIS Online) ================= */
const PARCEL_URL='https://services8.arcgis.com/JcXY3lLZni6BK4El/arcgis/rest/services/%D7%97%D7%9C%D7%A7%D7%95%D7%AA/FeatureServer/0';
const parLayer=L.featureGroup();let parTimer=null,parKey='';
async function refreshParcels(){clearTimeout(parTimer);parTimer=setTimeout(async()=>{
 if(!map.hasLayer(parLayer))return;if(map.getZoom()<15){parLayer.clearLayers();parKey='';toast('גושים וחלקות מוצגים מזום קרוב בלבד');return}
 const b=map.getBounds(),k=b.toBBoxString();if(k===parKey)return;parKey=k;
 try{const j=await ags(PARCEL_URL,{geometry:[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()].join(','),geometryType:'esriGeometryEnvelope',inSR:4326,spatialRel:'esriSpatialRelIntersects',where:'1=1',outFields:'GUSH_NUM,PARCEL,LEGAL_AREA,STATUS_TEX',returnGeometry:true,outSR:4326,resultRecordCount:2000,geometryPrecision:6});
  if(k!==parKey||!map.hasLayer(parLayer))return;/* the map has moved on */
  parLayer.clearLayers();const lbl=map.getZoom()>=16;
  (j.features||[]).forEach(f=>{if(!f.geometry)return;const g=esriToGeo(f.geometry,c=>c),a=f.attributes;
   const l=L.geoJSON(g,{pane:'ex',style:{color:'#7a4a00',weight:1,fill:true,fillOpacity:0,dashArray:'3 3'}}).bindTooltip(`גוש ${a.GUSH_NUM} חלקה ${a.PARCEL} · ${dun(a.LEGAL_AREA||0)} ד' · ${esc(a.STATUS_TEX||'')}`,{sticky:true});l.addTo(parLayer);
   if(lbl){try{const pt=turf.pointOnFeature(Fe(g)).geometry.coordinates;L.marker([pt[1],pt[0]],{pane:'ex',interactive:false,icon:L.divIcon({className:'parcel-lbl',html:`${a.GUSH_NUM}/${a.PARCEL}`,iconSize:[70,14]})}).addTo(parLayer)}catch(e){}}})
 }catch(e){console.warn(e);toast('לא ניתן היה לשלוף גושים וחלקות')}},350)}
map.on('moveend',()=>{if(map.hasLayer(parLayer))refreshParcels()});
const GUSH_URL='https://services8.arcgis.com/JcXY3lLZni6BK4El/arcgis/rest/services/%D7%A9%D7%9B%D7%91%D7%AA_%D7%92%D7%95%D7%A9%D7%99%D7%9D/FeatureServer/0';
async function fetchGushITM(geomStr){const out=[];
 for(let off=0;off<8000;){const j=await ags(GUSH_URL,{geometry:geomStr,geometryType:'esriGeometryPolygon',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:'1=1',outFields:'GUSH_NUM,GUSH_SUFFI,STATUS_TEX',returnGeometry:true,outSR:2039,geometryPrecision:2,orderByFields:'FID',resultOffset:off});
  const f=j.features||[];f.forEach(x=>{if(x.geometry)out.push({type:'Feature',properties:x.attributes,geometry:esriToGeo(x.geometry,c=>c)})});off+=f.length;if(!j.exceededTransferLimit||!f.length)break}
 return out}
async function fetchParcelsITM(geomStr,extra={}){const out=[];
 for(let off=0;off<20000;off+=2000){const j=await ags(PARCEL_URL,{...extra,geometry:geomStr,geometryType:'esriGeometryPolygon',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:'1=1',outFields:'GUSH_NUM,GUSH_SUFFI,PARCEL,LEGAL_AREA,STATUS_TEX,LOCALITY_N',returnGeometry:true,outSR:2039,geometryPrecision:2,orderByFields:'OBJECTID',resultOffset:off,resultRecordCount:2000});
  (j.features||[]).forEach(f=>{if(f.geometry)out.push({type:'Feature',properties:f.attributes,geometry:esriToGeo(f.geometry,c=>c)})});
  if(!j.exceededTransferLimit)break}
 return out}
document.querySelectorAll('input[name=psrc]').forEach(r=>r.onchange=()=>{$('pFileBox').hidden=document.querySelector('input[name=psrc]:checked').value!=='file'});

/* ================= approved-status sheet (תשריט מצב מאושר) ================= */
const PAGE={STRIP:[997,390],A0:[1189,841],A1:[841,594],A2:[594,420],A3:[420,297]},DPI={STRIP:190,A0:140,A1:180,A2:210,A3:270};
const PP=SVC.replace('Xplan/MapServer/','');
const ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/';
/* framework plans always apply; the others are offered only when XPLAN shows something of theirs in or near the plan */
const SH_PANELS=[
 {k:'tma1',t:'תמ"א 1',svc:'TAMA_1',scale:100000,always:true},
 {k:'tmm4',t:'תמ"מ 4 - קומפילציה',svc:'compilation_tmm_darom',scale:100000,always:true},
 {k:'tma35s',t:'תמ"א 35 - הנחיות סביבתיות',svc:'tama35_hanchayot_svivatiot',scale:100000,always:true},
 {k:'tma351',t:'תמ"א 35/1 - מרקמים',svc:'Tama_35_1',scale:100000,always:true},
 {k:'tmm414',t:'תמ"מ 4/14 - תשתיות',svc:'tmm_4_14',scale:100000,rel:{dist:300,layers:[[12,'מוביל מי ים'],[13,'קו מים'],[14,'מסילת ברזל'],[15,'קו חשמל קיים'],[16,'קו חשמל מוצע'],[17,'דרך']]}},
 {k:'tma34',t:'תמ"א 34/ב/3 - נחלים וניקוז',svc:'tma_34_b_3',scale:100000,rel:{dist:200,layers:[[3,'נחל מסווג'],[5,'פשט הצפה'],[6,'נחל לתכנון']]}},
 {k:'outline',t:'תכניות מתאר',svc:'Xplan',scale:'near',rel:{dist:0,layers:[[1,'תכנית מתאר מאושרת']],where:"station_desc='אישור' and (entity_subtype_desc like 'תכנית מתאר%' or entity_subtype_desc like 'תכנית כוללנית%')"}},
 {k:'gas',t:'תכנית הגז',svc:'gaz_compilation',scale:'near',rel:{dist:500,layers:[[2,'תוואי גז טבעי'],[1,'תחנת גז'],[3,'צנרת דלק (תמ"א 37/2)']]}}];
const shRel={};let shRelKey='',shTouched=new Set();
function renderShPanels(){
 $('shPanels').innerHTML=SH_PANELS.map(p=>{const r=shRel[p.k]||{};const on=shTouched.has(p.k)?(r.userOn):p.always?true:r.state==='yes';
  const tag=p.always?'<span class="rel always">תכנית מסגרת, חלה תמיד</span>':r.state==='yes'?`<span class="rel yes">רלוונטי: ${esc(r.why)}</span>`:r.state==='no'?`<span class="rel no">${esc(r.why)}</span>`:r.state==='err'?'<span class="rel err">לא ניתן היה לבדוק. אפשר לסמן ידנית</span>':r.state==='run'?'<span class="rel run">בודק רלוונטיות…</span>':'';
  return `<label class="chk pnl"><input type="checkbox" data-k="${p.k}" ${on?'checked':''}><span><b>${esc(p.t)}</b>${tag}</span></label>`}).join('');
 $('shPanels').querySelectorAll('input[data-k]').forEach(cb=>cb.onchange=()=>{shTouched.add(cb.dataset.k);(shRel[cb.dataset.k]=shRel[cb.dataset.k]||{}).userOn=cb.checked})}
async function shRelevance(){
 const A=myArea();if(!A)return;const key=bndName+'|'+bndRingsITM.length+'|'+(bndRingsITM[0]||[]).length;if(key===shRelKey)return;shRelKey=key;shTouched=new Set();
 /* light geometry is enough to judge relevance; the server applies the distance buffer */
 const rings=ringsForShp(A.geometry).map(r=>dp(r,5).map(c=>[Math.round(c[0]),Math.round(c[1])]));const g=JSON.stringify({rings,spatialReference:{wkid:2039}});
 const todo=SH_PANELS.filter(p=>p.rel);todo.forEach(p=>shRel[p.k]={state:'run'});renderShPanels();
 const jobs=[];todo.forEach(p=>p.rel.layers.forEach(([id,name])=>jobs.push({p,id,name})));
 const res={};let i=0;
 const worker=async()=>{while(i<jobs.length){const j=jobs[i++];
   try{const r=await ags((j.p.svc==='Xplan'?'Xplan':j.p.svc)+'/MapServer/'+j.id,{geometry:g,geometryType:'esriGeometryPolygon',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:j.p.rel.where||'1=1',...(j.p.rel.dist?{distance:j.p.rel.dist,units:'esriSRUnit_Meter'}:{}),returnCountOnly:true});
    (res[j.p.k]=res[j.p.k]||[]).push([j.name,r.count||0])}catch(e){(res[j.p.k]=res[j.p.k]||[]).push([j.name,null])}
   if(key!==shRelKey)return}};
 await Promise.all([worker(),worker(),worker()]);if(key!==shRelKey)return;
 todo.forEach(p=>{const r=res[p.k]||[],hit=r.filter(x=>x[1]>0),failed=r.some(x=>x[1]==null),rng=p.rel.dist?` בטווח ${p.rel.dist} מ'`:' בתחום התכנית';
  shRel[p.k]=hit.length?{state:'yes',why:hit.map(([n,c])=>`${n} (${c})`).join(', ')+rng}:failed?{state:'err'}:{state:'no',why:`לא נמצאו רכיבים${rng}`}});
 renderShPanels()}
const SH_ORG=['shLaw','shKind','shDist','shNafa','shBy','shByAddr','shByTel','shEd','shEdAddr','shEdTel','shSize','shSize1','shBase'];
let shReady=false,shCanvas=null,shLogo2=null,shAuto={};
function shInit(){
 if(!shReady){shReady=true;
  let saved={};try{saved=JSON.parse(localStorage.getItem('xplanSheet2'))||{}}catch(e){}
  const def={shLaw:'חוק הניקוז וההגנה מפני שטפונות, תשי"ח-1957',shKind:'מפעל ניקוז',shDist:'דרום',shNafa:'באר שבע',shBy:'רשות ניקוז ונחלים שקמה בשור',shByAddr:'רחוב הגורן 8, פארק תעשיות עומר',shByTel:'08-6901222',shEd:'',shEdAddr:'',shEdTel:'',shSize:'STRIP',shSize1:'A3',shBase:'img'};
  SH_ORG.forEach(id=>{$(id).value=saved[id]??def[id];$(id).addEventListener('change',()=>{const o={};SH_ORG.forEach(i=>o[i]=$(i).value);try{localStorage.setItem('xplanSheet2',JSON.stringify(o))}catch(e){}})});
  const d=new Date();$('shDate').value=String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear();
  renderShPanels();
  $('shLogo2').onchange=async e=>{const f=e.target.files[0];shLogo2=f?await createImageBitmap(f):null};
  $('shWhat').innerHTML=SHEETS().filter(([k])=>k!=='prop').map(([k,t])=>`<option value="${k}">${esc(t)}</option>`).join('');
  $('shGo').onclick=shGenerate;$('shAll').onclick=shAllPdf;$('shPdf').onclick=shPdf;$('shPng').onclick=()=>shCanvas&&shCanvas.toBlob(b=>dl(b,shName_(shKey)+'.png'),'image/png')}
 /* plan-specific fields follow the loaded boundary unless the user typed over them */
 const nm=(bndName||'').replace(mwNum?mwNum+' – ':/^[\d\-\/ ]+[–-]\s*/,'').trim(),num=selfNum||mwNum||'';
 [['shName',nm],['shNum',num]].forEach(([id,v])=>{if(!$(id).value||$(id).value===shAuto[id]){$(id).value=v;shAuto[id]=v}});
 shLock(shBusy);if(boundary)shRelevance()}
const shSet=t=>{$('shStatus').textContent=t};const shProg=p=>{$('shBar').style.display=p==null?'none':'block';$('shBar').firstElementChild.style.width=(p||0)+'%'};
async function getImg(url,params,tries=2){let last;
 for(let k=0;k<tries;k++){try{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),90000);
  const r=await fetch(url,{method:'POST',body:new URLSearchParams(params),signal:ac.signal});clearTimeout(t);
  const b=await r.blob();if(!/^image\//.test(b.type))throw new Error('no image');return await createImageBitmap(b)}catch(e){last=e;await sleep(1500)}}
 throw last}
async function getJSON(url,params){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),60000);
 const r=await fetch(url,{method:'POST',body:new URLSearchParams({...(params||{}),f:'json'}),signal:ac.signal});clearTimeout(t);return r.json()}
const NICE=[1000,1250,2000,2500,5000,7500,8000,10000,11000,12000,12500,15000,20000,25000,30000,35000,40000,50000,60000,75000,100000,150000,200000];
const niceScale=s=>NICE.find(n=>n>=s)||Math.ceil(s/50000)*50000;
const legendCache={};
async function svcLegend(svc){if(!legendCache[svc])legendCache[svc]=getJSON(PP+svc+'/MapServer/legend',{});return legendCache[svc]}
const imgCache={};
async function dataImg(src){if(!imgCache[src])imgCache[src]=createImageBitmap(await (await fetch(src)).blob());return imgCache[src]}
