/* show a candidate's blue line on the map, so the user can tell which plan it is */
let pvWant=null;
async function preview(a){if(!a)return;const id=a.objectid;pvWant=id;
 try{if(!pvCache[id]){const j=await ags(1,{objectIds:id,outFields:'objectid',returnGeometry:true,outSR:4326,maxAllowableOffset:0.00005,geometryPrecision:6});
   const g=j.features&&j.features[0]&&j.features[0].geometry;if(!g)return;pvCache[id]=esriToGeo(g,c=>c)}
  if(!sugItems.length||pvWant!==id)return;
  pvLayer.clearLayers();const l=L.geoJSON(pvCache[id],{pane:'ex',interactive:false,style:{color:'#f8a830',weight:3,dashArray:'6 4',fillColor:'#f8a830',fillOpacity:.15}}).addTo(pvLayer);
  map.fitBounds(l.getBounds(),{padding:[40,40],maxZoom:15})}catch(e){console.warn('preview',e)}}
async function loadPlan(a){
 closeSug();$('plnum').value=a.pl_number;plMsg(`טוען את הגבול של ${a.pl_number}…`);
 try{const j=await ags(1,{objectIds:a.objectid,outFields:'pl_number,pl_name',returnGeometry:true,outSR:2039});
  if(!j.features||!j.features.length||!j.features[0].geometry)throw new Error('לא התקבל גבול לתכנית');
  const fc={type:'FeatureCollection',features:j.features.map(f=>({type:'Feature',properties:f.attributes,geometry:esriToGeo(f.geometry)}))};
  setBoundary(fc,`${a.pl_number} – ${a.pl_name}`);selfNum=a.pl_number;if(!$('ePl').value)$('ePl').value=a.pl_number;if(shReady)shInit();
  plMsg('');}catch(e){plMsg(e.message||'XPLAN לא מגיב כרגע. נסו שוב בעוד רגע.',true)}}
async function plGo(){const v=$('plnum').value;if(normNum(v).length<2)return;
 if(sugIdx>=0&&sugItems[sugIdx])return loadPlan(sugItems[sugIdx]);
 if(sugItems.length&&sugText){plMsg('בחרו את התכנית מהרשימה.');return}
 clearTimeout(sugTimer);const r=await searchPlans(v);
 if(!r||!r.length||sugText)return;   /* by name: wait for the user's choice */
 if(r.length===1)return loadPlan(r[0]);
 const exact=r.find(a=>a.pl_number===normNum(v).replace(/\s/g,''));if(exact)loadPlan(exact)}
