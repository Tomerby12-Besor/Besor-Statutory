/* ================= planner package: every drawing as a real DWG =================
   The drawings are built as DXF text (js/app7.js) and converted in the browser by acad-ts (MIT, js/vendor). */
let acadLib=null;
const loadAcad=()=>acadLib||(acadLib=import(window.ACAD_URL||new URL('js/vendor/acad-ts.min.js?v=20261237',document.baseURI).href).catch(e=>{acadLib=null;throw new Error('רכיב ה-DWG לא נטען')}));
/* Mavat asks for the AutoCAD 2004 format; drawings with Hebrew layers are saved as 2018 */
async function toDWG({d,bb,mm},ver='AC1032'){const A=await loadAcad(),doc=new A.DxfReader(new TextEncoder().encode(d.toString(bb,true,mm))).read(),off=new Set(d.off);
 /* layers are written "on" and switched off here: a negative colour in the DXF would be misread */
 for(const l of doc.layers)if(off.has(l.name))l.isOn=false;
 /* AutoCAD refuses a drawing without its standard materials and multiline style, and wants 'A' as the linetype alignment */
 doc.updateCollections(true,true);for(const t of doc.lineTypes)t.alignment='A';
 doc.header.version=A.ACadVersion[ver];return A.DwgWriter.writeToBuffer(doc)}
/* shared by the DWG and the Shapefile packages */
function packNotes(m){const buf=+$('buf').value||0,cov=oldCover(),miss=[...m.miss];
 if(!cov)miss.push('תכניות ישנות שאינן ב-XPLAN עדיין לא הוכנו לאזור הזה, וייתכן שחסרות תכניות');else if(cov.missing.length)miss.push('תכניות ישנות באזור שלא ניתן היה לקרוא: '+cov.missing.join(', '));
 const out=plans.filter(x=>!isDetailed(x)&&!x.nat&&x.src!=='index').map(x=>`${x.pl_number} ${x.pl_name}`),old=m.items.some(o=>o.x.src==='rami');
 return {miss,lines:['',...(wideOf(m).length?[`תכניות רוחביות: לפחות 80% מהשטח שלהן הוא "לפי תכנית מאושרת אחרת" או שטח שהתכנית אינה חלה עליו. הן נמצאות בתיקייה "${WIDE_DIR}" ולא בקובץ המשותף, אבל ההוראות שלהן חלות ויש לבדוק אותן:`,...wideOf(m).map(o=>`- ${o.num} ${o.x.pl_name}`),'']:[]),...FIT_NOTE,...m.items.map(o=>'- '+fitLine(o)),'',...(miss.length?['חסר או חלקי:',...miss.map(x=>'- '+x),'']:[]),
  ...(old?['בתכניות ישנות (מרמ"י) אין קודי ייעוד של מבא"ת. הקוד והצבע נקבעו לפי שם הייעוד, ויש לאמת אותם.','']:[]),
  ...(out.length?['לא נכללו (תכניות מתאר שלא ניתן להוציא מהן היתרים, ומפעלי ניקוז ללא ייעודי קרקע):',...out.map(x=>'- '+x),'']:[]),
  `נכללות תכניות מפורטות שנוגעות בגבול התכנית${buf?` או נמצאות עד ${buf} מ' ממנו`:''}. כל תכנית מופיעה בשלמותה, גם מחוץ לגבול. תכניות ארציות ומחוזיות אינן בחבילה.`,
  'שמות השכבות, הקודים והצבעים לפי טבלאות מבא"ת של מנהל התכנון (אוקטובר 2026). אלה לא הקבצים המקוריים שהוגשו עם התכניות אלא שחזור מנתוני XPLAN, ולכן אין להגיש אותם כקובצי הגשה.',
  'מקורות: XPLAN, מנהל התכנון; קובצי ממ"ג של רמ"י לתכניות ישנות; שכבות הגושים והחלקות הארציות.','יש לאמת מול מסמכי התכניות לפני תכנון.']}}
