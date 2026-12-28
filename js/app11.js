/* ================= the statutory table, section 2.7 of the drainage-plan regulations =================
   A Word file with the authority's own table: plan, relation, note, gazette number, page, date.
   XPLAN holds the gazette date but neither its number nor its page: those come from js/gazette.js, and what is
   missing is marked in yellow for the person to fill in. */
const NAT_NAME={'תממ/4':'תכנית מתאר מחוזית - מחוז הדרום','תמא/1':'תכנית מתאר ארצית - תמא/ 1','תמא/35/1':'תכנית מתאר ארצית משולבת לבנייה, פיתוח ושימור','תממ/4/14/23':'תכנית מתאר מחוזית חלקית מחוז דרום שינוי מס\' 23 אזור באר שבע','תממ/4/14':'תכנית מתאר מחוזית - מחוז הדרום, שינוי מס\' 14'};
const NAT_RE=/^\s*(תמא|תממ|תתל)\s*\/?\s*(\d+(?:\s*\/\s*(?:\d+|[א-ת]{1,2}(?![א-ת])))*)/;
const natKey=x=>{const m=String(/^תמ"?[אמ]_/.test(x.pl_number)?x.pl_name:x.pl_number).replace(/["']/g,'').match(NAT_RE);return m?m[1]+'/'+m[2].replace(/\s/g,''):String(x.pl_number).replace(/["'\s]/g,'')};
/* the authority writes the numbers from the small part to the large one: 35/1 becomes 1/35 */
const natLabel=k=>{const p=k.split('/'),t=p.shift();let i=0;while(i<p.length&&/^\d+$/.test(p[i]))i++;return ({'תמא':'תמ"א','תממ':'תמ"מ','תתל':'תת"ל'}[t]||t)+' '+[...p.slice(0,i).reverse(),...p.slice(i)].join('/')};
/* own: the plan's own date. A number read backwards may belong to another plan (4/34/5 and 5/34/4), so entries found in the gazette itself must then share the date */
function gazetteOf(num,own){const p=String(num).replace(/["'״׳\s]/g,'').split('/'),r=[...p].reverse(),v=[p,r];
 if(/^[א-ת]+$/.test(p[0]))v.push([p[0],...p.slice(1).reverse()]);if(/^[א-ת]$/.test(p[p.length-1]))v.push([...p.slice(0,-1).reverse(),p[p.length-1]]);
 for(const q of v){const g=GAZETTE[q.join('/')];if(g&&(q===p||!/[yu]/.test(g[3])||g[2]===own))return g}return null}
const dmy=ms=>{const d=new Date(ms);return [d.getUTCDate(),d.getUTCMonth()+1].map(n=>String(n).padStart(2,'0')).join('/')+'/'+d.getUTCFullYear()};
function statRows(){
 const over=x=>x.ovPct==null||!x.geo||x.ovPct/100*turf.area(x.geo)>=1,main=[],check=[],near=[],proc=[],seen=new Set();
 const mk=(x,num,name,o={})=>{const own=x&&x.dateSort&&x.src!=='nikuz'?dmy(x.dateSort):'',g=x&&x.src==='nikuz'?GAZ_WORKS[x.pl_name.replace(/^מפעל ניקוז: /,'').trim()+'|'+(x.dateSort?new Date(x.dateSort).getUTCFullYear():'')]:gazetteOf(o.key||num,own),date=g?g[2]:own||(x&&/^\d\d\.\d\d\.\d{4}$/.test(x.date)?x.date.replace(/\./g,'/'):'');
  return {num,name,ref:o.nat?num:'תכנית '+num,yp:g?g[0]:'',page:g?g[1]:'',date,sort:o.nat?0:x.dateSort||0,clash:g&&own&&own!==g[2]?own:'',by:g?g[3]:''}};
 const nat=plans.filter(x=>x.nat).map(x=>({x,k:natKey(x)})),new35=nat.some(o=>o.k==='תמא/35/1');
 const N=[mk(null,natLabel('תמא/1'),NAT_NAME['תמא/1'],{nat:1,key:'תמא/1'})],M=[];seen.add('תמא/1');
 for(const {x,k} of nat){if(seen.has(k)||!over(x))continue;seen.add(k);
  const known=gazetteOf(k),r=mk(x,natLabel(k),NAT_NAME[k]||x.pl_name.replace(/\s*\((?:גי?ליון|תשריט|קנ"מ|מצב).*$/,'').replace(/["](?=[אמל][\s\/])/g,'').replace(NAT_RE,'').replace(/^[\s-]+/,'').trim(),{nat:1,key:k});
  /* the key map still shows some published plans as "in process" */
  if(x.cat!=='ok'&&!(x.src==='index'&&known)){if(x.cat==='proc')proc.push({num:r.num,name:x.pl_name,stage:x.stage,date:x.date});continue}
  /* older sector plans known only from the key map: most were folded into TAMA 1, so a person decides */
  if(x.src==='index'&&/^תמא/.test(k)&&k!=='תמא/35/1'&&!(k==='תמא/35'&&!new35)){check.push(r);continue}
  (/^תממ/.test(k)?M:N).push(r)}
 const L=[],W=[];
 for(const x of plans.filter(x=>!x.nat)){if(x.cat==='rej')continue;if(!over(x)){near.push(x.pl_number);continue}
  if(x.cat==='proc'){proc.push({num:x.pl_number,name:x.pl_name,stage:x.stage,date:x.date});continue}
  (x.src==='nikuz'?W:L).push(mk(x,x.pl_number,x.pl_name))}
 L.sort((a,b)=>b.sort-a.sort);main.push(...N,...M,...L,...W);return {main,check,near,proc}}
/* ---- a small Word file ---- */
const wx=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const wRun=(t,o={})=>`<w:r><w:rPr><w:rFonts w:ascii="David" w:hAnsi="David" w:cs="David"/>${o.b?'<w:b/><w:bCs/>':''}${o.hl?'<w:highlight w:val="yellow"/>':''}<w:sz w:val="${o.sz||20}"/><w:szCs w:val="${o.sz||20}"/>${/[א-ת]/.test(t)?'<w:rtl/>':''}</w:rPr><w:t xml:space="preserve">${wx(t)}</w:t></w:r>`;
const wP=(t,o={})=>`<w:p><w:pPr>${o.keep?'<w:keepNext/>':''}${o.brk?'<w:pageBreakBefore/>':''}<w:bidi/><w:spacing w:before="${o.bf||0}" w:after="${o.af||0}" w:line="240" w:lineRule="auto"/><w:jc w:val="${o.jc||'left'}"/></w:pPr>${wRun(t,o)}</w:p>`;
function wTable(W,head,rows){const cell=(c,i,h)=>{const L=(Array.isArray(c)?c:[c]).map(v=>v===''?{t:'להשלמה',hl:1}:{t:v});return `<w:tc><w:tcPr><w:tcW w:w="${W[i]}" w:type="dxa"/>${h?'<w:shd w:val="clear" w:color="auto" w:fill="D9D9D9"/>':''}<w:vAlign w:val="center"/></w:tcPr>${L.map(q=>wP(q.t,{jc:'center',b:h,hl:q.hl})).join('')}</w:tc>`};
 const B=['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join('');
 return `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${W.reduce((a,b)=>a+b,0)}" w:type="dxa"/><w:tblBorders>${B}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${W.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`+
  `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${head.map((c,i)=>cell(c,i,true)).join('')}</w:tr>`+rows.map(r=>`<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((c,i)=>cell(c,i,false)).join('')}</w:tr>`).join('')+'</w:tbl>'}
function statDoc(){
 const S=statRows(),W=[1950,850,3170,1160,1160,1381],H=['מספר תכנית מאושרת','סוג יחס','הערה ליחס','מספר ילקוט פרסומים',"מס' עמוד בילקוט פרסומים",'תאריך'];
 const row=r=>[[r.num,r.name],'כפיפות',`תוכנית זו אינה פוגעת בהוראות ${r.ref}. הוראות ${r.ref} תחולנה על תוכנית זו.`,r.yp,r.page,r.date];
 let b=wP("תכניות החלות על השטח (בהתאם לתשריט הסטטוטורי - נספח 1.4ב'):",{b:1,af:120,keep:1})+wTable(W,H,S.main.map(row));
 const buf=+$('buf').value||0,clash=S.main.filter(r=>r.clash),n=S.main.filter(r=>!r.yp||!r.page||!r.date).length,note=t=>wP('- '+t,{af:60});
 b+=wP('לבדיקה לפני הגשה (עמוד זה אינו חלק מהטבלה)',{b:1,brk:1,af:120,sz:26});
 b+=note(`הופק ${dmy(Date.now())} עבור ${bndName}. מקורות: XPLAN, מפות המפתח של מנהל התכנון ותכניות ישנות של רמ"י.`);
 b+=note('סוג היחס והנוסח "כפיפות" הם ברירת מחדל לכל התכניות. תכנית שהתכנית שלכם משנה דורשת יחס אחר, ובתמ"א 1 יש להוסיף את הפרקים הרלוונטיים.');
 if(n)b+=note(`ב-${n} תכניות חסר מספר ילקוט, עמוד או תאריך, והם מסומנים בצהוב. XPLAN אינו כולל מספר ילקוט ועמוד. הם נלקחים מחוברות הילקוט, ומה שלא נמצא שם אפשר להשלים מדף התכנית במבא"ת.`);
 clash.forEach(r=>b+=note(`${r.num}: התאריך בטבלה הוא ${r.date}, ${/[yu]/.test(r.by)?'תאריך החוברת שבה נמצאה הודעת האישור':'לפי הפניה לילקוט במסמך אחר'}. ב-XPLAN או ברמ"י רשום ${r.clash}.`));
 const uns=S.main.filter(r=>r.by==='u');if(uns.length)b+=note('מספר התכנית נמצא בחוברת הילקוט מיום האישור, אך לא זוהה בוודאות שזו הודעת האישור עצמה. יש לפתוח את החוברת ולוודא: '+uns.map(r=>`${r.num} (ילקוט ${r.yp}, עמ' ${r.page})`).join(', ')+'.');
 const cov=oldCover();if(!cov)b+=note('הגבול חורג מהאזורים שבהם נאספו תכניות ישנות (שאינן ב-XPLAN), ולכן ייתכן שחסרות בטבלה תכניות ישנות.');else if(cov.missing.length)b+=note('תכניות ישנות סביב הגבול שאין להן קובץ קריא ברמ"י. יש לבדוק ידנית אם הן חלות: '+cov.missing.join(', ')+'.');
 if(S.near.length)b+=note('לא נכללו כי הן רק גובלות בתכנית או נמצאות '+(buf?`עד ${buf} מ' ממנה: `:'לידה: ')+S.near.join(', ')+'.');
 if(S.check.length)b+=wP('תכניות מתאר ארציות ממפות המפתח: יש לבדוק אם הן עדיין חלות או שתמ"א 1 או תמ"א 1/35 החליפו אותן',{b:1,bf:200,af:80,keep:1})+wTable([1950,4020,1160,1160,1381],['מספר תכנית','שם',H[3],H[4],H[5]],S.check.map(r=>[r.num,r.name,r.yp,r.page,r.date]));
 if(S.proc.length)b+=wP('תכניות בהכנה, לידיעה בלבד',{b:1,bf:200,af:80,keep:1})+wTable([1950,4020,2320,1381],['מספר תכנית','שם','שלב','תאריך'],S.proc.map(r=>[r.num,r.name||'-',r.stage||'-',r.date||'-']));
 const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${b}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1117" w:bottom="1134" w:left="1117" w:header="567" w:footer="567" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>`;
 const z=new JSZip();z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 z.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 z.file('word/document.xml',doc);return {z,S,n}}
$('doc').onclick=async()=>{try{const {z,S,n}=statDoc();dl(await z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),`תכניות החלות על השטח - ${safe(bndName)} - ${stamp()}.docx`);
  setStatus(`הטבלה הסטטוטורית מוכנה: ${S.main.length} תכניות מאושרות`+(n?`, ב-${n} מהן יש להשלים פרטי ילקוט (מסומן בצהוב)`:''))}catch(e){console.error(e);setStatus('שגיאה ביצירת הטבלה: '+e.message,true)}};
