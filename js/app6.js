/* legend entries actually present in an extent, via identify (one request for the whole service) */
async function presentLegend(svc,ext,px,dpi=96){
 try{const [lg,idf]=await Promise.all([svcLegend(svc),getJSON(PP+svc+'/MapServer/identify',{geometry:JSON.stringify({xmin:ext[0],ymin:ext[1],xmax:ext[2],ymax:ext[3],spatialReference:{wkid:2039}}),geometryType:'esriGeometryEnvelope',sr:2039,layers:'visible',tolerance:1,mapExtent:ext.join(','),imageDisplay:`${px[0]},${px[1]},${dpi}`,returnGeometry:false})]);
  const by={};(idf.results||[]).forEach(r=>{const s=by[r.layerId]=by[r.layerId]||new Set();Object.values(r.attributes||{}).forEach(v=>s.add(String(v).trim()));if(r.value!=null)s.add(String(r.value).trim())});
  const out=[],seen=new Set();
  (lg.layers||[]).forEach(L_=>{const s=by[L_.layerId];if(!s)return;const ents=L_.legend||[];
   ents.forEach(e=>{const keep=ents.length===1||(e.values||[]).some(v=>s.has(String(v).trim()))||s.has(String(e.label||'').trim());
    const lab=(e.label||L_.layerName||'').replace(/_/g,' ').trim();if(keep&&lab&&lab!=='לא רלוונטי'&&!seen.has(lab)){seen.add(lab);out.push({label:lab,src:`data:${e.contentType};base64,${e.imageData}`})}})});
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
/* ---- legend: swatch on the right, wrapped label on its left; shrinks until everything fits, and says so if it cannot ---- */
function legendLayout(ctx,k,items,w,h,size,cols){
 const colW=w/cols,sw=size*2.2,tw=colW-sw-size*1.4;ctx.save();ctx.font=`400 ${size*k}px Assistant,Arial`;
 const rows=items.map(it=>{const L_=[];let l='';for(const wd of String(it.label).split(/\s+/)){const t=l?l+' '+wd:wd;if(l&&ctx.measureText(t).width>tw*k){L_.push(l);l=wd}else l=t}L_.push(l);return {it,L_,h:Math.max(size*1.75,L_.length*size*1.2+size*.5)}});ctx.restore();
 const tot=rows.reduce((s,r)=>s+r.h,0);let c=0,y=0,mx=0;const lim=Math.max(tot/cols,...rows.map(r=>r.h));
 rows.forEach(r=>{if(y&&y+r.h>lim*1.02+(cols>1?size:1e9)&&c<cols-1){c++;y=0}r.c=c;r.y=y;y+=r.h;mx=Math.max(mx,y)});
 return {rows,h:mx,colW,sw,size,fits:mx<=h}}
async function drawLegend(D,ctx,k,items,x,y,w,h,{size=2.6,min=1.5,cols=1,title='מקרא:'}={}){
 let lay;for(let s=size;;s*=.94){lay=legendLayout(ctx,k,items,w,h-(title?s*2.2:0),s,cols);if(lay.fits||s*.94<min)break}
 const s=lay.size;let y0=y;if(title){D.text(title,x+w,y+s*1.15,{size:s*1.15,bold:true});y0+=s*2.2}
 let cut=0;for(const r of lay.rows){const rx=x+w-r.c*lay.colW,ry=y0+r.y;if(ry+r.h>y+h+.5){cut++;continue}
  await drawSwatch(ctx,k,r.it,rx-lay.sw,ry+s*.1,lay.sw,s*1.15);r.L_.forEach((t,i)=>D.text(t,rx-lay.sw-s*.6,ry+s*1.02+i*s*1.2,{size:s}))}
 if(cut)console.warn('legend: entries that did not fit',cut);return {h:y0-y+lay.h,cut}}
async function drawSwatch(ctx,k,it,x,y,w,h){ctx.save();try{
 if(it.src){const im=await dataImg(it.src),q=Math.min(w/im.width,h/im.height);
  if(it.fill){ctx.drawImage(im,x*k,y*k,w*k,h*k)}else ctx.drawImage(im,(x+(w-im.width*q)/2)*k,(y+(h-im.height*q)/2)*k,im.width*q*k,im.height*q*k)}
 else if(it.rgb){fillStyleOf(ctx,it.rgb,it.hatch,k);ctx.fillRect(x*k,y*k,w*k,h*k);ctx.strokeStyle='#1f4fbf';ctx.lineWidth=.15*k;ctx.strokeRect(x*k,y*k,w*k,h*k)}
 else if(it.path){ctx.strokeStyle=it.path;ctx.lineWidth=(it.lw||.5)*k;ctx.beginPath();ctx.moveTo(x*k,(y+h*.8)*k);ctx.lineTo((x+w*.35)*k,(y+h*.3)*k);ctx.lineTo((x+w*.65)*k,(y+h*.7)*k);ctx.lineTo((x+w)*k,(y+h*.2)*k);ctx.stroke()}
 else if(it.line){const lw=it.lw||.6;ctx.strokeStyle=it.line;ctx.lineWidth=lw*k;ctx.strokeRect((x+lw/2)*k,(y+lw/2)*k,(w-lw)*k,(h-lw)*k)}}catch(e){}ctx.restore()}
function fillStyleOf(ctx,rgb,hatch,k){const col=`rgb(${rgb.join(',')})`;if(!hatch){ctx.fillStyle=col;return}
 const p=Math.max(8,Math.round(3.2*k)),c=document.createElement('canvas');c.width=c.height=p;const x=c.getContext('2d');x.strokeStyle=col;x.lineWidth=p*.35;x.lineCap='square';
 [[-1],[0],[1]].forEach(([d])=>{x.beginPath();x.moveTo(d*p,p);x.lineTo((d+1)*p,0);x.stroke()});ctx.fillStyle=ctx.createPattern(c,'repeat')}

/* ---- everything a sheet needs to know about my plan ---- */
function shCtx(W,H,dpi){const k=dpi/25.4,cv=document.createElement('canvas');cv.width=Math.round(W*k);cv.height=Math.round(H*k);const ctx=cv.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.imageSmoothingQuality='high';
 const b=bndBox(),q=s=>s.replace(/'/g,"''"),self=[...new Set([selfNum,$('shNum').value.trim()].filter(Boolean))];
 return {W,H,dpi,k,cv,ctx,D:shDraw(ctx,k),b,cx:(b[0]+b[2])/2,cy:(b[1]+b[3])/2,bw:b[2]-b[0],bh:b[3]-b[1],rings:bndRingsITM,warn:[],
  appr:"station_desc='אישור'"+(self.length?` and pl_number not in (${self.map(s=>`'${q(s)}'`).join(',')})`:'')}}
const px=(C,R)=>{const w=R.w*C.k,h=R.h*C.k,q=Math.min(1,4096/Math.max(w,h));return {w:Math.round(w*q),h:Math.round(h*q),dpi:Math.round(C.dpi*q)}};
const imgP=(C,ext,R)=>{const p=px(C,R);return {bbox:ext.join(','),bboxSR:2039,imageSR:2039,size:`${p.w},${p.h}`,dpi:p.dpi,f:'image'}};
const envP=ext=>({geometry:ext.join(','),geometryType:'esriGeometryEnvelope',inSR:2039,spatialRel:'esriSpatialRelIntersects'});
const envPoly=e=>JSON.stringify({rings:[[[e[0],e[1]],[e[0],e[3]],[e[2],e[3]],[e[2],e[1]],[e[0],e[1]]]],spatialReference:{wkid:2039}});
const put=(C,im,R)=>im&&C.ctx.drawImage(im,R.x*C.k,R.y*C.k,R.w*C.k,R.h*C.k);
const clipTo=(C,R)=>{C.ctx.save();C.ctx.beginPath();C.ctx.rect(R.x*C.k,R.y*C.k,R.w*C.k,R.h*C.k);C.ctx.clip()};
/* backgrounds come in pieces of up to 1000 px at about 150 dpi: the server times out on one big picture */
async function getBase(C,kind,ext,R,what){const url=ESRI+{img:'World_Imagery',topo:'World_Topo_Map',hill:'Elevation/World_Hillshade'}[kind]+'/MapServer/export',q=Math.min(C.k,6),w=Math.round(R.w*q),h=Math.round(R.h*q),nx=Math.ceil(w/1000),ny=Math.ceil(h/1000);
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),todo=[];let bad=0;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)todo.push([Math.round(w*i/nx),Math.round(h*j/ny),Math.round(w*(i+1)/nx),Math.round(h*(j+1)/ny)]);const n=todo.length;
 const X=v=>ext[0]+(ext[2]-ext[0])*v/w,Y=v=>ext[3]-(ext[3]-ext[1])*v/h;
 const work=async()=>{let t;while(t=todo.shift()){const [a,b,d,e]=t;try{x.drawImage(await getImg(url,{bbox:[X(a),Y(e),X(d),Y(b)].join(','),bboxSR:2039,imageSR:2039,size:`${d-a},${e-b}`,f:'image',format:'jpg'},3),a,b)}catch(_){bad++}}};
 await Promise.all([work(),work(),work()]);if(bad)C.warn.push(`${what}: ${bad===n?'תמונת הרקע לא נטענה':'חלק מתמונת הרקע לא נטען'}`);return bad===n?null:c}
const sc=s=>`1:${s.toLocaleString('en-US')}`;
const centred=(C,t,s,x,y,size)=>{C.D.text(`${t}     קנ"מ ${sc(s)}`,x,y,{size,bold:true,align:'center'})};
/* ITM ticks outside the frame: eastings below, northings rotated on the left */
function ticks(C,ext,R,f,few){const {ctx,k}=C,M=mapper(ext,R),step=[50,100,200,300,400,500,1000,2000,5000,10000,20000].find(s=>(ext[2]-ext[0])/s<=(few?4:8)&&(ext[3]-ext[1])/s<=(few?5:12))||50000,fs=2.1*f;
 ctx.save();ctx.fillStyle=ctx.strokeStyle='#000';ctx.lineWidth=.2*k;ctx.direction='ltr';ctx.textAlign='center';ctx.font=`700 ${fs*k}px Arial`;
 for(let X=Math.ceil(ext[0]/step)*step;X<ext[2];X+=step){const x=M.x(X)*k,y=(R.y+R.h)*k;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+f*k);ctx.stroke();ctx.fillText(String(X),x,y+(f*1.3+fs)*k)}
 for(let Y=Math.ceil(ext[1]/step)*step;Y<ext[3];Y+=step){const y=M.y(Y)*k,x=R.x*k;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-f*k,y);ctx.stroke();ctx.save();ctx.translate(x-1.6*f*k,y);ctx.rotate(-Math.PI/2);ctx.fillText(String(Y),0,0);ctx.restore()}
 ctx.restore()}

