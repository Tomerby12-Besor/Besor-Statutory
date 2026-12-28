/* ================= the authority's own layers: flood extents of the risk survey + streams =================
   The site is public and these files are internal, so they are never part of it: each user loads them from their own
   computer once, and they are kept only in that browser (IndexedDB). Coordinates are kept in ITM. */
const AU={flood:[],streams:null};let auPick='';
map.createPane('fl').style.zIndex=355;map.createPane('st').style.zIndex=370;['fl','st'].forEach(p=>map.getPane(p).style.pointerEvents='none');
const floodLayer=L.featureGroup(),streamLayer=L.featureGroup(),stLbl=L.featureGroup();
const FL_C='#0091d5',ST_C='#0b3fa8',km=m=>m>=1000?(m/1000).toLocaleString('he-IL',{maximumFractionDigits:2})+' ק"מ':Math.round(m).toLocaleString('he-IL')+" מ'";
const auSet=(t,err)=>{$('auStatus').textContent=t||'';$('auStatus').className='hint'+(err?' err':'')};
/* ---- keep in this browser ---- */
const auDb=(mode,fn)=>new Promise((res,rej)=>{let q;try{q=indexedDB.open('besorLayers',1)}catch(e){return rej(e)}
 q.onupgradeneeded=()=>q.result.createObjectStore('l',{keyPath:'key'});q.onerror=()=>rej(q.error);
 q.onsuccess=()=>{const db=q.result,t=db.transaction('l',mode),r=fn(t.objectStore('l'));t.oncomplete=()=>{db.close();res(r&&r.result)};t.onerror=t.onabort=()=>{db.close();rej(t.error)}}});
/* ---- reading ---- */
const auProp=(p,...ks)=>{for(const k of ks){const v=p&&p[k];if(v!=null&&String(v).trim()&&String(v).trim()!=='0')return typeof v==='string'?v.trim():v}return ''};
function auKind(name,f){const p=f.properties||{},poly=/Polygon/.test(f.geometry.type),line=/LineString/.test(f.geometry.type);
 if(poly&&(/^fp[ _-]?\d+$/i.test(name)||/הצפה|flood/i.test(name)||'AFACode' in p))return 'flood';
 if(line&&(/river|stream|נחל/i.test(name)||'StreamName' in p))return 'streams';return null}
