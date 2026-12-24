/* ================= other sources: ILA (רמ"י) packages, Mavat, GovMap =================
   ILA's search has no CORS and Mavat's is behind reCAPTCHA, so a page without a server cannot query them.
   The user searches there, downloads the plan's MMG zip from ILA, and drops it here: blue line + land-use lots become a regular plan. */
const EXT={rami:'https://apps.land.gov.il/TabaSearch/#/Plans',mavat:'https://mavat.iplan.gov.il/SV3',govmap:'https://www.govmap.gov.il/'},EXTN={rami:'רמ"י',mavat:'מבא"ת',govmap:'GovMap'};
async function openExt(k,num){num=String(num||'').trim();
 window.open(EXT[k],'_blank','noopener');
 if(!num)return;
 try{await navigator.clipboard.writeText(num);toast(`"${num}" הועתק. הדביקו בחיפוש של ${EXTN[k]}`)}catch(e){toast(`חפשו ב${EXTN[k]}: ${num}`)}}
document.addEventListener('click',e=>{const a=e.target.closest('[data-ext]');if(!a)return;e.preventDefault();e.stopPropagation();openExt(a.dataset.ext,a.dataset.num??$('plnum').value)},true);

/* ILA dbf files are labelled "ANSI 1255" but some are really UTF-8: try strict UTF-8 first */
function dbfRead(buf){const v=new DataView(buf),u=new Uint8Array(buf),n=v.getUint32(4,true),hl=v.getUint16(8,true),rl=v.getUint16(10,true),fs=[];
 for(let o=32,p=1;o+32<=hl&&u[o]!==0x0D;o+=32){let e=o;while(e<o+11&&u[e])e++;fs.push({n:String.fromCharCode(...u.slice(o,e)),p,l:u[o+16]});p+=u[o+16]}
 let dec=new TextDecoder('windows-1255');try{new TextDecoder('utf-8',{fatal:true}).decode(u.slice(hl,hl+n*rl));dec=new TextDecoder('utf-8')}catch(e){}
 return Array.from({length:n},(_,i)=>{const b=hl+i*rl;return Object.fromEntries(fs.map(f=>[f.n.toUpperCase(),dec.decode(u.slice(b+f.p,b+f.p+f.l)).replace(/\0/g,'').trim()]))})}
/* land-use names live only in the ArcMap .lyr symbology: after the layer name "מגרשים" come N names, then their N codes.
   Anything that does not match that shape exactly is ignored, and the lot keeps its bare code. */
function lyrNames(buf){const u=new Uint8Array(buf),v=new DataView(buf),dec=new TextDecoder('utf-16le'),S=[];
 for(let i=0;i<u.length-6;){const L=v.getUint32(i,true);
  if(L>=2&&L<=200&&L%2===0&&i+4+L<=u.length){const t=dec.decode(u.subarray(i+4,i+4+L)).replace(/\0+$/,'');
   if(t&&/^[\x20-\x7e\u05d0-\u05ea\u05f3\u05f4\u2013]+$/.test(t)&&/[\u05d0-\u05ea]|^\d{1,4}$/.test(t)){S.push(t.trim());i+=4+L;continue}}
  i++}
 const out={},st=S.lastIndexOf('מגרשים');if(st<0)return out;
 let k=st+1;const names=[],codes=[];while(k<S.length&&!/^\d+$/.test(S[k]))names.push(S[k++]);while(k<S.length&&/^\d+$/.test(S[k]))codes.push(S[k++]);
 if(names.length===codes.length)codes.forEach((c,i)=>out[+c]=names[i]);return out}
async function readRami(file){
 const z=await JSZip.loadAsync(await file.arrayBuffer()),nm=Object.keys(z.files);
 const get=async re=>{const n=nm.find(x=>re.test(x));return n?z.file(n).async('arraybuffer'):null};
 const bs=await get(/kavim[ _]kchulim\.shp$/i);if(!bs)throw new Error('זה לא קובץ ממ"ג של רמ"י (חסר kavim kchulim)');
 const lines=shp.parseShp(bs).filter(g=>g&&/Polygon$/.test(g.type)),bd=await get(/kavim[ _]kchulim\.dbf$/i),a=bd?dbfRead(bd)[0]||{}:{};
 if(!lines.length)throw new Error('אין קו כחול בקובץ');
 const rings=lines.flatMap(ringsForShp);
 if(!rings.every(r=>r.every(([x,y])=>x>100000&&x<300000&&y>350000&&y<820000)))throw new Error('הקואורדינטות בקובץ אינן ברשת ישראל החדשה');
 const id=((nm.find(x=>/\.lyr$/i.test(x))||file.name).match(/(\d{5,})/)||[])[1]||'',num=a.TOCHNIT||id||file.name;
 let cells=[];const ms=await get(/migrashim\.shp$/i),md=await get(/migrashim\.dbf$/i);
 if(ms&&md){const lb=await get(/\.lyr$/i);let names={};try{if(lb)names=lyrNames(lb)}catch(e){console.warn(e)}
  const rec=dbfRead(md),gs=shp.parseShp(ms);
  if(gs.length===rec.length)gs.forEach((g,i)=>{if(!g||!/Polygon$/.test(g.type))return;const y=Math.round(parseFloat(rec[i].YEUD))||0;
   const use=names[y]||rec[i].YEUD_MEFUR||(y?`ייעוד (קוד רמ"י ${y})`:'ללא ייעוד');
   /* ILA codes are not Mavat codes, so they are prefixed and never coloured by the XPLAN table */
   cells.push({pl:num,use,code:'רמ"י '+(y||0),num:rec[i].MIGRASH||'',g,rings:ringsForShp(g)})});
  else console.warn('migrashim: shp/dbf mismatch')}
 const g=esriToGeo({rings},c=>c);
 return {id:'r'+(id||num),planId:id,num,g,rings,geo:mapCoords(g,toWGS),cells,cat:'',date:''}}