/* ---- main panel: approved detailed plans ----
   XPLAN's own picture on the aerial; older plans show only where no newer online plan covers the ground. */
async function cellsIn(ext,where,tol){const out=[];for(let off=0;off<12000;){const j=await ags(4,{...envP(ext),where,outFields:'pl_number,mavat_code,mavat_name',returnGeometry:true,outSR:2039,maxAllowableOffset:tol,geometryPrecision:1,orderByFields:'OBJECTID',resultOffset:off,resultRecordCount:1000});
  const f=j.features||[];f.forEach(x=>{if(x.geometry&&x.geometry.rings)out.push({pl:x.attributes.pl_number,code:x.attributes.mavat_code,use:x.attributes.mavat_name,rings:x.geometry.rings})});off+=f.length;if(!f.length||!j.exceededTransferLimit)break}return out}
const NOFILL=new Set([991,994,995,996,997,998,999,3000]),isNatNum=n=>/^(תמא|תממ|תתל|תמ"א|תמ"מ|תת"ל)/.test(n);
/* exact scan-line raster of "which cell is on top here": drives label positions and the legend of older plans */
function topRaster(cells,ext,w=440){const h=Math.round(w*(ext[3]-ext[1])/(ext[2]-ext[0])),G=new Int32Array(w*h),dx=(ext[2]-ext[0])/w,dy=(ext[3]-ext[1])/h;
 cells.forEach((c,i)=>{let lo=1e12,hi=-1e12;c.rings.forEach(r=>r.forEach(p=>{if(p[1]<lo)lo=p[1];if(p[1]>hi)hi=p[1]}));
  for(let j=Math.max(0,Math.floor((ext[3]-hi)/dy));j<Math.min(h,Math.ceil((ext[3]-lo)/dy));j++){const y=ext[3]-(j+.5)*dy,xs=[];
   c.rings.forEach(r=>{for(let q=0;q<r.length-1;q++){const a=r[q],b=r[q+1];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}});xs.sort((a,b)=>a-b);
   for(let q=0;q+1<xs.length;q+=2)for(let i0=Math.max(0,Math.ceil((xs[q]-ext[0])/dx-.5));i0<w&&ext[0]+(i0+.5)*dx<xs[q+1];i0++)G[j*w+i0]=i+1}});
 return {G,w,h}}
/* up to two label points per plan: the deepest point of its largest visible parts */
function labelSpots(T,cells){const {G,w,h}=T,ids=new Map(),P=new Int32Array(w*h),names=[''];
 for(let i=0;i<P.length;i++)if(G[i]){const n=cells[G[i]-1].pl;if(isNatNum(n))continue;if(!ids.has(n)){ids.set(n,names.length);names.push(n)}P[i]=ids.get(n)}
 const d=new Uint16Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(P[i]&&x&&y&&P[i-1]===P[i]&&P[i-w]===P[i])d[i]=Math.min(d[i-1],d[i-w])+1}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(!P[i])continue;d[i]=x<w-1&&y<h-1&&P[i+1]===P[i]&&P[i+w]===P[i]?Math.min(d[i],Math.min(d[i+1],d[i+w])+1):0}
 const seen=new Uint8Array(w*h),out=[];
 for(let s=0;s<P.length;s++){if(!P[s]||seen[s])continue;const st=[s];seen[s]=1;let n=0,best=s;while(st.length){const i=st.pop(),x=i%w;n++;if(d[i]>d[best])best=i;
   for(const q of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(q>=0&&q<P.length&&!seen[q]&&P[q]===P[s]){seen[q]=1;st.push(q)}}
  out.push({t:names[P[s]],n,x:(best%w+.5)/w,y:(Math.floor(best/w)+.5)/h})}
 const by={};out.sort((a,b)=>b.n-a.n);return out.filter((o,i)=>{const c=by[o.t]=(by[o.t]||0)+1;return c===1?o.n>60:c<=2&&o.n>w*h*.012})}
