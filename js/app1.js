
const SVC='https://ags.iplan.gov.il/arcgisiplan/rest/services/PlanningPublic/Xplan/MapServer/';
proj4.defs('EPSG:2039','+proj=tmerc +lat_0=31.7343936111111 +lon_0=35.2045169444444 +k=1.0000067 +x_0=219529.584 +y_0=626907.39 +ellps=GRS80 +towgs84=-24.0024,-17.1032,-17.8444,-0.33077,-1.85269,1.66969,5.4248 +units=m +no_defs');
const toITM=c=>proj4('EPSG:4326','EPSG:2039',[c[0],c[1]]);
const toWGS=c=>proj4('EPSG:2039','EPSG:4326',[c[0],c[1]]);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtD=ms=>{if(!ms)return'';const d=new Date(ms);return String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear()};
const toast=t=>{const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',2600)};
/* progress is shown both under the fetch button and next to the export buttons */
const setStatus=(t,err)=>['status','exStatus'].forEach(i=>{$(i).textContent=t||(i==='exStatus'?'כדי לייצא: בחרו גבול תכנית ולחצו "שלוף תכניות".':'');$(i).className=err?'err':''});
const prog=p=>['bar','exBar'].forEach(i=>{$(i).style.display=p==null?'none':'block';$(i).firstElementChild.style.width=(p||0)+'%'});

/* ---------- map ---------- */
const map=L.map('map',{preferCanvas:true}).setView([31.25,34.75],10);
$('map').setAttribute('dir','ltr');
/* basemaps: each kind has a chain of providers; if one is blocked on this computer (firewall / browser tracking-prevention) we switch automatically to the next */
const ESRI_T='https://server.arcgisonline.com/ArcGIS/rest/services/';
const BASES={
 'מפה':[
  ['Esri רחובות',ESRI_T+'World_Street_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19,attribution:'מפה: Esri, HERE, Garmin, © OpenStreetMap'}],
  ['CARTO',"https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",{maxZoom:20,attribution:'© OpenStreetMap © CARTO'}],
  ['Esri טופוגרפית',ESRI_T+'World_Topo_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19,attribution:'מפה: Esri'}],
  ['OpenStreetMap','https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}]],
 'תצ"א':[
  ['Esri תצ"א',ESRI_T+'World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19,attribution:'תצ"א: Esri, Maxar'}],
  ['Esri תצ"א (שרת חלופי)','https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19,attribution:'תצ"א: Esri, Maxar'}]]};
let baseKind='מפה',baseIdx=0,baseLayer=null;
function setBase(kind,idx=0){
 if(baseLayer)map.removeLayer(baseLayer);baseKind=kind;baseIdx=idx;
 const [nm,url,opt]=BASES[kind][idx];let ok=0,bad=0;const L1=L.tileLayer(url,{...opt,crossOrigin:true});baseLayer=L1;
 L1.on('tileload',()=>{ok++;const n=document.getElementById('bmNote');if(n&&ok===1)n.textContent=idx?'רקע: '+nm:''});
 L1.on('tileerror',()=>{bad++;if(!ok&&bad>=3&&baseLayer===L1){
   if(idx+1<BASES[kind].length){setBase(kind,idx+1)}
   else{const n=document.getElementById('bmNote');if(n)n.textContent='הרקע חסום במחשב הזה'}}});
 L1.addTo(map);L1.bringToBack()}
setBase('מפה');
/* keep the map sized to its box (otherwise only part of the tiles load after layout changes) */
try{new ResizeObserver(()=>map.invalidateSize()).observe($('map'))}catch(e){}
setTimeout(()=>map.invalidateSize(),300);
map.createPane('lu').style.zIndex=350;map.createPane('ex').style.zIndex=360;
/* land-use layer rendered by XPLAN's own server (official symbology) */
/* A server picture of the current view. While a new one is on its way the previous picture stays exactly where it belongs
   and zooms with the map; the two are swapped only once the new one has arrived. */
const viewImages=new Set();
function luNote(){const n=document.getElementById('luNote');if(!n)return;const st=[...viewImages].filter(v=>v._map).map(v=>v.state),f=st.filter(s=>s==='fail').length,w=st.includes('wait');
 n.hidden=!f&&!w;n.classList.toggle('bad',!w&&!!f);n.innerHTML=w?'טוען ייעודי קרקע מ-XPLAN…':f?'XPLAN לא החזיר את ייעודי הקרקע. <button type="button" id="luRetry">נסו שוב</button>':'';
 const b=document.getElementById('luRetry');if(b)b.onclick=()=>viewImages.forEach(v=>{if(v._map&&v.state==='fail')v.refresh()})}
const ViewImage=L.Layer.extend({
 initialize(urlOf,o){this.urlOf=urlOf;L.setOptions(this,o)},
 getEvents(){return {moveend:this.later,resize:this.later}},
 onAdd(){this.refresh()},
 onRemove(){this.say('');clearTimeout(this.t);[this.cur,this.next].forEach(x=>x&&x.remove());this.cur=this.next=null},
 later(){clearTimeout(this.t);this.t=setTimeout(()=>this.refresh(),200)},
 /* 'wait' while a picture is on its way, 'fail' after three tries: XPLAN is often slow, and an empty map should say why */
 say(s){this.state=s;luNote()},
 refresh(k=0){if(!this._map)return this;clearTimeout(this.t);if(this.next)this.next.remove();viewImages.add(this);this.say('wait');
  const m=this._map,n=this.next=L.imageOverlay(this.urlOf(m),m.getBounds(),{...this.options,opacity:0});
  n.once('load',()=>{if(this.next!==n)return;if(this.cur)this.cur.remove();this.cur=n;this.next=null;n.setOpacity(this.options.opacity);this.say('')});
  n.once('error',()=>{if(this.next!==n)return;n.remove();this.next=null;if(!this._map)return;if(k<2)this.t=setTimeout(()=>this.refresh(k+1),2500*(k+1));else this.say('fail')});
  n.addTo(m);return this},
 setOpacity(v){this.options.opacity=v;if(this.cur)this.cur.setOpacity(v);return this}});
const viewExport=(m,base,q)=>{const b=m.getBounds(),s=m.getSize(),P=L.CRS.EPSG3857,sw=P.project(b.getSouthWest()),ne=P.project(b.getNorthEast());
 return base+'export?'+new URLSearchParams({bbox:[sw.x,sw.y,ne.x,ne.y].join(','),bboxSR:3857,imageSR:3857,size:s.x+','+s.y,format:'png32',transparent:true,dpi:96,f:'image',...q})};
let LUSRC={u:SVC,l:'show:4'};
const LU=new ViewImage(m=>viewExport(m,LUSRC.u,{layers:LUSRC.l}),{pane:'lu',opacity:.6,interactive:false});

const plansLayer=L.featureGroup().addTo(map), natLayer=L.featureGroup().addTo(map), bndLayer=L.featureGroup().addTo(map), drawn=new L.FeatureGroup().addTo(map);
const lc=L.control.layers(null,{'ייעודי קרקע (XPLAN)':LU,'תכניות בתחום':plansLayer,'ארציות ומחוזיות (מפות מפתח)':natLayer,'גבול התכנית':bndLayer},{position:'topleft'}).addTo(map);
/* quick toolbar: basemap switch + land-use toggle + opacity */
const tb=L.control({position:'topright'});
tb.onAdd=()=>{const d=L.DomUtil.create('div','mapbar');d.setAttribute('dir','rtl');
 d.innerHTML='<button type="button" data-b="מפה" class="on">מפה</button><button type="button" data-b="תצ&quot;א">תצ"א</button><span class="sep"></span><label><input type="checkbox" id="luOn"> ייעודי קרקע</label><input type="range" id="luOp" min="10" max="100" value="60" title="שקיפות ייעודי קרקע" aria-label="שקיפות ייעודי קרקע"><span class="sep"></span><label title="מוצג מזום קרוב בלבד"><input type="checkbox" id="parOn"> גושים וחלקות</label><span id="bmNote" class="bmnote"></span><div id="luNote" class="lunote" role="status" hidden></div>';
 L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);
 d.querySelectorAll('[data-b]').forEach(bt=>bt.onclick=()=>{setBase(bt.dataset.b);d.querySelectorAll('[data-b]').forEach(x=>x.classList.toggle('on',x===bt))});
 d.querySelector('#luOn').onchange=e=>{if(focusOn){focusLU=e.target.checked;drawCmpAll(false);return}e.target.checked?LU.addTo(map):map.removeLayer(LU)};
 d.querySelector('#luOp').oninput=e=>{LU.setOpacity(e.target.value/100);focusOv.forEach(o=>o.setOpacity(e.target.value/100))};
 d.querySelector('#parOn').onchange=e=>{if(e.target.checked){parLayer.addTo(map);refreshParcels()}else map.removeLayer(parLayer)};return d};
tb.addTo(map);
map.on('overlayadd overlayremove',e=>{if(e.layer===LU&&!focusOn)$('luOn').checked=map.hasLayer(LU)});
/* click on map: what is here (plans + land use, straight from XPLAN) */
map.on('click',async e=>{
 const c=toITM([e.latlng.lng,e.latlng.lat]);const pt=turf.point([e.latlng.lng,e.latlng.lat]);
 const here=plans.filter(x=>x.geo&&(()=>{try{return turf.booleanPointInPolygon(pt,{type:'Feature',geometry:x.geo,properties:{}})}catch(_){return false}})());
 const pop=L.popup({maxWidth:360}).setLatLng(e.latlng).setContent(`<div dir="rtl" class="pp">${auHere(toITM([e.latlng.lng,e.latlng.lat]))}טוען…</div>`).openOn(map);
 let luHtml='';
 try{const j=await ags(4,{geometry:c.join(','),geometryType:'esriGeometryPoint',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:'1=1',outFields:'pl_number,mavat_name,mavat_code,station_desc,last_update_date',returnGeometry:false});
  /* order by precedence: approved first, later approval first; cells that only defer to another plan (995/999) never prevail */
  const pd=n=>{const x=plans.find(p=>p.pl_number===n);return x?apprDate(x):0};
  const rows=(j.features||[]).map(f=>f.attributes).concat(oldAt(c)).map(a=>({...a,ap:a.station_desc==='אישור',d:pd(a.pl_number)||a.last_update_date||0,defer:[995,999].includes(+a.mavat_code)}))
   .sort((a,b)=>(b.ap-a.ap)||(a.defer-b.defer)||(b.d-a.d));
  const win=rows.find(r=>r.ap&&!r.defer);
  luHtml=rows.length?(win?`<b>הייעוד החל כאן:</b> <span class="win">${esc(win.mavat_name)}</span> <span class="hint">לפי <span class="ltr">${esc(win.pl_number)}</span>, התכנית המאושרת המאוחרת בנקודה</span>`:'<b>אין ייעוד מאושר מקוון בנקודה</b>')+
   '<div class="hint" style="margin-top:6px">כל הייעודים בנקודה, מהגובר לנגבר:</div><ul>'+rows.map(a=>`<li${a===win?' style="font-weight:700"':''}>${esc(a.mavat_name)} <span class="hint">— <span class="ltr">${esc(a.pl_number)}</span> (${esc(a.station_desc)})</span></li>`).join('')+'</ul>':'<div class="hint">אין ייעוד קרקע מקוון בנקודה זו. ייתכן שחלה כאן תכנית ישנה שאינה מקוונת.</div>'}catch(err){luHtml='<div class="hint">לא ניתן לשלוף ייעודי קרקע</div>'}
 const plHtml=here.length?'<b>תכניות בתחום בנקודה</b><ul>'+here.sort((a,b)=>(a.strength??1e9)-(b.strength??1e9)).map(x=>`<li><a href="#" data-sel="${esc(x.id)}">${esc(x.pl_number)}</a> ${esc(x.pl_name)} <span class="tag ${x.cat}">${esc(CATN[x.cat])}</span>${x.ringsITM?` <a href="#" data-cmp="${esc(x.id)}">השווה</a>`:''}</li>`).join('')+'</ul>':'';
 pop.setContent(`<div dir="rtl" class="pp">${auHere(c)}${plHtml}${luHtml}<div class="hint">ITM: ${Math.round(c[0])}, ${Math.round(c[1])} · <a href="https://www.govmap.gov.il/?c=${Math.round(c[0])},${Math.round(c[1])}&z=8" target="_blank" rel="noopener">פתח ב-GovMap</a></div></div>`);
 setTimeout(()=>{document.querySelectorAll('.pp [data-sel]').forEach(a=>a.onclick=ev=>{ev.preventDefault();select(a.dataset.sel,false)});document.querySelectorAll('.pp [data-cmp]').forEach(a=>a.onclick=ev=>{ev.preventDefault();map.closePopup();addCmp([a.dataset.cmp])})},0)});
map.addControl(new L.Control.Draw({draw:{polyline:false,circle:false,marker:false,circlemarker:false,rectangle:true,polygon:{allowIntersection:false}},edit:{featureGroup:drawn,edit:false,remove:false}}));
map.on(L.Draw.Event.CREATED,e=>{drawn.clearLayers();setBoundary({type:'FeatureCollection',features:[e.layer.toGeoJSON()]},'פוליגון שצויר')});
const lg=L.control({position:'bottomright'});
lg.onAdd=()=>{const d=L.DomUtil.create('div','legend');d.innerHTML='<div><i style="background:var(--bnd)"></i>גבול התכנית</div><div><i style="background:var(--ok)"></i>מאושרת</div><div><i style="background:var(--proc)"></i>בהליכי תכנון</div><div><i style="background:var(--rej)"></i>נדחתה / אחר</div><div><i style="background:var(--nat)"></i>ארצית / מחוזית</div>';return d};
lg.addTo(map);
const COL={ok:'#1f6fd1',proc:'#e07b00',rej:'#8c8c8c',nat:'#7a3fa0'};

/* ---------- ArcGIS requests (fetch POST, fallback JSONP) ---------- */
let useJsonp=false, jpN=0;
function jsonp(url,params){return new Promise((res,rej)=>{const cb='__xp'+(++jpN);const s=document.createElement('script');
 const t=setTimeout(()=>{cleanup();rej(new Error('תם הזמן לתשובה מהשרת'))},90000);
 function cleanup(){clearTimeout(t);delete window[cb];s.remove()}
 window[cb]=d=>{cleanup();res(d)};s.onerror=()=>{cleanup();rej(new Error('השרת של XPLAN לא זמין'))};
 s.src=url+'?'+new URLSearchParams({...params,f:'json',callback:cb});document.head.appendChild(s)})}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function ags(layer,params){
 const url=(typeof layer==='number'?SVC+layer:/^https?:/.test(layer)?layer:SVC.replace('Xplan/MapServer/','')+layer)+'/query';let j,lastErr;
 if(!useJsonp){
  /* XPLAN is sometimes slow or drops requests: retry before falling back to JSONP */
  for(let k=0;k<3&&!j;k++){try{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),90000);
    const r=await fetch(url,{method:'POST',body:new URLSearchParams({...params,f:'json'}),signal:ac.signal});clearTimeout(t);
    if(!r.ok)throw new Error('HTTP '+r.status);j=await r.json()}catch(e){lastErr=e;if(k<2)await sleep(1500*(k+1))}}
  if(!j){try{j=await jsonp(url,params);useJsonp=true}catch(e){throw new Error('XPLAN לא מגיב כרגע. נסו שוב בעוד כמה דקות.')}}
 }else{for(let k=0;k<2&&!j;k++){try{j=await jsonp(url,params)}catch(e){lastErr=e;if(k<1)await sleep(2000)}}if(!j)throw new Error('XPLAN לא מגיב כרגע. נסו שוב בעוד כמה דקות.')}
 if(j&&j.error)throw new Error('שגיאת XPLAN: '+(j.error.message||'')+' '+((j.error.details||[]).join(' ')));
 return j}

/* ---------- boundary handling ---------- */
let boundary=null, bndName='', bndRingsITM=[], selfNum='', mwNum='';
const isProjected=gj=>{let p=false;turf.coordEach(gj,c=>{if(Math.abs(c[0])>180||Math.abs(c[1])>90)p=true});return p};
function toPolys(gj){
 const out=[];
 const add=(g,props)=>{if(!g)return;
  if(g.type==='Polygon'||g.type==='MultiPolygon')out.push({type:'Feature',properties:props||{},geometry:g});
  else if(g.type==='LineString'&&g.coordinates.length>=3){const c=g.coordinates.slice();const a=c[0],b=c[c.length-1];if(a[0]!==b[0]||a[1]!==b[1])c.push(a);out.push({type:'Feature',properties:props||{},geometry:{type:'Polygon',coordinates:[c]}})}
  else if(g.type==='MultiLineString')g.coordinates.forEach(cc=>add({type:'LineString',coordinates:cc},props));
  else if(g.type==='GeometryCollection')g.geometries.forEach(x=>add(x,props))};
 (gj.type==='FeatureCollection'?gj.features:gj.type==='Feature'?[gj]:[{type:'Feature',geometry:gj}]).forEach(f=>add(f.geometry,f.properties));
 return {type:'FeatureCollection',features:out}}
function setBoundary(gj,name){
 let fc=toPolys(gj);
 if(!fc.features.length){setStatus('לא נמצא פוליגון בקובץ',true);return}
 if(isProjected(fc)){fc=JSON.parse(JSON.stringify(fc));turf.coordEach(fc,c=>{const w=toWGS(c);c[0]=w[0];c[1]=w[1]})}
 boundary=fc;bndName=name||'';selfNum='';mwNum='';myAreaC=null;myCellsC=null;areaCells=null;
 bndRingsITM=[];
 fc.features.forEach(f=>{const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  polys.forEach(p=>p.forEach((ring,i)=>{let r=ring.map(c=>toITM(c).map(v=>Math.round(v*100)/100));const cw=signedCW(r);if((i===0&&!cw)||(i>0&&cw))r=r.reverse();bndRingsITM.push(r)}))});
 bndLayer.clearLayers();L.geoJSON(fc,{style:{color:'#d0021b',weight:3,fill:false,dashArray:'8 5'}}).addTo(bndLayer);
 map.fitBounds(bndLayer.getBounds(),{padding:[30,30]});
 const a=turf.area(fc)/1000;
 $('bndInfo').textContent=`✓ ${name||'גבול'} · ${fc.features.length} פוליגונים · ${a.toLocaleString('he-IL',{maximumFractionDigits:0})} דונם`;
 $('go').disabled=false;setStatus('');eState();if(typeof shReady!=='undefined'&&shReady)shInit();if(typeof auCheck==='function')auCheck()}
const signedCW=r=>{let s=0;for(let i=0;i<r.length-1;i++)s+=(r[i+1][0]-r[i][0])*(r[i+1][1]+r[i][1]);return s>0};
function dp(pts,tol){if(pts.length<5||tol<=0)return pts;const keep=new Uint8Array(pts.length);keep[0]=keep[pts.length-1]=1;const st=[[0,pts.length-1]];
 while(st.length){const[a,b]=st.pop();let mx=0,ix=-1;const[x1,y1]=pts[a],[x2,y2]=pts[b];const dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy||1e-9;
  for(let i=a+1;i<b;i++){const[x,y]=pts[i];let t=((x-x1)*dx+(y-y1)*dy)/L2;t=Math.max(0,Math.min(1,t));const ex=x1+t*dx-x,ey=y1+t*dy-y,d=ex*ex+ey*ey;if(d>mx){mx=d;ix=i}}
  if(mx>tol*tol){keep[ix]=1;st.push([a,ix],[ix,b])}}
 const o=pts.filter((_,i)=>keep[i]);return o.length>=4?o:pts}
function geomParam(){
 if(!useJsonp)return {g:JSON.stringify({rings:bndRingsITM,spatialReference:{wkid:2039}}),simp:false};
 for(const tol of [0,1,3,10,25,50,100,250]){const rings=bndRingsITM.map(r=>dp(r,tol));const g=JSON.stringify({rings:rings.map(r=>r.map(c=>[Math.round(c[0]),Math.round(c[1])])),spatialReference:{wkid:2039}});
  if(encodeURIComponent(g).length<6500)return {g,simp:tol>0}}
 throw new Error('הגבול מורכב מדי לשליפה מקובץ מקומי. נסו פוליגון פשוט יותר.')}

/* ---------- file readers ---------- */
/* Shapefiles in the Israeli grid are read as they are and converted by toWGS: the .prj has no datum shift in it, and letting
   the reader use it puts everything about 77 m off. Any other coordinate system is still converted by its .prj. */
const prjITM=t=>/Israel[_ ](TM|1993)|Israeli[_ ]TM|"2039"|,2039\]/i.test(t||'');
async function readShpSet(s){const prj=s.prj?await s.prj():undefined,geoms=shp.parseShp(await s.shp(),prj&&!prjITM(prj)?prj:undefined);
 return s.dbf?shp.combine([geoms,shp.parseDbf(await s.dbf(),s.cpg?await s.cpg():undefined)]):{type:'FeatureCollection',features:geoms.map(g=>({type:'Feature',properties:{},geometry:g}))}}
const shpSets=(list,bin,txt)=>{const by={};list.forEach(([path,o])=>{const m=path.match(/^(.*)\.(shp|dbf|prj|cpg)$/i);if(m&&!/__MACOSX/.test(path))(by[m[1]]=by[m[1]]||{})[m[2].toLowerCase()]=o});
 return Object.entries(by).filter(([,x])=>x.shp).map(([k,x])=>({name:k.split('/').pop(),mod:+(x.shp.lastModified||x.shp.date||0),shp:()=>bin(x.shp),dbf:x.dbf&&(()=>bin(x.dbf)),prj:x.prj&&(()=>txt(x.prj)),cpg:x.cpg&&(()=>txt(x.cpg))}))};
const shpSetsOfFiles=files=>shpSets([...files].map(f=>[f.name,f]),f=>f.arrayBuffer(),f=>f.text());
async function shpSetsOfZip(buf){const z=await JSZip.loadAsync(buf);return shpSets(Object.entries(z.files),f=>f.async('arraybuffer'),f=>f.async('string'))}
async function parseGeoFiles(files){
 files=[...files];if(!files.length)throw new Error('לא נבחר קובץ');
 const by=ext=>files.find(f=>f.name.toLowerCase().endsWith(ext));
 const nm=files[0].name.replace(/\.[^.]+$/,'');
 if(by('.zip')){const buf=await by('.zip').arrayBuffer(),sets=await shpSetsOfZip(buf);
  if(!sets.length){const r=await shp(buf);return {fc:Array.isArray(r)?{type:'FeatureCollection',features:r.flatMap(x=>x.features)}:r,name:nm}}
  const one=sets.find(x=>/kavim[ _]kchulim/i.test(x.name));/* ILA package: only the blue line is the boundary */
  const r=[];for(const x of one?[one]:sets){const fc=await readShpSet(x);
   /* layers in different coordinate systems cannot be mixed: bring each to WGS84 */
   if(sets.length>1&&isProjected(fc))turf.coordEach(fc,c=>{const w=toWGS(c);c[0]=w[0];c[1]=w[1]});r.push(fc)}
  return {fc:{type:'FeatureCollection',features:r.flatMap(x=>x.features)},name:nm}}
 if(by('.shp'))return {fc:await readShpSet(shpSetsOfFiles(files)[0]),name:nm};
 if(by('.kmz')){const z=await JSZip.loadAsync(await by('.kmz').arrayBuffer());const k=Object.keys(z.files).find(n=>n.toLowerCase().endsWith('.kml'));
  return {fc:toGeoJSON.kml(new DOMParser().parseFromString(await z.file(k).async('string'),'text/xml')),name:nm}}
 if(by('.kml'))return {fc:toGeoJSON.kml(new DOMParser().parseFromString(await by('.kml').text(),'text/xml')),name:nm};
 if(by('.geojson')||by('.json'))return {fc:JSON.parse(await (by('.geojson')||by('.json')).text()),name:nm};
 if(by('.dxf')){const P=window.DxfParser.default||window.DxfParser;const d=new P().parseSync(await by('.dxf').text());
  const pls=(d.entities||[]).filter(e=>(e.type==='LWPOLYLINE'||e.type==='POLYLINE')&&e.vertices&&e.vertices.length>=3);
  let use=pls.filter(e=>e.shape||(Math.hypot(e.vertices[0].x-e.vertices.at(-1).x,e.vertices[0].y-e.vertices.at(-1).y)<0.01));
  if(!use.length&&pls.length)use=[pls.sort((a,b)=>b.vertices.length-a.vertices.length)[0]];
  if(!use.length)throw new Error('לא נמצא קו פוליגוני (POLYLINE) בקובץ ה-DXF');
  return {fc:{type:'FeatureCollection',features:use.map(e=>{const c=e.vertices.map(v=>[v.x,v.y]);c.push(c[0]);return{type:'Feature',properties:{layer:e.layer},geometry:{type:'Polygon',coordinates:[c]}}})},name:nm+(use.length>1?` (${use.length} קווים סגורים)`:'')}}
 throw new Error('סוג קובץ לא נתמך')}
/* any polygon file -> FeatureCollection in WGS84 (input may be ITM or WGS84) */
async function readPolysWGS(files){const {fc,name}=await parseGeoFiles(files);let p=toPolys(fc);if(!p.features.length)throw new Error('לא נמצאו פוליגונים בקובץ');
 if(isProjected(p)){p=JSON.parse(JSON.stringify(p));turf.coordEach(p,c=>{const w=toWGS(c);c[0]=w[0];c[1]=w[1]})}return {fc:p,name}}
async function readFiles(files){
 try{setStatus('קורא קובץ…');const {fc,name}=await parseGeoFiles(files);setBoundary(fc,name)}
 catch(e){console.error(e);setStatus('שגיאה בקריאת הקובץ: '+e.message,true)}}
const drop=$('drop');
drop.onclick=()=>$('file').click();drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')$('file').click()};
$('file').onchange=e=>readFiles(e.target.files);
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>readFiles(e.dataTransfer.files));

/* ---- plan search: by number or name, tolerant to spaces/dashes, fast (LIKE is far faster than = on XPLAN) ---- */
const normNum=s=>String(s).trim().replace(/[‐-―־−]/g,'-').replace(/\s*-\s*/g,'-').replace(/\s+/g,' ');
const likeEsc=s=>s.replace(/'/g,"''").replace(/[%_\[\]]/g,'');
const isNumQ=s=>/\d/.test(s);
let sugSeq=0,sugItems=[],sugIdx=-1,sugTimer=null,sugText=false,sugQuery='';
const plMsg=(t,err)=>{$('plMsg').textContent=t||'';$('plMsg').style.color=err?'#b00020':''};
const pvLayer=L.featureGroup().addTo(map),pvCache={};
function sugWhere(text){const t=normNum(text);
 if(isNumQ(t)){const d=t.replace(/\s/g,'');
  /* digits only, e.g. 6251510676 -> 625%1510676 so it matches 625-1510676 */
  const pat=/^\d{7,}$/.test(d)?likeEsc(d.slice(0,3))+'%'+likeEsc(d.slice(3)):likeEsc(d);return `pl_number like '%${pat}%'`}
 return `pl_name like '%${likeEsc(t)}%'`}
async function searchPlans(text){const seq=++sugSeq,t=normNum(text);
 plMsg('מחפש…');sugText=!isNumQ(t);sugQuery=t;
 try{const base={outFields:'objectid,pl_number,pl_name,station_desc,internet_short_status,pl_area_dunam,plan_county_name,jurstiction_area_name,district_name',returnGeometry:false,orderByFields:'pl_number'};
  let rows;
  if(sugText){/* names repeat across the country (נחל matches נחלאות): Southern District plans first, then the rest */
   const [south,all]=await Promise.all([ags(1,{...base,where:sugWhere(text)+" and district_name='דרום'",resultRecordCount:30}),ags(1,{...base,where:sugWhere(text),resultRecordCount:30})]);
   const seen=new Set();rows=[...(south.features||[]),...(all.features||[])].map(f=>f.attributes).filter(a=>!seen.has(a.objectid)&&seen.add(a.objectid)).slice(0,30)}
  else rows=((await ags(1,{...base,where:sugWhere(text),resultRecordCount:12})).features||[]).map(f=>f.attributes);
  if(seq!==sugSeq)return null;
  sugItems=rows;
  /* by number with one hit: ready to load. by name: never pre-select, the user chooses */
  sugIdx=!sugText&&sugItems.length===1?0:-1;renderSug();
  if(!sugItems.length)plMsg(`לא נמצאה ב-XPLAN תכנית מקוונת שמתאימה ל"${text.trim()}". תכניות ישנות שאינן מקוונות לא קיימות ב-XPLAN. אפשר לגרור קובץ גבול.`,true);
  else plMsg(sugText?'בחרו את התכנית מהרשימה. מעבר עכבר על שורה מראה אותה במפה.':(sugItems.length===1?'נמצאה תכנית אחת. Enter לטעינה.':'בחרו מהרשימה.'));
  return sugItems}
 catch(e){if(seq===sugSeq)plMsg(e.message||'XPLAN לא מגיב כרגע. נסו שוב בעוד רגע.',true);return null}}
function closeSug(){sugItems=[];sugIdx=-1;pvWant=null;renderSug();pvLayer.clearLayers()}
function renderSug(){const box=$('plSug');
 if(!sugItems.length){box.hidden=true;box.innerHTML='';$('plnum').setAttribute('aria-expanded','false');return}
 const head=sugText?`<div class="sughead"><b>לאיזו תכנית התכוונת?</b><span class="hint">${sugItems.length}${sugItems.length>=30?'+':''} תכניות עם "${esc(sugQuery)}" בשם</span><button type="button" class="x" aria-label="סגור">×</button></div>`:'';
 box.innerHTML=head+sugItems.map((a,i)=>{const town=a.plan_county_name||a.jurstiction_area_name||'';return `<div role="option" class="opt${i===sugIdx?' on':''}" data-i="${i}" aria-selected="${i===sugIdx}"><b class="ltr">${esc(a.pl_number)}</b><span>${esc(a.pl_name)}</span><small>${esc(a.internet_short_status||a.station_desc||'')}${town?' · '+esc(town):''}${a.district_name&&a.district_name!=='דרום'?' · מחוז '+esc(a.district_name):''}${a.pl_area_dunam?' · '+Math.round(a.pl_area_dunam).toLocaleString('he-IL')+" ד'":''}</small></div>`}).join('');
 box.hidden=false;$('plnum').setAttribute('aria-expanded','true');
 const x=box.querySelector('.sughead .x');if(x)x.onclick=()=>{closeSug();plMsg('')};
 const on=box.querySelector('.opt.on');if(on){on.scrollIntoView({block:'nearest'});preview(sugItems[sugIdx])}}