$('dwg').onclick=async()=>{
 const btn=$('dwg');btn.disabled=true;setStatus('אוסף את התכניות המפורטות…');
 try{const lib=loadAcad(),m=await gatherCad(),zip=new JSZip(),info=[];m.scale=+$('dxSc').value;await lib;
  const total=m.items.length*4+3;let k=0;
  const add=async(name,D,ver)=>{setStatus(`ממיר ל-DWG: ${name}`);prog(74+24*k/total);await sleep(5);k++;zip.file(name+'.dwg',await toDWG(D,ver))};
  await add('01 כל התכניות המפורטות',buildAll(m));info.push(`01 כל התכניות המפורטות.dwg - ${mainOf(m).length} תכניות שלמות וגבול התכנית שלכם. לכל תכנית שכבות משלה, כך שאפשר לכבות ולהדליק תכנית. תכניות שאינן מאושרות כבויות, למעט הקו הכחול שלהן. תאים בייעוד "לפי תכנית מאושרת אחרת" (995, 999) מופיעים בלי מילוי, כדי שהייעוד התקף שמתחתיהם ייראה.`);
  await add('02 גבול התכנית שלי',buildMine(m),'AC1018');info.push('02 גבול התכנית שלי.dwg - הקו הכחול של התכנית שלכם, בשכבה pgvul1');
  if(m.parcels.length||m.gush.length){await add('03 גושים וחלקות',buildParcels(m));info.push(`03 גושים וחלקות.dwg - ${m.gush.length} גושים, ${m.parcels.length} חלקות באזור התכנית שלכם, בשכבות 1601, 1602, 1603`)}
  info.push('',`בתיקייה "${ONE_DIR}"${wideOf(m).length?` ובתיקייה "${WIDE_DIR}"`:''} יש תיקייה לכל תכנית, ובה:`,'- תשריט: כל התכנית בקובץ אחד, צבוע לפי צבעי מבא"ת, עם מספרי תאי שטח, קודים ושמות ייעודים','- gvul: הקו הכחול (שכבה pgvul1)','- plan: תאי השטח (שכבה pcell) ובלוק cellno עם מספר התא, קוד הייעוד והשטח (שכבה scellno)','- entity: קווי בניין, תחומים וסמלים בשכבות מבא"ת. קוד שאין לו שכבה בטבלאות נמצא בשכבה xplan_ והקוד','- מרחקי קווי הבניין והמידות לא מפורסמים ב-XPLAN כמספרים, ולכן אינם בקבצים. הם נמצאים בתשריט ובהוראות התכנית','','התכניות:');
  for(const o of m.items){const dir=`${dirOf(o)}/${o.dir}/`;
   await add(dir+'תשריט '+o.file,buildPlan(m,o,['fill','entity','plan','names','gvul','view'],true));
   if(o.blue.length)await add(dir+'gvul_'+o.file,buildPlan(m,o,['gvul']),'AC1018');
   if(o.cells.length)await add(dir+'plan_'+o.file,buildPlan(m,o,['plan']),'AC1018');
   const e=o.polys.length+o.lines.length+drawnPts(o).length;if(e)await add(dir+'entity_'+o.file,buildPlan(m,o,['entity']),/xplan_/.test([...o.polys,...o.lines].map(q=>entLayer(q,entDef(q))).concat(drawnPts(o).map(q=>entLayer(q,entDef(q,true)))).join())?'AC1032':'AC1018');
   info.push(`- ${o.wide?'(רוחבית) ':''}${o.num}: ${o.x.pl_name} · ${o.x.stage||CATN[o.x.cat]}${o.x.date?' · '+o.x.date:''} · ${o.cells.length} תאי שטח, ${e} הוראות נוספות`)}
  const N=packNotes(m);
  zip.file('קראו אותי.txt','\ufeff'+[`תכנית: ${bndName}`,`הופק: ${stamp()}`,'רשת ישראל החדשה (ITM, EPSG:2039), יחידות במטרים.',`גודל הטקסט ודוגמאות המילוי מתאימים לקנה מידה 1:${m.scale.toLocaleString('en-US')}.`,'',...info,...N.lines].join('\r\n'));
  dl(await zip.generateAsync({type:'blob',compression:'DEFLATE'}),`תכניות מפורטות DWG - ${safe(bndName)} - ${stamp()}.zip`);
  setStatus(`חבילת ה-DWG מוכנה: ${m.items.length} תכניות מפורטות שלמות${wideOf(m).length?` (${wideOf(m).length} מהן רוחביות, בתיקייה נפרדת)`:''}, ${k} קבצים`+(m.miss.length?' · שימו לב: '+m.miss.join(', '):''));
 }catch(e){console.error(e);setStatus('שגיאה ביצירת חבילת ה-DWG: '+e.message,true)}
 prog(null);btn.disabled=false};