function drawPlanLabels(C,spots,R,avoid,f,size=4.2){const {ctx,k}=C,placed=[...avoid];ctx.save();ctx.direction='ltr';ctx.textAlign='center';ctx.lineJoin='round';ctx.font=`700 ${size*f*k}px Arial`;
 for(const o of spots){const w=ctx.measureText(o.t).width/k+2*f,h=size*f*1.25;let x=Math.min(R.x+R.w-w/2-f,Math.max(R.x+w/2+f,R.x+o.x*R.w)),y0=R.y+o.y*R.h;
  for(const dy of [0,1,-1,2,-2,3,-3]){const y=Math.min(R.y+R.h-f,Math.max(R.y+h+f,y0+dy*h)),b=[x-w/2,y-h,x+w/2,y+.2*h];if(placed.some(p=>boxHit(p,b)))continue;placed.push(b);
   ctx.lineWidth=size*.32*f*k;ctx.strokeStyle='#fff';ctx.strokeText(o.t,x*k,y*k);ctx.fillStyle='#0a5cd6';ctx.fillText(o.t,x*k,y*k);break}}ctx.restore()}
/* older plans on their own canvas, minus what newer online plans cover */
function oldLayer(C,R,ext,olds,mask){const c=document.createElement('canvas');c.width=Math.round(R.w*C.k);c.height=Math.round(R.h*C.k);const x=c.getContext('2d'),M=mapper(ext,{x:0,y:0,w:R.w,h:R.h});
 const path=rs=>{x.beginPath();rs.forEach(r=>r.forEach(([X,Y],i)=>{const a=M.x(X)*C.k,b=M.y(Y)*C.k;i?x.lineTo(a,b):x.moveTo(a,b)}))};
 olds.forEach(o=>{path(o.rings);x.globalCompositeOperation='destination-out';x.fillStyle='#000';x.fill('evenodd');x.globalCompositeOperation='source-over';fillStyleOf(x,o.rgb,o.hatch,C.k);x.fill('evenodd');x.strokeStyle='#1f4fbf';x.lineWidth=.12*C.k;x.stroke()});
 x.globalCompositeOperation='destination-out';x.fillStyle='#000';mask.forEach(o=>{path(o.rings);x.fill('evenodd')});return c}
const oldCellsIn=(ext,outline)=>{const self=new Set([selfNum,$('shNum').value.trim()].filter(Boolean).flatMap(numKeys));
 return oldInBox(ext).filter(p=>p.cat==='ok'&&!!p.outline===outline&&!self.has(numKeys(p.num)[0])).sort((a,b)=>a.date<b.date?-1:1).flatMap(p=>oldCells(p).map(c=>({...c,pl:p.num,old:1,hatch:!!(MV[c.mv]||[])[3]})))};
async function planPanel(C,R,ext,scale,f,{outline=false,base='img',lw=1.1,lab=4.2,avoid=[]}={}){
 const what=outline?'תכניות מתאר':'תכניות מפורטות',M=mapper(ext,R);let where=C.appr,skip=false,failed=false;/* 994/995 say "see another plan": they carry no use of their own and only hide the map */const noRef=' and mavat_code not in (994,995)';
 if(outline){const lj=await ags(1,{...envP(ext),where:C.appr+" and (entity_subtype_desc like 'תכנית מתאר%' or entity_subtype_desc like 'תכנית כוללנית%')",outFields:'pl_number',returnGeometry:false}).catch(()=>{failed=true;return {}});
  const nums=[...new Set((lj.features||[]).map(x=>x.attributes.pl_number))].filter(n=>!isNatNum(n)).slice(0,150);if(nums.length)where=`pl_number in (${nums.map(x=>`'${x.replace(/'/g,"''")}'`).join(',')})`;else skip=true}
 const [bg,lu,cells,lg]=await Promise.all([getBase(C,base,ext,R,what),
  skip?null:getImg(SVC+'export',{...imgP(C,ext,R),format:'png32',transparent:true,layers:'show:4',layerDefs:JSON.stringify({4:where+noRef})}).catch(()=>{failed=true;return null}),
  skip?[]:cellsIn(ext,where+noRef,scale/1000*.15).catch(e=>{console.warn('cells',e);C.warn.push(`${what}: מספרי התכניות והמקרא חלקיים`);return []}),
  svcLegend('Xplan').catch(()=>({}))]);
 if(failed)C.warn.push(`${what}: XPLAN לא החזיר את התכניות, החלון חסר`);
 const olds=oldCellsIn(ext,outline),mask=cells.filter(c=>!NOFILL.has(+c.code)&&!isNatNum(c.pl)),all=[...olds,...mask],T=topRaster(all,ext),seen=new Map();
 for(const v of T.G)if(v)seen.set(v,(seen.get(v)||0)+1);
 clipTo(C,R);put(C,bg,R);if(olds.length){C.ctx.globalAlpha=.78;put(C,oldLayer(C,R,ext,olds,mask),R)}if(lu){C.ctx.globalAlpha=.95;put(C,lu,R)}C.ctx.globalAlpha=1;
 strokeRings(C.ctx,C.rings,M,C.k,{color:'#000',width:lw*f});C.ctx.restore();
 /* legend: XPLAN's own swatches, plus older plans' uses that are really visible */
 const L4=((lg.layers||[]).find(l=>l.layerId===4)||{}).legend||[],codes=new Set(cells.map(c=>String(c.code))),extra=[],have=new Set();
 olds.forEach((o,i)=>{if((seen.get(i+1)||0)<2)return;if(o.mv&&L4.some(e=>(e.values||[]).map(String).includes(String(o.mv))))codes.add(String(o.mv));else if(!have.has(o.use)){have.add(o.use);extra.push({label:o.use,rgb:o.rgb,hatch:o.hatch})}});
 const items=[{label:'גבול התכנית',line:'#000',lw:.7*f},...L4.filter(e=>(e.values||[]).some(v=>codes.has(String(v)))).map(e=>({label:e.label.trim(),src:`data:${e.contentType};base64,${e.imageData}`,fill:1})),...extra];
 return {items,labels:av=>{clipTo(C,R);drawPlanLabels(C,labelSpots(T,all),R,[...avoid,...av],f,lab);C.ctx.restore()},empty:!lu&&!olds.length}}