$('plbtn').onclick=plGo;
/* ---------- the authority's own drainage works: one dropdown ---------- */
const MW_SVC='tochniot_mifalei_nikuz_hok_hanikuz/MapServer/0';
let MW={x:[],a:[]};
async function loadMyWorks(){
 const sel=$('myWorks'),hint=$('mwHint'),t=s=>String(s??'').trim();
 const og=(label,items)=>items.length?`<optgroup label="${esc(label)}">${items.join('')}</optgroup>`:'';
 /* 1. the authority's own GIS layer (embedded, always available) */
 const L0=(typeof MN_LAYER!=='undefined'?MN_LAYER:[]).map((r,i)=>({...r,i}));
 const ST=[['תכנית בעבודה','בעבודה'],['תכנית בהקפאה','בהקפאה'],['תכנית מאושרת','מאושרות'],['תכנית שעודכנה','עודכנו']];
 const lo=r=>`<option value="l${r.i}">${esc(r.n)}${r.num?' · '+esc(r.num):''}</option>`;
 const srt=a=>a.slice().sort((p,q)=>t(p.n).localeCompare(t(q.n),'he'));
 let layerHtml='';const used=new Set();
 ST.forEach(([k,lbl])=>{const g=L0.filter(r=>r.st===k);g.forEach(r=>used.add(r.i));layerHtml+=og(`שכבת הרשות – ${lbl} (${g.length})`,srt(g).map(lo))});
 const rest=L0.filter(r=>!used.has(r.i));layerHtml+=og(`שכבת הרשות – ללא סטטוס (${rest.length})`,srt(rest).map(lo));
 const put=(xh,n)=>{sel.innerHTML=`<option value="">בחרו תכנית מפעל ניקוז… (${L0.length+n})</option>`+layerHtml+xh};
 put('',0);hint.textContent='טוען גם את התכניות מ-XPLAN…';
 /* 2. XPLAN: drainage-law plans in process + approved drainage works of the authority */
 const [x,a]=await Promise.allSettled([
  ags(1,{where:"entity_subtype_desc='תכנית לפי חוק הניקוז' and district_name='דרום'",outFields:'objectid,pl_number,pl_name,station_desc,internet_short_status',returnGeometry:false,orderByFields:'pl_name'}),
  ags(MW_SVC,{where:"שם_רנ like '%שקמה%'",outFields:'OBJECTID,שם_תכ,מס_תו,שנה,שם_נח,פרסו_1,יל_פר',returnGeometry:false})]);
 MW.x=x.status==='fulfilled'?(x.value.features||[]).map(f=>f.attributes):[];
 MW.a=a.status==='fulfilled'?(a.value.features||[]).map(f=>f.attributes):[];
 MW.a.sort((p,q)=>t(p['שם_נח']).localeCompare(t(q['שם_נח']),'he')||(+p['שנה']||0)-(+q['שנה']||0)||t(p['שם_תכ']).localeCompare(t(q['שם_תכ']),'he'));
 const xo=MW.x.map((r,i)=>`<option value="x${i}">${esc(t(r.pl_name))} · ${esc(r.pl_number)}</option>`);
 const ao=MW.a.map((r,i)=>`<option value="a${i}">${esc(t(r['שם_תכ']))} · ${esc(t(r['שנה']))}${t(r['מס_תו'])?' · '+esc(t(r['מס_תו'])):''}</option>`);
 const cur=sel.value;put(og(`XPLAN – בהליך תכנון (${xo.length})`,xo)+og(`XPLAN – מפעלים מאושרים (${ao.length})`,ao),xo.length+ao.length);sel.value=cur;
 if(x.status!=='fulfilled'&&a.status!=='fulfilled')netBar('אין כרגע חיבור לשרת של XPLAN, ולכן אי אפשר לשלוף תכניות. אם פתחתם את הקובץ בתוך אפליקציה, הורידו אותו ופתחו אותו ב-Chrome או ב-Edge. אחרת נסו שוב בעוד כמה דקות.');
 hint.textContent=(x.status!=='fulfilled'&&a.status!=='fulfilled')?'התכניות מ-XPLAN לא נטענו כרגע (XPLAN לא הגיב). התכניות משכבת הרשות זמינות.':(x.status!=='fulfilled'||a.status!=='fulfilled')?'חלק מהתכניות מ-XPLAN לא נטענו.':'';}