const auProb=n=>{const m=n.match(/^fp[ _-]?(\d+)$/i)||n.match(/(\d+(?:\.\d+)?)\s*(?:%|אחוז)/);return m?+m[1]:null};
async function auLoad(files){
 files=[...files];if(!files.length)return;auSet('קורא את הקבצים…');$('auBtn').disabled=true;await sleep(30);
 try{const sets=[],skipped=[],bad=[];
  for(const z of files.filter(f=>/\.zip$/i.test(f.name)))sets.push(...await shpSetsOfZip(await z.arrayBuffer()));
  sets.push(...shpSetsOfFiles(files));
  const got=[];
  for(const s of sets){auSet('קורא את '+s.name+'…');await sleep(30);let fs;
   try{fs=(await readShpSet(s)).features.filter(f=>f.geometry)}catch(e){console.error(e);bad.push(s.name);continue}
   if(!fs.length){skipped.push(s.name);continue}
   const kind=auKind(s.name,fs[0]);if(!kind){skipped.push(s.name);continue}
   const itm=isProjected({type:'FeatureCollection',features:fs.slice(0,50)}),c2=itm?c=>[c[0],c[1]]:toITM,r1=c=>[Math.round(c[0]*10)/10,Math.round(c[1]*10)/10];
   /* half a metre is far below the accuracy of a flood model and keeps the map quick */
   const line=l=>dp(l.map(c2),.5).map(r1);
   const feats=fs.map(f=>{const p=f.properties||{},g=f.geometry,cs=kind==='flood'?(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(q=>q.map(line)):(g.type==='LineString'?[g.coordinates]:g.coordinates).map(line);
    return {s:auProp(p,'StreamName','שם','Name','NAME'),b:auProp(p,'MainBasin'),q:kind==='streams'?[1,2,5,10,20].map(k=>+p['DesignQ'+k]||0):null,cap:+p.QExists||0,c:cs}});
   const pr=kind==='flood'?auProb(s.name):null;
   const rec={key:kind==='flood'?'fp:'+(pr??s.name):'streams',kind,p:pr,label:kind==='flood'?(pr!=null?`פשט הצפה ${pr}%`:s.name.replace(/_/g,' ')):'נחלים',file:s.name,mod:s.mod||0,feats};
   if(got.some(g=>g.key===rec.key)){skipped.push(s.name);continue}
   got.push(rec)}
  if(got.length){let kept=true;try{await auDb('readwrite',st=>{got.forEach(r=>st.put(r))})}catch(e){console.warn(e);kept=false}
   got.forEach(auAdd);auShow('flood',got.some(g=>g.kind==='flood')||map.hasLayer(floodLayer));auShow('streams',got.some(g=>g.kind==='streams')||map.hasLayer(streamLayer));
   auSet('נטענו: '+got.map(g=>g.label).join(', ')+'.'+(kept?'':' הדפדפן לא מאפשר לשמור, ולכן יהיה צורך לטעון שוב בפעם הבאה.')+(bad.length?' לא ניתן היה לקרוא: '+bad.join(', ')+'.':'')+(skipped.length?' דולגו (לא פשט הצפה או נחלים): '+skipped.join(', ')+'.':''),bad.length>0)}
  else auSet(bad.length?'לא ניתן היה לקרוא: '+bad.join(', ')+'. צריך לבחור יחד את קובצי ה-shp, dbf ו-prj של כל שכבה.':sets.length?'לא זוהו פשט הצפה או נחלים בקבצים: '+skipped.join(', ')+'.':'לא נמצא קובץ shp בבחירה.',true)}
 catch(e){console.error(e);auSet('שגיאה בקריאת הקבצים: '+e.message,true)}
 $('auBtn').disabled=false;auRender()}
function auAdd(r){r.feats.forEach(f=>{const b=f.bb=[Infinity,Infinity,-Infinity,-Infinity];(r.kind==='flood'?f.c.flat():f.c).forEach(l=>l.forEach(([x,y])=>{if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y}))});
 if(r.kind==='streams')AU.streams=r;else{AU.flood=AU.flood.filter(x=>x.key!==r.key).concat(r).sort((a,b)=>(a.p??999)-(b.p??999))}
 r.drawn=null}
const auFlood=()=>AU.flood.find(x=>x.key===auPick)||AU.flood[0];
/* ---- drawing ---- */
const auLL=l=>l.map(c=>{const w=toWGS(c);return [w[1],w[0]]});
function auDraw(){
 floodLayer.clearLayers();const f=auFlood();if(f&&map.hasLayer(floodLayer)){f.drawn=f.drawn||f.feats.map(x=>L.polygon(x.c.map(q=>q.map(auLL)),{pane:'fl',interactive:false,color:FL_C,weight:1,opacity:.9,fillColor:FL_C,fillOpacity:.35}));f.drawn.forEach(l=>l.addTo(floodLayer))}
 streamLayer.clearLayers();const s=AU.streams;if(s&&map.hasLayer(streamLayer)){s.drawn=s.drawn||[L.polyline(s.feats.flatMap(x=>x.c.map(auLL)),{pane:'st',interactive:false,color:ST_C,weight:2.5,opacity:.95})];s.drawn.forEach(l=>l.addTo(streamLayer));stLbl.addTo(streamLayer);auLabels()}
 auLegend()}
/* one name per stream in the current view, on the longest visible stretch */
function auLabels(){stLbl.clearLayers();if(!AU.streams||!map.hasLayer(streamLayer)||map.getZoom()<12)return;
 const b=map.getBounds(),sw=toITM([b.getWest(),b.getSouth()]),ne=toITM([b.getEast(),b.getNorth()]),best={};
 const inn=c=>c[0]>sw[0]&&c[0]<ne[0]&&c[1]>sw[1]&&c[1]<ne[1];
 AU.streams.feats.forEach(f=>{if(!f.s||f.bb[2]<sw[0]||f.bb[0]>ne[0]||f.bb[3]<sw[1]||f.bb[1]>ne[1])return;
  f.c.forEach(l=>{const v=l.filter(inn);if(v.length>((best[f.s]||{}).n||0))best[f.s]={n:v.length,c:v[v.length>>1]}})});
 Object.entries(best).slice(0,60).forEach(([n,x])=>{const w=toWGS(x.c);L.marker([w[1],w[0]],{pane:'st',interactive:false,icon:L.divIcon({className:'stream-lbl',html:`<span>${esc(n)}</span>`,iconSize:null})}).addTo(stLbl)})}
map.on('moveend',auLabels);
const auLg=L.control({position:'bottomright'});auLg.onAdd=()=>L.DomUtil.create('div','legend');
function auLegend(){const f=map.hasLayer(floodLayer)&&auFlood(),s=map.hasLayer(streamLayer)&&AU.streams;
 if(!f&&!s){auLg.remove();return}if(!auLg._map)auLg.addTo(map);
 auLg.getContainer().innerHTML=(f?`<div><i style="background:${FL_C}59;border:1px solid ${FL_C}"></i>${esc(f.label)}, סקר סיכונים</div>`:'')+(s?`<div><i style="background:${ST_C};height:3px"></i>נחלים (שכבת הרשות)</div>`:'')}
function auShow(kind,on){const l=kind==='flood'?floodLayer:streamLayer;on?l.addTo(map):map.removeLayer(l);$(kind==='flood'?'flOn':'stOn').checked=on;auDraw();auCheck()}
/* ---- toolbar ---- */
{const d=document.querySelector('.mapbar'),n=$('bmNote'),w=document.createElement('span');w.className='auctl';
 w.innerHTML='<span class="sep"></span><label><input type="checkbox" id="flOn"> פשט הצפה</label><select id="flSel" aria-label="הסתברות פשט ההצפה" hidden></select><label><input type="checkbox" id="stOn"> נחלים</label>';d.insertBefore(w,n);
 [['flOn','flood'],['stOn','streams']].forEach(([id,k])=>$(id).onchange=e=>{if(e.target.checked&&!(k==='flood'?AU.flood.length:AU.streams)){e.target.checked=false;$('auCard').scrollIntoView({behavior:'smooth',block:'center'});auSet('השכבה עדיין לא נטענה בדפדפן הזה. לחצו "טען קבצים".',true);return}auShow(k,e.target.checked)});
 $('flSel').onchange=e=>{auPick=e.target.value;auDraw();auCheck()}}
$('auBtn').onclick=()=>$('auFile').click();$('auFile').onchange=async e=>{const f=[...e.target.files];e.target.value='';await auLoad(f)};
$('auClear').onclick=async()=>{try{await auDb('readwrite',s=>{s.clear()})}catch(e){}AU.flood=[];AU.streams=null;auPick='';auShow('flood',false);auShow('streams',false);auSet('השכבות הוסרו מהדפדפן.');auRender()};
function auRender(){const all=[...AU.flood,...(AU.streams?[AU.streams]:[])];$('auClear').hidden=!all.length;
 $('auList').innerHTML=all.map(r=>`<div>✓ <b>${esc(r.label)}</b> <span class="hint">מהקובץ <span class="ltr">${esc(r.file)}</span> · ${r.feats.length.toLocaleString('he-IL')} ${r.kind==='flood'?'פוליגונים':'מקטעים'}${r.mod?' · קובץ מ-'+fmtD(r.mod):''}</span></div>`).join('');
 const s=$('flSel'),f=auFlood();s.hidden=AU.flood.length<2;s.innerHTML=AU.flood.map(r=>`<option value="${esc(r.key)}"${r===f?' selected':''}>${esc(r.p!=null?r.p+'%':r.label)}</option>`).join('')}
/* ---- what is at a clicked point ---- */
const auIn=(c,q)=>{let i=false;q.forEach(r=>{for(let a=0,b=r.length-1;a<r.length;b=a++)if((r[a][1]>c[1])!==(r[b][1]>c[1])&&c[0]<(r[b][0]-r[a][0])*(c[1]-r[a][1])/(r[b][1]-r[a][1])+r[a][0])i=!i});return i};
const auSeg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1])};
function auHere(c){let h='';const near=(b,t)=>c[0]>=b[0]-t&&c[0]<=b[2]+t&&c[1]>=b[1]-t&&c[1]<=b[3]+t;
 if(map.hasLayer(floodLayer)&&AU.flood.length){const hit=AU.flood.filter(r=>r.feats.some(f=>near(f.bb,0)&&f.c.some(q=>auIn(c,q)))),sh=auFlood(),f=sh.feats.find(f=>near(f.bb,0)&&f.c.some(q=>auIn(c,q)));
  h+=`<div><b>פשט הצפה (סקר סיכונים):</b> ${hit.length?'בתוך '+hit.map(r=>esc(r.p!=null?r.p+'%':r.label)).join(', ')+(f&&f.s?' · '+esc(f.s):''):'הנקודה מחוץ לפשט'}</div>`}
 if(map.hasLayer(streamLayer)&&AU.streams){let m=Infinity,w=null;AU.streams.feats.forEach(f=>{if(!near(f.bb,Math.min(m,300)))return;f.c.forEach(l=>{for(let i=1;i<l.length;i++){const d=auSeg(c,l[i-1],l[i]);if(d<m){m=d;w=f}}})});
  if(w&&m<=300)h+=`<div><b>נחל קרוב:</b> ${esc(w.s||'ללא שם')}, ${km(m)} מהציר${w.q&&w.q[0]?` · ספיקת תכן 1%: ${w.q[0].toLocaleString('he-IL',{maximumFractionDigits:1})} מ"ק/שנייה`:''}</div>`}
 return h}
/* ---- my plan against the two layers ---- */
function auCross(line,rings){/* length of a line inside the plan */
 let s=0;for(let i=1;i<line.length;i++){const [ax,ay]=line[i-1],[bx,by]=line[i],dx=bx-ax,dy=by-ay,L0=Math.hypot(dx,dy);if(!L0)continue;const t=[0,1];
  rings.forEach(r=>{for(let k=1;k<r.length;k++){const [cx,cy]=r[k-1],ex=r[k][0]-cx,ey=r[k][1]-cy,D=dx*ey-dy*ex;if(!D)continue;const u=((cx-ax)*ey-(cy-ay)*ex)/D,v=((cx-ax)*dy-(cy-ay)*dx)/D;if(u>0&&u<1&&v>=0&&v<=1)t.push(u)}});
  t.sort((a,b)=>a-b);for(let k=1;k<t.length;k++){if(t[k]-t[k-1]<1e-9)continue;const m=(t[k]+t[k-1])/2;if(auIn([ax+m*dx,ay+m*dy],rings))s+=(t[k]-t[k-1])*L0}}
 return s}
function auCheckCalc(){const A=myArea();if(!A)return null;const g=A.geometry,rings=(g.type==='Polygon'?[g.coordinates]:g.coordinates).flat(),bb=turf.bbox(A),hit=b=>b[0]<=bb[2]&&b[2]>=bb[0]&&b[1]<=bb[3]&&b[3]>=bb[1],out={area:areaG(g),flood:[],streams:null};
 const box=[bb[0]-50,bb[1]-50,bb[2]+50,bb[3]+50];
 AU.flood.forEach(r=>{const ps=[];let fails=0;r.feats.forEach(f=>{if(!hit(f.bb))return;try{let x={type:'Feature',properties:{},geometry:{type:'MultiPolygon',coordinates:f.c}};x=turf.bboxClip(x,box);if(!x.geometry.coordinates.length)return;const i=turf.intersect(x,A);if(i&&areaG(i.geometry)>=1)ps.push({s:f.s,g:i})}catch(e){console.warn('flood',f.s,e);fails++}});
  let tot=0;if(ps.length===1)tot=areaG(ps[0].g.geometry);else if(ps.length){try{tot=areaG(unionAll(ps.map(p=>p.g)).geometry)}catch(e){console.warn(e);fails++}}
  out.flood.push({r,tot,fails,names:[...new Set(ps.map(p=>p.s).filter(Boolean))]})});
 if(AU.streams){const by={};AU.streams.feats.forEach(f=>{if(!hit(f.bb))return;const l=f.c.reduce((s,x)=>s+auCross(x,rings),0);if(l>=1)by[f.s||'ללא שם']=(by[f.s||'ללא שם']||0)+l});out.streams=Object.entries(by).sort((a,b)=>b[1]-a[1])}
 return out}
let auT=null;
function auCheck(){clearTimeout(auT);auT=setTimeout(()=>{const e=$('auRes');if(!boundary||(!AU.flood.length&&!AU.streams)){e.innerHTML='';return}
 let o;try{o=auCheckCalc()}catch(x){console.error(x);e.innerHTML='<div class="err">לא ניתן היה לחשב את החפיפה עם התכנית.</div>';return}if(!o){e.innerHTML='';return}
 e.innerHTML=`<b>${esc(bndName||'התכנית שלי')} מול השכבות</b>`+o.flood.map(f=>`<div>${esc(f.r.label)}: ${f.tot<1?(f.fails?'':'אין חפיפה'):`<b>${dun(f.tot)} דונם</b> מתוך ${dun(o.area)} (${(100*f.tot/o.area).toLocaleString('he-IL',{maximumFractionDigits:1})}%)`+(f.names.length?` <span class="hint">${esc(f.names.join(', '))}</span>`:'')}${f.fails?' <span class="err">חלק מהפשט לא חושב, בדקו במפה</span>':''}</div>`).join('')+
  (o.streams?`<div>נחלים בתוך התכנית: ${o.streams.length?o.streams.map(([n,l])=>`<b>${esc(n)}</b> ${km(l)}`).join(', '):'אין'}</div>`:'')},60)}
(async()=>{try{const a=await auDb('readonly',s=>s.getAll());(a||[]).forEach(auAdd);auRender();if(AU.flood.length)auShow('flood',true);if(AU.streams)auShow('streams',true)}catch(e){console.warn(e)}})();