const autoScale=(C,R,m=1.12)=>niceScale(Math.max(C.bw*m/R.w,C.bh*m/R.h)*1000);
function boxedLegendSize(n,R,f){const cols=n>12?2:1;return {cols,w:Math.min(R.w*.42,(cols===2?112:58)*f)}}
async function mainPanel(C,R,f,scale){
 const ext=extentFor(C.cx,C.cy,R.w,R.h,scale),P=await planPanel(C,R,ext,scale,f,{base:$('shBase').value});
 const {cols,w}=boxedLegendSize(P.items.length,R,f),size=2.9*f,lay=legendLayout(C.ctx,C.k,P.items,w-6*f,1e9,size,cols),h=Math.min(R.h*.62,lay.h+size*2.2+6*f);
 /* the legend box goes to the corner that hides least of my plan */
 const cand=[[R.x+R.w-w-3*f,R.y+3*f],[R.x+3*f,R.y+3*f],[R.x+R.w-w-3*f,R.y+R.h-h-3*f]],M=mapper(ext,R),pts=C.rings.flat().map(([X,Y])=>[M.x(X),M.y(Y)]);
 const [lx,ly]=cand.map(c=>[c,pts.filter(p=>p[0]>c[0]-3&&p[0]<c[0]+w+3&&p[1]>c[1]-3&&p[1]<c[1]+h+3).length]).sort((a,b)=>a[1]-b[1])[0][0];
 const nb=[R.x,R.y+R.h-20*f,R.x+62*f,R.y+R.h];P.labels([[lx,ly,lx+w,ly+h],nb]);
 C.D.rect(lx,ly,w,h,{fill:'#fff',lw:.35*f});const r=await drawLegend(C.D,C.ctx,C.k,P.items,lx+3*f,ly+3*f,w-6*f,h-5*f,{size,cols,min:1.6*f});if(r.cut)C.warn.push(`${r.cut} פריטים לא נכנסו למקרא הראשי`);
 northArrow(C.ctx,C.k,R.x+7*f,R.y+R.h-8*f,5*f);scaleBar(C.D,C.ctx,C.k,R.x+14*f,R.y+R.h-6*f,scale,42*f,f);C.D.rect(R.x,R.y,R.w,R.h,{lw:.45*f,stroke:'#000'});ticks(C,ext,R,f)}

/* ---- one framework background: map, its own legend entries, and (for small scales) a frame and a zoomed corner ---- */
const backT=p=>`על רקע ${p.t}`,panelScale=(C,p,R)=>p.scale==='near'?autoScale(C,R,1.2):p.scale;
async function backMap(C,p,R,f,scale,lab=3){
 const ext=extentFor(C.cx,C.cy,R.w,R.h,scale),M=mapper(ext,R),col='#e00000',D=C.D;let items=[];
 if(p.k==='outline'){const P=await planPanel(C,R,ext,scale,f,{outline:true,lw:.7,lab});P.labels([]);items=P.items;if(P.empty)items.push({label:'לא נמצאו תכניות מתאר מאושרות בתחום'})}
 else{const near=scale<50000,p0=px(C,R),sd=r=>Math.round(px(C,r).dpi*(R.w<200?.62:.85)),/* finer symbols than the service's own, to stay readable in a small window */
   bk=near?'img':'hill';
  const one=(e,r)=>Promise.all([getBase(C,bk,e,r,p.t),getImg(PP+p.svc+'/MapServer/export',{...imgP(C,e,r),dpi:r===Z?Math.round(sd(r)*.65):sd(r),format:'png32',transparent:true}).catch(()=>null)]);
  const zw=Math.min(R.w,R.h)*(R.w<200?.46:.34),Z={x:R.x,y:R.y+R.h-zw,w:zw,h:zw},zs=Math.max(scale/2,autoScale(C,Z,1.08)),/* closer than this the services' own labels swamp the window */zoom=!near&&zs<scale*.85,ze=extentFor(C.cx,C.cy,Z.w,Z.h,zs);
  const [[bg,ov],z,lg]=await Promise.all([one(ext,R),zoom?one(ze,Z):null,presentLegend(p.svc,ext,[p0.w,p0.h],sd(R))]);
  if(!ov||(zoom&&!z[1]))C.warn.push(`${p.t}: XPLAN לא החזיר את השכבה`);if(!lg.length&&ov)C.warn.push(`${p.t}: אין מקרא`);
  const paint=(im,r,m,w)=>{clipTo(C,r);C.ctx.fillStyle='#fff';C.ctx.fillRect(r.x*C.k,r.y*C.k,r.w*C.k,r.h*C.k);C.ctx.globalAlpha=near?1:.45;put(C,im[0],r);C.ctx.globalAlpha=near?1:.85;put(C,im[1],r);C.ctx.globalAlpha=1;strokeRings(C.ctx,C.rings,m,C.k,{color:col,width:w*f,halo:.35*f});C.ctx.restore()};
  paint([bg,ov],R,M,near?.8:.4);
  if(!ov)D.text('השכבה לא נטענה',R.x+R.w/2,R.y+R.h/2,{size:3.4*f,align:'center',halo:true,color:'#b00020'});
  if(!near){clipTo(C,R);const pad=Math.max(C.bw,C.bh)*.12+scale*.0015,b=C.b;strokeRings(C.ctx,[[[b[0]-pad,b[1]-pad],[b[2]+pad,b[1]-pad],[b[2]+pad,b[3]+pad],[b[0]-pad,b[3]+pad],[b[0]-pad,b[1]-pad]]],M,C.k,{color:col,width:.45*f});C.ctx.restore()}
  if(zoom){paint(z,Z,mapper(ze,Z),.6);D.rect(Z.x,Z.y,Z.w,Z.h,{lw:.45*f,stroke:'#000'});D.text(`קנ"מ ${sc(zs)}`,Z.x+Z.w-1*f,Z.y+3*f,{size:2.1*f,bold:true,halo:true})}
  items=[{label:'גבול התכנית',line:col,lw:.5*f},...lg]}
 D.rect(R.x,R.y,R.w,R.h,{lw:.35*f,stroke:'#000'});return {items,ext}}