$('myWorks').addEventListener('change',async e=>{
 const v=e.target.value;if(!v)return;const hint=$('mwHint');hint.classList.remove('err');
 $('plnum').value='';closeSug();plMsg('');
 if(v[0]==='l'){const r=MN_LAYER[+v.slice(1)];
  const fc={type:'FeatureCollection',features:[{type:'Feature',properties:{name:r.n,num:r.num},geometry:{type:'MultiPolygon',coordinates:r.r}}]};
  setBoundary(fc,r.num?`${r.num} – ${r.n}`:r.n);mwNum=r.num||'';if(/^\d{3}-\d{7}$/.test(mwNum))selfNum=mwNum;
  hint.textContent=['שכבת הרשות',r.st,r.s,r.agr?'מס\' משרד החקלאות '+r.agr:'',r.d].filter(Boolean).join(' · ');
  if(shReady)shInit();return}
 if(v[0]==='x'){const r=MW.x[+v.slice(1)];hint.textContent='';return loadPlan(r)}
 const r=MW.a[+v.slice(1)],nm=String(r['שם_תכ']||'').trim(),num=String(r['מס_תו']||'').trim();
 hint.textContent=`טוען את הגבול של ${nm}…`;
 try{const j=await ags(MW_SVC,{objectIds:r.OBJECTID,outFields:'OBJECTID',returnGeometry:true,outSR:2039});
  if(!j.features||!j.features.length||!j.features[0].geometry)throw new Error('לא התקבל גבול למפעל');
  const fc={type:'FeatureCollection',features:j.features.map(f=>({type:'Feature',properties:{name:nm,num},geometry:esriToGeo(f.geometry)}))};
  setBoundary(fc,num?`${num} – ${nm}`:nm);mwNum=num;
  const yr=String(r['שנה']||'').trim(),pub=String(r['פרסו_1']||'').trim(),yp=String(r['יל_פר']||'').trim();
  hint.textContent=`מפעל מאושר${yr?' משנת '+yr:''}${pub?' · פורסם '+pub:''}${yp?' · י"פ '+yp:''}`;
  if(shReady)shInit();
 }catch(err){hint.textContent=err.message||'XPLAN לא מגיב כרגע. נסו שוב בעוד רגע.';hint.classList.add('err')}});
loadMyWorks();

$('plnum').addEventListener('input',()=>{clearTimeout(sugTimer);const v=$('plnum').value;
 if(normNum(v).length<3){sugSeq++;closeSug();plMsg('');return}
 sugTimer=setTimeout(()=>searchPlans(v),300)});
$('plnum').addEventListener('keydown',e=>{
 if(e.key==='ArrowDown'&&sugItems.length){e.preventDefault();sugIdx=(sugIdx+1)%sugItems.length;renderSug()}
 else if(e.key==='ArrowUp'&&sugItems.length){e.preventDefault();sugIdx=(sugIdx-1+sugItems.length)%sugItems.length;renderSug()}
 else if(e.key==='Enter'){e.preventDefault();plGo()}
 else if(e.key==='Escape'){closeSug()}});
$('plSug').addEventListener('mousedown',e=>{const o=e.target.closest('.opt');if(o){e.preventDefault();loadPlan(sugItems[+o.dataset.i])}else e.preventDefault()});
$('plSug').addEventListener('mouseover',e=>{const o=e.target.closest('.opt');if(o)preview(sugItems[+o.dataset.i])});
/* the chooser stays open until a choice, Esc, × or a click elsewhere on the page */
document.addEventListener('mousedown',e=>{if(sugItems.length&&!e.target.closest('.sugwrap'))closeSug()});
$('plnum').addEventListener('focus',()=>setTimeout(()=>$('plnum').select(),0));



function esriToGeo(g,conv=toWGS){
 if(!g||!g.rings)return null;const polys=[];
 g.rings.forEach(r=>{const w=r.map(conv);if(signedCW(r)||!polys.length)polys.push([w]);else polys[polys.length-1].push(w)});
 return polys.length===1?{type:'Polygon',coordinates:polys[0]}:{type:'MultiPolygon',coordinates:polys}}

