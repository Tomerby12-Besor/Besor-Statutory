/* ================= older approved plans that XPLAN does not hold =================
   data/old/ is built by tools/build_old_plans.py from the Israel Land Authority's public packages.
   They join the list, the map, the comparison, the sheets and the exports like any other plan. */
/* older land-use names -> the current Mavat code whose colour they get */
const OLD_RULES=[[/לביטול|לבטול/,null],[/מגורים.*(מסחר|חזית)/,1000],[/מגורים א/,20],[/מגורים ב/,60],[/מגורים ג/,100],[/מגורים (ד|ה|מיוחד)/,140],[/כפרי.*(אירוח|נופש)|(אירוח|נופש).*כפרי/,610],[/נחלה|מגורים.*(כפרי|חקלא)|מגרש.*משק/,160],[/מגורים|מתגוררים/,10],[/משק/,300],
 [/מסיל|רכבת/,880],[/דרך.*(מוצעת|הרחבה|חדשה)|הרחב.*דרך/,830],[/דרך משולבת|רחוב משולב/,840],[/שביל|הולכי רגל|מעבר ציבורי/,860],[/חני|חנייה|חניון/,870],[/דרך|כביש|רחוב/,820],[/תחנת דלק|תדלוק|שרותי דרך|שירותי דרך/,910],[/תחבורה/,800],
 [/עלמין|קברות/,980],[/ספורט/,690],[/מתקנ|מתקן|הנדס|חשמל|תשתי|מסדרון|ביוב|מים/,280],[/(^|[\s\/(-])נחל(ים)?($|[\s\/)-])|ניקוז|תעלה|ואדי/,740],[/ציבורי פתוח|צבורי|גנים צ|שצ"?פ|גן ציבורי/,670],[/פרטי פתוח|שפ"?פ/,680],[/ציבור|מוסד|חינוך|דת|אזרחי/,400],
 [/מלונ|תייר|תיר|נופש/,600],[/מסחר/,210],[/אחסנ|מחסנ/,240],[/מלאכה/,260],[/תעשי/,230],[/תעסוק/,200],[/משרד/,220],[/יער|ייעור/,710],[/שמור|גן לאומי/,720],[/חקלא/,660],[/כרי|חציב/,960],[/פתוח|נוף|טבע/,650],[/בטחון|ביטחון|צבא/,990],[/תכנון.*עתיד|עתידי/,950]];
const MV={10:[255,223,127],20:[255,255,0],60:[255,191,0],100:[255,127,0],140:[255,127,0],160:[255,223,127],200:[255,0,197],210:[173,173,173],220:[191,127,255],230:[204,102,204],240:[214,157,188],260:[204,102,204],280:[127,127,255],300:[186,186,186,1],400:[204,153,102],600:[255,127,159],610:[255,127,159],
 650:[127,255,127],660:[127,255,127,1],670:[191,255,0],680:[191,255,0],690:[191,255,0],710:[0,204,51],720:[114,153,76,1],740:[127,255,255],800:[255,0,63],820:[204,178,102],830:[255,0,63],840:[191,255,0,1],860:[0,153,114],870:[255,0,63,1],880:[91,91,91],910:[173,173,173],950:[132,132,132,1],960:[168,168,255],980:[255,255,0,1],990:[127,111,63],1000:[255,223,127,1]};
const oldCode=u=>{const r=OLD_RULES.find(([re])=>re.test(u));return r&&r[1]};
const OLD=[];
const oldUnpack=a=>{const o=[];let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];o.push([x/10,y/10])}return o};
function oldAdd(p){p.r=p.r.map(oldUnpack);p.cells.forEach(c=>c.r=c.r.map(oldUnpack));let b=[1e12,1e12,-1e12,-1e12];p.r.forEach(r=>r.forEach(([x,y])=>{b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)]}));
 OLD.push((p=>{return {...p,b,outline:/מי?תאר|הקמת יי?שוב/.test(p.name),cat:/לתוקף|אושר|מאושר/.test(p.st)?'ok':/בוטל|נדח|נגנז/.test(p.st)?'rej':'proc'}})(p))}
