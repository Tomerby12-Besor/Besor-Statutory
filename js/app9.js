/* ================= planner package: every drawing as a real DWG =================
   The drawings are built as DXF text (js/app7.js) and converted in the browser by acad-ts (MIT, js/vendor). */
let acadLib=null;
const loadAcad=()=>acadLib||(acadLib=import(window.ACAD_URL||new URL('js/vendor/acad-ts.min.js',document.baseURI).href).catch(e=>{acadLib=null;throw new Error('רכיב ה-DWG לא נטען')}));
async function toDWG(d,bb){const A=await loadAcad(),doc=new A.DxfReader(new TextEncoder().encode(d.toString(bb,true))).read(),off=new Set(d.off);
 /* layers are written "on" and switched off here: a negative colour in the DXF would be misread */
 for(const l of doc.layers)if(off.has(l.name))l.isOn=false;
 doc.header.version=A.ACadVersion.AC1032;return A.DwgWriter.writeToBuffer(doc)}
/* framework plans as vectors: one identify request returns every visible layer around my plan, with geometry */
const symRgb=s=>{const c=s&&(s.color&&s.color[3]!==0?s.color:s.outline&&s.outline.color||s.color);return c?c.slice(0,3):null};
async function frameworkVec(p,box){
 const w=1200,h=Math.max(200,Math.round(w*(box[3]-box[1])/(box[2]-box[0])));
 const [meta,idf]=await Promise.all([getJSON(PP+p.svc+'/MapServer/layers',{}),getJSON(PP+p.svc+'/MapServer/identify',{geometry:JSON.stringify({xmin:box[0],ymin:box[1],xmax:box[2],ymax:box[3],spatialReference:{wkid:2039}}),geometryType:'esriGeometryEnvelope',sr:2039,layers:'all',tolerance:0,mapExtent:box.join(','),imageDisplay:`${w},${h},96`,returnGeometry:true,geometryPrecision:2})]);
 if(idf.error||!idf.results)throw new Error(idf.error?idf.error.message:'no results');
 const by={};(meta.layers||[]).forEach(l=>by[l.id]=l);
 return idf.results.filter(r=>r.geometry).map(r=>{const rd=((by[r.layerId]||{}).drawingInfo||{}).renderer||{},vals=new Set(Object.values(r.attributes||{}).map(v=>String(v).trim()));
  const u=(rd.uniqueValueInfos||[]).find(i=>String(i.value).split(rd.fieldDelimiter||',').every(v=>vals.has(v.trim())));
  return {layer:r.layerName,type:u&&u.label&&u.label.trim()!==r.layerName?u.label.trim():'',rgb:symRgb((u||rd.defaultSymbol&&{symbol:rd.defaultSymbol}||rd).symbol)||[110,110,110],solid:!!(u||rd).symbol&&(u||rd).symbol.style==='esriSFSSolid'&&(u||rd).symbol.color&&(u||rd).symbol.color[3]>0,geo:r.geometry,at:r.attributes||{}}})}
function addFramework(d,p,feats,box,off){let n=0;
 feats.forEach(f=>{const x=Object.entries(f.at).filter(([k,v])=>v!=null&&v!==''&&v!=='Null'&&!/shape|objectid|^fid$/i.test(k)).slice(0,12).map(([k,v])=>`${k}: ${v}`),nm=`${p.t}_${f.layer}${f.type?'_'+f.type:''}`,o={rgb:f.rgb,aci:7,off},g=f.geo;
  try{if(g.rings){const c=turf.bboxClip(Fe(esriToGeo({rings:g.rings},q=>q)),box).geometry,rs=(c.type==='Polygon'?c.coordinates:c.coordinates.flat()).filter(r=>r.length>3);if(!rs.length)return;if(f.solid)d.hatch(d.layer(nm+'_מילוי',o),rs,x);d.poly(d.layer(nm,o),rs,x);n++}
   else if(g.paths){const c=turf.bboxClip({type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:g.paths}},box).geometry;(c.type==='LineString'?[c.coordinates]:c.coordinates).forEach(l=>{if(l.length>1){d.line(d.layer(nm,o),l,x);n++}})}
   else if(g.points||g.x!=null)(g.points||[[g.x,g.y]]).forEach(q=>{d.point(d.layer(nm,o),q,x);n++})}catch(e){console.warn('framework',p.t,f.layer,e)}});return n}