const RAMI=[];
/* same plan already listed? ILA writes 13/305/03/7 for what others write 7/03/305/13 */
const numKeys=n=>{const s=String(n).replace(/[\s"'״׳]/g,'');return [s,s.split('/').reverse().join('/')]};
const ramiDup=r=>plans.find(x=>x.src!=='rami'&&numKeys(x.pl_number).includes(numKeys(r.num)[0]));
function ramiPlan(r){
 const A=myArea(),buf=Math.max(0,+$('buf').value||0);let ov=0,near=false;
 try{const it=turf.intersect(Fe(r.g),A);if(it)ov=areaG(it.geometry)}catch(e){}
 if(!ov)try{const b=unionOf(boundary);near=turf.booleanIntersects(Fe(r.geo),buf?turf.buffer(b,buf,{units:'meters'}):b)}catch(e){}
 if(!ov&&!near)return null;
 const uses=new Set();r.cells.forEach(c=>{if(uses.has(c.use))return;try{const it=turf.intersect(Fe(c.g),A);if(it&&areaG(it.geometry)>=.5)uses.add(c.use)}catch(e){}});
 const aP=areaG(r.g),d=r.date?Date.parse(r.date):0;
 return {id:r.id,src:'rami',geo:r.geo,ringsITM:r.rings,cells:r.cells,planId:r.planId,cat:r.cat,nat:/^(תמ"?א|תמ"?מ|תת"?ל)/.test(r.num),ovPct:aP?Math.min(100,100*ov/aP):0,pl_number:r.num,pl_name:'תכנית מאתר רמ"י',
  stage:'לפי אתר רמ"י (הוזן ידנית)',station_desc:'',dateSort:d,date:fmtD(d),type:'ממ"ג רמ"י',town:'',area:aP/1000,luOver:[...uses].join(', '),pl_landuse_string:[...new Set(r.cells.map(c=>c.use))].join(', '),pl_url:''}}
/* called by run() too, so the added plans survive a new query */
function ramiPush(){plans=plans.filter(x=>x.src!=='rami');if(!boundary)return;
 RAMI.forEach(r=>{r.msg='';if(!r.cat){r.msg='בחרו סטטוס כדי להוסיף';return}
  const d=ramiDup(r);if(d){r.msg=`כבר קיימת ברשימה (${d.pl_number})`;return}
  const x=ramiPlan(r);if(x)plans.push(x);else r.msg='מחוץ לתחום התכנית שלך'})}
const ramiCells=()=>plans.filter(x=>x.src==='rami').flatMap(x=>x.cells);
function ramiRefresh(){clearCmpUI();ramiPush();rankStrength();drawPlans();render();fillCmpSelect();if(plans.length)$('lgCard').hidden=false;
 document.querySelectorAll('.exp').forEach(b=>b.disabled=!plans.length||!lastP);ramiList()}
function ramiList(){$('rmList').innerHTML=RAMI.map((r,i)=>`<div class="rmi" style="border-top:1px solid var(--line);padding:6px 0" data-i="${i}"><b class="ltr">${esc(r.num)}</b> <span class="hint">${r.cells.length} מגרשים${r.planId?` · <a href="https://www.govmap.gov.il/?app=app07&ma=${esc(r.planId)}" target="_blank" rel="noopener">GovMap</a>`:''}</span>
 <div class="row" style="margin-top:4px"><select aria-label="סטטוס"><option value="">סטטוס?</option>${[['ok','מאושרת'],['proc','בהליך'],['rej','נדחתה / בוטלה']].map(([k,t])=>`<option value="${k}"${r.cat===k?' selected':''}>${t}</option>`).join('')}</select><input type="date" value="${esc(r.date)}" aria-label="תאריך הסטטוס" title="תאריך הסטטוס"><button type="button" class="sec" style="flex:0 0 auto" aria-label="הסר">×</button></div>
 ${r.msg?`<div class="hint">${esc(r.msg)}</div>`:''}</div>`).join('')}
$('rmList').addEventListener('change',e=>{const r=RAMI[e.target.closest('[data-i]').dataset.i];e.target.tagName==='SELECT'?r.cat=e.target.value:r.date=e.target.value;ramiRefresh()});
$('rmList').addEventListener('click',e=>{if(e.target.tagName!=='BUTTON')return;RAMI.splice(e.target.closest('[data-i]').dataset.i,1);ramiRefresh()});
async function addRami(files){
 if(!boundary){$('rmMsg').textContent='קודם טענו את גבול התכנית שלך (שלב 1).';return}
 const bad=[];$('rmMsg').textContent='קורא קבצים…';
 for(const f of files){try{const r=await readRami(f),i=RAMI.findIndex(x=>x.id===r.id);if(i>=0)RAMI.splice(i,1);RAMI.push(r)}catch(e){console.warn(e);bad.push(`${f.name}: ${e.message}`)}}
 $('rmMsg').textContent=bad.join(' · ');ramiRefresh()}
$('rmFile').onchange=async e=>{await addRami([...e.target.files]);e.target.value=''};
const rmDrop=$('rmDrop');rmDrop.onclick=()=>$('rmFile').click();rmDrop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('rmFile').click()}};
['dragenter','dragover'].forEach(t=>rmDrop.addEventListener(t,e=>{e.preventDefault();rmDrop.classList.add('over')}));
['dragleave','drop'].forEach(t=>rmDrop.addEventListener(t,e=>{e.preventDefault();rmDrop.classList.remove('over')}));
rmDrop.addEventListener('drop',e=>addRami([...e.dataTransfer.files]));