async function insetPanel(C,p,R0,f){
 const th=6*f,legW=Math.min(44*f,R0.w*.27),R={x:R0.x+4*f,y:R0.y+th,w:R0.w-legW-4*f,h:R0.h-th-4.5*f},s=panelScale(C,p,R),lx=R.x+R.w+1.5*f,lw=legW-2.5*f;
 centred(C,backT(p),s,R0.x+R0.w/2,R0.y+th-1.8*f,3.1*f);C.D.rect(R0.x,R.y-.6*f,R0.w,R0.h-th+.6*f,{lw:.35*f,stroke:'#000'});
 const {items,ext}=await backMap(C,p,R,f,s,2.4);ticks(C,ext,R,f*.75,true);
 const r=await drawLegend(C.D,C.ctx,C.k,items,lx,R.y+1.5*f,lw,R.h-14*f,{size:2.1*f,min:1.1*f});if(r.cut)C.warn.push(`${p.t}: ${r.cut} פריטים לא נכנסו למקרא`);
 northArrow(C.ctx,C.k,lx+2.5*f,R.y+R.h-3*f,3*f);scaleBar(C.D,C.ctx,C.k,lx+6.5*f,R.y+R.h-2*f,s,lw-9*f,f*.8)}

/* ---- proposed status: my boundary on blocks and parcels ---- */
async function parcelMap(C,R,f,scale){
 const ext=extentFor(C.cx,C.cy,R.w,R.h,scale),poly=envPoly(ext),M=mapper(ext,R),A=myArea(),err=t=>e=>{console.warn(t,e);C.warn.push(`${t} לא נטענו`);return []};
 const [bg,par,gush,st]=await Promise.all([getBase(C,$('shBase').value,ext,R,'גושים וחלקות'),fetchParcelsITM(poly).catch(err('חלקות')),fetchGushITM(poly).catch(err('גושים')),
  $('shStream').checked?ags('TAMA_1/MapServer/35',{...envP(ext),where:'1=1',outFields:'NAME',returnGeometry:true,outSR:2039}).then(j=>j.features||[]).catch(err('נחלים')):[]]);
 clipTo(C,R);put(C,bg,R);const ln=(rs,o)=>strokeRings(C.ctx,rs,M,C.k,o),gr=g=>g.type==='Polygon'?g.coordinates:g.coordinates.flat();
 if(!par.length&&!C.warn.some(w=>/^חלקות/.test(w)))C.warn.push('שרת החלקות לא החזיר חלקות לאזור הזה');
 /* red blocks first, parcels over them with a white casing: a parcel edge that is also a block edge stays visible */
 gush.forEach(x=>ln(gr(x.geometry),{color:'#ff0000',width:1.5*f}));
 par.forEach(x=>ln(gr(x.geometry),{color:'#fff',width:.46*f}));par.forEach(x=>ln(gr(x.geometry),{color:'#0a4fe0',width:.3*f}));
 st.forEach(x=>x.geometry&&x.geometry.paths&&ln(x.geometry.paths,{color:'#1f7bff',width:.6*f}));ln(C.rings,{color:'#ffff00',width:1.1*f});
 /* numbers sit inside the visible part of each block */
 const {ctx,k,D}=C,placed=[[R.x,R.y+R.h-16*f,R.x+60*f,R.y+R.h]],lab=(t,g,size,col,min)=>{let q;try{q=insidePt(g)}catch(e){}if(!q||q.w*1000/scale<min)return;const x=M.x(q.p[0]),y=M.y(q.p[1])+size*.35,w=t.length*size*.6,b=[x-w/2,y-size,x+w/2,y+size*.2];if(b[0]<R.x||b[2]>R.x+R.w||b[1]<R.y||b[3]>R.y+R.h||placed.some(p=>boxHit(p,b)))return;placed.push(b);D.text(t,x,y,{size,bold:true,color:col,halo:true,align:'center',font:'Arial'})};
 const name=a=>String(a.GUSH_NUM)+(a.GUSH_SUFFI?'/'+a.GUSH_SUFFI:'');
 gush.forEach(x=>{const c=turf.bboxClip(x,ext).geometry;if(c.coordinates.length&&c.coordinates[0].length)lab(name(x.properties),c,2.9*f,'#ff0000',5*f)});
 const hits=[];if(A)par.forEach(x=>{try{const i=turf.intersect(Fe(x.geometry),A),a=i?areaG(i.geometry):0;if(a>=1)hits.push({x,a,g:i.geometry})}catch(e){}});
 /* parcels of my plan first, then every other parcel that has room for its number */
 hits.sort((a,b)=>b.a-a.a).forEach(h=>lab(String(h.x.properties.PARCEL),h.g,2.7*f,'#0a4fe0',2*f));
 const mine=new Set(hits.map(h=>h.x));par.filter(x=>!mine.has(x)).forEach(x=>{const c=turf.bboxClip(x,ext).geometry;if(c.coordinates.length&&c.coordinates[0].length)lab(String(x.properties.PARCEL),c,1.9*f,'#0a4fe0',2.6*f)});
 const names=new Set();st.forEach(x=>{const n=(x.attributes.NAME||'').trim();if(!n||names.has(n)||!x.geometry)return;let best=null;x.geometry.paths.forEach(p=>{for(let i=0;i+1<p.length;i++){const a=[M.x(p[i][0]),M.y(p[i][1])],b=[M.x(p[i+1][0]),M.y(p[i+1][1])],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(m[0]>R.x+12*f&&m[0]<R.x+R.w-12*f&&m[1]>R.y+8*f&&m[1]<R.y+R.h-8*f&&(!best||l>best.l))best={l,m,t:Math.atan2(b[1]-a[1],b[0]-a[0])}}});
  if(!best)return;names.add(n);let t=best.t;if(t>Math.PI/2)t-=Math.PI;if(t<-Math.PI/2)t+=Math.PI;ctx.save();ctx.translate(best.m[0]*k,best.m[1]*k);ctx.rotate(t);ctx.translate(-best.m[0]*k,-best.m[1]*k);D.text((/^(נחל|ואדי)/.test(n)?'':'נחל ')+n,best.m[0],best.m[1]-1.1*f,{size:3*f,bold:true,color:'#0a5cd6',halo:true,align:'center'});ctx.restore()});
 ctx.restore();D.rect(R.x,R.y,R.w,R.h,{lw:.45*f,stroke:'#000'});ticks(C,ext,R,f);
 const by=new Map();hits.forEach(h=>{const n=name(h.x.properties);(by.get(n)||by.set(n,new Set()).get(n)).add(h.x.properties.PARCEL)});
 return {items:[{label:'גבול התכנית',line:'#f2e500',lw:.8*f},{label:'גוש',line:'#ff0000',lw:.7*f},{label:'חלקה ומספרה',line:'#0a4fe0',lw:.36*f},...(st.length?[{label:'נחל (לפי תמ"א 1)',path:'#1f7bff',lw:.6*f}]:[])],
  list:[...by].sort((a,b)=>parseInt(a[0])-parseInt(b[0])).map(([g,s])=>`גוש ${g}: ${[...s].sort((a,b)=>a-b).join(', ')}`)}}