const FW_PAD=1000;
$('dwg').onclick=async()=>{
 const btn=$('dwg');btn.disabled=true;
 try{const lib=loadAcad(),m=await gatherCad(),b=bndBox(),box=[b[0]-FW_PAD,b[1]-FW_PAD,b[2]+FW_PAD,b[3]+FW_PAD],zip=new JSZip(),info=[],fw=[];await lib;
  const todo=SH_PANELS.filter(p=>p.svc!=='Xplan');let i=0,n=0;setStatus('שולף תכניות ארציות ומחוזיות…');
  const w=async()=>{while(i<todo.length){const j=i++,p=todo[j];try{fw[j]=await frameworkVec(p,box);if(!fw[j].length)m.miss.push(`${p.t}: אין רכיבים בסביבת התכנית`)}catch(e){console.warn(p.t,e);m.miss.push(`${p.t}: לא נשלפה`)}prog(76+10*++n/todo.length)}};await Promise.all([w(),w(),w()]);
  const empty={rings:m.rings,area:m.area,plans:[],cells:[],parcels:[],gush:[],colors:{},ht:m.ht};let k=0;
  const add=async(name,D,note)=>{setStatus(`ממיר ל-DWG: ${name}`);prog(86+12*k/(todo.length+5));await sleep(20);const f=`${String(++k).padStart(2,'0')} ${fileT(name)}.dwg`;zip.file(f,await toDWG(D.d,D.bb));info.push(`${f} - ${note}`)};
  const all=buildDXF(m),det=m.plans.filter(x=>x.src!=='index');todo.forEach((p,j)=>fw[j]&&addFramework(all.d,p,fw[j],box,true));
  await add('הכל בקובץ אחד',all,'כל השכבות יחד. תכניות ארציות ומחוזיות נמצאות בשכבות כבויות');
  await add('גבול התכנית',buildDXF(empty),'הקו הכחול של התכנית שלכם');
  await add('תכניות מפורטות ומתאר',buildDXF({...m,plans:det,parcels:[],gush:[]}),`${det.length} תכניות, ${m.cells.length} תאי ייעוד`);
  await add('גושים וחלקות',buildDXF({...empty,parcels:m.parcels,gush:m.gush}),`${m.gush.length} גושים, ${m.parcels.length} חלקות`);
  for(let j=0;j<todo.length;j++){if(!fw[j]||!fw[j].length)continue;const D=buildDXF(empty),c=addFramework(D.d,todo[j],fw[j],box,false);if(c)await add(todo[j].t,D,`${c} עצמים, עד ${FW_PAD.toLocaleString('en-US')} מ' מסביב לתכנית`)}
  zip.file('קראו אותי.txt','\ufeff'+[`תכנית: ${bndName}`,`הופק: ${stamp()}`,'רשת ישראל החדשה (ITM, EPSG:2039), יחידות במטרים. פורמט AutoCAD 2018.','',...info,'',...(m.miss.length?['חסר או חלקי:',...m.miss.map(x=>'- '+x)]:[]),'','מקורות: XPLAN, מנהל התכנון; קובצי ממ"ג של רמ"י לתכניות ישנות; שכבות הגושים והחלקות של המרכז למיפוי ישראל ב-ArcGIS Online.','תכניות המתאר הארציות והמחוזיות משורטטות במקור בקנה מידה קטן, ואינן מדויקות לתכנון מפורט.'].join('\r\n'));
  dl(await zip.generateAsync({type:'blob',compression:'DEFLATE'}),`חבילת DWG למתכנן - ${safe(bndName)} - ${stamp()}.zip`);
  setStatus(`חבילת ה-DWG מוכנה: ${k} קבצים`+(m.miss.length?' · שימו לב: '+m.miss.join(', '):''));
 }catch(e){console.error(e);setStatus('שגיאה ביצירת חבילת ה-DWG: '+e.message,true)}
 prog(null);btn.disabled=false};