/* ---------- classification ---------- */
function classify(a){
 const s=a.internet_short_status||'',st=a.station_desc||'',t=a.entity_subtype_desc||'',n=a.pl_number||'';
 const nat=/מתאר ארצית|מחוזית|לתשתית לאומית/.test(t)||/^(תמ"?א|תמ"?מ|תת"?ל)/.test(n);
 let cat;
 if(/נדח|דחיית|בוטל/.test(s))cat='rej';
 else if(st==='אישור'||/פרסום אישור|התכנית אושרה/.test(s))cat='ok';
 else if(st==='מסמך מדיניות'||st==='אחר')cat='rej';
 else cat='proc';
 return {cat,nat}}
function keyDate(a,cat){return cat==='ok'?(a.pl_date_8||a.pl_date_advertise||a.open_date||a.last_update_date):(a.depositing_date||a.pl_date_advertise||a.date_saf||a.receiving_date||a.last_update_date)}
/* detailed plans: what the planner designs by. National, district and key-map plans are out, and so are outline plans that cannot be built from */
const isDetailed=x=>!x.nat&&(x.src==='xplan'?!/לא ניתן להוציא/.test(x.plan_charactor_name||''):x.src==='rami'&&!x.outline);
const CATN={ok:'מאושרת',proc:'בהליכי תכנון',rej:'נדחתה / אחר'};

/* ---------- main query ---------- */
let plans=[], sortK='cat', sortDir=1, selId=null;
const cmpSet=new Map();
$('go').onclick=run;
async function run(){
 if(!boundary)return;
 $('go').disabled=true;document.querySelectorAll('.exp').forEach(b=>b.disabled=true);
 clearCmpUI();plansLayer.clearLayers();plans=[];render();prog(2);
 try{
  const buf=Math.max(0,+$('buf').value||0);
  const qbase=()=>{const {g,simp}=geomParam();const p={geometry:g,geometryType:'esriGeometryPolygon',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:'1=1'};if(buf>0){p.distance=buf;p.units='esriSRUnit_Meter'}return {p,simp}};
  setStatus('מאתר תכניות בתחום…');const oldReady=oldLoad();
  let {p,simp}=qbase();
  const ids=(await ags(1,{...p,returnIdsOnly:true})).objectIds||[];
  ({p,simp}=qbase());lastP=p;
  await oldReady;
  if(!ids.length&&!oldNear().length){setStatus('לא נמצאו תכניות בתחום');prog(null);$('go').disabled=false;return}
  const B=useJsonp?60:150, feats=[];
  for(let i=0;i<ids.length;i+=B){
   setStatus(`שולף נתוני תכניות ${Math.min(i+B,ids.length)} מתוך ${ids.length}…`);prog(5+70*i/ids.length);
   const j=await ags(1,{objectIds:ids.slice(i,i+B).join(','),outFields:'*',returnGeometry:true,outSR:2039,maxAllowableOffset:2,geometryPrecision:1});
   feats.push(...(j.features||[]))}
  const bUnion=unionOf(boundary), bTest=buf>0?turf.buffer(bUnion,buf,{units:'meters'}):bUnion;
  setStatus('מחשב חפיפות…');prog(78);
  const ovOf=geo=>{if(!geo||!bUnion)return null;try{const it=turf.intersect({type:'Feature',geometry:geo,properties:{}},bUnion);const pa=turf.area(geo);return it&&pa?Math.min(100,100*turf.area(it)/pa):0}catch(e){return null}};
  plans=feats.filter(f=>f.attributes.pl_number!==selfNum).map(f=>{const a=f.attributes,{cat,nat}=classify(a),geo=esriToGeo(f.geometry);
   const d=keyDate(a,cat);
   return {...a,id:'x'+a.objectid,src:'xplan',geo,ringsITM:f.geometry&&f.geometry.rings,cat,nat,ovPct:ovOf(geo),stage:a.internet_short_status||a.station_desc||'',dateSort:d||0,date:fmtD(d),type:a.entity_subtype_desc||'',town:a.plan_county_name||a.jurstiction_area_name||'',area:a.pl_area_dunam,luOver:''}});
  if(simp)plans=plans.filter(x=>{try{return !x.geo||turf.booleanIntersects({type:'Feature',geometry:x.geo,properties:{}},bTest)}catch(e){return true}});
  setStatus('שולף תמ"א / תמ"מ / תת"ל ומפעלי ניקוז…');prog(80);
  try{const seen=new Map();
   for(const [l,tp] of [[1,'תמ"א'],[4,'תמ"מ'],[7,'תת"ל']]){const j=await ags('plan_index/MapServer/'+l,{...p,outFields:'*',returnGeometry:true,outSR:2039,maxAllowableOffset:5,geometryPrecision:1});
    (j.features||[]).forEach(f=>{const a=f.attributes,num=(String(a.adress||'').trim()||a.label||'').replace(/\s+/g,' '),key=num+'|'+a.name;const rg=f.geometry&&f.geometry.rings||[];
     /* one plan may span several sheets: join their outlines */
     if(seen.has(key)){const o=seen.get(key);o.ringsITM=[...(o.ringsITM||[]),...rg];return}
     const st=String(a.status||''),o={id:'i'+l+'_'+a.FID,src:'index',geo:null,ringsITM:rg,cat:/מאושר/.test(st)?'ok':/נדח|בוטל/.test(st)?'rej':'proc',nat:true,ovPct:null,pl_number:num,pl_name:a.name+(a.tasrit&&a.tasrit.trim()?' ('+a.tasrit.trim()+')':''),stage:st,station_desc:st,dateSort:0,date:'',type:tp+' (מפת מפתח)',town:'',area:null,luOver:'',pl_url:''};seen.set(key,o);plans.push(o)})}
   for(const o of seen.values()){if(!o.ringsITM.length){o.ringsITM=null;continue}o.geo=esriToGeo({rings:o.ringsITM});o.ovPct=ovOf(o.geo)}
  }catch(e){console.warn(e);toast('לא ניתן היה לשלוף תכניות ארציות/מחוזיות')}
  try{const j=await ags('tochniot_mifalei_nikuz_hok_hanikuz/MapServer/0',{...p,outFields:'*',returnGeometry:true,outSR:2039,maxAllowableOffset:2});
   (j.features||[]).forEach(f=>{const a=f.attributes,geo=esriToGeo(f.geometry),num=String(a['מס_תו']||'').trim();
    plans.push({id:'n'+a.OBJECTID,src:'nikuz',geo,ringsITM:f.geometry&&f.geometry.rings,cat:'ok',nat:false,ovPct:ovOf(geo),pl_number:num||'מפעל ניקוז',pl_name:'מפעל ניקוז: '+(a['שם_תכ']||a['שם_נח']||''),stage:'מאושר לפי חוק הניקוז',station_desc:'אישור',dateSort:a['שנה']?Date.UTC(a['שנה'],0,1):0,date:String(a['פרסו_1']||a['שנה']||'').trim(),type:'מפעל ניקוז (חוק הניקוז)',town:'רשות ניקוז '+(a['שם_רנ']||''),area:a.Shape_Area?a.Shape_Area/1000:null,luOver:'',pl_url:''})})
  }catch(e){console.warn(e)}
  if($('lu').checked){setStatus('שולף ייעודי קרקע בחפיפה…');prog(85);try{await landUses(p)}catch(e){console.warn(e);toast('לא ניתן היה לשלוף ייעודי קרקע')}}
  oldPush();rankStrength();drawPlans();render();prog(null);
  if($('lu').checked&&!focusOn&&!map.hasLayer(LU)){LU.addTo(map);$('luOn').checked=true}
  if($('lu').checked){try{const bb=L.geoJSON(boundary).getBounds(),a=toITM([bb.getWest(),bb.getSouth()]),b=toITM([bb.getEast(),bb.getNorth()]);const cj=await ags(4,{geometry:[a[0],a[1],b[0],b[1]].join(','),geometryType:'esriGeometryEnvelope',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:'1=1',returnCountOnly:true});if(cj&&cj.count===0){luMissing=true;toast('XPLAN לא מחזיר כרגע ייעודי קרקע לאזור הזה.')}else luMissing=false}catch(e){}}
  $('lgCard').hidden=false;
  areaCells=null;fillCmpSelect();
  const c=k=>plans.filter(x=>k==='nat'?x.nat:(!x.nat&&x.cat===k)).length;
  setStatus(`נמצאו ${plans.length} תכניות`+(luMissing?' · XPLAN לא החזיר ייעודי קרקע לאזור':'')+(useJsonp?' (חיבור JSONP)':'')+(simp?' · הגבול פושט לצורך השליפה ותוצאות סוננו לפי הגבול המקורי':''));
  document.querySelectorAll('.exp').forEach(b=>b.disabled=!plans.length);
 }catch(e){console.error(e);setStatus(e.message||String(e),true);prog(null)}
 $('go').disabled=false}
function unionOf(fc){let u=null;for(const f of fc.features){try{u=u?turf.union(u,f):f}catch(e){u=u||f}}return u}
let luMissing=false;
async function landUses(p){
 const map2={};let off=0;
 for(let k=0;k<40;k++){
  const j=await ags(4,{...p,outFields:'pl_number,mavat_name',returnGeometry:false,returnDistinctValues:true,orderByFields:'pl_number,mavat_name',resultOffset:off,resultRecordCount:1000});
  (j.features||[]).forEach(f=>{const a=f.attributes;if(!a.pl_number||!a.mavat_name)return;(map2[a.pl_number]=map2[a.pl_number]||new Set()).add(a.mavat_name)});
  if(!j.exceededTransferLimit||!(j.features||[]).length)break;off+=j.features.length}
 plans.forEach(x=>{x.luOver=map2[x.pl_number]?[...map2[x.pl_number]].join(', '):''})}

/* ---------- map drawing ---------- */
let lyrById={},selNat=null;
function drawPlans(){
 drawOldLU();
 plansLayer.clearLayers();natLayer.clearLayers();if(selNat){map.removeLayer(selNat);selNat=null}lyrById={};
 [...plans].sort((a,b)=>(b.geo?turf.area(b.geo):0)-(a.geo?turf.area(a.geo):0)).forEach(x=>{if(!x.geo)return;
  const c=x.nat?COL.nat:COL[x.cat];
  const l=L.geoJSON(x.geo,{style:{color:c,weight:1.2,opacity:.8,fillColor:c,fillOpacity:.03,dashArray:x.nat?'4 4':null}});
  l.on('click',()=>select(x.id,false));
  /* index-map outlines can cover the whole country: separate layer, off by default, line only */
  if(x.src==='index'){l.setStyle({fill:false});l.addTo(natLayer)}else l.addTo(plansLayer);lyrById[x.id]=l});
 bndLayer.bringToFront?.();bndLayer.eachLayer(l=>l.bringToFront&&l.bringToFront())}
function select(id,zoom){selId=id;render();const l=lyrById[id];if(selNat){map.removeLayer(selNat);selNat=null}if(l){if(natLayer.hasLayer(l)&&!map.hasLayer(natLayer))(selNat=l).addTo(map);if(zoom){map.fitBounds(l.getBounds(),{maxZoom:16});const x=plans.find(p=>p.id===id);if(x)L.popup({maxWidth:340}).setLatLng(l.getBounds().getCenter()).setContent(`<div dir="rtl" class="pp"><b>${esc(x.pl_number)}</b><br>${esc(x.pl_name)}<br>${esc(CATN[x.cat])} · ${esc(x.stage)} ${esc(x.date)}${x.pl_url?`<br><a href="${esc(x.pl_url)}" target="_blank" rel="noopener">פתח במבא"ת</a>`:''}</div>`).openOn(map)}
 Object.values(lyrById).forEach(o=>o.setStyle({weight:1.5}));l.setStyle({weight:4})}
 const tr=document.querySelector(`tr[data-id="${CSS.escape(id)}"]`);if(tr&&!zoom)tr.scrollIntoView({block:'nearest'})}

/* ---------- table ---------- */
const filterOf=()=>{const f=$('fcat').value,q=$('q').value.trim().toLowerCase();
 return plans.filter(x=>(f==='all'||(f==='nat'?x.nat:(x.cat===f&&!x.nat)))&&(!q||[x.pl_number,x.pl_name,x.town,x.luOver,x.stage,x.type,x.pl_objectives].join(' ').toLowerCase().includes(q)))};
function render(){
 const cnt=k=>plans.filter(x=>k==='nat'?x.nat:(!x.nat&&x.cat===k)).length;
 $('nOk').textContent=plans.length?cnt('ok'):'–';$('nProc').textContent=plans.length?cnt('proc'):'–';$('nRej').textContent=plans.length?cnt('rej'):'–';$('nNat').textContent=plans.length?cnt('nat'):'–';
 document.querySelectorAll('.stat').forEach(s=>s.classList.toggle('on',s.dataset.f===$('fcat').value));
 if(!plans.length){$('cnt').textContent='';return}
 const ord={ok:0,proc:1,rej:2};
 const rows=filterOf().sort((a,b)=>{let va=a[sortK],vb=b[sortK];if(sortK==='cat'){va=ord[a.cat]*1e14-(a.dateSort||0)/1e3;vb=ord[b.cat]*1e14-(b.dateSort||0)/1e3}
  if(va==null)va='';if(vb==null)vb='';return (typeof va==='number'&&typeof vb==='number'?va-vb:String(va).localeCompare(String(vb),'he'))*sortDir});
 $('cnt').textContent=`מוצגות ${rows.length} מתוך ${plans.length}`;renderLegend();
 $('tb').innerHTML=rows.length?rows.map(x=>`<tr data-id="${esc(x.id)}" class="${x.id===selId?'sel':''}"><td class="num">${esc(x.pl_number)}</td><td>${esc(x.pl_name)}<div class="obj">${esc((x.pl_objectives||'').split('^')[1]||'').slice(0,220)}</div></td>
  <td><span class="tag ${x.cat}">${esc(CATN[x.cat])}</span>${x.nat?'<div class="hint">ארצית/מחוזית</div>':''}</td><td>${esc(x.stage)}</td><td class="dt">${esc(x.date)}</td><td>${esc(x.type)}</td><td>${esc(x.town)}</td><td>${esc(x.luOver)}</td>
  <td class="dt">${x.ovPct==null?'':x.ovPct.toFixed(x.ovPct<1?2:0)+'%'}</td><td class="dt">${x.area==null?'':Number(x.area).toLocaleString('he-IL',{maximumFractionDigits:1})}</td>
  <td>${x.pl_url?`<a href="${esc(x.pl_url)}" target="_blank" rel="noopener">מבא"ת</a>`:x.planId?`<a href="https://www.govmap.gov.il/?app=app07&ma=${esc(x.planId)}" target="_blank" rel="noopener">GovMap</a>`:`<a href="#" data-ext="mavat" data-num="${esc(x.pl_number)}" title="מעתיק את המספר ופותח את החיפוש">חפש במבא"ת</a>`}</td><td>${x.ringsITM?`<button class="cmpb sec${cmpSet.has(x.id)?' on':''}" data-c="${esc(x.id)}" title="הוסף / הסר מההשוואה">${cmpSet.has(x.id)?'✓ בהשוואה':'השווה'}</button>`:''}</td></tr>`).join(''):'<tr><td colspan="12" class="empty">אין תכניות לסינון הזה</td></tr>'}
$('tb').onclick=e=>{const cb=e.target.closest('.cmpb');if(cb){compareById(cb.dataset.c);return}if(e.target.closest('a'))return;const tr=e.target.closest('tr[data-id]');if(tr)select(tr.dataset.id,true)};
document.querySelectorAll('th[data-k]').forEach(th=>th.onclick=()=>{const k=th.dataset.k;sortDir=sortK===k?-sortDir:1;sortK=k;render()});
$('fcat').onchange=render;$('q').oninput=render;
document.querySelectorAll('.stat').forEach(s=>s.onclick=()=>{$('fcat').value=$('fcat').value===s.dataset.f?'all':s.dataset.f;render()});

