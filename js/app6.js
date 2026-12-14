/* legend entries actually present in an extent, via identify (one request for the whole service) */
async function presentLegend(svc,ext,px){
 try{const [lg,idf]=await Promise.all([svcLegend(svc),getJSON(PP+svc+'/MapServer/identify',{geometry:JSON.stringify({xmin:ext[0],ymin:ext[1],xmax:ext[2],ymax:ext[3],spatialReference:{wkid:2039}}),geometryType:'esriGeometryEnvelope',sr:2039,layers:'visible',tolerance:1,mapExtent:ext.join(','),imageDisplay:`${px[0]},${px[1]},96`,returnGeometry:false})]);
  const by={};(idf.results||[]).forEach(r=>{const s=by[r.layerId]=by[r.layerId]||new Set();Object.values(r.attributes||{}).forEach(v=>s.add(String(v).trim()));if(r.value!=null)s.add(String(r.value).trim())});
  const out=[],seen=new Set();
  (lg.layers||[]).forEach(L_=>{const s=by[L_.layerId];if(!s)return;const ents=L_.legend||[];
   ents.forEach(e=>{const keep=ents.length===1||(e.values||[]).some(v=>s.has(String(v).trim()))||s.has(String(e.label||'').trim());
    const lab=(e.label||L_.layerName||'').trim();if(keep&&lab&&!seen.has(lab)){seen.add(lab);out.push({label:lab,src:`data:${e.contentType};base64,${e.imageData}`})}})});
  return out}catch(e){console.warn('legend',svc,e);return []}}
/* canvas helpers (all sizes in mm, converted with k px/mm) */
function shDraw(ctx,k){
 const P=v=>v*k;
 return {P,
  text(t,x,y,{size=3.5,bold=false,color='#16303a',align='right',halo=false,font='Assistant',maxW}={}){ctx.save();ctx.direction='rtl';ctx.textAlign=align;ctx.textBaseline='alphabetic';
   ctx.font=`${bold?800:400} ${P(size)}px ${font},Arial`;if(halo){ctx.lineWidth=P(size*.28);ctx.strokeStyle='#fff';ctx.lineJoin='round';ctx.strokeText(t,P(x),P(y),maxW?P(maxW):undefined)}
   ctx.fillStyle=color;ctx.fillText(t,P(x),P(y),maxW?P(maxW):undefined);ctx.restore()},
  wrap(t,x,y,w,{size=3.2,bold=false,color='#16303a',lh=1.35}={}){ctx.save();ctx.font=`${bold?800:400} ${P(size)}px Assistant,Arial`;const words=String(t).split(/\s+/);let line='',yy=y;
   for(const wd of words){const test=line?line+' '+wd:wd;if(ctx.measureText(test).width>P(w)&&line){this.text(line,x,yy,{size,bold,color});line=wd;yy+=size*lh}else line=test}
   if(line)this.text(line,x,yy,{size,bold,color});ctx.restore();return yy+size*lh},
  rect(x,y,w,h,{stroke='#16303a',lw=.35,fill}={}){ctx.save();if(fill){ctx.fillStyle=fill;ctx.fillRect(P(x),P(y),P(w),P(h))}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=P(lw);ctx.strokeRect(P(x),P(y),P(w),P(h))}ctx.restore()}}}
function mapper(ext,R){return {x:X=>R.x+(X-ext[0])/(ext[2]-ext[0])*R.w,y:Y=>R.y+(ext[3]-Y)/(ext[3]-ext[1])*R.h}}
function strokeRings(ctx,rings,M,k,{color='#000',width=1,halo=0,dash}={}){
 const path=()=>{ctx.beginPath();rings.forEach(r=>r.forEach(([X,Y],i)=>{const x=M.x(X)*k,y=M.y(Y)*k;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}))};
 ctx.save();ctx.lineJoin='round';if(halo){path();ctx.strokeStyle='#fff';ctx.lineWidth=(width+halo)*k;ctx.stroke()}
 path();ctx.strokeStyle=color;ctx.lineWidth=width*k;if(dash)ctx.setLineDash(dash.map(v=>v*k));ctx.stroke();ctx.restore()}