/* data/old/index.json lists every plan with its box; a plan's own file is fetched once, when a boundary comes near it */
const OLD_BASE=window.OLD_BASE||'data/old/',OLD_V='?v=20261237',oldGot=new Set();let OLD_IX=null,oldFail=[];
async function oldLoad(){oldFail=[];const get=async u=>{for(let k=0;;k++)try{const r=await fetch(OLD_BASE+u+OLD_V);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){if(k>1)throw e;await new Promise(r=>setTimeout(r,800*(k+1)))}};
 try{OLD_IX=OLD_IX||await get('index.json')}catch(e){console.warn('old plans',e);return}
 const b=bndBox(),pad=1500+Math.max(0,+$('buf').value||0),q=[b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad],todo=OLD_IX.plans.filter(p=>!oldGot.has(p[0])&&boxHit(p.slice(2),q));
 for(let i=0;i<todo.length;i+=12)await Promise.all(todo.slice(i,i+12).map(async p=>{try{oldAdd(await get(p[0]+'.json'));oldGot.add(p[0])}catch(e){console.warn('old plan',p[1],e);oldFail.push(p[1])}}))}
/* was the whole boundary searched for older plans, and which ones around it have no usable file */
function oldCover(){if(!OLD_IX)return null;const K=OLD_IX.cell,at=(c,i,j)=>{const r=c[j];if(r)for(let k=0;k<r.length;k+=2)if(i>=r[k]&&i<=r[k+1])return true;return false},hit=new Set();
 for(const r of bndRingsITM)for(let n=1;n<r.length;n++){const [ax,ay]=r[n-1],[bx,by]=r[n],m=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/50));
  for(let t=0;t<=m;t++){const i=Math.floor((ax+(bx-ax)*t/m)/K),j=Math.floor((ay+(by-ay)*t/m)/K);let ok=false;OLD_IX.cover.forEach((w,k)=>{if(at(w.c,i,j)){hit.add(k);ok=true}});if(!ok)return null}}
 const have=new Set(plans.filter(x=>x.src==='xplan').flatMap(x=>numKeys(x.pl_number)));
 return {missing:[...new Set([...oldFail,...[...hit].flatMap(k=>OLD_IX.cover[k].miss).filter(n=>!numKeys(n).some(k=>have.has(k))),...[...hit].flatMap(k=>OLD_IX.cover[k].part.map(n=>n+' (יש רק קו כחול)'))])]}}
