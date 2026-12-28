/* prices: per group, with optional override per land-use name; kept in this browser for next time */
let PR=(()=>{try{const v=JSON.parse(localStorage.getItem('xplanPrices'));if(v&&v.g)return v}catch(e){}return {g:{},u:{},free:''}})();
const savePR=()=>{try{localStorage.setItem('xplanPrices',JSON.stringify(PR))}catch(e){}};
const num=v=>v===''||v==null||isNaN(+v)?null:+v;
const priceOf=(use,grp)=>num(PR.u[use])??num(PR.g[grp]);
const ils=v=>'₪'+Math.round(v).toLocaleString('he-IL');
const freePct=()=>Math.min(100,Math.max(0,num(PR.free)||0));
function useRows(){/* stream rows carry no price */const by={};EX.pieces.forEach(p=>{const k=ukey(p);const r=by[k]=by[k]||{key:k,use:p.use,src:p.src,code:p.code,area:0,plans:new Set(),grp:p.grp};r.area+=p.area;if(p.plan)r.plans.add(p.plan)});
 return Object.values(by).map(r=>{const pr=r.grp==='stream'?null:priceOf(r.use,r.grp);return {...r,price:pr,cost:pr==null?null:r.area/1000*pr}}).sort((a,b)=>b.area-a.area)}
/* existing stream land (approved designation = stream) is already the authority's: not expropriated, no cost */
const keyGrp=()=>{const m={};EX.pieces.forEach(p=>m[ukey(p)]=p.grp);return m};
const actualOf=(by,KG)=>Object.entries(by||{}).reduce((s,[k,a])=>s+((KG[k]||'oth')==='stream'?0:a),0);
const streamArea=()=>EX.pieces.reduce((s,p)=>s+(p.grp==='stream'?p.area:0),0);
function grpTotals(){const t={};GROUPS.forEach(g=>t[g[0]]=0);EX.pieces.forEach(p=>t[p.grp]+=p.area);return t}
function costTotals(){const rows=useRows();let gross=0,priced=0;rows.forEach(r=>{if(r.cost!=null){gross+=r.cost;priced+=r.area}});
 return {gross,net:gross*(1-freePct()/100),unpriced:EX.total-streamArea()-priced,any:rows.some(r=>r.price!=null)}}
function parcelCost(p,KG){if(!p.byUse)return null;KG=KG||keyGrp();let c=0,any=false;Object.entries(p.byUse).forEach(([k,a])=>{const g=KG[k]||'oth';if(g==='stream')return;const pr=priceOf(k.split('|')[0],g);if(pr!=null){c+=a/1000*pr;any=true}});return any?c*(1-freePct()/100):null}
function parcelRows(){const KG=keyGrp();return EX.parcels.map(p=>{const act=p.byUse?actualOf(p.byUse,KG):p.exp;const m=Object.entries(p.byUse||{}).filter(([k])=>(KG[k]||'oth')!=='stream').sort((a,b)=>b[1]-a[1])[0];
  return {...p,inPlan:p.exp,act,pctAct:100*act/p.parcelArea,mainAct:m?m[0].split('|')[0]:'—',stream:Math.max(0,p.exp-act),cost:parcelCost(p,KG)}}).sort((a,b)=>b.act-a.act)}
function ownRows(){if(!EX.own)return null;const KG=keyGrp(),X=EX.total-streamArea();const rows=Object.entries(EX.own.acc).map(([k,by])=>[k,actualOf(by,KG)]).filter(r=>r[1]>=0.5);
 const cov=rows.reduce((s,r)=>s+r[1],0);if(X-cov>1)rows.push(['לא מכוסה בשכבה',X-cov]);return rows.sort((a,b)=>b[1]-a[1])}