function extentFor(cx,cy,Rw,Rh,scale){const gw=Rw*scale/1000,gh=Rh*scale/1000;return [cx-gw/2,cy-gh/2,cx+gw/2,cy+gh/2]}
function northArrow(ctx,k,x,y,s){ctx.save();ctx.fillStyle='#16303a';ctx.beginPath();ctx.moveTo(x*k,(y-s)*k);ctx.lineTo((x+s*.38)*k,(y+s*.45)*k);ctx.lineTo(x*k,(y+s*.18)*k);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#16303a';ctx.lineWidth=.25*k;ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(x*k,(y-s)*k);ctx.lineTo((x-s*.38)*k,(y+s*.45)*k);ctx.lineTo(x*k,(y+s*.18)*k);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.font=`800 ${s*.55*k}px Assistant,Arial`;ctx.textAlign='center';ctx.fillStyle='#16303a';ctx.fillText('N',x*k,(y-s-.6)*k);ctx.restore()}
function scaleBar(D,ctx,k,x,y,scale,maxMm,f=1){const mPerMm=scale/1000;const cand=[10,20,25,50,100,200,250,300,500,1000,2000,2500,5000,10000,20000];
 const tot=cand.filter(c=>c/mPerMm<=maxMm).pop()||cand[0];const L_=tot/mPerMm,seg=4;
 ctx.save();for(let i=0;i<seg;i++){ctx.fillStyle=i%2?'#fff':'#16303a';ctx.fillRect((x+L_*i/seg)*k,y*k,L_/seg*k,1.4*k)}ctx.strokeStyle='#16303a';ctx.lineWidth=.2*k;ctx.strokeRect(x*k,y*k,L_*k,1.4*k);ctx.restore();
 const fs=2.3*f,lab=v=>v>=1000?(v/1000).toLocaleString('he-IL')+' ק"מ':v+' מ\'';
 const num=(t,xx,al)=>{ctx.save();ctx.direction='ltr';ctx.textAlign=al;ctx.font=`700 ${fs*k}px Assistant,Arial`;ctx.lineWidth=fs*.3*k;ctx.strokeStyle='#fff';ctx.lineJoin='round';ctx.strokeText(t,xx*k,(y-.7*f)*k);ctx.fillStyle='#16303a';ctx.fillText(t,xx*k,(y-.7*f)*k);ctx.restore()};
 num('0',x,'left');num(lab(tot),x+L_,'right')}
async function drawLegendList(D,ctx,k,items,x,y,w,h,{size=2.5,cols=1,title}={}){
 let yy=y;if(title){D.text(title,x+w,yy+size,{size:size*1.15,bold:true});yy+=size*1.9}
 const rowH=size*1.75,colW=w/cols,perCol=Math.max(1,Math.floor((y+h-yy)/rowH));let n=0;
 for(const it of items){const c=Math.floor(n/perCol);if(c>=cols)break;const r=n%perCol;const rx=x+w-c*colW,ry=yy+r*rowH;
  try{if(it.src){const im=await dataImg(it.src);ctx.drawImage(im,(rx-size*1.6)*k,(ry)*k,size*1.6*k,size*1.15*k)}else if(it.line){ctx.save();ctx.strokeStyle=it.line;ctx.lineWidth=it.lw*k;ctx.strokeRect((rx-size*1.5)*k,(ry+.15)*k,size*1.4*k,size*.95*k);ctx.restore()}}catch(e){}
  D.text(it.label,rx-size*2.1,ry+size*.95,{size,maxW:colW-size*2.4});n++}
 return n}
async function shGenerate(){
 if(!boundary)return;$('shGo').disabled=true;$('shPdf').disabled=true;$('shPng').disabled=true;shProg(2);
 try{
  await document.fonts.load('800 20px Assistant');await document.fonts.load('400 20px Assistant');
  const size=$('shSize').value,[W,H]=PAGE[size],k=DPI[size]/25.4,f=W/841;
  const cv=document.createElement('canvas');cv.width=Math.round(W*k);cv.height=Math.round(H*k);const ctx=cv.getContext('2d');const D=shDraw(ctx,k);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
  const m=8*f,gap=4*f,th=7*f,titleW=0.14*W,mainW=0.41*W;
  D.rect(m,m,W-2*m,H-2*m,{lw:.6});
  const self=selfNum||$('shNum').value.trim();
  const appr="station_desc='אישור'"+(self?` and pl_number not in ('${self.replace(/'/g,"''")}')`:'');
  const rings=bndRingsITM;let bx0=1e12,by0=1e12,bx1=-1e12,by1=-1e12;rings.forEach(r=>r.forEach(([x,y])=>{bx0=Math.min(bx0,x);by0=Math.min(by0,y);bx1=Math.max(bx1,x);by1=Math.max(by1,y)}));
  const cx=(bx0+bx1)/2,cy=(by0+by1)/2,bw=bx1-bx0,bh=by1-by0;
  const sel=SH_PANELS.filter(p=>document.querySelector(`#shPanels input[data-k="${p.k}"]`)?.checked);
  const jobs=[];let done=0;const tick=()=>{done++;shProg(5+85*done/Math.max(1,jobs.length))};
  /* ---- main panel: approved detailed plans on aerial ---- */
  const MR={x:m+gap,y:m+gap+th,w:mainW-gap,h:H-2*m-2*gap-th};
  let scale=$('shScale').value==='auto'?niceScale(Math.max(bw*1.18/MR.w,bh*1.12/MR.h)*1000):+$('shScale').value;
  const ext=extentFor(cx,cy,MR.w,MR.h,scale),pxW=Math.min(4096,Math.round(MR.w*k)),pxH=Math.min(4096,Math.round(MR.h*k));
  const bboxP={bbox:ext.join(','),bboxSR:2039,imageSR:2039,size:`${pxW},${pxH}`,dpi:96,f:'image'};
  shSet('מוריד תצ"א ותכניות מפורטות…');
  const baseUrl=$('shBase').value==='img'?ESRI+'World_Imagery/MapServer/export':ESRI+'World_Topo_Map/MapServer/export';
  jobs.push((async()=>{
   const [base,lu]=await Promise.all([getImg(baseUrl,{...bboxP,format:'jpg'}).catch(()=>null),getImg(SVC+'export',{...bboxP,format:'png32',transparent:true,layers:'show:4',layerDefs:JSON.stringify({4:appr})}).catch(()=>null)]);
   /* fetch everything first: the canvas is shared by parallel jobs, so never await while a clip is active */
   let labFeats=[];try{labFeats=(await ags(1,{geometry:ext.join(','),geometryType:'esriGeometryEnvelope',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:appr,outFields:'pl_number',returnGeometry:true,outSR:2039,maxAllowableOffset:scale/1000*.5})).features||[]}catch(e){console.warn('labels',e)}
   const M=mapper(ext,MR);
   ctx.save();ctx.beginPath();ctx.rect(D.P(MR.x),D.P(MR.y),D.P(MR.w),D.P(MR.h));ctx.clip();
   if(base)ctx.drawImage(base,D.P(MR.x),D.P(MR.y),D.P(MR.w),D.P(MR.h));if(lu){ctx.globalAlpha=.82;ctx.drawImage(lu,D.P(MR.x),D.P(MR.y),D.P(MR.w),D.P(MR.h));ctx.globalAlpha=1}
   /* plan number labels, like on the authority's sheets */
   try{const box=turf.bboxPolygon([ext[0]+(ext[2]-ext[0])*.03,ext[1]+(ext[3]-ext[1])*.03,ext[2]-(ext[2]-ext[0])*.03,ext[3]-(ext[3]-ext[1])*.03]),placed=[];
    for(const ft of labFeats.filter(x=>x.geometry).sort((a,b)=>areaG(esriToGeo(a.geometry,c=>c))-areaG(esriToGeo(b.geometry,c=>c)))){
     let g;try{g=turf.intersect(Fe(esriToGeo(ft.geometry,c=>c)),box)}catch(e){continue}if(!g)continue;
     const pt=turf.pointOnFeature(g).geometry.coordinates,x=M.x(pt[0]),y=M.y(pt[1]),t=ft.attributes.pl_number,tw=t.length*2.2*f+2,bxx=[x-tw/2,y-4*f,x+tw/2,y+1*f];
     if(placed.some(p=>!(bxx[2]<p[0]||p[2]<bxx[0]||bxx[3]<p[1]||p[3]<bxx[1])))continue;placed.push(bxx);
     ctx.save();ctx.direction='ltr';ctx.textAlign='center';ctx.font=`800 ${D.P(3.6*f)}px Assistant,Arial`;ctx.lineWidth=D.P(1.1*f);ctx.strokeStyle='#fff';ctx.lineJoin='round';ctx.strokeText(t,D.P(x),D.P(y));ctx.fillStyle='#1f4fbf';ctx.fillText(t,D.P(x),D.P(y));ctx.restore()}}catch(e){console.warn('labels',e)}
   strokeRings(ctx,rings,M,k,{color:'#000',width:1.1*f,halo:.9*f});
   ctx.restore();D.rect(MR.x,MR.y,MR.w,MR.h,{lw:.35});
   /* coordinate ticks (ITM) */
   const stepC=[100,200,250,300,400,500,1000,2000,2500,5000,10000].find(s=>(ext[2]-ext[0])/s<=7)||10000;
   for(let X=Math.ceil(ext[0]/stepC)*stepC;X<ext[2];X+=stepC){const x=M.x(X);D.text(String(X),x,MR.y+MR.h-1.2*f,{size:2.4*f,align:'center',halo:true});ctx.fillStyle='#16303a';ctx.fillRect(D.P(x)-1,D.P(MR.y+MR.h-1*f),2,D.P(1*f))}
   for(let Y=Math.ceil(ext[1]/stepC)*stepC;Y<ext[3];Y+=stepC){const y=M.y(Y);D.text(String(Y),MR.x+1.4*f,y+1,{size:2.4*f,align:'left',halo:true});ctx.fillStyle='#16303a';ctx.fillRect(D.P(MR.x),D.P(y)-1,D.P(1*f),2)}
   northArrow(ctx,k,MR.x+7*f,MR.y+MR.h-19*f,5*f);scaleBar(D,ctx,k,MR.x+4*f,MR.y+MR.h-7*f,scale,MR.w*.28,f);
   /* legend of approved land uses present in the panel */
   try{const [lg,dv]=await Promise.all([svcLegend('Xplan'),ags(4,{geometry:ext.join(','),geometryType:'esriGeometryEnvelope',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:appr,outFields:'mavat_code',returnDistinctValues:true,returnGeometry:false})]);
    const codes=new Set((dv.features||[]).map(x=>String(x.attributes.mavat_code)));const L4=(lg.layers||[]).find(l=>l.layerId===4);
    const items=[{label:'גבול התכנית',line:'#000',lw:.8*f},...((L4&&L4.legend)||[]).filter(e=>(e.values||[]).some(v=>codes.has(String(v)))).map(e=>({label:e.label,src:`data:${e.contentType};base64,${e.imageData}`}))];
    const cols=items.length>16?2:1,lw_=cols===2?96*f:52*f,lh=Math.min(MR.h*.6,(Math.ceil(items.length/cols))*2.6*1.75*f+9*f);
    D.rect(MR.x+MR.w-lw_-3*f,MR.y+3*f,lw_,lh,{fill:'#fff',lw:.3});
    await drawLegendList(D,ctx,k,items,MR.x+MR.w-lw_-1*f,MR.y+4*f,lw_-4*f,lh-2*f,{size:2.6*f,cols,title:'מקרא:'})}catch(e){console.warn('legend',e)}
   tick()})());
  D.text(`על רקע תכניות מפורטות מאושרות`,MR.x+MR.w,MR.y-2*f,{size:4*f,bold:true});D.text(`קנ"מ 1:${scale.toLocaleString('en-US')}`,MR.x,MR.y-2*f,{size:3.6*f,bold:true,align:'left'});
  /* ---- inset panels ---- */
  const IX0=m+mainW+gap,IX1=W-m-titleW-gap,n=sel.length;
  if(n){const cols=n<=3?1:n<=6?2:3,rows=Math.ceil(n/cols),cw=(IX1-IX0-(cols-1)*gap)/cols,ch=(H-2*m-2*gap-(rows-1)*gap)/rows;
   sel.forEach((p,i)=>{const c=i%cols,r=Math.floor(i/cols),inRow=r===rows-1?n-r*cols:cols,w_=(IX1-IX0-(inRow-1)*gap)/inRow;
    const R0={x:IX1-(c+1)*w_-c*gap,y:m+gap+r*(ch+gap),w:w_,h:ch};
    const legW=Math.min(48*f,R0.w*.3),R={x:R0.x,y:R0.y+th,w:R0.w-legW,h:R0.h-th};
    let s=p.scale==='near'?niceScale(Math.max(bw*1.25/R.w,bh*1.2/R.h,scale/1000*1.4)*1000):p.scale;
    const e2=extentFor(cx,cy,R.w,R.h,s),pw=Math.min(4096,Math.round(R.w*k)),ph=Math.min(4096,Math.round(R.h*k));
    D.text(`על רקע ${p.t}`,R0.x+R0.w,R0.y+th-2*f,{size:3.4*f,bold:true});D.text(`קנ"מ 1:${s.toLocaleString('en-US')}`,R0.x+1*f,R0.y+th-2*f,{size:3*f,bold:true,align:'left'});
    D.rect(R0.x,R0.y+th,R0.w,R0.h-th,{lw:.35});
    jobs.push((async()=>{
     const bp={bbox:e2.join(','),bboxSR:2039,imageSR:2039,size:`${pw},${ph}`,dpi:96,f:'image'};
     let ov=null,legend=[];const base=await getImg(ESRI+'World_Topo_Map/MapServer/export',{...bp,format:'jpg'}).catch(()=>null);
     if(p.k==='outline'){
      const lj=await ags(1,{geometry:e2.join(','),geometryType:'esriGeometryEnvelope',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:appr+" and (entity_subtype_desc like 'תכנית מתאר%' or entity_subtype_desc like 'תכנית כוללנית%')",outFields:'pl_number',returnGeometry:false}).catch(()=>({}));
      const nums=[...new Set((lj.features||[]).map(x=>x.attributes.pl_number))].slice(0,150);
      if(nums.length){const w=`pl_number in (${nums.map(x=>`'${x}'`).join(',')})`;
       ov=await getImg(SVC+'export',{...bp,format:'png32',transparent:true,layers:'show:4',layerDefs:JSON.stringify({4:w})}).catch(()=>null);
       try{const [lg,dv]=await Promise.all([svcLegend('Xplan'),ags(4,{geometry:e2.join(','),geometryType:'esriGeometryEnvelope',inSR:2039,spatialRel:'esriSpatialRelIntersects',where:w,outFields:'mavat_code',returnDistinctValues:true,returnGeometry:false})]);
        const codes=new Set((dv.features||[]).map(x=>String(x.attributes.mavat_code)));const L4=(lg.layers||[]).find(l=>l.layerId===4);
        legend=((L4&&L4.legend)||[]).filter(e=>(e.values||[]).some(v=>codes.has(String(v)))).map(e=>({label:e.label,src:`data:${e.contentType};base64,${e.imageData}`}))}catch(e){}}
      else legend=[{label:'אין תכניות מתאר מקוונות בתחום'}]}
     else{[ov,legend]=await Promise.all([getImg(PP+p.svc+'/MapServer/export',{...bp,format:'png32',transparent:true}).catch(()=>null),presentLegend(p.svc,e2,[pw,ph])])}
     ctx.save();ctx.beginPath();ctx.rect(D.P(R.x),D.P(R.y),D.P(R.w),D.P(R.h));ctx.clip();
     if(base){ctx.globalAlpha=.55;ctx.drawImage(base,D.P(R.x),D.P(R.y),D.P(R.w),D.P(R.h));ctx.globalAlpha=1}
     if(ov)ctx.drawImage(ov,D.P(R.x),D.P(R.y),D.P(R.w),D.P(R.h));
     const M=mapper(e2,R);strokeRings(ctx,rings,M,k,{color:'#e00000',width:.8*f,halo:.5*f});
     if(s>=50000){const pad=Math.max(bw,bh)*.35+s*.002;strokeRings(ctx,[[[bx0-pad,by0-pad],[bx1+pad,by0-pad],[bx1+pad,by1+pad],[bx0-pad,by1+pad],[bx0-pad,by0-pad]]],M,k,{color:'#e00000',width:.45*f})}
     if(!ov){D.text('לא ניתן היה לטעון את השכבה',R.x+R.w/2,R.y+R.h/2,{size:3*f,align:'center',halo:true})}
     ctx.restore();
     ctx.save();ctx.strokeStyle='#d8e2e6';ctx.lineWidth=D.P(.3);ctx.beginPath();ctx.moveTo(D.P(R.x+R.w),D.P(R.y));ctx.lineTo(D.P(R.x+R.w),D.P(R.y+R.h));ctx.stroke();ctx.restore();
     northArrow(ctx,k,R.x+5*f,R.y+9*f,3.4*f);scaleBar(D,ctx,k,R.x+3*f,R.y+R.h-4*f,s,R.w*.35,f);
     await drawLegendList(D,ctx,k,[{label:'גבול התכנית',line:'#e00000',lw:.5*f},...legend].slice(0,40),R.x+R.w+1.5*f,R.y+2*f,legW-3*f,R.h-4*f,{size:2.05*f,title:'מקרא:'});
     tick()})())})}
  /* ---- title block ---- */
  const TX0=W-m-titleW,TR=W-m-3*f;D.rect(TX0,m,titleW,H-2*m,{lw:.35});
  let y=m+12*f;const tw=titleW-6*f;
  y=D.wrap($('shLaw').value,TR,y,tw,{size:3.3*f})+3*f;
  D.text($('shKind').value,TR,y,{size:5.2*f,bold:true});y+=7*f;
  y=D.wrap($('shName').value,TR,y,tw,{size:6*f,bold:true,color:'#085768'})+2*f;
  D.text('תשריט מצב מאושר',TR,y,{size:6*f,bold:true});ctx.fillStyle='#f8a830';ctx.fillRect(D.P(TR-tw*.62),D.P(y+1.4*f),D.P(tw*.62),D.P(.9*f));y+=9*f;
  ctx.save();ctx.direction='ltr';ctx.textAlign='right';ctx.font=`800 ${D.P(5.2*f)}px Assistant,Arial`;ctx.fillStyle='#16303a';ctx.fillText($('shNum').value,D.P(TR),D.P(y));ctx.restore();y+=10*f;
  ctx.fillStyle='#d8e2e6';ctx.fillRect(D.P(TX0+3*f),D.P(y-4*f),D.P(titleW-6*f),D.P(.3));
  const kv=(kk,vv)=>{if(!vv)return;y=D.wrap(`${kk}: ${vv}`,TR,y,tw,{size:3*f})+.6*f};
  kv('מחוז',$('shDist').value);kv('נפה',$('shNafa').value);y+=2*f;
  kv('מגיש התכנית',$('shBy').value);if($('shByAddr').value)y=D.wrap($('shByAddr').value,TR,y,tw,{size:3*f})+.4*f;if($('shByTel').value)y=D.wrap('טלפון: '+$('shByTel').value,TR,y,tw,{size:3*f})+.4*f;y+=2*f;
  if($('shEd').value){kv('עורך התכנית',$('shEd').value);if($('shEdAddr').value)y=D.wrap($('shEdAddr').value,TR,y,tw,{size:3*f})+.4*f;if($('shEdTel').value)y=D.wrap('טלפון: '+$('shEdTel').value,TR,y,tw,{size:3*f})+.4*f;y+=2*f}
  const areaDun=myArea()?areaG(myArea().geometry)/1000:0;kv('שטח התכנית',`כ-${Math.round(areaDun).toLocaleString('he-IL')} דונם`);kv('תאריך',$('shDate').value);
  D.text('נשלף מ-XPLAN, מנהל התכנון. מצב מאושר מקוון בלבד.',TR,y+3*f,{size:2.3*f,color:'#5a6d75'});
  /* locator map */
  const LR={x:TX0+3*f,y:H-m-titleW*1.55-22*f,w:titleW-6*f,h:titleW*1.55};
  jobs.push((async()=>{const le=[cx-62000,cy-62000*LR.h/LR.w,cx+62000,cy+62000*LR.h/LR.w];
   const im=await getImg(ESRI+'Canvas/World_Light_Gray_Base/MapServer/export',{bbox:le.join(','),bboxSR:2039,imageSR:2039,size:`${Math.round(LR.w*k)},${Math.round(LR.h*k)}`,format:'png32',dpi:96,f:'image'}).catch(()=>null);
   if(im)ctx.drawImage(im,D.P(LR.x),D.P(LR.y),D.P(LR.w),D.P(LR.h));
   const M=mapper(le,LR);ctx.fillStyle='#e00000';ctx.beginPath();ctx.arc(D.P(M.x(cx)),D.P(M.y(cy)),D.P(1.6*f),0,7);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=D.P(.4);ctx.stroke();
   D.rect(LR.x,LR.y,LR.w,LR.h,{lw:.3});tick()})());
  /* logos */
  try{const lg1=document.querySelector('header.top img');if(!lg1.complete)await new Promise(r=>lg1.onload=r);const lh=16*f,lw=lh*lg1.naturalWidth/lg1.naturalHeight;ctx.drawImage(lg1,D.P(TR-lw),D.P(H-m-lh-3*f),D.P(lw),D.P(lh));
   if(shLogo2){const h2=12*f,w2=Math.min(titleW-lw-10*f,h2*shLogo2.width/shLogo2.height);ctx.drawImage(shLogo2,D.P(TR-lw-4*f-w2),D.P(H-m-h2-5*f),D.P(w2),D.P(w2*shLogo2.height/shLogo2.width))}}catch(e){}
  shSet('מוריד שכבות ומרכיב את התשריט…');
  await Promise.all(jobs);
  shCanvas=cv;shProg(97);
  const url=URL.createObjectURL(await new Promise(r=>cv.toBlob(r,'image/png')));
  $('shPrev').innerHTML=`<img alt="תצוגה מקדימה של התשריט" src="${url}">`;
  $('shPdf').disabled=false;$('shPng').disabled=false;shSet(`התשריט מוכן: ${size}, קנ"מ חלון ראשי 1:${scale.toLocaleString('en-US')}.`);
 }catch(e){console.error(e);shSet('שגיאה ביצירת התשריט: '+(e.message||e))}
 shProg(null);$('shGo').disabled=!boundary}
function shPdf(){if(!shCanvas)return;const size=$('shSize').value,[W,H]=PAGE[size];
 const pdf=new window.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:[W,H],compress:true});
 pdf.addImage(shCanvas.toDataURL('image/jpeg',.9),'JPEG',0,0,W,H);pdf.save(shFileName()+'.pdf')}

window.__xplan={get state(){return {focusOn,plansLayer:map.hasLayer(plansLayer),LU:map.hasLayer(LU),overlays:[...focusOv.entries()].map(([n,o])=>[n,o.options.zIndex,o._url.includes(encodeURIComponent(`pl_number='${n}'`))])}},setBoundary,run,get plans(){return plans},get useJsonp(){return useJsonp},set useJsonp(v){useJsonp=v}};