/* ---- title strip, as on the authority's sheets ---- */
const TOWNS=[['באר שבע',34.7913,31.2518],['ערד',35.2128,31.2588],['דימונה',35.0333,31.0694],['ירוחם',34.931,30.9877],['אופקים',34.6203,31.3141],['נתיבות',34.589,31.423],['שדרות',34.596,31.525],['רהט',34.7544,31.3925],['אשקלון',34.5743,31.6688],['קריית גת',34.7642,31.61],['מצפה רמון',34.8017,30.61],['אשדוד',34.6435,31.8014],['ירושלים',35.2137,31.7683],['אילת',34.9519,29.5577],['תל אביב',34.7818,32.0853],['חיפה',34.9896,32.794]];
async function locator(C,R,f){const {ctx,k,D}=C,hw=Math.max(27000,C.bw,C.bh),e=[C.cx-hw,C.cy-hw*R.h/R.w,C.cx+hw,C.cy+hw*R.h/R.w],M=mapper(e,R);
 const [h,g]=await Promise.all([getBase(C,'hill',e,R,'מפת התמצאות'),getImg(ESRI+'Canvas/World_Light_Gray_Base/MapServer/export',{...imgP(C,e,R),format:'png32'}).catch(()=>null)]);
 clipTo(C,R);put(C,g,R);if(h){ctx.globalAlpha=.4;ctx.globalCompositeOperation='multiply';put(C,h,R);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 strokeRings(ctx,C.rings,M,k,{color:'#e00000',width:.9*f});
 TOWNS.forEach(([t,lo,la])=>{const p=toITM([lo,la]),x=M.x(p[0]),y=M.y(p[1]);if(x<R.x+2||x>R.x+R.w-2||y<R.y+4||y>R.y+R.h-3)return;ctx.beginPath();ctx.arc(x*k,y*k,.9*f*k,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#000';ctx.lineWidth=.35*f*k;ctx.stroke();D.text(t,x,y-1.7*f,{size:2.6*f,bold:true,halo:true,align:'center'})});
 ctx.restore();D.rect(R.x,R.y,R.w,R.h,{lw:.35*f,stroke:'#000'})}
async function titleStrip(C,R,f,{kind,sub,legend,scale,list,src,cols=1}){
 const {D,ctx,k}=C,cx=R.x+R.w/2,TR=R.x+R.w-4*f,tw=R.w-8*f,v=id=>$(id).value.trim();D.rect(R.x,R.y,R.w,R.h,{lw:.35*f,stroke:'#000'});
 const mid=(t,y,size,bold,ltr)=>{if(!t)return y;ctx.save();ctx.font=`${bold?800:400} ${size*k}px Assistant,Arial`;const L_=[];let l='';for(const w of t.split(/\s+/)){const q=l?l+' '+w:w;if(l&&ctx.measureText(q).width>tw*k){L_.push(l);l=w}else l=q}L_.push(l);ctx.restore();L_.forEach(s=>{D.text(ltr?'\u200e'+s:s,cx,y,{size,bold,align:'center',color:'#000'});y+=size*1.35});return y};
 let y=R.y+9*f;y=mid(v('shLaw'),y,3.2*f)+4*f;y=mid(v('shKind'),y,4.2*f,1);y=mid(v('shName'),y,4.2*f,1);y=mid(kind,y,4.2*f,1);if(sub)y=mid(sub,y,3.4*f,1);y=mid(v('shNum'),y+1*f,4*f,1,1)+5*f;
 const kw=20*f,kv=(a,...ls)=>{ls=ls.filter(Boolean);if(!ls.length)return;D.text(a+':',TR,y,{size:2.8*f,color:'#000'});ls.forEach(l=>{y=D.wrap(l,TR-kw,y,tw-kw,{size:2.8*f,color:'#000'})});y+=.8*f};
 kv('מחוז',v('shDist'));kv('נפה',v('shNafa'));y+=1.5*f;kv('מגיש התכנית',v('shBy'),v('shByAddr'),v('shByTel')&&'טלפון: '+v('shByTel'));y+=1.5*f;kv('עורך התכנית',v('shEd'),v('shEdAddr'),v('shEdTel')&&'טלפון: '+v('shEdTel'));y+=1.5*f;
 const A=myArea(),dun=A?areaG(A.geometry)/1000:0;kv('שטח התכנית',`כ-${(dun<10?Math.round(dun*10)/10:Math.round(dun)).toLocaleString('he-IL')} דונם`);kv('תאריך',v('shDate'));
 /* from the bottom up: logos, scale, locator; whatever is left in the middle belongs to the legend and the parcel list */
 let b=R.y+R.h-3*f;const imgs=[];try{const l=document.querySelector('header.top img');if(!l.complete)await new Promise(r=>{l.onload=l.onerror=r});if(l.naturalWidth)imgs.push([l,l.naturalWidth,l.naturalHeight])}catch(e){}if(shLogo2)imgs.push([shLogo2,shLogo2.width,shLogo2.height]);
 const lh=15*f,tot=imgs.reduce((s,i)=>s+lh*i[1]/i[2],0)+4*f*(imgs.length-1),q=Math.min(1,tw/Math.max(tot,1));let lx=cx+tot*q/2;imgs.forEach(([im,w,h])=>{const hh=lh*q,ww=hh*w/h;lx-=ww;ctx.drawImage(im,lx*k,(b-lh/2-hh/2)*k,ww*k,hh*k);lx-=4*f*q});b-=lh+3*f;
 if(scale){scaleBar(D,ctx,k,R.x+13*f,b-2.5*f,scale,tw*.5,f);northArrow(ctx,k,R.x+7*f,b-3*f,4*f);D.text(`קנ"מ ${sc(scale)}`,TR,b-1.5*f,{size:3.2*f,bold:true});b-=11*f}
 D.wrap(src,TR,b-3.6*f,tw,{size:1.9*f,color:'#555'});b-=9*f;
 const room=b-y,LR={x:R.x+4*f,w:tw};LR.h=legend?Math.min(tw*.72,room*.38):Math.min(tw*1.35,room*.8);if(LR.h>12*f){LR.y=b-LR.h;b=LR.y-3*f;await locator(C,LR,f)}
 if(legend){const lH=b-y,lp=list&&list.length?.45:1,r=await drawLegend(D,ctx,k,legend,LR.x+1*f,y,tw-2*f,lH*lp,{size:2.8*f,min:1.4*f,cols});if(r.cut)C.warn.push(`${r.cut} פריטים לא נכנסו למקרא`);y+=r.h+3*f}
 if(list&&list.length){D.text('גושים וחלקות בתחום התכנית:',TR,y,{size:2.8*f,bold:true,color:'#000'});y+=4.2*f;let s=2.6*f;const need=z=>{ctx.save();ctx.font=`400 ${z*k}px Assistant,Arial`;const n=list.reduce((a,t)=>a+Math.ceil(ctx.measureText(t).width*1.08/(tw*k)),0);ctx.restore();return n*z*1.35};while(need(s)>b-y&&s>1.3*f)s*=.94;
  for(let i=0;i<list.length;i++){if(y>b-s*1.4){D.text(`ועוד ${list.length-i} גושים, ראו קובץ הגושים והחלקות`,TR,y,{size:s,bold:true});C.warn.push('רשימת הגושים והחלקות לא נכנסה במלואה');break}y=D.wrap(list[i],TR,y,tw,{size:s,color:'#000'})}}}

/* ---- the sheets themselves ---- */
const SRC='מקור: XPLAN, מנהל התכנון. תכניות ישנות: קובצי ממ"ג של רמ"י. התשריט אינו מסמך סטטוטורי.',SRC2='מקור: שכבות הגושים והחלקות של המרכז למיפוי ישראל, כפי שמפורסמות ב-ArcGIS Online. יש לאמת מול מפת מדידה.';
const pickScale=auto=>$('shScale').value==='auto'?auto:+$('shScale').value;
const chosenPanels=()=>SH_PANELS.filter(p=>document.querySelector(`#shPanels input[data-k="${p.k}"]`)?.checked);
async function sheetFull(tick){
 const size=$('shSize').value,[W,H]=PAGE[size],f=H/(size==='STRIP'?390:594)*(size==='STRIP'?1:1.05),C=shCtx(W,H,DPI[size]),m=5*f,g=3*f,sel=chosenPanels(),tW=Math.max(W*.105,88*f);
 C.D.rect(m,m,W-2*m,H-2*m,{lw:.6*f,stroke:'#000'});
 const inW=W-2*m-tW,mW=sel.length?inW*(size==='STRIP'?.415:.46):inW,R={x:m+7*f,y:m+8*f,w:mW-9*f,h:H-2*m-14*f},s=pickScale(autoScale(C,R,1.06));C.scale=s;
 centred(C,'על רקע תכניות מפורטות',s,R.x+R.w/2,R.y-2.2*f,3.8*f);
 const jobs=[()=>mainPanel(C,R,f,s)],n=sel.length;
 if(n){const X0=m+mW,X1=W-m-tW-g,aw=X1-X0,ah=H-2*m-2*g;let best=null;for(let c=1;c<=n;c++){const r=Math.ceil(n/c),w=(aw-(c-1)*g)/c,h=(ah-(r-1)*g)/r,q=Math.min(w/1.4,h);if(!best||q>best.q+1e-6)best={c,r,w,h,q}}
  /* filled right to left, like Hebrew reading order */
  sel.forEach((p,i)=>{const c=i%best.c,r=Math.floor(i/best.c),R0={x:X1-(c+1)*best.w-c*g,y:m+g+r*(best.h+g),w:best.w,h:best.h};jobs.push(()=>insetPanel(C,p,R0,f))})}
 jobs.push(()=>titleStrip(C,{x:W-m-tW,y:m,w:tW,h:H-2*m},f,{kind:'תשריט מצב מאושר',src:SRC}));await runJobs(jobs,tick);return C}
/* one map and a title strip: any single background, or the proposed status */
async function sheetOne(key,tick){
 const size=$('shSize1').value,[W,H]=PAGE[size],f=H/297*(size==='A3'?.95:.85),C=shCtx(W,H,DPI[size]),m=5*f,tW=Math.max(W*.235,84*f),R={x:m+7*f,y:m+(key==='prop'?3:9)*f,w:W-2*m-tW-10*f,h:H-2*m-(key==='prop'?9:15)*f};
 C.D.rect(m,m,W-2*m,H-2*m,{lw:.6*f,stroke:'#000'});const T={x:W-m-tW,y:m,w:tW,h:H-2*m},head=(t,s)=>centred(C,t,s,R.x+R.w/2,R.y-2.6*f,3.8*f);
 if(key==='prop'){const s=C.scale=pickScale(autoScale(C,R,1.3));const r=await parcelMap(C,R,f,s);tick(.7);await titleStrip(C,T,f,{kind:'תשריט מצב מוצע',legend:r.items,list:r.list,scale:s,src:SRC2,cols:2});C.list=r.list}
 else if(key==='main'){const s=C.scale=pickScale(autoScale(C,R));head('על רקע תכניות מפורטות',s);const P=await planPanel(C,R,extentFor(C.cx,C.cy,R.w,R.h,s),s,f,{base:$('shBase').value});P.labels([]);C.D.rect(R.x,R.y,R.w,R.h,{lw:.45*f,stroke:'#000'});ticks(C,extentFor(C.cx,C.cy,R.w,R.h,s),R,f);tick(.7);await titleStrip(C,T,f,{kind:'תשריט מצב מאושר',sub:'על רקע תכניות מפורטות',legend:P.items,scale:s,src:SRC,cols:2})}
 else{const p=SH_PANELS.find(x=>x.k===key),s=C.scale=pickScale(panelScale(C,p,R));head(backT(p),s);const r=await backMap(C,p,R,f,s,3.6);ticks(C,r.ext,R,f);tick(.7);await titleStrip(C,T,f,{kind:'תשריט מצב מאושר',sub:backT(p),legend:r.items,scale:s,src:SRC,cols:r.items.length>12?2:1})}
 tick(1);return C}
/* XPLAN copes with three panels at a time */
async function runJobs(jobs,tick){let i=0,d=0,err;const w=async()=>{while(i<jobs.length){const j=jobs[i++];try{await j()}catch(e){err=err||e;console.error(e)}tick(++d/jobs.length)}};await Promise.all([w(),w(),w()]);if(err)throw err}
const SHEETS=()=>[['full','תשריט מצב מאושר (מלא)'],['main','מצב מאושר - תכניות מפורטות'],...SH_PANELS.map(p=>[p.k,'מצב מאושר - '+p.t]),['prop','תשריט מצב מוצע - גושים וחלקות']];
const sheetPage=key=>PAGE[$(key==='full'?'shSize':'shSize1').value];
async function buildSheet(key,tick){await Promise.all([document.fonts.load('800 20px Assistant'),document.fonts.load('400 20px Assistant')]).catch(()=>{});return key==='full'?sheetFull(tick):sheetOne(key,tick)}
function sheetPdf(cv,[W,H]){const pdf=new window.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:[W,H],compress:true});pdf.addImage(cv.toDataURL('image/jpeg',.92),'JPEG',0,0,W,H);return pdf.output('blob')}
const fileT=s=>safe(String(s).replace(/"/g,'״'));
const shName_=key=>`${fileT(SHEETS().find(s=>s[0]===key)[1])} - ${safe($('shName').value||bndName||'תכנית')} - ${stamp()}`;
let shKey='full',shPage=null,shBusy=false;
const oldCover=()=>typeof OLD_COVER!=='undefined'&&OLD_COVER.find(({box:c})=>{const b=bndBox();return c[0]<=b[0]&&c[1]<=b[1]&&c[2]>=b[2]&&c[3]>=b[3]});
const coverNote=key=>!['full','main','outline'].includes(key)?'':oldCover()?(oldCover().missing.length?` תכניות ישנות באזור שלא ניתן היה לקרוא, ואינן בתשריט: ${oldCover().missing.join(', ')}.`:''):' שימו לב: מאגר התכניות הישנות (שאינן ב-XPLAN) עוד לא הוכן לאזור הזה, ולכן ייתכן שחסרות תכניות בתשריט.';
function shLock(on){shBusy=on;['shGo','shAll'].forEach(i=>$(i).disabled=on||!boundary);['shPdf','shPng'].forEach(i=>$(i).disabled=on||!shCanvas)}
/* the approved and the proposed sheet share one form; each tab shows only its own choices */
let shTab='sheet';
function shMode(t){const was=shTab;shTab=t;const pr=t==='prop';
 $('shTitle').textContent=pr?'תשריט מצב מוצע':'תשריט מצב מאושר';
 $('shIntro').textContent=pr?'גבול התכנית על רקע גושים וחלקות, עם רשימת הגושים והחלקות שבתחומה. יש לבדוק את התשריט לפני הגשה.':'התכנית על רקע התכניות המפורטות ושאר תכניות הרקע. אפשר להפיק תשריט מלא, או כל רקע כתשריט נפרד (תמ"א 1, תכנית הגז ועוד). יש לבדוק את התשריט לפני הגשה.';
 document.querySelectorAll('#shForm [data-m]').forEach(e=>e.style.display=e.dataset.m===t?'':'none');
 $('shGo').textContent=pr?'צור תשריט מצב מוצע':'צור תשריט מצב מאושר';
 if(was!==t&&!shBusy){shCanvas=null;shSet('');$('shPrev').innerHTML='<div class="hint">טענו גבול תכנית, מלאו את פרטי הכותרת ולחצו על "צור תשריט".</div>';shLock(false)}}
async function shGenerate(){
 if(!boundary||shBusy)return;const key=shTab==='prop'?'prop':$('shWhat').value;shCanvas=null;shLock(true);shProg(3);shSet('מוריד שכבות ומרכיב את התשריט…');
 try{const C=await buildSheet(key,v=>shProg(5+90*v));shKey=key;shPage=sheetPage(key);
  const url=URL.createObjectURL(await new Promise((r,j)=>C.cv.toBlob(b=>b?r(b):j(new Error('הדפדפן לא הצליח ליצור תמונה בגודל הזה')),'image/png')));shCanvas=C.cv;
  const old=$('shPrev').querySelector('img');if(old)URL.revokeObjectURL(old.src);$('shPrev').innerHTML=`<a href="${url}" target="_blank" rel="noopener"><img alt="תצוגה מקדימה של התשריט" src="${url}"></a>`;
  shSet(`התשריט מוכן, קנ"מ ${sc(C.scale)}.`+(C.warn.length?' שימו לב: '+[...new Set(C.warn)].join('; ')+'.':'')+coverNote(key));
 }catch(e){console.error(e);shSet('שגיאה ביצירת התשריט: '+(e.message||e))}
 shProg(null);shLock(false)}
function shPdf(){if(shCanvas)dl(sheetPdf(shCanvas,shPage),shName_(shKey)+'.pdf')}
/* every sheet as its own PDF, in one ZIP */
async function shAllPdf(){
 if(!boundary||shBusy)return;shLock(true);const on=new Set(chosenPanels().map(p=>p.k)),list=SHEETS().filter(([k])=>['full','main','prop'].includes(k)||on.has(k)),zip=new JSZip(),bad=[],warn=[];
 try{for(let i=0;i<list.length;i++){const [k,t]=list[i];shSet(`מכין ${i+1} מתוך ${list.length}: ${t}`);
   try{const C=await buildSheet(k,v=>shProg(100*(i+v)/list.length));zip.file(`${String(i+1).padStart(2,'0')} ${shName_(k)}.pdf`,sheetPdf(C.cv,sheetPage(k)));warn.push(...C.warn.map(w=>`${t}: ${w}`));C.cv.width=C.cv.height=0}catch(e){console.error(e);bad.push(t)}}
  if(bad.length<list.length)dl(await zip.generateAsync({type:'blob'}),`תשריטים - ${safe($('shName').value||bndName)} - ${stamp()}.zip`);
  shSet(`${list.length-bad.length} תשריטים בקובץ ZIP.`+(bad.length?` נכשלו: ${bad.join(', ')}.`:'')+(warn.length?` שימו לב: ${[...new Set(warn)].join('; ')}.`:'')+coverNote('full'))}catch(e){console.error(e);shSet('שגיאה: '+e.message)}
 shProg(null);shLock(false)}

window.__xplan={get state(){return {focusOn,plansLayer:map.hasLayer(plansLayer),LU:map.hasLayer(LU),overlays:[...focusOv.entries()].map(([n,o])=>[n,o.options.zIndex,o.urlOf(map).includes(encodeURIComponent(n))])}},setBoundary,run,get plans(){return plans},get useJsonp(){return useJsonp},set useJsonp(v){useJsonp=v}};

