/* ================= planner package: every drawing as a real DWG =================
   The drawings are built as DXF text (js/app7.js) and converted in the browser by acad-ts (MIT, js/vendor). */
let acadLib=null;
const loadAcad=()=>acadLib||(acadLib=import(window.ACAD_URL||new URL('js/vendor/acad-ts.min.js',document.baseURI).href).catch(e=>{acadLib=null;throw new Error('רכיב ה-DWG לא נטען')}));
async function toDWG(d,bb){const A=await loadAcad(),doc=new A.DxfReader(new TextEncoder().encode(d.toString(bb,true))).read(),off=new Set(d.off);
 /* layers are written "on" and switched off here: a negative colour in the DXF would be misread */
 for(const l of doc.layers)if(off.has(l.name))l.isOn=false;
 doc.header.version=A.ACadVersion.AC1032;return A.DwgWriter.writeToBuffer(doc)}
$('dwg').onclick=async()=>{
 const btn=$('dwg');btn.disabled=true;setStatus('אוסף את התכניות המפורטות…');
 try{const lib=loadAcad(),m=await gatherCad(),zip=new JSZip(),info=[];await lib;
  const none={...m,plans:[],cells:[],parcels:[],gush:[]},total=m.plans.length+3;let k=0;
  const add=async(name,D,note)=>{setStatus(`ממיר ל-DWG: ${name}`);prog(76+22*k/total);await sleep(20);k++;zip.file(name+'.dwg',await toDWG(D.d,D.bb));info.push(`${name}.dwg - ${note}`)};
  await add('01 תכניות מפורטות - הכל',buildDXF({...m,parcels:[],gush:[]}),`גבול התכנית, ${m.plans.length} תכניות מפורטות ו-${m.cells.length} תאי ייעוד קרקע`);
  await add('02 גבול התכנית',buildDXF(none),'הקו הכחול של התכנית שלכם');
  if(m.parcels.length||m.gush.length)await add('03 גושים וחלקות',buildDXF({...none,parcels:m.parcels,gush:m.gush}),`${m.gush.length} גושים, ${m.parcels.length} חלקות`);
  info.push('','כל תכנית מפורטת בקובץ נפרד, עם הקו הכחול שלה, ייעודי הקרקע שלה וגבול התכנית שלכם:');
  const used=new Set();
  for(const x of [...m.plans].sort((a,b)=>'ok proc rej'.indexOf(a.cat)-'ok proc rej'.indexOf(b.cat)||(b.dateSort||0)-(a.dateSort||0))){
   /* in its own file every land use is switched on, whatever the plan's status */
   const cells=m.cells.filter(c=>c.pl===x.pl_number).map(c=>({...c,on:true}));if(!cells.length)m.miss.push(`${x.pl_number}: אין ייעודי קרקע במקור, יש קו כחול בלבד`);
   let f=fileT(x.pl_number)+(x.cat==='ok'?'':x.cat==='proc'?' (בהליך)':' (נדחתה או אחר)');while(used.has(f))f+=' נוסף';used.add(f);
   await add('תכניות מפורטות - כל תכנית בנפרד/'+f,buildDXF({...none,plans:[x],cells}),`${x.pl_name} · ${x.stage||CATN[x.cat]}${x.date?' · '+x.date:''} · ${cells.length} תאי ייעוד`)}
  const out=plans.filter(x=>!isDetailed(x)&&!x.nat&&x.src!=='index').map(x=>`${x.pl_number} ${x.pl_name}`),buf=+$('buf').value||0,cov=oldCover();
  if(!cov)m.miss.push('תכניות ישנות שאינן ב-XPLAN עדיין לא הוכנו לאזור הזה, וייתכן שחסרות תכניות');else if(cov.missing.length)m.miss.push('תכניות ישנות באזור שלא ניתן היה לקרוא: '+cov.missing.join(', '));
  zip.file('קראו אותי.txt','\ufeff'+[`תכנית: ${bndName}`,`הופק: ${stamp()}`,'רשת ישראל החדשה (ITM, EPSG:2039), יחידות במטרים. פורמט AutoCAD 2018.',`נכללות התכניות המפורטות שנוגעות בגבול התכנית${buf?` או נמצאות עד ${buf} מ' ממנו`:''}, ותאי הייעוד שלהן בתחום הזה. התאים שלמים ולא חתוכים לגבול.`,'בקובץ 01 ייעודי קרקע של תכניות שאינן מאושרות נמצאים בשכבות כבויות.','',...info,'',...(m.miss.length?['חסר או חלקי:',...m.miss.map(x=>'- '+x),'']:[]),...(out.length?['לא נכללו (תכניות מתאר שלא ניתן להוציא מהן היתרים, ומפעלי ניקוז ללא ייעודי קרקע):',...out.map(x=>'- '+x),'']:[]),'תכניות ארציות ומחוזיות אינן בחבילה.','מקורות: XPLAN, מנהל התכנון; קובצי ממ"ג של רמ"י לתכניות ישנות; שכבות הגושים והחלקות הארציות.','יש לאמת מול מסמכי התכניות לפני תכנון.'].join('\r\n'));
  dl(await zip.generateAsync({type:'blob',compression:'DEFLATE'}),`תכניות מפורטות DWG - ${safe(bndName)} - ${stamp()}.zip`);
  setStatus(`חבילת ה-DWG מוכנה: ${m.plans.length} תכניות מפורטות, ${k} קבצים`+(m.miss.length?' · שימו לב: '+m.miss.join(', '):''));
 }catch(e){console.error(e);setStatus('שגיאה ביצירת חבילת ה-DWG: '+e.message,true)}
 prog(null);btn.disabled=false};