const boxHit=(a,b)=>a[0]<=b[2]&&b[0]<=a[2]&&a[1]<=b[3]&&b[1]<=a[3];
const bndBox=()=>{let b=[1e12,1e12,-1e12,-1e12];bndRingsITM.forEach(r=>r.forEach(([x,y])=>{b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)]}));return b};
const oldInBox=b=>OLD.filter(p=>boxHit(p.b,b));
const oldCells=p=>p._c||(p._c=p.cells.map(c=>{const g=esriToGeo({rings:c.r},x=>x),mv=oldCode(c.u);return {pl:p.num,use:c.u,code:mv||'רמ"י '+c.c,mv,num:c.n,g,rings:c.r,rgb:(MV[mv]||[205,205,205]).slice(0,3)}}));
/* ILA writes 13/305/03/7 for what others write 7/03/305/13 */
const numKeys=n=>{const s=String(n).replace(/[\s"'״׳]/g,'');return [s,s.split('/').reverse().join('/')]};
function oldNear(){const pad=Math.max(0,+$('buf').value||0)+1,b=bndBox();return oldInBox([b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad])}
function oldPush(){plans=plans.filter(x=>x.src!=='rami');const A=myArea(),buf=Math.max(0,+$('buf').value||0);if(!A)return;
 const have=new Set(plans.flatMap(x=>numKeys(x.pl_number)));let near=null;
 for(const p of oldNear()){if(have.has(numKeys(p.num)[0]))continue;
  const g=esriToGeo({rings:p.r},c=>c),geo=mapCoords(g,toWGS);let ov=0;
  try{const it=turf.intersect(Fe(g),A);if(it)ov=areaG(it.geometry)}catch(e){console.warn('old plan',p.num,e)}
  if(ov<1){try{near=near||(buf?turf.buffer(unionOf(boundary),buf,{units:'meters'}):unionOf(boundary));if(!turf.booleanIntersects(Fe(geo),near))continue}catch(e){continue}}
  const cells=oldCells(p),uses=new Set();cells.forEach(c=>{if(uses.has(c.use))return;try{const it=turf.intersect(Fe(c.g),A);if(it&&areaG(it.geometry)>=.5)uses.add(c.use)}catch(e){}});
  const aP=areaG(g),d=p.date?Date.parse(p.date):0;
  plans.push({id:'r'+p.id,src:'rami',planId:p.id,outline:p.outline,geo,ringsITM:p.r,cells,cat:p.cat,nat:false,ovPct:aP?Math.min(100,100*ov/aP):0,pl_number:p.num,pl_name:p.name||'תכנית ישנה',stage:p.st,station_desc:p.cat==='ok'?'אישור':p.st,dateSort:d,date:fmtD(d),type:'תכנית ישנה (רמ"י)',town:p.town,area:aP/1000,luOver:[...uses].join(', '),pl_landuse_string:[...new Set(cells.map(c=>c.use))].join(', '),pl_url:''})}}
const ramiCells=()=>plans.filter(x=>x.src==='rami').flatMap(x=>x.cells);
/* their land use on the map, under XPLAN's own image and with the same switch and opacity */
const oldLU=L.featureGroup();map.createPane('oldlu').style.zIndex=345;
function drawOldLU(){oldLU.clearLayers();const o=(+$('luOp').value||60)/100;
 plans.filter(x=>x.src==='rami'&&x.cat==='ok').sort((a,b)=>(b.outline-a.outline)||a.dateSort-b.dateSort).forEach(x=>x.cells.forEach(c=>L.geoJSON(mapCoords(c.g,toWGS),{pane:'oldlu',interactive:false,style:{color:'#1f4fbf',weight:.4,fillColor:rgbCss(c.rgb),fillOpacity:o,opacity:o}}).addTo(oldLU)))}
map.on('layeradd layerremove',e=>{if(e.layer!==LU)return;map.hasLayer(LU)?oldLU.addTo(map):map.removeLayer(oldLU)});
$('luOp').addEventListener('input',e=>oldLU.eachLayer(l=>l.setStyle({fillOpacity:e.target.value/100,opacity:e.target.value/100})));
/* land-use rows of older plans at a clicked point (ITM) */
const oldAt=c=>plans.filter(x=>x.src==='rami'&&x.cat==='ok').flatMap(x=>x.cells.filter(k=>{try{return turf.booleanPointInPolygon(turf.point(c),Fe(k.g))}catch(e){return false}}).map(k=>({pl_number:x.pl_number,mavat_name:k.use,mavat_code:0,station_desc:'אישור',last_update_date:x.dateSort})));
document.addEventListener('click',async e=>{const a=e.target.closest('[data-ext]');if(!a)return;e.preventDefault();e.stopPropagation();const n=(a.dataset.num??$('plnum').value).trim();
 window.open(a.dataset.ext==='mavat'?'https://mavat.iplan.gov.il/SV3':'https://www.govmap.gov.il/','_blank','noopener');if(!n)return;
 try{await navigator.clipboard.writeText(n);toast(`"${n}" הועתק. הדביקו בחיפוש`)}catch(_){toast('חפשו: '+n)}},true);
