/* ================= the authority's own layers: flood extents of the risk survey + streams =================
   data/authority.json is packed by tools/build_authority_layers.py: ITM in decimetres, every ring or line as [x0,y0,dx,dy,...]. */
const AU={flood:[],streams:null};let auPick='';
map.createPane('fl').style.zIndex=355;map.createPane('st').style.zIndex=370;['fl','st'].forEach(p=>map.getPane(p).style.pointerEvents='none');
const floodLayer=L.featureGroup(),streamLayer=L.featureGroup(),stLbl=L.featureGroup();
const FL_C='#0091d5',ST_C='#0b3fa8',km=m=>m>=1000?(m/1000).toLocaleString('he-IL',{maximumFractionDigits:2})+' ק"מ':Math.round(m).toLocaleString('he-IL')+" מ'";
const auSet=(t,err)=>{$('auStatus').textContent=t||'';$('auStatus').className='hint'+(err?' err':'')};
const auUnpack=a=>{const o=[];let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];o.push([x/10,y/10])}return o};
async function auLoad(){auSet('טוען את השכבות…');
 try{let j=window.AU_DATA;if(!j){const r=await fetch('data/authority.json?v=20261231');if(!r.ok)throw new Error('HTTP '+r.status);j=await r.json()}
  j.flood.forEach(f=>auAdd({key:'fp:'+f.p,kind:'flood',p:f.p,label:`פשט הצפה ${f.p}%`,feats:f.feats.map(x=>({s:x.s,c:x.c.map(q=>q.map(auUnpack))}))}));
  auAdd({key:'streams',kind:'streams',label:'נחלים',feats:j.streams.map(x=>({s:x.s,b:x.b,q:x.q,c:x.c.map(auUnpack)}))});
  auSet('');auSel();auShow('flood',$('flOn').checked);auShow('streams',$('stOn').checked)}
 catch(e){console.error(e);auSet('שכבות פשט ההצפה והנחלים לא נטענו. רעננו את הדף כדי לנסות שוב.',true)}}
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
 w.innerHTML='<label><input type="checkbox" id="flOn" checked> פשט הצפה</label><select id="flSel" aria-label="הסתברות פשט ההצפה" hidden></select><span class="sep"></span><label><input type="checkbox" id="stOn" checked> נחלים</label>';d.insertBefore(w,n);
 $('flOn').onchange=e=>auShow('flood',e.target.checked);$('stOn').onchange=e=>auShow('streams',e.target.checked);
 $('flSel').onchange=e=>{auPick=e.target.value;auDraw();auCheck()}}
function auSel(){const s=$('flSel'),f=auFlood();s.hidden=!f;s.innerHTML=AU.flood.map(r=>`<option value="${r.key}"${r===f?' selected':''}>${r.p}%</option>`).join('')}
/* ---- what is at a clicked point ---- */
const auIn=(c,q)=>{let i=false;q.forEach(r=>{for(let a=0,b=r.length-1;a<r.length;b=a++)if((r[a][1]>c[1])!==(r[b][1]>c[1])&&c[0]<(r[b][0]-r[a][0])*(c[1]-r[a][1])/(r[b][1]-r[a][1])+r[a][0])i=!i});return i};
const auSeg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1])};
function auHere(c){let h='';const near=(b,t)=>c[0]>=b[0]-t&&c[0]<=b[2]+t&&c[1]>=b[1]-t&&c[1]<=b[3]+t;
 if(map.hasLayer(floodLayer)&&AU.flood.length){const hit=AU.flood.filter(r=>r.feats.some(f=>near(f.bb,0)&&f.c.some(q=>auIn(c,q)))),sh=auFlood(),f=sh.feats.find(f=>near(f.bb,0)&&f.c.some(q=>auIn(c,q)));
  h+=`<div><b>פשט הצפה (סקר סיכונים):</b> ${hit.length?'בתוך '+hit.map(r=>r.p+'%').join(', ')+(f&&f.s?' · '+esc(f.s):''):'הנקודה מחוץ לפשט'}</div>`}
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
 AU.flood.forEach(r=>{const ps=[];let fails=0;r.feats.forEach(f=>{if(!hit(f.bb))return;try{f.c.forEach(q=>{const xs=q[0].map(c=>c[0]),ys=q[0].map(c=>c[1]);if(!hit([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]))return;const i=turf.intersect({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:q}},A);if(i&&areaG(i.geometry)>0)ps.push({s:f.s,g:i})})}catch(e){console.warn('flood',f.s,e);fails++}});
  let tot=0;if(ps.length===1)tot=areaG(ps[0].g.geometry);else if(ps.length){try{tot=areaG(unionAll(ps.map(p=>p.g)).geometry)}catch(e){console.warn(e);fails++}}
  out.flood.push({r,tot,fails,names:[...new Set(ps.map(p=>p.s).filter(Boolean))]})});
 if(AU.streams){const by={};AU.streams.feats.forEach(f=>{if(!hit(f.bb))return;const l=f.c.reduce((s,x)=>s+auCross(x,rings),0);if(l>=1)by[f.s||'ללא שם']=(by[f.s||'ללא שם']||0)+l});out.streams=Object.entries(by).sort((a,b)=>b[1]-a[1])}
 return out}
let auT=null;
function auCheck(){clearTimeout(auT);auT=setTimeout(()=>{const e=$('auRes');if(!boundary||(!AU.flood.length&&!AU.streams)){e.innerHTML='';return}
 let o;try{o=auCheckCalc()}catch(x){console.error(x);e.innerHTML='<div class="err">לא ניתן היה לחשב את החפיפה עם התכנית.</div>';return}if(!o){e.innerHTML='';return}
 e.innerHTML=`<b>${esc(bndName||'התכנית שלי')} מול השכבות</b>`+o.flood.map(f=>`<div>${esc(f.r.label)}: ${f.tot<1?(f.fails?'':'אין חפיפה'):`<b>${dun(f.tot)} דונם</b> מתוך ${dun(o.area)} (${(100*f.tot/o.area).toLocaleString('he-IL',{maximumFractionDigits:1})}%)`+(f.names.length?` <span class="hint">${esc(f.names.join(', '))}</span>`:'')}${f.fails?' <span class="err">חלק מהפשט לא חושב, בדקו במפה</span>':''}</div>`).join('')+
  (o.streams?`<div>נחלים בתוך התכנית: ${o.streams.length?o.streams.map(([n,l])=>`<b>${esc(n)}</b> ${km(l)}`).join(', '):'אין'}</div>`:'')+(o.flood.length?'<div class="hint">החישוב מתייחס רק לנחלים שיש להם פשט בסקר. "אין חפיפה" לא אומר שאין שם סיכון הצפה.</div>':'')},60)}
auLoad();