function renderEX(){
 if(!EX)return;const t=grpTotals(),T=EX.total,pc=v=>(100*v/T).toFixed(v/T<0.01?2:1)+'%';
 const rows=useRows(),C=costTotals(),fp=freePct(),S=streamArea(),X=T-S;
 let h=`<div class="kpis"><div class="kpi" style="border-color:var(--brand)"><b>${dun(X)} ד'</b><span>שטח מופקע בפועל${S>=1?` (מתוך ${dun(T)} ד' בתחום ההפקעה)`:''}</span></div>`+
  (C.any?`<div class="kpi" style="border-color:var(--brand)"><b>${ils(C.net)}</b><span>עלות מוערכת${fp?` (אחרי ניכוי ${fp}%)`:''}${C.unpriced>1?` · ${dun(C.unpriced)} ד' ללא מחיר`:''}</span></div>`:'')+
  GROUPS.filter(g=>t[g[0]]>0).map(g=>`<div class="kpi"><b>${dun(t[g[0]])} ד'</b><span><i style="background:${g[2]}"></i>${esc(g[1])} · ${pc(t[g[0]])}</span></div>`).join('')+`</div>`+
  `<div class="gbar">${GROUPS.filter(g=>t[g[0]]>0).map(g=>`<div title="${esc(g[1])}" style="width:${100*t[g[0]]/T}%;background:${g[2]}"></div>`).join('')}</div>`+
  `<div class="hint">מקור שטח ההפקעה: ${esc(EX.src)}. שטח שהייעוד המאושר שלו היום הוא נחל כבר נמצא באחריות רשות הניקוז, ולכן אינו נספר כהפקעה ואין לו עלות. אפשר לשנות לכל ייעוד את הקבוצה שלו, והסיכומים יתעדכנו.</div>`+
  `<h3 class="erh">מחיר לדונם (₪)</h3><div class="prices">`+GROUPS.filter(g=>t[g[0]]>0&&g[0]!=='stream').map(g=>`<label><i class="sw" style="background:${g[2]}"></i>${esc(g[1])}<br><input type="number" min="0" step="1000" data-g="${g[0]}" value="${esc(PR.g[g[0]]??'')}" placeholder="₪ לדונם"></label>`).join('')+
  `<label>ניכוי ללא תמורה (%)<br><input type="number" min="0" max="100" step="1" id="prFree" value="${esc(PR.free??'')}" placeholder="0"></label></div>
  <div class="hint">המחירים נשמרים בדפדפן הזה לפעם הבאה. מחיר שמוזן לייעוד מסוים בטבלה גובר על המחיר של הקבוצה. את האחוז ללא תמורה ממלאים רק אם חל פטור כזה על ההפקעה, ויש לבדוק זאת עם שמאי או יועץ משפטי.</div>`+
  `<h3 class="erh">לפי ייעוד מאושר היום</h3><div class="scroll" style="max-height:440px"><table><thead><tr><th>ייעוד מאושר</th><th>מקור</th><th>קבוצה</th><th>שטח (ד')</th><th>%</th><th>₪ לדונם</th><th>עלות</th><th>תכניות</th></tr></thead><tbody>`+
  rows.map(r=>`<tr><td>${esc(r.use)}</td><td style="font-size:13px">${esc(SRCN[r.src]||'')}</td><td><select data-u="${esc(r.key)}">${GROUPS.map(g=>`<option value="${g[0]}" ${g[0]===r.grp?'selected':''}>${esc(g[1])}</option>`).join('')}</select></td><td class="r">${dun(r.area)}</td><td class="r">${pc(r.area)}</td>
   ${r.grp==='stream'?`<td colspan="2" style="font-size:13px;color:var(--mute)">לא מופקע</td>`:`<td><input class="pu" type="number" min="0" step="1000" data-pu="${esc(r.use)}" value="${esc(PR.u[r.use]??'')}" placeholder="${num(PR.g[r.grp])!=null?esc(PR.g[r.grp]):'₪'}"></td><td class="r">${r.cost==null?'—':ils(r.cost)}</td>`}
   <td style="font-size:13px">${[...r.plans].map(x=>`<span class="ltr">${esc(x)}</span>`).join(', ')}</td></tr>`).join('')+
  (C.any?`<tr><td colspan="6"><b>סה"כ${fp?` (ברוטו, לפני ניכוי ${fp}%)`:''}</b></td><td class="r"><b>${ils(C.gross)}</b></td><td></td></tr>${fp?`<tr><td colspan="6"><b>סה"כ אחרי ניכוי</b></td><td class="r"><b>${ils(C.net)}</b></td><td></td></tr>`:''}`:'')+`</tbody></table></div>`;
 if(EX.parcels){const P=parcelRows(),PA=P.filter(p=>p.act>=1);
  h+=`<h3 class="erh">לפי חלקות · ${PA.length} חלקות מופקעות בפועל, ${new Set(PA.map(p=>p.gush)).size} גושים${P.length>PA.length?` <span class="hint">(ועוד ${P.length-PA.length} חלקות שכל החלק שלהן בתחום הוא נחל קיים)</span>`:''}</h3><div class="scroll" style="max-height:420px"><table><thead><tr><th>גוש</th><th>חלקה</th><th>מצב רישום</th><th>שטח החלקה (ד')</th><th>בתחום ההפקעה (ד')</th><th>מתוכו נחל קיים (ד')</th><th>מופקע בפועל (ד')</th><th>% מהחלקה</th><th>ייעוד מאושר עיקרי בחלק המופקע</th>${C.any?'<th>עלות</th>':''}</tr></thead><tbody>`+
   P.map(p=>`<tr${p.act<1?' style="color:var(--mute)"':''}><td>${esc(p.gush)}</td><td>${esc(p.helka)}</td><td style="font-size:13px">${esc(p.reg||'')}</td><td class="r">${dun(p.legal?p.legal:p.parcelArea)}${p.legal?'':' *'}</td><td class="r">${dun(p.inPlan)}</td><td class="r">${p.stream>=1?dun(p.stream):'—'}</td><td class="r"><b>${dun(p.act)}</b></td><td class="r">${p.pctAct.toFixed(1)}%</td><td>${esc(p.mainAct)}</td>${C.any?`<td class="r">${p.cost==null?'—':ils(p.cost)}</td>`:''}</tr>`).join('')+`</tbody></table></div>`+
   (P.some(p=>!p.legal)?`<div class="hint">* שטח גאומטרי. לא נמצא שטח רשום בשכבה.</div>`:'')}
 if(EX.own){const pX=v=>X?(100*v/X).toFixed(1)+'%':'—';h+=`<h3 class="erh">לפי ${esc(EX.own.field)} <span class="hint">(שטח מופקע בפועל)</span></h3><table><thead><tr><th>ערך</th><th>שטח (ד')</th><th>% מהמופקע</th></tr></thead><tbody>`+ownRows().map(([k,v])=>`<tr><td>${esc(k)}</td><td class="r">${dun(v)}</td><td class="r">${pX(v)}</td></tr>`).join('')+`</tbody></table>`}
 h+=`<div class="row" style="margin-top:14px;flex-wrap:wrap"><button class="sec" id="exX">Excel</button><button class="sec" id="exS">Shapefile ל-ArcGIS Pro</button></div>
 <div class="hint" style="margin-top:8px">אומדן בלבד. בכל נקודה נלקח הייעוד של התכנית המאושרת המאוחרת ביותר במערכת המקוונת של XPLAN. במקום שאין בו תכנית מקוונת (בדרך כלל חל שם תכנית ישנה שאינה מקוונת), מוצג הייעוד הכללי של התמ"מ המחוזית. זהו ייעוד ברמה מחוזית, לא ייעוד מפורט. העלות מחושבת לפי המחירים שהוזנו בלבד. נתוני בעלות אינם ציבוריים, ולכן מוצגים רק אם מעלים שכבה. לפני שימוש רשמי יש לאמת מול מודד ושמאי.</div>`;
 const y=window.scrollY;$('eRes').innerHTML=h;window.scrollTo(0,y);
 $('eRes').querySelectorAll('select[data-u]').forEach(s=>s.onchange=()=>{EX.pieces.forEach(p=>{if(ukey(p)===s.dataset.u)p.grp=s.value});renderEX();drawEX(false)});
 $('eRes').querySelectorAll('input[data-g]').forEach(i=>i.onchange=()=>{PR.g[i.dataset.g]=i.value;savePR();renderEX()});
 $('eRes').querySelectorAll('input[data-pu]').forEach(i=>i.onchange=()=>{if(i.value==='')delete PR.u[i.dataset.pu];else PR.u[i.dataset.pu]=i.value;savePR();renderEX()});
 $('prFree').onchange=()=>{PR.free=$('prFree').value;savePR();renderEX()};
 $('exX').onclick=exportEXxlsx;$('exS').onclick=exportEXshp}
function drawEX(fit=true){exLayer.clearLayers();if(!EX)return;
 L.geoJSON({type:'FeatureCollection',features:EX.pieces.map(p=>({type:'Feature',properties:{use:p.use,plan:p.plan,grp:p.grp,area:p.area},geometry:mapCoords(p.g,toWGS)}))},
  {pane:'ex',style:f=>({color:GC[f.properties.grp],weight:1,fillColor:GC[f.properties.grp],fillOpacity:.55}),
   onEachFeature:(f,l)=>l.bindTooltip(`${esc(f.properties.use)} · ${dun(f.properties.area)} ד'${f.properties.plan?' · '+esc(f.properties.plan):''}`,{sticky:true,direction:'top'})}).addTo(exLayer);
 if(!map.hasLayer(exLayer))exLayer.addTo(map);if(fit)map.fitBounds(exLayer.getBounds(),{padding:[30,30]})}
function exportEXxlsx(){
 const wb=XLSX.utils.book_new();wb.Workbook={Views:[{RTL:true}]};const t=grpTotals(),T=EX.total,C=costTotals(),fp=freePct(),rows=useRows(),S=streamArea();
 const sum=[['אומדן הפקעות',bndName],['מקור שטח ההפקעה',EX.src],['תאריך',fmtD(Date.now())],[],['שטח בתחום ההפקעה (דונם)',+(T/1000).toFixed(3)],['מתוכו נחל קיים, לא מופקע (דונם)',+(S/1000).toFixed(3)],['שטח מופקע בפועל (דונם)',+((T-S)/1000).toFixed(3)],[],['קבוצה','שטח (דונם)','% מהתחום','₪ לדונם (קבוצה)'],
  ...GROUPS.filter(g=>t[g[0]]>0).map(g=>[g[1],+(t[g[0]]/1000).toFixed(3),+(100*t[g[0]]/T).toFixed(2),num(PR.g[g[0]])??''])];
 if(C.any)sum.push([],['עלות ברוטו (₪)',Math.round(C.gross)],['ניכוי ללא תמורה (%)',fp],['עלות מוערכת (₪)',Math.round(C.net)],['שטח ללא מחיר (דונם)',+(C.unpriced/1000).toFixed(3)]);
 sum.push([],['אומדן בלבד: הייעוד המאושר נקבע לפי התכנית המאושרת המאוחרת ביותר במערכת המקוונת של XPLAN. במקום שאין בו תכנית מקוונת מוצג הייעוד הכללי של התמ"מ המחוזית (קומפילציית תמ"מ דרום). העלות לפי המחירים שהוזנו בלבד.']);
 const s0=XLSX.utils.aoa_to_sheet(sum);s0['!cols']=[{wch:26},{wch:60},{wch:10},{wch:16}];XLSX.utils.book_append_sheet(wb,s0,'סיכום');
 const s1=XLSX.utils.json_to_sheet(rows.map(r=>({'ייעוד מאושר':r.use,'מקור':SRCN[r.src],'קוד ייעוד':r.code,'קבוצה':GN[r.grp],'שטח (דונם)':+(r.area/1000).toFixed(3),'%':+(100*r.area/T).toFixed(2),'₪ לדונם':r.price??'','עלות (₪)':r.cost==null?'':Math.round(r.cost),'תכניות':[...r.plans].join(', ')})));
 s1['!cols']=[{wch:34},{wch:24},{wch:8},{wch:16},{wch:12},{wch:8},{wch:12},{wch:14},{wch:50}];XLSX.utils.book_append_sheet(wb,s1,'לפי ייעוד');
 if(EX.parcels){const s2=XLSX.utils.json_to_sheet(parcelRows().map(p=>({'גוש':p.gush,'חלקה':p.helka,'מצב רישום':p.reg||'','יישוב':p.loc||'','שטח רשום (דונם)':p.legal?+(p.legal/1000).toFixed(3):'','שטח גאומטרי (דונם)':+(p.parcelArea/1000).toFixed(3),'בתחום ההפקעה (דונם)':+(p.inPlan/1000).toFixed(3),'מתוכו נחל קיים (דונם)':+(p.stream/1000).toFixed(3),'מופקע בפועל (דונם)':+(p.act/1000).toFixed(3),'% מהחלקה':+p.pctAct.toFixed(2),'ייעוד עיקרי בחלק המופקע':p.mainAct,'עלות (₪)':C.any&&p.cost!=null?Math.round(p.cost):''})));
  s2['!cols']=[{wch:8},{wch:8},{wch:12},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:10},{wch:34},{wch:14}];XLSX.utils.book_append_sheet(wb,s2,'לפי חלקה')}
 if(EX.own){const s3=XLSX.utils.aoa_to_sheet([[EX.own.field,'שטח מופקע בפועל (דונם)','%'],...ownRows().map(([k,v])=>[k,+(v/1000).toFixed(3),+(100*v/Math.max(1,T-S)).toFixed(2)])]);XLSX.utils.book_append_sheet(wb,s3,'לפי בעלות')}
 XLSX.writeFile(wb,`אומדן הפקעות - ${safe(bndName||'תכנית')} - ${stamp()}.xlsx`)}
async function exportEXshp(){
 const zip=new JSZip(),dir=zip.folder('expropriation'),fp=freePct();
 addShp(dir,'exprop_area',[{rings:ringsForShp(EX.area),p:{a:EX.total}}],[F('SOURCE','C',254,()=>EX.src),F('AREA_DUN','N',16,p=>p.a/1000,3)]);
 addShp(dir,'exprop_by_landuse',EX.pieces.map(p=>({rings:ringsForShp(p.g),p})),[F('GROUP_','C',30,p=>GN[p.grp]),F('LANDUSE','C',150,p=>p.use),F('SOURCE_','C',40,p=>SRCN[p.src]),F('MAVAT_CODE','N',6,p=>p.code,0),F('PL_NUMBER','C',40,p=>p.plan),F('PL_NAME','C',254,p=>p.plName),F('AREA_M2','N',16,p=>p.area,1),F('AREA_DUN','N',14,p=>p.area/1000,3),
  F('EXPROP','C',4,p=>p.grp==='stream'?'לא':'כן'),F('PRICE_DUN','N',14,p=>p.grp==='stream'?null:priceOf(p.use,p.grp),0),F('COST_ILS','N',16,p=>{const pr=p.grp==='stream'?null:priceOf(p.use,p.grp);return pr==null?null:p.area/1000*pr*(1-fp/100)},0)]);
 dir.file('exprop_by_landuse.lyrx',lyrx('אומדן הפקעה לפי קבוצת ייעוד','exprop_by_landuse',uvr('GROUP_','קבוצה',GROUPS.map(g=>({value:g[1],label:g[1],sym:polySym([parseInt(g[2].slice(1,3),16),parseInt(g[2].slice(3,5),16),parseInt(g[2].slice(5,7),16)],[80,80,80],.3)})),polySym([200,200,200],[80,80,80],.3)),20,'LANDUSE'));
 if(EX.parcels)addShp(dir,'exprop_by_parcel',parcelRows().map(p=>({rings:ringsForShp(p.g),p})),[F('GUSH','C',20,p=>p.gush),F('HELKA','C',20,p=>p.helka),F('LEGAL_DUN','N',16,p=>p.legal?p.legal/1000:null,3),F('INPLAN_DUN','N',16,p=>p.inPlan/1000,3),F('STREAM_DUN','N',16,p=>p.stream/1000,3),F('EXP_DUN','N',16,p=>p.act/1000,3),F('PCT','N',8,p=>p.pctAct,2),F('MAIN_USE','C',150,p=>p.mainAct),F('COST_ILS','N',16,p=>p.cost,0)]);
 dl(await zip.generateAsync({type:'blob',compression:'DEFLATE'}),`אומדן הפקעות SHP - ${safe(bndName||'תכנית')} - ${stamp()}.zip`)}

/* ================= my plan vs one other plan ================= */
let myAreaC=null,myCellsC=null,areaCells=null,luCol=null;
const cmpLayer=L.featureGroup();lc.addOverlay(cmpLayer,'השוואה מול תכניות');
const cSet=(t,err)=>{$('cStatus').textContent=t;$('cStatus').style.color=err?'#b00020':''};
const cProg=p=>{$('cBar').style.display=p==null?'none':'block';$('cBar').firstElementChild.style.width=(p||0)+'%'};
function myArea(){if(!myAreaC&&boundary)myAreaC=unionAll(fcToITM(boundary));return myAreaC}
/* land-use colours exactly as XPLAN draws them */
async function luColors(){if(luCol)return luCol;luCol={};
 try{const info=await layerInfo(4);(info.drawingInfo&&info.drawingInfo.renderer&&info.drawingInfo.renderer.uniqueValueInfos||[]).forEach(u=>{if(u.symbol&&u.symbol.color)luCol[String(u.value)]=u.symbol.color})}catch(e){console.warn(e)}return luCol}
const rgbCss=(c,a)=>c?`rgba(${c[0]},${c[1]},${c[2]},${a??1})`:`rgba(180,180,180,${a??1})`;
/* my own plan's land-use cells (if my plan is in XPLAN) */
async function myCells(){const n=selfNum||$('ePl').value.trim();if(!n)return null;if(myCellsC&&myCellsC.n===n)return myCellsC.cells;
 const j=await ags(4,{where:`pl_number='${n.replace(/'/g,"''")}'`,outFields:'mavat_code,mavat_name',returnGeometry:true,outSR:2039,geometryPrecision:2});
 const cells=(j.features||[]).filter(f=>f.geometry&&+f.attributes.mavat_code!==999).map(f=>({use:f.attributes.mavat_name,code:f.attributes.mavat_code,g:esriToGeo(f.geometry,c=>c)}));
 myCellsC={n,cells};return cells}
/* all land-use cells (of all plans) touching my plan: fetched once, reused for every comparison */
async function getAreaCells(){if(areaCells)return areaCells.concat(ramiCells());
 const A=myArea();const buf=Math.max(0,+$('buf').value||0);
 const p={geometry:esriGeomParam(A.geometry),geometryType:'esriGeometryPolygon',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:'mavat_code not in (999)'};if(buf>0){p.distance=buf;p.units='esriSRUnit_Meter'}
 cSet('שולף ייעודי קרקע של התכניות בתחום…');
 const ids=(await ags(4,{...p,returnIdsOnly:true})).objectIds||[];const out=[],B=useJsonp?40:100;
 for(let i=0;i<ids.length;i+=B){cProg(5+45*i/Math.max(1,ids.length));cSet(`שולף ייעודי קרקע ${Math.min(i+B,ids.length)} מתוך ${ids.length}…`);
  const j=await ags(4,{objectIds:ids.slice(i,i+B).join(','),outFields:'pl_number,mavat_code,mavat_name',returnGeometry:true,outSR:2039,maxAllowableOffset:0.5,geometryPrecision:2});
  (j.features||[]).forEach(f=>{if(f.geometry)out.push({pl:f.attributes.pl_number,use:f.attributes.mavat_name,code:f.attributes.mavat_code,g:esriToGeo(f.geometry,c=>c)})})}
 areaCells=out;return out.concat(ramiCells())}
function compareCalc(x,cells,mine){
 const A=myArea(),aA=areaG(A.geometry);
 const pg=x.ringsITM?esriToGeo({rings:x.ringsITM},c=>c):null,aP=pg?areaG(pg):0;
 let ov=0,ovG=null;if(pg){try{const it=turf.intersect(Fe(pg),A);if(it){ovG=it.geometry;ov=areaG(ovG)}}catch(e){}}
 const theirs=cells.filter(c=>c.pl===x.pl_number),pieces=[],by={};
 for(const c of theirs){let it;try{it=turf.intersect(Fe(c.g),A)}catch(e){continue}if(!it)continue;const a=areaG(it.geometry);if(a<0.5)continue;
  pieces.push({g:it.geometry,use:c.use,code:c.code,area:a});const r=by[c.use]=by[c.use]||{use:c.use,code:c.code,area:0};r.area+=a}
 let cross=null;
 if(mine&&mine.length&&pieces.length){const acc={};
  for(const pc of pieces)for(const m of mine){let it;try{it=turf.intersect(Fe(pc.g),Fe(m.g))}catch(e){continue}if(!it)continue;const a=areaG(it.geometry);if(a<0.5)continue;const k=m.use+'\u0000'+pc.use;acc[k]=(acc[k]||0)+a}
  cross=Object.entries(acc).map(([k,a])=>{const [m,t]=k.split('\u0000');return {mine:m,theirs:t,area:a}}).sort((a,b)=>b.area-a.area)}
 return {x,aA,aP,ov,ovG,pg,theirs,pieces,uses:Object.values(by).sort((a,b)=>b.area-a.area),cross}}
/* ---- comparison set: several plans at once, each with its own colour and show/hide ---- */
const PCOL=['#1f6fd1','#e07b00','#7a3fa0','#2a9d8f','#c2185b','#6d4c41','#00838f','#9e9d24','#5c6bc0','#ef6c00'];
function fillCmpSelect(){
 const list=plans.filter(x=>x.ringsITM).sort((a,b)=>(b.ovPct||0)*(b.area||0)-(a.ovPct||0)*(a.area||0));
 const det=x=>isDetailed(x)&&x.cat==='ok',og=(t,l)=>l.length?`<optgroup label="${t}">`+l.map(x=>`<option value="${esc(x.id)}">${esc(x.pl_number)} – ${esc(x.pl_name)} (${esc(CATN[x.cat])})</option>`).join('')+'</optgroup>':'';$('cDet').disabled=!list.some(det);
 $('cSel').innerHTML=list.length?'<option value="">הוסיפו תכנית להשוואה…</option>'+og('מפורטות מאושרות',list.filter(det))+og('כל השאר',list.filter(x=>!det(x))):'<option value="">אין תכניות להשוואה</option>';
 $('cGo').disabled=!list.length;$('cAll').disabled=!list.length;$('cAddOv').disabled=!list.length}
function clearCmpUI(){cmpSet.clear();drawCmpAll(false);cmpLayer.clearLayers();if(!map.hasLayer(plansLayer))plansLayer.addTo(map);$('cRes').innerHTML='';$('cBack').hidden=true;$('cmpBadge').hidden=true}
$('cGo').onclick=()=>{const v=$('cSel').value;if(v)addCmp([v])};
$('cSel').onchange=()=>{const v=$('cSel').value;if(v)addCmp([v])};
$('cAddOv').onclick=()=>addCmp(plans.filter(x=>x.ringsITM&&x.src!=='index'&&(x.ovPct||0)>0.01).map(x=>x.id));
/* only the approved detailed plans; the ones that merely say "by another approved plan" here are left out, and named */
$('cDet').onclick=async()=>{const b=$('cDet'),det=plans.filter(x=>isDetailed(x)&&x.cat==='ok'&&x.ringsITM);if(!det.length)return;b.disabled=true;
 try{const cells=await getAreaCells(),by={};cells.forEach(c=>(by[c.pl]=by[c.pl]||[]).push(c));
  const wide=det.filter(x=>by[x.pl_number]&&by[x.pl_number].every(c=>WIDE_CODES.has(+c.code))),pick=det.filter(x=>!wide.includes(x));
  clearCmpUI();await addCmp((pick.length?pick:det).map(x=>x.id));
  if(cmpSet.size)cSet(`מוצגות ${cmpSet.size} תכניות מפורטות מאושרות`+(pick.length&&wide.length?`. לא סומנו תכניות רוחביות, שבתחום הזה מפנות לייעוד לפי תכנית אחרת: ${wide.map(x=>x.pl_number).join(', ')}. אפשר להוסיף אותן מהרשימה.`:''))
 }catch(e){console.error(e);cSet(e.message||String(e),true)}cProg(null);b.disabled=false};
$('cBack').onclick=()=>{clearCmpUI();render();if(bndLayer.getLayers().length)map.fitBounds(bndLayer.getBounds(),{padding:[30,30]})};
function compareById(id){if(cmpSet.has(id))removeCmp(id);else addCmp([id])}
async function addCmp(ids){
 ids=ids.filter(id=>!cmpSet.has(id)&&plans.some(p=>p.id===id&&p.ringsITM));if(!ids.length)return;
 $('cGo').disabled=true;
 try{const cells=await getAreaCells();cProg(60);let mine=null;try{mine=await myCells()}catch(e){console.warn(e)}
  const col=await luColors();cProg(75);
  for(let i=0;i<ids.length;i++){const x=plans.find(p=>p.id===ids[i]);cSet(`משווה ${x.pl_number}…`);cProg(75+25*i/ids.length);await new Promise(r=>setTimeout(r));
   const used=new Set([...cmpSet.values()].map(v=>v.color));const color=PCOL.find(c=>!used.has(c))||PCOL[cmpSet.size%PCOL.length];
   cmpSet.forEach(v=>v.open=false);cmpSet.set(ids[i],{R:compareCalc(x,cells,mine),color,vis:true,open:ids.length===1})}
  cSet('');renderCmpAll();drawCmpAll(true);render()
 }catch(e){console.error(e);cSet(e.message||String(e),true)}
 cProg(null);$('cGo').disabled=false;$('cSel').value=''}
function removeCmp(id){cmpSet.delete(id);renderCmpAll();drawCmpAll(false);render()}
function cmpDetail(R,col){
 const x=R.x,sumU=R.uses.reduce((s,u)=>s+u.area,0),f1=v=>v.toFixed(v<1&&v>0?2:1)+'%';let h=`<div class="hint">${esc(x.stage||'')}${x.date?' · '+esc(x.date):''}${x.type?' · '+esc(x.type):''}${x.pl_url?` · <a href="${esc(x.pl_url)}" target="_blank" rel="noopener">פתח במבא"ת</a>`:''}</div>`;
 if(R.ov<1)h+=`<div class="hint">התכנית לא חופפת לתכנית שלך. היא גובלת בה, ונכנסה לרשימה בזכות מרחק החיץ.</div>`;
 if(R.uses.length)h+=`<table style="margin-top:6px"><thead><tr><th>הייעוד של <span class="ltr">${esc(x.pl_number)}</span> בתוך התכנית שלי</th><th>שטח (ד')</th><th>% מהחפיפה</th></tr></thead><tbody>`+
  R.uses.map(u=>`<tr><td><i class="sw" style="background:${rgbCss(col[String(u.code)])}"></i>${esc(u.use)}</td><td class="r">${dun(u.area)}</td><td class="r">${f1(100*u.area/sumU)}</td></tr>`).join('')+`</tbody></table>`;
 else if(R.ov>=1)h+=`<div class="hint">לתכנית אין ייעודי קרקע מקוונים בתוך התכנית שלך. מוצגת רק חפיפת הקו הכחול.</div>`;
 if(R.cross&&R.cross.length)h+=`<table style="margin-top:8px"><thead><tr><th>הייעוד בתכנית שלי</th><th>הייעוד בתכנית <span class="ltr">${esc(x.pl_number)}</span></th><th>שטח (ד')</th></tr></thead><tbody>`+R.cross.map(c=>`<tr><td>${esc(c.mine)}</td><td>${esc(c.theirs)}</td><td class="r">${dun(c.area)}</td></tr>`).join('')+`</tbody></table>`;
 return h}
function renderCmpAll(){
 const items=[...cmpSet.entries()].sort((a,b)=>(a[1].R.x.strength??1e9)-(b[1].R.x.strength??1e9));$('cBack').hidden=!items.length;
 $('cmpBadge').hidden=!items.length;$('cmpBadge').textContent=items.length;
 if(!items.length){$('cRes').innerHTML='';return}
 const col=luCol||{},aA=items[0][1].R.aA,f1=v=>v.toFixed(v<1&&v>0?2:1)+'%';
 /* combined: how much of my plan is touched by the selected plans together, and where they stack */
 let uni=null,sumOv=0;items.forEach(([,v])=>{if(v.R.ovG&&v.R.ov>=1){sumOv+=v.R.ov;try{uni=uni?turf.union(uni,Fe(v.R.ovG)):Fe(v.R.ovG)}catch(e){}}});
 const uA=uni?areaG(uni.geometry):0,stack=Math.max(0,sumOv-uA);
 let h=`<div class="kpis"><div class="kpi"><b>${items.length}</b><span>תכניות בהשוואה</span></div><div class="kpi"><b>${dun(uA)} ד'</b><span>משטח התכנית שלי מכוסה ע"י לפחות אחת מהן · ${f1(aA?100*uA/aA:0)}</span></div>${items.length>1?`<div class="kpi"><b>${dun(stack)} ד'</b><span>שטח חפיפה כפולה (יותר מתכנית אחת באותו מקום)</span></div>`:''}</div>
 <div class="chips">`+items.map(([id,v])=>`<span class="chip" style="border-color:${v.color}"><label title="הצג / הסתר במפה"><input type="checkbox" data-v="${esc(id)}" ${v.vis?'checked':''}><i class="sw" style="background:${v.color}"></i><span class="ltr">${esc(v.R.x.pl_number)}</span></label><button type="button" data-x="${esc(id)}" title="הסר מההשוואה">×</button></span>`).join('')+`</div>
 <div class="scroll" style="max-height:380px"><table><thead><tr><th></th><th>מספר</th><th>שם</th><th>מצב</th><th>חפיפה (ד')</th><th>% מהתכנית שלי</th><th>% מהתכנית האחרת</th><th>ייעודים עיקריים בחפיפה</th></tr></thead><tbody>`+
  items.map(([id,v])=>{const R=v.R;return `<tr><td><i class="sw" style="background:${v.color}"></i></td><td class="num">${esc(R.x.pl_number)}</td><td>${esc(R.x.pl_name)}</td><td><span class="tag ${R.x.cat}">${esc(CATN[R.x.cat])}</span></td><td class="r">${dun(R.ov)}</td><td class="r">${f1(R.aA?100*R.ov/R.aA:0)}</td><td class="r">${f1(R.aP?100*R.ov/R.aP:0)}</td><td style="font-size:13px">${esc(R.uses.slice(0,3).map(u=>`${u.use} (${dun(u.area)})`).join(' · '))}</td></tr>`}).join('')+`</tbody></table></div>`+
  items.map(([id,v])=>`<details data-d="${esc(id)}" ${v.open?'open':''}><summary><i class="sw" style="background:${v.color}"></i>פירוט: <span class="ltr">${esc(v.R.x.pl_number)}</span> · ${esc(v.R.x.pl_name)}</summary>${cmpDetail(v.R,col)}</details>`).join('')+
  `<div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="sec" id="cX">Excel לתכניות שבהשוואה</button></div>`;
 $('cRes').innerHTML=h;
 $('cRes').querySelectorAll('input[data-v]').forEach(cb=>cb.onchange=()=>{const v=cmpSet.get(cb.dataset.v);if(v){v.vis=cb.checked;drawCmpAll(false)}});
 $('cRes').querySelectorAll('button[data-x]').forEach(b=>b.onclick=()=>removeCmp(b.dataset.x));
 $('cRes').querySelectorAll('details[data-d]').forEach(d=>d.ontoggle=()=>{const v=cmpSet.get(d.dataset.d);if(v)v.open=d.open});
 $('cX').onclick=()=>cmpExcel(items.map(([,v])=>v.R),items.length+' תכניות נבחרות')}
