// 本棚の画面。位置のデータは shelf-data.js（単位は本棚の設計寸法。--u を掛けると画面の大きさになる）
const RM=matchMedia("(prefers-reduced-motion:reduce)");
const wall=$("wall"),strip=$("strip");
let kind="sp",D=null,k=1,panX=0,lit=true,notes=[],noteTrash=[],padAll=[],placed=new Map(),ladPos=0,booksReady=false,opened=null;
try{lit=localStorage.getItem("shelf-light")!=="off"}catch{}
const mod=(a,n)=>((a%n)+n)%n,U=n=>`calc(${n}*var(--u))`;
const toastEl=$("toast");let toastT;
function toast(t){toastEl.textContent=t;toastEl.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove("show"),3200)}

// ---- 本の題名（あとから変えられるよう、画像ではなく文字で重ねる）
const elec=b=>b.k[0]==="e"&&/^e\d+$/.test(b.k);
const nameOf=b=>elec(b)?BOOKS[+b.k.slice(1)][0]:placed.get(b.k)?.title||b.t;
function titleEl(b){
 const n=placed.get(b.k),t=elec(b)||b.k==="face"?"":(n?.title||b.t);
 if(!t)return null;
 const s=el("span",t,"ttl"+(b.dark?" dark":"")+(n?" own":""));
 const top=b.y??26,hh=b.hh??48,fs=n&&n.title!==b.t?Math.min(8.2,b.w*.34,b.h*hh*.0088/[...t].length):b.fs;
 s.style.top=(top+hh/2)+"%";s.style.fontSize=U(fs*4);return s;
}
function frame(b,c){const f=el("div","",c);f.style.cssText=`left:${U(b.x-b.w/2)};top:${U(b.c-b.h/2)};width:${U(b.w)};height:${U(b.h)};transform:rotate(${b.a}rad)`;return f}
function cropInto(f,b){
 const im=el("div","","crop");im.style.cssText=`left:${U(b.w/2-b.x)};top:${U(b.h/2-b.c)};width:${U(D.W)};height:${U(D.H)};transform-origin:${U(b.x)} ${U(b.c)};transform:rotate(${-b.a}rad);background-image:url(${src(lit)})`;
 f.append(im);const t=titleEl(b);if(t)f.append(t);return f;
}
// 本全体（背だけでなく上の面や横も）の形で、画像の一部を取り出す
function piece(b,url,cls){
 const P=b.p||[[b.x-b.w/2,b.c-b.h/2],[b.x+b.w/2,b.c-b.h/2],[b.x+b.w/2,b.c+b.h/2],[b.x-b.w/2,b.c+b.h/2]],X=P.map(q=>q[0]),Y=P.map(q=>q[1]),x=Math.min(...X),y=Math.min(...Y),e=el("div","",cls);
 e.style.cssText=`left:${U(x)};top:${U(y)};width:${U(Math.max(...X)-x)};height:${U(Math.max(...Y)-y)};background-image:url(${url});background-size:${U(D.W)} ${U(D.H)};background-position:${U(-x)} ${U(-y)};clip-path:polygon(${P.map(q=>U(+(q[0]-x).toFixed(1))+" "+U(+(q[1]-y).toFixed(1))).join(",")});transform-origin:${U(b.x-x)} ${U(b.c+b.h/2*Math.abs(Math.cos(b.a))+b.w/2*Math.abs(Math.sin(b.a))-y)}`;
 e._o=[x,y];return e;
}
const hole=b=>piece(b,`plate-${kind}-${lit?"on":"off"}.webp`,"gap");
const file=on=>`shelf-${kind}-${on?"on":"off"}.webp`,src=on=>made[kind]?.[on?1:0]||file(on);
// ---- 本の並べ替え。元の画像から本を1冊ずつ切り出し、新しい並びの棚の画像を作る
const made={},order={pc:{},sp:{}},BASE={};
try{for(const d of["pc","sp"])Object.assign(order[d],JSON.parse(localStorage.getItem("shelf-order-"+d)||"{}"))}catch{}
for(const d in SHELF)BASE[d]=structuredClone(SHELF[d].books);
const base=i=>BASE[kind].find(b=>b.i===i),byId=i=>D.books.find(b=>b.i===i);
// 今の並び。知らない本や重複があれば元の並びに戻す
function rows(){
 const o=order[kind],L=D.segs.map((g,i)=>typeof o[i]==="string"?o[i].split(",").filter(Boolean):g.b),a=L.flat().sort().join(),b=D.segs.flatMap(g=>g.b).sort().join();
 if(a===b)return L.map(x=>[...x]);
 const have=new Set(D.segs.flatMap(g=>g.b)),R=D.segs.map(g=>[...g.b]),done=new Set();
 for(const v of Object.values(o)){if(typeof v!=="string")continue;const ids=[...new Set(v.split(","))].filter(i=>have.has(i)&&!done.has(i));if(!ids.length)continue;
  let bi=-1,bn=0;D.segs.forEach((g,i)=>{const n=g.b.filter(x=>ids.includes(x)).length;if(n>bn){bn=n;bi=i}});if(bi<0)continue;const T=R.map(x=>x.filter(i=>!ids.includes(i)));T[bi]=[...ids,...T[bi]];
  if(T.every((x,i)=>x.join()===D.segs[i].b.join()||fit(i,x))){T.forEach((x,i)=>R[i]=x);ids.forEach(i=>done.add(i))}}
 order[kind]={};R.forEach((x,i)=>{if(x.join()!==D.segs[i].b.join())order[kind][i]=x.join()});return R;
}
// 1区間の本の位置を決める。入りきらない時は null
function fit(si,ids){
 const g=D.segs[si],B0=g.b.map(base),B=ids.map(base);if(ids.join()===g.b.join())return B0.map(b=>({i:b.i,x:b.x,s:1}));
 const sum=B.reduce((a,b)=>a+b.w,0),room=g.r-g.l,s=Math.min(1,(room-.5*B.length)/Math.max(1,sum));if(s<.94)return null;
 const m0=B0.length?B0[0].x-B0[0].w/2-g.l:0,m1=B0.length?g.r-B0.at(-1).x-B0.at(-1).w/2:99,g0=B0.length>1?(B0.at(-1).x+B0.at(-1).w/2-B0[0].x+B0[0].w/2-B0.reduce((a,b)=>a+b.w,0))/(B0.length-1):1;
 const free=room-sum*s,gap=Math.max(.4,Math.min(Math.max(.8,g0),free/(B.length+1))),used=sum*s+gap*(B.length-1),rest=Math.max(0,room-used);
 let x=g.l+(Math.abs(m0-m1)<9?rest/2:m0>m1?rest-Math.min(m1,rest):Math.min(m0,rest));
 return B.map(b=>{const w=b.w*s,q={i:b.i,x:x+w/2,s};x+=w+gap;return q});
}
const clipX=(P,x0,x1)=>{for(const[lim,d]of[[x0,1],[x1,-1]]){const o=[];P.forEach((a,i)=>{const b=P[(i+1)%P.length],A=(a[0]-lim)*d>=0,B=(b[0]-lim)*d>=0;if(A)o.push(a);if(A!==B)o.push([lim,a[1]+(b[1]-a[1])*(lim-a[0])/(b[0]-a[0])])});P=o}return P};
// 並びを D.books の位置に反映し、描き直す区間を返す
function arrange(){
 const R=rows(),out=[];
 D.segs.forEach((g,si)=>{
  if(R[si].join()===g.b.join()){for(const i of g.b)Object.assign(byId(i),structuredClone(base(i)));return}
  const F=fit(si,R[si]);out.push({si,F});
  for(const q of F){const o=base(q.i),b=byId(q.i),f0=D.segs.find(z=>z.b.includes(q.i)).f,dy=g.f-f0,near=g.b.includes(q.i)&&Math.abs(q.x-o.x)<70;
   const P=near?o.p:clipX(o.p,o.x-o.w/2-.4,o.x+o.w/2+.4);
   Object.assign(b,{x:q.x,c:o.c+dy,w:o.w*q.s,p:P.map(([x,y])=>[q.x+(x-o.x)*q.s,y+dy])});q.dy=dy}
 });return out;
}
const pics={},pic=u=>pics[u]||=new Promise((ok,ng)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ng;i.src=u});
let making=0;
async function remake(){
 const job=++making,kd=kind,ch=arrange(),old=made[kd];
 if(!ch.length){delete made[kd]}
 else{
  const urls=[];
  for(const on of[false,true]){
   const[im,pl]=await Promise.all([pic(file(on)),pic(`plate-${kd}-${on?"on":"off"}.webp`)]);if(job!==making||kd!==kind)return;
   const c=document.createElement("canvas"),q=im.naturalWidth/D.W;c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext("2d");g.drawImage(im,0,0);
   const path=P=>{g.beginPath();P.forEach(([x,y],i)=>i?g.lineTo(x*q,y*q):g.moveTo(x*q,y*q));g.closePath()};
   for(const{si}of ch)for(const i of D.segs[si].b){g.save();path(base(i).p);g.clip();g.drawImage(pl,0,0,c.width,c.height);g.fillStyle="rgba(0,0,0,.2)";g.fillRect(0,0,c.width,c.height);g.restore()}
   const dim=on?.42:.13;
   for(const{F}of ch){
    // 本の横の面と上の面（奥行き）
    for(const z of F){const b=byId(z.i),x0=b.x-b.w/2+.5,x1=b.x+b.w/2-.5,y0=b.c-b.h/2+1.5,y1=b.c+b.h/2,e=.026,to=([x,y])=>[x+(D.W/2-x)*e,y+(D.H/2-y)*e],sx=b.x<D.W/2?x1:x0;
     g.fillStyle=`color-mix(in srgb,${b.col} ${dim*100}%,#050302)`;path([[sx,y0],to([sx,y0]),to([sx,y1]),[sx,y1]]);g.fill();
     if(b.c-b.h/2>D.H/2){g.fillStyle=on?"#6d5a3c":"#1c1a19";path([[x0,y0],[x1,y0],to([x1,y0]),to([x0,y0])]);g.fill()}}
    for(const z of F){const b=byId(z.i),o=base(z.i);g.save();path(b.p);g.clip();g.setTransform(z.s,0,0,1,(z.x-o.x*z.s)*q,z.dy*q);g.drawImage(im,0,0);g.restore()}
    for(const z of F){const b=byId(z.i),o=base(z.i);g.save();path(clipX(b.p,b.x-b.w/2-.2,b.x+b.w/2+.2));g.clip();g.setTransform(z.s,0,0,1,(z.x-o.x*z.s)*q,z.dy*q);g.drawImage(im,0,0);g.restore()}
   }
   const bl=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.92));c.width=c.height=1;if(!bl)throw Error("blob");
   const u=URL.createObjectURL(bl);urls.push(u);const p=new Image();p.src=u;await p.decode().catch(()=>{});
   if(job!==making||kd!==kind){urls.forEach(x=>URL.revokeObjectURL(x));return}
  }
  made[kd]=urls;
 }
 await Promise.all([...strip.querySelectorAll(".copy>img.on,.copy>img.off")].map(i=>{i.src=src(i.classList.contains("on"));return i.decode().catch(()=>{})}));
 titles();moveHits();if(old)setTimeout(()=>old.forEach(x=>URL.revokeObjectURL(x)),4000);
}
const changed=()=>Object.keys(order[kind]).length>0;
async function redraw(){try{await remake()}catch(e){console.error(e);order[kind]={};arrange();delete made[kind];strip.querySelectorAll(".copy>img").forEach(i=>i.src=src(i.classList.contains("on")));titles();toast("本を並べ替えた棚を描けませんでした。元の並びで表示します")}}
async function saveOrder(){
 const o=order[kind];try{localStorage.setItem("shelf-order-"+kind,JSON.stringify(o))}catch{}
 if(db)try{await db.doc("layout/"+kind).set({v:1,o:JSON.stringify(o)})}catch{toast("並びを保存できませんでした。通信を確認してください")}
}
function moveHits(){strip.querySelectorAll(".hit[data-i]").forEach(e=>{const b=byId(e.dataset.i);e.style.left=U(b.x-b.w/2);e.style.top=U(b.c-b.h/2)})}

// ---- 画面を組み立てる
function build(){
 const w=wall.clientWidth,h=wall.clientHeight;if(!w||!h)return;
 const was=D&&panX/(D.W*k);
 const many=w<h?2:7;if(!D||many!==COP){COP=many;D=SHELF[kind];ladPos=0;const ch=changed()&&!made[kind];if(made[kind])arrange();draw_();if(ch)redraw()}
 k=Math.max(Math.min(w/D.W,h/660),h/D.H*(w<h?1:.001));lock=w<=D.W*k+1;
 wall.style.setProperty("--u",k+"px");
 panX=was!=null&&was!==false&&!first?was*D.W*k:home();first=false;move();
}
let first=true;
const home=()=>(D.bays[2]+D.bays[3])/2*k-wall.clientWidth/2;
let panY=0,lock=false,COP=0;
const topY=()=>(wall.clientHeight-D.H*k)/2+panY;
function move(){if(lock)panX=home();const m=Math.max(0,(D.H*k-wall.clientHeight)/2);panY=Math.max(-m,Math.min(m,panY));strip.style.transform=`translate3d(${-mod(panX,D.W*k)}px,${topY()}px,0)`}
function draw_(){
 const copies=Array.from({length:COP},(_,i)=>i).map(i=>{
  const c=el("div","","copy");c.style.cssText=`left:${U(i*D.W)};width:${U(D.W)};height:${U(D.H)}`;
  for(const on of[false,true]){const im=el("img","",on?"on":"off");im.alt="";im.draggable=false;im.decoding="async";im.src=src(on);c.append(im)}
  const p=el("div","","pad");p.style.clipPath=`polygon(${D.pad.map(([x,y])=>U(x)+" "+U(y)).join(",")})`;
  const x0=Math.min(...D.pad.map(q=>q[0])),x1=Math.max(...D.pad.map(q=>q[0])),y0=Math.min(...D.pad.map(q=>q[1])),y1=Math.max(...D.pad.map(q=>q[1]));
  const s=el("div","","screen");s.style.cssText=`left:${U(x0)};top:${U(y0)};width:${U(x1-x0)};height:${U(y1-y0)}`;p.append(s);
  const p2=el("div","","pad"),Z=D.pan2,a0=Math.min(...Z.map(q=>q[0])),a1=Math.max(...Z.map(q=>q[0])),b0=Math.min(...Z.map(q=>q[1])),b1=Math.max(...Z.map(q=>q[1])),s2=el("div","","scr2");p2.style.clipPath=`polygon(${Z.map(([x,y])=>U(x)+" "+U(y)).join(",")})`;s2.style.cssText=`left:${U(a0)};top:${U(b0)};width:${U(a1-a0)};height:${U(b1-b0)}`;p2.append(s2);
  c.append(p,p2,el("div","","titles"));toysInto(c);return c});
 const lads=[];/*の層。右の棚から始まり、つなぎ目もまたぐので3枚置く
 const lads=[-1,0,1].map(i=>{const l=el("div","","lad");l.dataset.i=i;
  l.style.cssText=`left:${U(i*D.W+D.lad.x)};top:${U(D.lad.y)};width:${U(D.lad.w)};height:${U(D.lad.h)}`;
  for(const on of[false,true]){const im=el("img","",on?"on":"off");im.alt="";im.src=`ladder-${kind}-${on?"on":"off"}.webp`;l.append(im)}return l});*/
 strip.replaceChildren(...copies,...lads);
 // キーボードと読み上げ用のボタン（タッチは座標で判定する）
 const hits=el("div","","hits");
 const add=(b,label,fn)=>{const q=frame(b,"");const e=el("button","","hit");e.type="button";e.style.cssText=q.style.cssText;e.setAttribute("aria-label",label);
  e.onclick=()=>fn();e.onfocus=()=>{if(e.matches(":focus-visible"))glide(b.x*k-wall.clientWidth/2,b.c<D.H*.22?1e4:b.c>D.H*.78?-1e4:0)};hits.append(e);return e};
 D.books.filter(b=>elec(b)).forEach(b=>{add(b,nameOf(b),()=>tapBook(b,0)).dataset.i=b.i});
 add({x:(D.lamp[0]+D.lamp[2])/2,c:(D.lamp[1]+D.lamp[3])/2,w:D.lamp[2]-D.lamp[0],h:D.lamp[3]-D.lamp[1],a:0},"ライトをつける・消す",toggleLight);
 D.books.filter(b=>!elec(b)&&(b.t||b.k==="face")).forEach(b=>{const e=add(b,nameOf(b)||"本",()=>tapBook(b,0));e.dataset.k=b.k;e.dataset.i=b.i});
 if(0)Object.entries(TOYS).forEach(([n,q])=>{const[x,y]=D.props[q.at||n];add({x:x+(q.dx||0),c:y-q.hit[1]/2,w:q.hit[0],h:q.hit[1],a:0},q.label,()=>playToy(n))});
 strip.append(hits);titles();lightUI();padStart();sceneStart();
}
// ---- 分野ごとのマーク（200×200）。どれも中心から放射状に広がり、線対称で点対称
const MARK=(()=>{
 const f=n=>+n.toFixed(2),pt=(r,d,x=100,y=100)=>[f(x+r*Math.sin(d*Math.PI/180)),f(y-r*Math.cos(d*Math.PI/180))];
 const C=(r,x=100,y=100)=>`M${f(x-r)} ${f(y)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`,L=(...p)=>"M"+p.map(q=>q.join(" ")).join("L"),ray=(a,b,d)=>L(pt(a,d),pt(b,d));
 const arc=(r,a,b)=>`M${pt(r,a).join(" ")}A${r} ${r} 0 ${Math.abs(b-a)>180?1:0} ${b>a?1:0} ${pt(r,b).join(" ")}`,rep=(n,g,o=0)=>Array.from({length:n},(_,i)=>g(o+360/n*i,i)).join("");
 // 向き d の座標系：a=外向きの距離 b=横のずれ
 const at=(d,a,b)=>{const t=d*Math.PI/180;return[f(100+a*Math.sin(t)+b*Math.cos(t)),f(100-a*Math.cos(t)+b*Math.sin(t))]},P=(d,q,z=true)=>L(...q.map(([a,b])=>at(d,a,b)))+(z?"Z":"");
 const kite=(d,r0,r1,w,m=.32)=>P(d,[[r0,0],[r0+(r1-r0)*m,w],[r1,0],[r0+(r1-r0)*m,-w]]);
 const drop=(d,a,l,w)=>{const p=(x,y)=>at(d,x,y).join(" ");return`M${p(a+l,0)}C${p(a+l*.72,w*.25)} ${p(a+l*.5,w)} ${p(a+l*.24,w)}C${p(a-l*.06,w)} ${p(a-l*.06,-w)} ${p(a+l*.24,-w)}C${p(a+l*.5,-w)} ${p(a+l*.72,-w*.25)} ${p(a+l,0)}Z`};
 const shield=(d,a,h,w)=>{const p=(x,y)=>at(d,x,y).join(" ");return`M${p(a+h,0)}L${p(a+h*.86,w)}V`.slice(0,-1)+`L${p(a+h*.45,w)}C${p(a+h*.2,w*.9)} ${p(a+h*.08,w*.4)} ${p(a,0)}C${p(a+h*.08,-w*.4)} ${p(a+h*.2,-w*.9)} ${p(a+h*.45,-w)}L${p(a+h*.86,-w)}Z`};
 return[
  // 照明：中心の光源から八方へ走る光のきらめき
  [rep(4,d=>kite(d,17,80,9,.2)),rep(4,d=>kite(d,17,60,7.5,.24),45),rep(8,d=>ray(38,54,d),22.5),rep(8,d=>C(2.4,...pt(62,d)),22.5),C(17),C(8.5)],
  // セキュリティ：四方を守る盾と、つながる輪
  [rep(4,d=>shield(d,27,50,17)),rep(4,d=>shield(d,38,30,9)),rep(4,d=>arc(64,d-16,d+16)+arc(56,d-13,d+13),45),C(15),C(6)],
  // 受変電・幹線・コンセント：差し込み口から広がる幹線
  ["M82 68H118Q132 68 132 82V118Q132 132 118 132H82Q68 132 68 118V82Q68 68 82 68Z","M89 88V112M111 88V112",rep(4,d=>ray(32,59,d)),rep(4,d=>C(7,...pt(66,d))),rep(4,d=>arc(62,d-22,d+22)+arc(70,d-18,d+18),45)],
  // 防災：炎の花と、囲む水のしずく
  [rep(4,d=>drop(d,18,52,15)),rep(4,d=>drop(d,24,27,7)),rep(4,d=>drop(d,46,24,7),45),rep(8,d=>C(2.6,...pt(70,d)),22.5),C(11)],
  // 情報通信：網の目
  [L(...[0,60,120,180,240,300].map(d=>pt(58,d)))+"Z",L(...[30,90,150,210,270,330].map(d=>pt(33,d)))+"Z",rep(6,d=>ray(12,49,d)),rep(6,d=>C(9,...pt(58,d))),rep(6,d=>ray(33,69,d),30),rep(6,d=>C(3,...pt(72,d)),30),C(12),C(4.5)],
  // 太陽光・蓄電池：太陽と四方のパネル
  [C(20),C(12),rep(8,d=>kite(d,25,46,5,.35)),rep(4,d=>P(d,[[50,17],[78,17],[78,-17],[50,-17]])+P(d,[[64,17],[64,-17]],false)+P(d,[[50,5.7],[78,5.7]],false)+P(d,[[50,-5.7],[78,-5.7]],false)),rep(4,d=>kite(d,50,76,5,.35),45)],
  // 放送・インターホン・映像：中心の口から広がる音の波
  [C(19),C(10),rep(8,d=>C(1.8,...pt(14.5,d))),rep(4,d=>arc(32,d-32,d+32)+arc(47,d-29,d+29)+arc(62,d-26,d+26)+arc(76,d-22,d+22)),rep(4,d=>ray(24,70,d),45),rep(4,d=>C(4,...pt(74,d)),45)],
  // 避雷・接地：四方の接地の記号と、斜めに走る雷の先
  [rep(4,d=>ray(15,46,d)+P(d,[[46,24],[46,-24]],false)+P(d,[[57,15],[57,-15]],false)+P(d,[[68,7],[68,-7]],false)),rep(4,d=>P(d,[[24,0],[42,6],[42,2.5],[76,0],[42,-2.5],[42,-6]]),45),C(15),C(7)],
  // 非常用発電：歯車と、回転する磁石
  [rep(12,d=>{const a=pt(60,d-8),b=pt(73,d-5),c=pt(73,d+5),e=pt(60,d+8);return L(a,b,c,e)+arc(60,d+8,d+22)}),C(48),rep(6,d=>C(9,...pt(31,d))),rep(6,d=>ray(16,22,d)+ray(40,48,d)),C(16),C(6)],
  // 動力：六枚羽根
  [C(72),rep(6,d=>{const p=(x,y)=>at(d,x,y).join(" ");return`M${p(15,0)}C${p(26,17)} ${p(50,20)} ${p(62,0)}C${p(50,-20)} ${p(26,-17)} ${p(15,0)}Z`+ray(26,50,d)}),rep(6,d=>ray(40,64,d),30),C(13),C(5)],
  // 中央監視・制御：中心へつながる四つの画面と走査の輪
  [C(24),C(14),C(4),rep(4,d=>P(d,[[48,18],[74,18],[74,-18],[48,-18]])+P(d,[[53,12],[69,12],[69,-12],[53,-12]])+ray(24,48,d)),rep(4,d=>arc(40,d-22,d+22)+arc(56,d-17,d+17),45),rep(4,d=>C(4,...pt(68,d)),45)],
  // テレビ受信：四方へ向くアンテナと電波
  [rep(4,d=>ray(12,78,d)+[[28,15],[40,13],[52,11],[64,9],[75,7]].map(([a,b])=>P(d,[[a,b],[a,-b]],false)).join("")),rep(4,d=>arc(34,d-16,d+16)+arc(48,d-15,d+15)+arc(62,d-14,d+14),45),C(12),C(5)],
  // 駐車場管制・EV充電：車輪と、差し込みプラグ
  [C(76),C(62),rep(24,d=>ray(67,71,d)),rep(8,d=>P(d,[[20,4],[56,8],[56,-8],[20,-4]])),C(20),rep(4,d=>C(2.6,...pt(12,d))),C(5)]];
})();
const RING=["M8 100a92 92 0 1 0 184 0a92 92 0 1 0 -184 0Z","M14 100a86 86 0 1 0 172 0a86 86 0 1 0 -172 0Z"],STAR=["M100 8 122 78 192 100 122 122 100 192 78 122 8 100 78 78Z","M100 40 113 87 160 100 113 113 100 160 87 113 40 100 87 87Z"];
const markOf=b=>b&&elec(b)?[...MARK[+b.k.slice(1)].map(d=>[d,2.5]),...RING.map(d=>[d,2])]:[...STAR,...RING].map(d=>[d,2]);
function drawMark(b){const h=markOf(b).map(([d,w])=>`<path d="${d}" stroke-width="${w}"/>`).join("");for(const s of document.querySelectorAll("#lorn svg,#rmark svg"))s.innerHTML=h}
// ---- 動く小物。ずっと動き続け、触ると強く反応する。hit:触れる範囲
const TOYS={
 globe:{label:"地球儀を勢いよく回す",hit:[112,136],s:0,v:15,rest:15},
 gyro:{label:"ジャイロスコープを勢いよく回す",hit:[92,122],n:120,cols:12,s:0,v:27,rest:27},
 glass:{label:"砂時計をひっくり返す",hit:[66,130],a:1,t:0,wait:0,flip:-1,settle:1},
 snow:{label:"スノードームを振る",hit:[78,102],hot:0,t:0},
 dollB:{label:"釣り合い人形を揺らす",hit:[116,132],A:7,to:7,ph:0},
 cradle:{label:"振り子の玉を鳴らす",hit:[112,112],A:20,to:20,ph:0},
 clock:{label:"時計を見る",hit:[80,114],spin:0},
 metro:{label:"メトロノームの速さを変える",hit:[76,122],ph:0,i:0,bpm:60},
 ferris:{label:"観覧車を速く回す",hit:[104,128],a:0,v:13,rest:13},
 cat:{label:"招き猫に手招きしてもらう",hit:[74,114],ph:0,v:2.6,rest:2.6},
 bowl:{label:"金魚にえさをあげる",hit:[88,86],ph:0,v:.75,rest:.75},
 fan:{label:"扇風機の強さを変える",hit:[92,146],a:0,i:0,v:330,rest:330},
 gears:{label:"歯車を逆に回す",hit:[92,128],a:0,v:20,rest:20},
 radio:{label:"ラジオメーターを回す",hit:[58,98],n:60,cols:10,s:0,v:22,rest:22},
 drink:{label:"水飲み鳥をつつく",hit:[92,118],t:0},
 bulb:{label:"電球をバチバチさせる",hit:[70,120],hot:0,next:5,seq:[],sp:[]},
 model:{label:"模型の窓の明かりをつける・消す",hit:[138,98],on:false}};
const SHEET={},sheets={};
for(const n in SHEET){const i=new Image();i.onload=()=>drawToy(n);i.src=`toy-${SHEET[n]}.webp`;sheets[n]=i}
const Q=.9866;// 小物の奥行きによる縮み
function toysInto(c){return;
 const has=n=>D.props[n],box=(cls,cx,by,w,h,tag="img")=>{const e=el(tag,"","toy "+cls);e.style.cssText=`left:${U(cx-w/2)};top:${U(by-h+6)};width:${U(w)};height:${U(h)}`;c.append(e);return e};
 for(const n in SHEET){const q=REG[SHEET[n]],p=D.props[n];if(!q||!p)continue;const[w,h]=q,e=box("t-"+n,p[0],p[1],w,h,"canvas");e.width=Math.round(w*2.2);e.height=Math.round(h*2.2)}
 {const p=D.props.gyro,q=REG.gyro,e=box("t-gyro",p[0],p[1],q[0],q[1],"canvas");e.width=264;e.height=328}
 {const p=D.props.glass,e=el("canvas","","toy t-glass");e.style.cssText=`left:${U(p[0]-76)};top:${U(p[1]-61*Q-76)};width:${U(152)};height:${U(152)}`;e.width=e.height=395;c.append(e)}
 {const p=D.props.cradle,e=el("canvas","","toy t-cradle");e.style.cssText=`left:${U(p[0]-80)};top:${U(p[1]-122)};width:${U(160)};height:${U(122)}`;e.width=480;e.height=366;c.append(e)}
 if(has("snow")){const p=D.props.snow,e=el("canvas","","toy t-snow");e.style.cssText=`left:${U(p[0]-38)};top:${U(p[1]-58*Q-38)};width:${U(76)};height:${U(76)}`;e.width=e.height=228;c.append(e)}
 // 1枚絵を支点で揺らすもの
 const arm=(cls,file,reg,at,dx,pv)=>{if(!has(at)||!REG[reg])return;const[w,h]=REG[reg],[x,y]=D.props[at],e=box(cls,x+dx,y,w,h);e.alt="";e.src=`toy-${file}.webp`;e.style.transformOrigin=`50% ${U(h-6-pv*Q)}`};
 arm("t-doll","doll","dollB","dollB",0,66.5);arm("t-arm","arm","arm","metro",0,20);arm("t-bird","bird","bird","bird",0,62);
 {const[x,y]=D.props.clock,k_=el("div","","toy face");k_.style.cssText=`left:${U(x-25)};top:${U(y-47.4-25)};width:${U(50)};height:${U(50)}`;k_.append(el("i","","hh"),el("i","","mm"),el("i","","ss"));c.append(k_)}
 {const p=D.props.globe,q=REG.globe,e=box("t-globe",p[0],p[1],q[0],q[1],"canvas");e.width=GW;e.height=GH}
 // 中心で回す絵
 const ctr=(cls,n,file=n)=>{if(!D.cs?.[n]||!CS[n])return;const[w,h]=CS[n],[x,y]=D.cs[n],e=el("img","","toy "+cls);e.alt="";e.src=`toy-${file}.webp`;e.style.cssText=`left:${U(x-w/2)};top:${U(y-h/2)};width:${U(w)};height:${U(h)}`;c.append(e);return e};
 ctr("t-wheel","wheel");if(D.cs?.wheel)for(let i=0;i<8;i++){const e=ctr("t-gond","gond");e.dataset.i=i;e.dataset.hue=[0,205,45,120][i%4];e.style.setProperty("--hue",[0,205,45,120][i%4]+"deg")}
 {const e=ctr("t-paw","paw");if(e)e.style.transformOrigin=`50% ${U(46)}`}
 for(let i=0;i<2;i++){const e=ctr("t-fish","fish");if(e){e.dataset.i=i;e.style.setProperty("--hue",i?"22deg":"0deg")}}
 ctr("t-blade","blade");ctr("t-cage","cage");for(const n of["gearA","gearB","gearC"])ctr("t-"+n,n);
 if(has("bulb")){const[x,y]=D.props.bulb;
  const f=el("div","","toy own t-bulb");f.style.cssText=`left:${U(x-34)};top:${U(y-122)};width:${U(68)};height:${U(96)};background-size:${U(D.W)} ${U(D.H)};background-position:${U(34-x)} ${U(122-y)}`;
  const g=el("div","","toy own t-glow");g.style.cssText=`left:${U(x-85)};top:${U(y-77-85)};width:${U(170)};height:${U(170)}`;const s=box("own t-spark",x,y+14,150,170,"canvas");s.width=300;s.height=340;c.insertBefore(f,s);c.insertBefore(g,s)}
 if(has("model")){const[x,y]=D.props.model;for(const[a,b,z0,z1]of[[-44,-4,12,38],[-24,44,52,74]]){const e=el("div","","toy own t-win"+(TOYS.model.on?" on":""));e.style.cssText=`left:${U(x+a*Q)};top:${U(y-z1*Q-1.5)};width:${U((b-a)*Q)};height:${U((z1-z0)*Q)};-webkit-mask-image:repeating-linear-gradient(90deg,#000 0 ${U(7.4)},#0004 ${U(7.6)} ${U(8.2)});mask-image:repeating-linear-gradient(90deg,#000 0 ${U(7.4)},#0004 ${U(7.6)} ${U(8.2)})`;c.append(e)}}
 requestAnimationFrame(()=>{for(const n in SHEET)drawToy(n);globeDraw();turners();gyDraw();glassDraw();cradleDraw();snowDraw(0)});tick();
}
function drawToy(n){
 const q=TOYS[n],im=sheets[n];if(!im?.naturalWidth||!D)return;const fw=im.naturalWidth/q.cols,fh=im.naturalHeight/(q.n/q.cols),a=Math.floor(q.s),f=q.s-a;
 strip.querySelectorAll(".t-"+n).forEach(c=>{const g=c.getContext("2d"),put=k_=>{k_=mod(k_,q.n);g.drawImage(im,(k_%q.cols)*fw,Math.floor(k_/q.cols)*fh,fw,fh,0,0,c.width,c.height)};
  g.globalAlpha=1;g.clearRect(0,0,c.width,c.height);put(a);if(false){g.globalAlpha=f;put(a+1)}});
}
const setT=(sel_,v)=>strip.querySelectorAll(sel_).forEach(e=>e.style.transform=v),rot=(sel_,d)=>setT(sel_,`rotate(${d.toFixed(2)}deg)`),smooth=p=>p*p*(3-2*p);
// 画面に見えている小物だけを動かす（電池の節約）
const seen=n=>{const p=D.props[n];if(!p)return false;const x=mod(p[0]*k-mod(panX,D.W*k)+80*k,D.W*k)-80*k;return x<wall.clientWidth+80*k};
function drawSpark(dt){
 const b=TOYS.bulb,near=b.hot>0;
 if(near&&Math.random()<dt*26)for(let i=0;i<3+Math.random()*7;i++){const a=-Math.PI*Math.random(),v=60+Math.random()*190;b.sp.push({x:150+(Math.random()-.5)*26,y:190+(Math.random()-.5)*50,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:.25+Math.random()*.5})}
 b.sp=b.sp.filter(p=>(p.l-=dt)>0);
 strip.querySelectorAll(".t-spark").forEach(c=>{const g=c.getContext("2d");g.clearRect(0,0,300,340);g.lineCap="round";g.globalCompositeOperation="lighter";
  for(const p of b.sp){g.strokeStyle=`rgba(255,${190+60*Math.min(1,p.l*2)|0},130,${Math.min(1,p.l*3)})`;g.lineWidth=2.6;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);g.stroke()}
  if(near&&Math.random()<.45)bolt(g,150+(Math.random()-.5)*20,226,150+(Math.random()-.5)*52,140+Math.random()*30,7,"#fff3d0","#ff9d3c",2)});
 for(const p of b.sp){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=420*dt}
}
// 電気の筋
function bolt(g,x0,y0,x1,y1,j,core,glow,w=1.6){
 const N=9,P=[[x0,y0]],dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy)||1;for(let i=1;i<N;i++){const t=i/N,o=(Math.random()-.5)*2*j*Math.sin(Math.PI*t)**.6;P.push([x0+dx*t-dy/L*o,y0+dy*t+dx/L*o])}P.push([x1,y1]);
 g.lineJoin="round";for(const[c,lw,a]of[[glow,w*5,.16],[glow,w*2.4,.4],[core,w,.95]]){g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=lw;g.beginPath();P.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke()}g.globalAlpha=1;
}
// ---- 地球儀：地図を球に貼って毎回計算する。コマ送りではないので、なめらかに回る
const GW=273,GH=321,GLOBE={},G0=323.5;
{const L=u=>new Promise((ok,ng)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ng;i.src=u});
 Promise.all([L("toy-gw.webp"),L("toy-gb.webp"),L("world.webp")]).then(([a,b,m])=>{
  const px=(i,w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(i,0,0,w,h);return g.getImageData(0,0,w,h)};
  const A=px(a,GW,GH).data,B=px(b,GW,GH).data,M=px(m,1024,512).data,s=GW/REG.globe[0],R=43*Q*s,cx=GW/2,cy=GH-6*s-79*Q*s,t=23*Math.PI/180,co=Math.cos(t),si=Math.sin(t),I=[],lon=[],row=[],fr=[];
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const u=(x+.5-cx)/R,v=-(y+.5-cy)/R,d=u*u+v*v;if(d>.985)continue;const n=-Math.sqrt(1-d),lx=u*co-v*si,lz=u*si+v*co,r=(.5-Math.asin(Math.max(-1,Math.min(1,lz)))/Math.PI)*511;I.push((y*GW+x)*4);lon.push(Math.atan2(n,lx)/(2*Math.PI)*1024+4096);row.push(Math.min(510,r|0)*4096);fr.push(r%1)}
  const out=new ImageData(GW,GH);out.data.set(A);
  Object.assign(GLOBE,{out,A,B,M,I:Int32Array.from(I),lon:Float32Array.from(lon),row:Int32Array.from(row),fr:Float32Array.from(fr)});globeDraw();
 }).catch(e=>console.warn(e))}
function globeDraw(){
 const{out,A,B,M,I,lon,row,fr}=GLOBE;if(!out)return;const o=out.data,off=-(TOYS.globe.s+G0)/360*1024;
 for(let i=0;i<I.length;i++){const p=I[i],u=lon[i]+off,a=u|0,f=u-a,x0=(a&1023)*4,x1=((a+1)&1023)*4,r=row[i],g=fr[i];
  for(let c=0;c<3;c++){const m=(M[r+x0+c]*(1-f)+M[r+x1+c]*f)*(1-g)+(M[r+4096+x0+c]*(1-f)+M[r+4096+x1+c]*f)*g;o[p+c]=B[p+c]+(A[p+c]-B[p+c])*m/255}}
 strip.querySelectorAll(".t-globe").forEach(c=>c.getContext("2d").putImageData(out,0,0));
}
// ---- ジャイロスコープ：立体をその場で計算して描く（コマ送りではない）
const GY={ok:null,a:.5,r:0,v:.22,rv:1.1};
function gyInit(){
 if(GY.ok!==null)return GY.ok;GY.ok=false;
 try{
  const c=GY.c=document.createElement("canvas"),W=c.width=264,H=c.height=328,g=GY.g=c.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!g)return false;
  const V=[],T=Math.PI*2;GY.parts={};
  const part=(n,f)=>{const s=V.length/6;f();GY.parts[n]=[s,V.length/6-s]};
  // 回転体（z が上）と輪
  const grid=(nu,nv,P,N)=>{for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const q=[[i,j],[i+1,j],[i,j+1],[i,j+1],[i+1,j],[i+1,j+1]];for(const[a,b]of q)V.push(...P(a/nu,b/nv),...N(a/nu,b/nv))}};
  const lathe=(pr,seg=48)=>{for(let k_=0;k_<pr.length-1;k_++){const[r0,z0]=pr[k_],[r1,z1]=pr[k_+1],l=Math.hypot(r1-r0,z1-z0)||1,nr=(z1-z0)/l,nz=-(r1-r0)/l;grid(seg,1,(u,v)=>{const r=r0+(r1-r0)*v,a=u*T;return[r*Math.cos(a),r*Math.sin(a),z0+(z1-z0)*v]},(u)=>{const a=u*T;return[nr*Math.cos(a),nr*Math.sin(a),nz]})}};
  const ring=(R,r)=>grid(84,14,(u,v)=>{const a=u*T,b=v*T,q=R+r*Math.cos(b);return[q*Math.cos(a),r*Math.sin(b),q*Math.sin(a)]},(u,v)=>{const a=u*T,b=v*T;return[Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)]});
  const ball=(r,x,y,z)=>grid(16,10,(u,v)=>{const a=u*T,b=v*Math.PI;return[x+r*Math.sin(b)*Math.cos(a),y+r*Math.sin(b)*Math.sin(a),z+r*Math.cos(b)]},(u,v)=>{const a=u*T,b=v*Math.PI;return[Math.sin(b)*Math.cos(a),Math.sin(b)*Math.sin(a),Math.cos(b)]});
  part("base",()=>lathe([[.27,0],[.28,.03],[.25,.06],[.09,.1],[.04,.16],[.03,.25],[.045,.27],[.03,.285],[0,.285]].map(([r,z])=>[r,z-.68])));
  part("outer",()=>{ring(.4,.02);ball(.032,0,0,.4);ball(.032,0,0,-.4);ball(.026,.365,0,0);ball(.026,-.365,0,0)});
  part("inner",()=>ring(.33,.017));
  part("axle",()=>lathe([[0,-.33],[.014,-.32],[.014,.32],[0,.33]],16));
  part("rotor",()=>lathe([[.03,-.03],[.05,-.05],[.06,-.018],[.17,-.018],[.18,-.055],[.235,-.055],[.245,-.03],[.245,.03],[.235,.055],[.18,.055],[.17,.018],[.06,.018],[.05,.05],[.03,.03]],64));
  part("hole",()=>{for(let i=0;i<6;i++){const a=i*T/6,x=.115*Math.cos(a),y=.115*Math.sin(a);for(const s of[1,-1])for(let j=0;j<18;j++){const p=j/18*T,q=(j+1)/18*T;V.push(x,y,s*.0195,0,0,s,x+.03*Math.cos(p),y+.03*Math.sin(p),s*.0195,0,0,s,x+.03*Math.cos(q),y+.03*Math.sin(q),s*.0195,0,0,s)}}});
  const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(x));return x},p=g.createProgram();
  g.attachShader(p,sh(g.VERTEX_SHADER,"attribute vec3 p;attribute vec3 n;uniform mat3 M;varying vec3 N;varying vec3 P;void main(){vec3 q=M*p;N=M*n;P=q;gl_Position=vec4(q.x*S0,q.z*S1+O1,q.y*.5,1.);}".replace("S0",(2/1.0137).toFixed(4)).replace("S1",(2/1.2589).toFixed(4)).replace("O1",".177")));
  // 金属の映り込み：上は明るい照明、手前は暖色、下は暗い木の棚
  g.attachShader(p,sh(g.FRAGMENT_SHADER,"precision mediump float;varying vec3 N;varying vec3 P;uniform vec3 K;uniform float D;void main(){vec3 n=normalize(N);if(n.y>0.)n=-n;vec3 r=reflect(vec3(0.,1.,0.),n);float up=smoothstep(-.25,.95,r.z),key=pow(max(0.,dot(r,normalize(vec3(-.35,-.72,.6)))),14.),k2=pow(max(0.,dot(r,normalize(vec3(.6,-.6,.35)))),22.),fl=smoothstep(.2,-.9,r.z);float bd=smoothstep(.02,.3,r.z)*smoothstep(.78,.42,r.z);float e=.045+.5*up*up*up+.42*bd+.2*smoothstep(-.55,-.98,r.y)+.1*max(0.,-n.y)*max(0.,n.z);vec3 c=K*(e+vec3(.09,.05,.03)*fl)+K*key*1.7+vec3(1.,.93,.8)*(k2*.35+pow(key,3.)*.55);c*=mix(1.,.72,smoothstep(.1,.42,P.y));c=mix(c,vec3(.055,.035,.022),D);c=c/(1.+.28*c);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.82)),1.);}"));
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error("link");g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(V),g.STATIC_DRAW);for(const[n,o]of[["p",0],["n",12]]){const l=g.getAttribLocation(p,n);g.enableVertexAttribArray(l);g.vertexAttribPointer(l,3,g.FLOAT,false,24,o)}
  for(const n of["M","K","D"])GY[n]=g.getUniformLocation(p,n);g.enable(g.DEPTH_TEST);g.viewport(0,0,W,H);
  c.addEventListener("webglcontextlost",()=>{GY.ok=false});GY.ok=true;
 }catch(e){console.warn(e)}
 return GY.ok;
}
function gyDraw(){
 if(!gyInit())return;const g=GY.g,cs=strip.querySelectorAll(".t-gyro");if(!cs.length)return;
 const mul=(a,b)=>{const o=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++)o.push(a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]);return o},Rz=t=>{const c=Math.cos(t),s=Math.sin(t);return[c,-s,0,s,c,0,0,0,1]},Rx=t=>{const c=Math.cos(t),s=Math.sin(t);return[1,0,0,0,c,-s,0,s,c]},I=[1,0,0,0,1,0,0,0,1];
 // ほんの少し見下ろす
 const cam=Rx(.05),t=GY.a*2*Math.PI,A=mul(cam,Rz(t+.5)),B=mul(A,Rx(t*.97+.62)),C=mul(B,Rz(GY.r*2*Math.PI));
 g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
 const d=(n,m,k_,dk=0)=>{g.uniformMatrix3fv(GY.M,false,[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]]);g.uniform3f(GY.K,...k_);g.uniform1f(GY.D,dk);g.drawArrays(g.TRIANGLES,...GY.parts[n])},br=[1.,.55,.15];
 d("base",cam,br);d("outer",A,br);d("inner",B,[.95,.34,.15]);d("axle",C,[.75,.77,.8]);d("rotor",C,br);
 // 速く回るほど穴がぼけて見える
 d("hole",C,br,Math.max(.12,.92-Math.max(0,GY.rv-1)*.34));
 cs.forEach(c=>{const x=c.getContext("2d");x.clearRect(0,0,c.width,c.height);x.drawImage(GY.c,0,0,c.width,c.height)});
}
// ---- 砂時計・振り子・スノードーム。絵の差し替えではなく、その場で計算して描く
const imgOf=u=>{const i=new Image();i.src=u;return i},GEM=null,SBALL=null;
const HG=(()=>{// ガラスの形（中心が0、上がプラス）と、砂の量→水面の高さ
 const R=z=>{const u=(z+.52)/1.04;return(u>.025&&u<.975?Math.max(.02,.175*Math.abs(Math.sin(2*Math.PI*u))**.62):.06)*.93},pts=[[],[]];
 for(let i=0;i<64;i++)for(let j=-13;j<=13;j++){const z=(i+.5)/64*.52,r=R(z),x=j/13*r;pts[0].push([x,z,(Math.abs(x)+.006)*r]);pts[1].push([x,-z,(Math.abs(x)+.006)*r])}
 // 傾き t のとき、量 v の砂の表面の高さ
 const level=(b,v,t)=>{const s=Math.sin(t),c=Math.cos(t),H=pts[b].map(p=>[-p[0]*s+p[1]*c,p[2]]).sort((a,b)=>a[0]-b[0]);let sum=0;for(const h of H)sum+=h[1];let k_=0;const w=sum*.62*v;for(const h of H){k_+=h[1];if(k_>=w)return h[0]}return H.at(-1)[0]};
 return{R,level}})();
function glassDraw(){
 const q=TOYS.glass,p=D.props.glass;if(!p||!GEM.naturalWidth)return;const U_=2.6,S_=100*Q*U_,t=q.flip>=0?Math.PI*ease2(q.flip):0,up=q.a,hy=(136-6-61*Q)*U_,oy=76*U_,g0=t===0;
 // 上下それぞれの表面。まっすぐ立っている時だけ、上はすり鉢、下は山になる
 const flat=Math.max(0,Math.abs(Math.cos(t))*8-7)*(q.flip>=0?0:Math.min(1,q.settle)),draw=(g,b,v)=>{
  if(v<.002)return;const L=HG.level(b,v,t),s=Math.sin(t),c=Math.cos(t);g.save();g.beginPath();for(let i=0;i<=30;i++){const z=(b?-1:1)*i/30*.515,r=HG.R(z);i?g.lineTo(r*S_,-z*S_):g.moveTo(r*S_,-z*S_)}for(let i=30;i>=0;i--){const z=(b?-1:1)*i/30*.515,r=HG.R(z);g.lineTo(-r*S_,-z*S_)}g.closePath();g.clip();
  // 重力の向きに合わせて、表面より下をぬる
  g.rotate(-t);const h=flat*(b?.03+.012*v:-.022*Math.min(1,v*4)),w=.2;g.beginPath();g.moveTo(-w*3*S_,S_);g.lineTo(-w*3*S_,-(L-h*.5)*S_);g.lineTo(-w*.8*S_,-(L-h*.5)*S_);g.quadraticCurveTo(-w*.25*S_,-(L+h*.72)*S_,0,-(L+h)*S_);g.quadraticCurveTo(w*.25*S_,-(L+h*.72)*S_,w*.8*S_,-(L-h*.5)*S_);g.lineTo(w*3*S_,-(L-h*.5)*S_);g.lineTo(w*3*S_,S_);g.closePath();
  const f=g.createLinearGradient(-.17*S_,0,.17*S_,0);f.addColorStop(0,"#7d5f36");f.addColorStop(.3,"#d3ae72");f.addColorStop(.55,"#e6c78f");f.addColorStop(1,"#80602f");g.fillStyle=f;g.fill();
  g.globalAlpha=.5;g.strokeStyle="#f4dcae";g.lineWidth=1.6;g.stroke();g.globalAlpha=1;g.restore();return L};
 strip.querySelectorAll(".t-glass").forEach(e=>{const g=e.getContext("2d"),W=e.width,H=e.height;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  g.translate(W/2,oy);g.save();g.rotate(t);draw(g,0,up);const L=draw(g,1,1-up);g.restore();
  // 落ちる砂の筋
  if(g0&&up>.004&&q.settle>.4){const y1=L===undefined?.5:-(L+.035)*1;g.strokeStyle="#e2c288";g.lineWidth=2.3;g.beginPath();g.moveTo(0,-.02*S_);g.lineTo(0,y1*S_);g.stroke();g.fillStyle="#f0d6a2";for(let i=0;i<9;i++){const f=(q.t*2.2+i/9)%1,y=f*f*y1;g.fillRect((Math.sin(i*7+q.t*9)*1.6)-1,y*S_,2,3)}for(let i=0;i<5;i++){const f=(q.t*3+i/5)%1;g.fillRect((i-2)*f*5-1,(y1-.025*Math.sin(f*3.14))*S_,2,2)}}
  // ガラスと木の枠：半回転の間に、上下が入れ替わった絵へなじませる
  const m=q.flip>=0?ease2(q.flip):0,put=(a,r)=>{if(a<.01)return;g.save();g.globalAlpha=a;g.rotate(r);g.drawImage(GEM,-37*U_,-hy,74*U_,136*U_);g.restore()};put(m>.5?1:1,m<.5?t:t-Math.PI);if(m>.3&&m<.7)put(m<.5?(m-.3)*2.5:(.7-m)*2.5,m<.5?t-Math.PI:t);
 });
}
// 奥行き y にある点（単位は棚の寸法/100）を画面の位置へ
const proj=(X,y,Z)=>{const z=4400/(44+y);return[D.W/2+X*z,D.H/2-Z*z]};
function cradleDraw(){
 const q=TOYS.cradle,p=D.props.cradle;if(!p||!SBALL.naturalWidth)return;const z6=4400/44.6,X0=(p[0]-D.W/2)/z6,Z0=(D.H/2-p[1])/z6,U_=3,c=Math.cos(q.ph),A=q.A*Math.PI/180,l=.69;
 const th=[A*Math.max(0,c),0,0,0,-A*Math.max(0,-c)],k_=.012*q.A/17;for(let i=1;i<4;i++)th[i]=k_*Math.sin(q.ph)*(1-Math.abs(c));
 strip.querySelectorAll(".t-cradle").forEach(e=>{const g=e.getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,e.width,e.height);g.scale(U_,U_);g.translate(-(p[0]-80),-(p[1]-122));g.lineCap="round";
  const B=th.map((t,i)=>{const px=X0+(i-2)*.156,x=px-l*Math.sin(t),z=Z0+1.02-l*Math.cos(t);return{px,x,z,t}});
  for(const[y,al]of[[.82,.42],[.38,.8]])for(const b of B){const a=proj(b.px,y,Z0+1.02),d=proj(b.x+.07*Math.sin(b.t),.6,b.z+.07);g.strokeStyle=`rgba(226,226,226,${al})`;g.lineWidth=.55;g.beginPath();g.moveTo(...a);g.lineTo(...d);g.stroke()}
  for(const b of B){const o=proj(b.x,.6,b.z);g.drawImage(SBALL,o[0]-10,o[1]-10,20,20)}});
}
const FL=Array.from({length:150},()=>({x:0,y:0,vx:0,vy:0,r:0,p:0,z:0}));let flOk=false;
function snowDraw(dt){
 const q=TOYS.snow,p=D.props.snow;if(!p)return;const R=35.4*Q,gy=20;// 中心が原点。地面は下に gy
 const born=(f,top)=>{const a=Math.random()*6.283,r=R*Math.sqrt(Math.random())*.96;f.x=Math.cos(a)*r;f.y=top?-Math.sqrt(Math.max(0,R*R-f.x*f.x))*.97:Math.sin(a)*r;f.vx=f.vy=0;f.r=.35+Math.random()*.75;f.p=Math.random()*6.283;f.z=Math.random()};
 if(!flOk){FL.forEach(f=>born(f));flOk=true}
 q.hot=Math.max(0,q.hot-dt);q.t+=dt;const h=Math.min(1,q.hot/2.5);
 for(const f of FL){const tx=Math.sin(q.t*.7+f.p)*3+(-f.y*2.6+Math.sin(q.t*3+f.p*3)*26)*h,ty=(5+f.r*6)*(1-h*.8)+(f.x*2.6+Math.cos(q.t*2.6+f.p*5)*30-8)*h,m=Math.min(1,dt*(1.6+3*h));f.vx+=(tx-f.vx)*m;f.vy+=(ty-f.vy)*m;f.x+=f.vx*dt;f.y+=f.vy*dt;
  const d=Math.hypot(f.x,f.y);if(d>R*.97){if(h>.05||f.y<0){f.x*=R*.965/d;f.y*=R*.965/d;f.vx*=.4;f.vy*=.4}else born(f,true)}if(f.y>gy+f.z*7&&h<.05)born(f,true)}
 strip.querySelectorAll(".t-snow").forEach(e=>{const g=e.getContext("2d"),k_=e.width/76;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,e.width,e.height);g.setTransform(k_,0,0,k_,e.width/2,e.height/2);g.fillStyle="#fff";for(const f of FL){g.globalAlpha=.45+.5*f.z;g.beginPath();g.arc(f.x,f.y,f.r*(.7+.5*f.z),0,7);g.fill()}
  // ガラスのつや
  g.globalAlpha=1;const s=g.createRadialGradient(-14,-18,1,-14,-18,15);s.addColorStop(0,"rgba(255,255,255,.34)");s.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=s;g.beginPath();g.ellipse(-15,-19,12,6,-.75,0,7);g.fill()});
}
// ---- 季節の額縁（10秒ごと。今の季節から順に流れる）
const SEASON=["春","夏","秋","冬"],nowSeason=()=>[4,4,1,1,1,2,2,2,3,3,3,4][new Date().getMonth()];
let scI=0,scT=0;
function sceneList(){const o=[],s0=nowSeason();for(let i=0;i<4;i++){const s=(s0-1+i)%4+1,u=padAll.filter(p=>p.season===s&&!p.deleted);if(u.length)u.forEach(p=>o.push({k:p.id,u:blob(p.asset)}));else for(const c of"ab")o.push({k:"s"+s+c,u:`scene-${s}${c}.webp`})}return o}
function sceneSlide(q){const d=el("div","","sl"),i=el("img","","cv");i.src=q.u;i.alt="";d.dataset.k=q.k;d.append(i);if(!RM.matches)i.animate([{transform:"scale(1.01)"},{transform:"scale(1.09) translate(-1.2%,.8%)"}],{duration:13000,fill:"both",easing:"linear"});return d}
function sceneStart(){return;
 clearInterval(scT);const L=sceneList(),S=[...strip.querySelectorAll(".scr2")];if(!S.length)return;scI%=L.length;
 S.forEach(s=>{if(s.childElementCount!==1||s.firstChild.dataset.k!==L[scI].k)s.replaceChildren(sceneSlide(L[scI]))});if(lit)scT=setInterval(sceneNext,10000);
}
function sceneNext(){
 if(document.hidden||!$("reader").hidden||busy)return;const L=sceneList();scI=(scI+1)%L.length;
 strip.querySelectorAll(".scr2").forEach(s=>{const old=s.lastElementChild,n=sceneSlide(L[scI]);s.append(n);const go=()=>{const o={duration:RM.matches?1:1800,easing:"cubic-bezier(.45,0,.2,1)",fill:"both"};old?.animate([{transform:"none"},{transform:"translateX(-100%)"}],o);n.animate([{transform:"translateX(100%)"},{transform:"none"}],o).onfinish=()=>old?.remove()};n.style.transform="translateX(100%)";n.firstChild.decode().then(go,go)});
}
function showScene(){page("sceneView");setTitle("季節の額縁");drawScene()}
function drawScene(){
 const T=$("sList");T.replaceChildren(...SEASON.flatMap((n,i)=>{const u=padAll.filter(p=>p.season===i+1&&!p.deleted),d=el("div","","thumbs");
  if(u.length)u.forEach(p=>{const t=el("div","","thumb"),im=el("img"),b=el("button","外す");im.src=blob(p.asset);im.alt=n+"の写真";b.type="button";b.onclick=async()=>{const{id,...q}=p;try{await db.doc("pad/"+id).set({...q,deleted:Date.now()})}catch{$("sMsg").textContent="変更できませんでした"}};t.append(im,b);d.append(t)});
  else for(const c of"ab"){const t=el("div","","thumb"),im=el("img");im.src=`scene-${i+1}${c}.webp`;im.alt=n+"の絵";t.append(im);d.append(t)}
  return[el("h2",n+(u.length?`（写真${u.length}枚）`:"（最初から入っている絵）")),d]}));
 const X=padAll.filter(p=>p.season&&p.deleted);if(X.length){const d=el("div","","thumbs");X.forEach(p=>{const t=el("div","","thumb"),im=el("img"),b=el("button","額縁に戻す");im.src=blob(p.asset);im.alt="外した写真";b.type="button";b.onclick=async()=>{const{id,...q}=p;try{await db.doc("pad/"+id).set({...q,deleted:0})}catch{$("sMsg").textContent="変更できませんでした"}};t.append(im,b);d.append(t)});T.append(el("h2","外した写真"),d)}
}
({}).onchange=async e=>{
 const m=t=>$("sMsg").textContent=t;if(!db||!assets){m("この画面では保存できません。Claudeにログインして開いてください");return}
 const fs=[...e.target.files],season=+$("sSeason").value;let n=0;
 try{for(const f of fs){m(`追加中… ${n+1}/${fs.length}`);const asset=await upload(f);await db.doc("pad/"+(Date.now()+n)).set({asset,season,created:Date.now()+n});n++}m(`${SEASON[season-1]}に${n}枚を追加しました`)}catch{m(`${n}枚まで追加しました。残りは追加できませんでした`)}
 e.target.value="";
};
// 観覧車・招き猫・金魚・扇風機・歯車
function turners(){
 const T=TOYS,each=(c,f)=>strip.querySelectorAll(c).forEach(f);
 {const a=T.ferris.a||0;rot(".t-wheel",-a);each(".t-gond",e=>{const q=(a+45*e.dataset.i)*Math.PI/180,r=43*Q;e.style.transform=`translate(calc(${(r*Math.cos(q)).toFixed(3)}*var(--u)),calc(${(-r*Math.sin(q)).toFixed(3)}*var(--u))) rotate(${(3*Math.sin(q*2)).toFixed(2)}deg)`})}
 rot(".t-paw",-4+11*Math.sin(T.cat.ph));
 each(".t-fish",e=>{const i=+e.dataset.i,p=T.bowl.ph*(i?.8:1)+i*2.4,x=(i?17:20)*Math.sin(p),y=(i?9:-6)+4*Math.sin(p*1.6+i),d=Math.max(-1,Math.min(1,Math.cos(p)*3.2)),s=i?.72:.95;e.style.transform=`translate(calc(${x.toFixed(3)}*var(--u)),calc(${y.toFixed(3)}*var(--u))) scale(${((Math.abs(d)<.12?.12*(d<0?-1:1):d)*s).toFixed(3)},${s})`});
 rot(".t-blade",mod(T.fan.a||0,360));
 const a=T.gears.a||0,b=62+180-180/16+(62-a)*24/16,c=150+180-180/12+(150-b)*16/12;rot(".t-gearA",-a);rot(".t-gearB",-b);rot(".t-gearC",-c);
}
// 電球の明滅。seq:[残り秒,明るさ] の並び
function bulbStep(dt){
 const b=TOYS.bulb;if(!lit){b.hot=0;b.seq=[];b.sp=[]}b.hot=Math.max(0,b.hot-dt);b.next-=dt;
 if(b.next<0&&lit){b.next=5+Math.random()*7;b.seq=[[.05,.25],[.07,1],[.05,.45],[.1,1]]}
 let v=lit?1:0;if(b.seq.length){v=b.seq[0][1];if((b.seq[0][0]-=dt)<=0)b.seq.shift()}
 else if(b.hot>0){b.seq=Math.random()<.5?[[.05+Math.random()*.1,lit?.1+Math.random()*.3:.9],[.12+Math.random()*.14,lit?1.25:.15]]:[[.18,lit?1:.1]]}
 const off=lit?Math.max(0,1-v):Math.min(1,v),url=`url(${file(!lit)})`;if(b.url!==url||b.kind!==kind){b.url=url;b.kind=kind;strip.querySelectorAll(".t-bulb").forEach(e=>e.style.backgroundImage=url)}
 strip.querySelectorAll(".t-bulb").forEach(e=>e.style.opacity=off.toFixed(2));strip.querySelectorAll(".t-glow").forEach(e=>e.style.opacity=(b.hot>0&&lit?Math.max(0,v*.75):0).toFixed(2));drawSpark(dt);
}
const BPM=[60,92,120,168];
let lifeT=0,lifeOdd=0;
function life(t){
 requestAnimationFrame(life);const dt=Math.min(.06,(t-lifeT)/1000);
 if(document.hidden||RM.matches||!D||busy||!$("reader").hidden){lifeT=t;return}
 lifeT=t;
 const T=TOYS,ease_=(q,tau)=>{q.v+=(q.rest*(q===T.radio&&!lit?.25:1)-q.v)*Math.min(1,dt/tau)};
 if(seen("globe")){const q=T.globe;ease_(q,1.6);q.s=mod(q.s+q.v*dt,360);globeDraw()}
 if(seen("gyro")){GY.v+=(.22-GY.v)*Math.min(1,dt/2.4);GY.rv+=(1.1-GY.rv)*Math.min(1,dt/3.4);GY.a=(GY.a+GY.v*dt)%100;GY.r=(GY.r+GY.rv*dt)%1;gyDraw()}
 for(const[n,tau]of[["radio",2.2]])if(seen(n)){const q=T[n];ease_(q,tau);q.s=mod(q.s+q.v*dt,q.n);drawToy(n)}
 if(seen("glass")){const q=T.glass;q.t+=dt;
  if(q.flip>=0){q.flip+=dt/1.5;if(q.flip>=1){q.flip=-1;q.a=1-q.a;q.settle=0;q.wait=1.6}}
  else{q.settle=Math.min(1,q.settle+dt*1.8);if(q.a>0){if(q.settle>.4)q.a=Math.max(0,q.a-dt/32);q.wait=1.6}else if((q.wait-=dt)<0)q.flip=0}
  glassDraw()}
 if(seen("dollB")){const q=T.dollB;q.to+=(7-q.to)*dt/4;q.A+=(q.to-q.A)*Math.min(1,dt*3);q.ph+=dt*2.7;rot(".t-doll",q.A*Math.sin(q.ph))}
 if(seen("cradle")){const q=T.cradle;q.to+=(20-q.to)*dt/6;q.A+=(q.to-q.A)*Math.min(1,dt*2.2);q.ph+=dt*3.77;cradleDraw()}
 if(seen("snow"))snowDraw(dt);
 if(seen("metro")){const q=T.metro;q.ph+=dt*Math.PI*q.bpm/60;rot(".t-arm",19*Math.sin(q.ph))}
 if(seen("drink")){const q=T.drink;q.t+=dt;let a;const S=6.5;
  if(q.t<S)a=(3+11*(q.t/S)**2)*Math.sin(q.t*4.2);else{const u=q.t-S,a0=14*Math.sin(S*4.2);if(u<.7)a=a0+(-79-a0)*smooth(u/.7);else if(u<1.9)a=-79+2.5*Math.sin((u-.7)*12)*Math.exp(-(u-.7)*3);else if(u<2.7)a=-79*(1-smooth((u-1.9)/.8));else{q.t=0;a=0}}rot(".t-bird",a)}
 let any=false;for(const[n,tau]of[["ferris",2.4],["cat",1.6],["bowl",1.8],["fan",.7],["gears",1.4]])if(seen(n)){any=true;const q=T[n];ease_(q,tau);q.a=(q.a||0)+q.v*dt;if("ph"in q)q.ph+=q.v*dt}
 if(any)turners();
 if(seen("bulb"))bulbStep(dt);
 if(T.clock.spin>0){T.clock.spin=Math.max(0,T.clock.spin-dt/1.5);tick()}
}
requestAnimationFrame(life);
function playToy(n,at){
 const q=TOYS[n];
 if(n==="clock"){q.spin=RM.matches?0:1;const d=new Date();toast(d.toLocaleString("ja-JP",{month:"long",day:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit"}));return}
 if(n==="model"){if(!lit){toast("ライトをつけると、窓の明かりもつけられます");return}q.on=!q.on;strip.querySelectorAll(".t-win").forEach(e=>e.classList.toggle("on",q.on));return}
 if(n==="metro"){q.i=(q.i+1)%BPM.length;q.bpm=BPM[q.i];toast(`メトロノーム：1分に${q.bpm}回`);return}
 if(RM.matches)return;
 if(n==="globe")q.v=420;if(n==="gyro"){GY.v=.85;GY.rv=3.6}if(n==="radio")q.v=260;if(n==="ferris")q.v=110;if(n==="cat")q.v=11;if(n==="bowl")q.v=4.5;
 if(n==="gears"){q.rest*=-1;q.v=q.rest*6}
 if(n==="fan"){q.i=(q.i+1)%3;q.rest=[330,700,1200][q.i];toast("扇風機："+["弱","中","強"][q.i])}
 if(n==="glass"&&q.flip<0)q.flip=0;
 if(n==="dollB")q.to=30;if(n==="cradle")q.to=40;if(n==="snow")q.hot=6;
 if(n==="drink"&&q.t<6.5)q.t=6.5;
 if(n==="bulb"){if(!lit){toast("ライトをつけると光ります");return}q.hot=1.6;q.seq=[]}
}
function tick(){const p=smooth(TOYS.clock.spin)*360,d=new Date(),s=d.getSeconds(),m=d.getMinutes()+s/60,h=d.getHours()%12+m/60;strip.querySelectorAll(".face").forEach(f=>{f.children[0].style.transform=`rotate(${h*30-p}deg)`;f.children[1].style.transform=`rotate(${m*6-p*3}deg)`;f.children[2].style.transform=`rotate(${s*6}deg)`})}
setInterval(()=>{if(!document.hidden&&$("reader").hidden)tick()},1000);
function titles(){
 if(!D)return;place();
 strip.querySelectorAll(".titles").forEach(t=>t.replaceChildren(...D.books.map(b=>{const s=titleEl(b);if(!s)return null;const f=frame(b,"fr");f.append(s);return f}).filter(Boolean)));
 strip.querySelectorAll(".hit[data-k]").forEach(e=>{const b=D.books.find(x=>x.k===e.dataset.k);e.setAttribute("aria-label",nameOf(b)+(placed.has(b.k)?"":"（未設定）"))});
}
// 書いた本を棚に割り当てる。PCとスマホで並びが違うので、同じ場所がない本は中央に近い空きへ置く
function place(){
 placed=new Map();const keys=new Set(D.books.map(b=>b.k)),rest=[];
 for(const n of[...notes].sort((a,b)=>a.created-b.created))keys.has(n.slot)&&!placed.has(n.slot)?placed.set(n.slot,n):rest.push(n);
 const mid=(D.bays[2]+D.bays[3])/2,dist=b=>Math.min(Math.abs(b.x-mid),D.W-Math.abs(b.x-mid));
 const free=[...D.books.filter(b=>/^(ex|s)\d/.test(b.k)&&b.w>=17),...D.books.filter(b=>/^nex/.test(b.k)&&b.w>=17)].filter(b=>!b.a);
 free.sort((a,b)=>(a.k[0]==="n")-(b.k[0]==="n")||dist(a)-dist(b));
 for(const n of rest){const b=free.find(x=>!placed.has(x.k));if(b)placed.set(b.k,n)}
}

// ---- ライト
function lightUI(){wall.classList.toggle("lit",lit)}
function toggleLight(){lit=!lit;try{localStorage.setItem("shelf-light",lit?"on":"off")}catch{}lightUI();padStart();sceneStart();if(lit&&!RM.matches)strip.querySelectorAll(".copy>img.on").forEach(i=>i.animate([0,.5,.12,.85,.6,1].map(opacity=>({opacity})),{duration:620,easing:"linear"}))}

// ---- はしご：右→その隣→さらに隣→元の位置
function slideLadder(){
 ladPos=(ladPos+1)%D.lad.stops.length;
 strip.querySelectorAll(".lad").forEach(l=>l.style.transform=`translate3d(${U(D.lad.stops[ladPos])},0,0)`);
}
const ladHit=(x,y)=>{
 const L=D.lad;for(const o of[-D.W,0,D.W]){const lx=x-o-L.x-L.stops[ladPos],ly=y-L.y;
  if(lx<L.in[0]-8||lx>L.in[1]+8||ly<0)continue;
  if(lx<L.in[0]+13||lx>L.in[1]-13||L.rungs.some(r=>Math.abs(r-ly)<8))return true}
 return false};

// ---- 触った場所を調べる
function hitTest(cx,cy){
 const r=wall.getBoundingClientRect(),px=mod(panX,D.W*k)+cx-r.left,copy=Math.floor(px/(D.W*k)),x=px/k-copy*D.W,y=(cy-r.top-topY())/k;
 
 const[a,b,c,d]=D.lamp;if(x>a-6&&x<c+6&&y>b-6&&y<d+4)return{t:"lamp"};
 const P=D.pad;if(x>P[0][0]-6&&x<P[1][0]+6&&y>P[0][1]-6&&y<P[2][1]+6)return{t:"pad"};
 const Z=D.pan2;if(x>Z[3][0]-12&&x<Z[1][0]+12&&y>Z[0][1]-12&&y<Z[2][1]+12)return{t:"scene"};
 if(0)for(const[n,q]of Object.entries(TOYS)){const[X,Y]=D.props[q.at||n];if(Math.abs(x-X-(q.dx||0))<q.hit[0]/2&&y>Y-q.hit[1]&&y<Y+6)return{t:"toy",n}}
 let best=null,bd=6;
 for(const q of D.books){const dx=x-q.x,dy=y-q.c,co=Math.cos(q.a),si=Math.sin(q.a),lx=Math.abs(dx*co+dy*si)-q.w/2,ly=Math.abs(-dx*si+dy*co)-q.h/2,m=Math.max(lx,ly);if(m<bd){bd=m;best=q}}
 return best?{t:"book",b:best,copy}:{t:""};
}
// ---- 横に動かす（指・マウス・ホイール・矢印キー）
let ptr=null,raf=0,hold=0;
function glide(to,ty=panY){const sy=panY;
 cancelAnimationFrame(raf);const L=D.W*k;let d=mod(to-panX+L/2,L)-L/2;const s=panX,t0=performance.now(),T=RM.matches?1:520;
 const f=t=>{const q=Math.min(1,(t-t0)/T);panX=s+d*(1-(1-q)**3);panY=sy+(ty-sy)*(1-(1-q)**3);move();if(q<1)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f);
}
wall.addEventListener("pointerdown",e=>{
 if(e.button||ptr||busy)return;cancelAnimationFrame(raf);
 ptr={id:e.pointerId,x:e.clientX,y:e.clientY,p:panX,py:panY,v:0,lx:e.clientX,lt:e.timeStamp,moved:false,h:hitTest(e.clientX,e.clientY)};
 if(ptr.h.t==="book"){const p=ptr;}
});
wall.addEventListener("pointermove",e=>{
 if(ptr?.id!==e.pointerId)return;if(ptr.car){carry(ptr,e);return}const dx=e.clientX-ptr.x;
 if(!ptr.moved&&Math.hypot(dx,e.clientY-ptr.y)>8){ptr.moved=true;ptr.up=Math.abs(e.clientY-ptr.y)>Math.abs(dx)*1.2;clearTimeout(hold);try{wall.setPointerCapture(e.pointerId)}catch{}}
 if(!ptr.moved)return;
 if(ptr.up){panY=ptr.py+e.clientY-ptr.y;move();return}
 panX=ptr.p-dx;move();const dt=e.timeStamp-ptr.lt;if(dt>8){ptr.v=.6*ptr.v+.4*(ptr.lx-e.clientX)/dt;ptr.lx=e.clientX;ptr.lt=e.timeStamp}
});
const endPtr=e=>{
 if(ptr?.id!==e.pointerId)return;clearTimeout(hold);const p=ptr;ptr=null;if(p.car){putDown(p,e.type==="pointerup");return}
 if(!p.moved){if(e.type==="pointerup")tap(p.h);return}
 if(p.up)return;let v=e.timeStamp-p.lt>90?0:p.v;if(RM.matches||Math.abs(v)<.05)return;let t0=performance.now();
 const f=t=>{const dt=Math.min(40,t-t0);t0=t;panX+=v*dt;v*=.996**dt;move();if(Math.abs(v)>.02)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f);
};
wall.addEventListener("pointerup",endPtr);wall.addEventListener("pointercancel",endPtr);
wall.addEventListener("contextmenu",e=>e.preventDefault());
wall.addEventListener("wheel",e=>{if(e.ctrlKey)return;e.preventDefault();cancelAnimationFrame(raf);panX+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode?18:1);move()},{passive:false});
addEventListener("keydown",e=>{if(!$("reader").hidden||e.target.closest("input,textarea,select"))return;if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();glide(panX+(e.key==="ArrowRight"?1:-1)*300*k)}if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();glide(panX,panY+(e.key==="ArrowUp"?1:-1)*120*k)}});

// ---- 押した時
function tap(h){if(h.t==="lad")slideLadder();else if(h.t==="lamp")toggleLight();else if(h.t==="toy")playToy(h.n);else if(h.t==="pad")lit?showPad():toast("ライトをつけると写真が流れます");else if(h.t==="scene")lit?showScene():toast("ライトをつけると風景が流れます");else if(h.t==="book")tapBook(h.b,h.copy)}
function tapBook(b,copy){
 if(busy)return;
 if(b.k==="e0"){openBook(b,copy,()=>{book=0;toc()});return}
 const n=placed.get(b.k);
 if(n){openBook(b,copy,()=>showNote(b,n));return}
 wobble(b,copy);toast(`${nameOf(b)?`「${nameOf(b)}」は`:"この本は"}まだ中身がありません`);
}
function longPress(h){
 const b=h.b;if(busy)return;navigator.vibrate?.(15);
 if(b.k==="e0"||placed.has(b.k))tapBook(b,h.copy);else openBook(b,h.copy,()=>showNote(b,null));
}
// 本全体（題名も）を持ち上げた絵
function whole(b){const f=piece(b,src(lit),"cl"),t=titleEl(b);if(t){const g=frame(b,"fr");g.append(t);g.style.left=U(b.x-b.w/2-f._o[0]);g.style.top=U(b.c-b.h/2-f._o[1]);f.append(g)}return f}
// 未設定の本：本全体が左右に揺れる
function wobble(b,copy){
 const c=copyOf(copy),back=hole(b),f=whole(b);c.append(back,f);
 const K=[];for(let i=0;i<=40;i++){const t=i/40,d=RM.matches?0:-3.4*Math.sin(t*Math.PI*4)*(1-t)**1.3;K.push({transform:`translateX(calc(${d.toFixed(3)}*var(--u)))`})}
 const an=f.animate(K,{duration:1700,easing:"linear"});
 an.onfinish=an.oncancel=()=>{f.remove();back.remove()};
}
// ---- 長押しで持ち上げて、置き場所を変える
const segOf=i=>rows().findIndex(r=>r.includes(i));
function lift(p){
 const b=p.h.b;navigator.vibrate?.(15);
 if(segOf(b.i)<0){ptr=null;longPress(p.h);return}
 const r=wall.getBoundingClientRect(),w=el("div","","carry"),f=whole(b),x0=p.h.copy*D.W*k-mod(panX,D.W*k),y0=topY();
 const o=f._o;f.style.left=f.style.top="0";w.append(f);wall.append(w);
 p.car=w;p.f=f;p.gx=p.x-r.left-(x0+o[0]*k);p.gy=p.y-r.top-(y0+o[1]*k);p.bx=(b.x-o[0])*k;p.by=(b.c-o[1])*k;p.back=hole(b);copyOf(p.h.copy).append(p.back);p.far=false;p.cx=p.x;p.cy=p.y;
 strip.querySelectorAll(".titles").forEach(t=>t.style.opacity=.35);
 seat(p);requestAnimationFrame(()=>f.style.transform="scale(1.07)");toast("動かして離すと移動、そのまま離すと"+(b.k==="e0"||placed.has(b.k)?"開きます":"書き始めます"));
 // 画面の端へ持っていくと棚が流れる
 const roll=()=>{if(ptr!==p)return;const W=wall.clientWidth,e=Math.min(70,W*.14),q=p.cx-r.left,v=q<e?-(1-q/e):q>W-e?1-(W-q)/e:0;const hh=wall.clientHeight,qy=p.cy-r.top,vy=qy<56?1-qy/56:qy>hh-56?-(1-(hh-qy)/56):0;if((v||vy)&&p.far){panX+=v*9;panY+=vy*6;move();aim(p)}requestAnimationFrame(roll)};requestAnimationFrame(roll);
}
const seat=p=>{const r=wall.getBoundingClientRect();p.car.style.transform=`translate3d(${p.cx-r.left-p.gx}px,${p.cy-r.top-p.gy}px,0)`};
function carry(p,e){p.cx=e.clientX;p.cy=e.clientY;if(Math.hypot(p.cx-p.x,p.cy-p.y)>9)p.far=true;seat(p);if(p.far)aim(p)}
// 置ける場所を探す：同じ段か空きがあれば差し込み、なければ下の本と入れ替え
function aim(p){
 const r=wall.getBoundingClientRect(),b=p.h.b,L=D.W*k,px=mod(panX,L)+p.cx-r.left-p.gx+p.bx,copy=px>=L?1:0,x=mod(px/k,D.W),y=(p.cy-r.top-p.gy+p.by-topY())/k,R=rows(),from=R.findIndex(q=>q.includes(b.i));
 let best=-1,bd=1e9;D.segs.forEach((g,i)=>{const dx=Math.max(0,g.l-x,x-g.r),dy=Math.abs(g.f-95-y),d=dx+dy;if(dx<26&&dy<115&&d<bd){bd=d;best=i}});
 p.mark?.remove();p.to=null;if(best<0)return;
 const g=D.segs[best],ids=R[best].filter(i=>i!==b.i),P=ids.map(byId),at=P.filter(q=>q.x<x).length,ins=[...ids.slice(0,at),b.i,...ids.slice(at)],m=el("div","","mark");
 if(fit(best,ins)){
  if(best===from&&ins.join()===R[best].join())return;
  p.to={[best]:ins};if(best!==from)p.to[from]=R[from].filter(i=>i!==b.i);
  const l=P[at-1],n=P[at],mx=l&&n?(l.x+l.w/2+n.x-n.w/2)/2:l?l.x+l.w/2+2:n?n.x-n.w/2-2:x;m.classList.add("bar");m.style.cssText=`left:${U(mx-1.5)};top:${U(g.f-184)};width:${U(3)};height:${U(184)}`;
 }else{
  const t=P.reduce((a,q)=>!a||Math.abs(q.x-x)<Math.abs(a.x-x)?q:a,null);if(!t)return;
  const A=R[best].map(i=>i===t.i?b.i:i),B=R[from].map(i=>i===b.i?t.i:i);if(!fit(best,A)||!fit(from,B))return;
  p.to={[best]:A,[from]:B};m.classList.add("sw");m.style.cssText=`left:${U(t.x-t.w/2-1)};top:${U(t.c-t.h/2-3)};width:${U(t.w+2)};height:${U(t.h+4)}`;
 }
 p.mark=m;p.tc=copy;copyOf(copy).append(m);
}
async function putDown(p,ok){
 const b=p.h.b;p.mark?.remove();const done=()=>{strip.querySelectorAll(".titles").forEach(t=>t.style.opacity="");p.back.remove();p.car.remove()};
 if(ok&&p.far&&p.to){
  busy=true;const old=new Map(D.books.map(q=>[q.i,{...q}])),ids=[...new Set(Object.values(p.to).flat())],E=[];
  // 動く本だけを、今の場所から新しい場所へすべらせる
  for(const i of ids)strip.querySelectorAll(".copy").forEach(c=>{const g=hole(old.get(i));c.append(g);E.push(g)});
  const F=ids.filter(i=>i!==b.i).flatMap(i=>[...strip.querySelectorAll(".copy")].map(c=>{const f=whole(old.get(i));c.append(f);E.push(f);return[i,f]}));
  strip.querySelectorAll(".titles").forEach(t=>t.style.visibility="hidden");
  // 触っていない本の題名は残す
  const keep=[...strip.querySelectorAll(".titles")].map(t=>{const z=el("div","","titles");D.books.forEach(q=>{if(ids.includes(q.i))return;const s=titleEl(q);if(s){const f=frame(q,"fr");f.append(s);z.append(f)}});t.after(z);return z});
  for(const[i,v]of Object.entries(p.to)){if(v.join()===D.segs[i].b.join())delete order[kind][i];else order[kind][i]=v.join()}
  arrange();const o={duration:RM.matches?1:300,easing:"cubic-bezier(.3,.7,.2,1)",fill:"forwards"},n=byId(b.i),r=wall.getBoundingClientRect();
  const an=F.map(([i,f])=>{const a=old.get(i),z=byId(i);return f.animate([{transform:"none"},{transform:`translate(calc(${z.x-a.x}*var(--u)),calc(${z.c-a.c}*var(--u)))`}],o)});
  const q=old.get(b.i),x=n.x*k+(p.tc??0)*D.W*k-mod(panX,D.W*k)-p.bx,y=n.c*k+topY()-p.by;p.f.style.transform="none";
  an.push(p.car.animate([{transform:p.car.style.transform},{transform:`translate3d(${x}px,${y}px,0)`}],o));
  await Promise.all(an.map(a=>a.finished.catch(()=>{})));
  saveOrder();await redraw();strip.querySelectorAll(".titles").forEach(t=>t.style.visibility="");keep.forEach(z=>z.remove());E.forEach(e=>e.remove());done();busy=false;return;
 }
 if(ok&&!p.far){done();longPress(p.h);return}
 // 置けない場所：元に戻す
 p.f.style.transform="none";const x=b.x*k+p.h.copy*D.W*k-mod(panX,D.W*k)-p.bx,y=b.c*k+topY()-p.by;
 if(ok&&p.far&&!p.to)toast("ここには置けません。元の場所に戻します");
 await p.car.animate([{transform:p.car.style.transform},{transform:`translate3d(${x}px,${y}px,0)`}],{duration:RM.matches?1:240,easing:"ease-out",fill:"forwards"}).finished.catch(()=>{});done();
}

// ---- 本。閉じた本→表紙→ページまでを1本の動きとして計算し、逆に回せば閉じる
let busy=false,view="shelf";
const wideR=()=>innerWidth>=900&&innerHeight>=480;
const ease=p=>p<=0?0:p>=1?1:p<.5?4*p*p*p:1-(-2*p+2)**3/2,seg=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a))),mix=(a,b,p)=>a+(b-a)*p;
// 今見えているページを写し取る（めくる紙に貼るため）
function snap(id){
 const s=$(id),c=s.cloneNode(true),a=s.querySelector(".in"),b=c.querySelector(".in"),H=s.clientHeight,top=a.scrollTop;
 const o=a.querySelectorAll("input,textarea,select"),q=b.querySelectorAll("input,textarea,select");o.forEach((e,i)=>{if(e.type!=="file"&&q[i])q[i].tagName==="TEXTAREA"?q[i].textContent=e.value:q[i].value=e.value});
 // 画面の外にある事例カードは写さない（軽くするため）
 const A=[...a.querySelectorAll(".card")],B=[...b.querySelectorAll(".card")],r0=s.getBoundingClientRect().top;A.forEach((e,i)=>{const r=e.getBoundingClientRect();if(r.bottom<r0||r.top>r0+H){B[i].style.height=r.height+"px";B[i].replaceChildren()}});
 c.querySelectorAll("[id]").forEach(e=>{if(e.id!=="title")e.dataset.i=e.id;e.classList.add("i-"+e.id);e.removeAttribute("id")});c.classList.add("i-"+id);c.removeAttribute("id");
 b.style.overflow="visible";b.style.height=H+"px";b.style.marginTop=-top+"px";c.style.cssText=`position:absolute;margin:0;left:0;top:0;width:${s.offsetWidth}px;height:${s.offsetHeight}px;overflow:hidden;display:block`;c.inert=true;return c;
}
const blank=(w,h,side)=>{const e=el("div","","leaf "+side);e.style.cssText=`position:absolute;margin:0;left:0;top:0;width:${w}px;height:${h}px;display:block`;return e};
// ---- 動きは先に全コマを計算し、ブラウザの描画係に渡す（途中で他の処理が入ってもカクつかない）
const ease2=p=>p<=0?0:p>=1?1:p*p*p*(p*(p*6-15)+10),out3=p=>1-(1-Math.min(1,Math.max(0,p)))**3;
const frame2=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
function film(parts,ms,T=p=>p){
 const N=Math.max(24,Math.round(ms/28)),an=parts.map(([e,f])=>{const K=[];for(let i=0;i<=N;i++)K.push(f(T(i/N)));const a=e.animate(K,{duration:ms,fill:"both",easing:"linear"});a.pause();return a});
 return{seek:p=>an.forEach(a=>a.currentTime=p*ms),play:()=>{an.forEach(a=>{a.currentTime=0;a.play()});return Promise.race([Promise.all(an.map(a=>a.finished.catch(()=>{}))),new Promise(r=>setTimeout(r,ms+900))])}};
}
// しなる紙：縦に細く分けた板を、ちょうつがいのようにつなぐ。how(t)=[めくれ具合,たわみ,重なり]
function sheet(w,h,n,front,back,cls=""){
 const sw=w/n,P=[];let host=null;
 for(let i=0;i<n;i++){
  const s=el("div","","st3");s.style.cssText=`left:${i?sw:0}px;width:${sw}px;height:${h}px`;
  const f=el("div","","f3"),b=el("div","","f3 b3"),A=front.cloneNode(true),B=back.cloneNode(true),I=[0,0,0,0].map(()=>el("i"));
  f.style.width=b.style.width=sw+.7+"px";A.style.left=-i*sw+"px";B.style.left=-(w-(i+1)*sw)+"px";b.style.left="-.7px";f.append(A,I[0],I[1]);b.append(B,I[3],I[2]);s.append(f,b);
  if(host)host.append(s);P.push({s,I});host=s;
 }
 const el0=el("div","","sh3 "+cls);el0.append(P[0].s);
 return{el:el0,parts(how){
  const memo=new Map(),pose=t=>{let q=memo.get(t);if(!q){const[p,bend,z]=how(t),th=-180*p,B=bend*Math.sin(Math.PI*p),a0=Math.max(-180,Math.min(0,th-B*.42));q={z,a0,d:B/(n-1)};memo.set(t,q)}return q};
  const sh=v=>Math.max(0,Math.sin(-v*Math.PI/180)),L=[[el0,t=>({transform:`translateZ(${pose(t).z}px)`})]];
  P.forEach((q,i)=>{L.push([q.s,t=>({transform:`rotateY(${i?pose(t).d:pose(t).a0}deg)`})]);
   const l=t=>{const{a0,d}=pose(t);return sh(a0+d*i-(i?d/2:0))},r_=t=>{const{a0,d}=pose(t);return sh(a0+d*i+(i<n-1?d/2:0))};
   // 影は左右2枚の重なりで表す（端どうしの濃さがそろう）
   [[0,l,.5],[1,r_,.5],[2,l,.41],[3,r_,.41]].forEach(([j,f,m])=>L.push([q.I[j],t=>({opacity:f(t)*m})]))});
  return L}};
}
// 棚の本を引き抜く→表紙を見せる→開く。t=0:棚の中 1:開いた状態
function makeBook(b,copy){
 const c=copyOf(copy),R=$("rp").getBoundingClientRect(),w=R.width,h=R.height,m=wideR()?10:5,W=w+m,H=h+2*m,face=b.k==="face";
 const cr=c.getBoundingClientRect(),cx=cr.left+b.x*k,cy=cr.top+b.c*k,hx=R.left,hy=R.top+h/2,vw=innerWidth,vh=innerHeight,s0=b.h*k/H,sw=face?H*.1:Math.min(H*b.w/b.h,w*.42);
 const st=el("div","","stage"),dim=el("div","","dim3"),root=el("div","","bk3"),spine=el("div","","spine3"),bx=el("div","","bx3"),shd=el("div","","shd3");
 root.style.cssText=`left:${hx}px;top:${hy}px`;bx.style.cssText=`position:absolute;top:${-h/2}px;left:0;transform-origin:0 50%`;
 spine.style.cssText=`width:${sw}px;height:${H}px;left:${-sw}px;top:${-H/2}px;transform-origin:100% 50%;transform:rotateY(-90deg)`;
 shd.style.cssText=`width:${sw}px;height:${H}px;left:${-sw}px;top:${-H/2}px;transform-origin:100% 50%;transform:rotateY(-90deg) translateZ(-2px)`;
 const art=(W_,H_)=>{const z=el("div");z.style.cssText=`position:absolute;left:0;top:0;width:${b.w*k}px;height:${b.h*k}px;transform-origin:0 0;transform:scale(${W_/(b.w*k)},${H_/(b.h*k)});overflow:hidden`;z.style.setProperty("--u",k+"px");cropInto(z,b);return z};
 if(face)spine.style.background=b.col;else spine.append(art(sw,H));
 const cf=el("div","","cov3"),ce=el("div","","end3");for(const e of[cf,ce])e.style.cssText=`width:${W}px;height:${H}px`;cf.style.setProperty("--c",b.col);ce.style.setProperty("--c",b.col);if(face)cf.append(art(W,H));else cf.append(el("b"));
 const small=innerWidth<900,rs=snap("rp"),ls=wideR()?snap("lp"):blank(w,h,"L"),N=small?7:11;
 // スマホでは紙を1枚にして軽くする
 const L1=small?null:sheet(w,h,N,blank(w,h,"R"),blank(w,h,"L")),L2=sheet(w,h,N,blank(w,h,"R"),ls),C=sheet(W,H,small?4:5,cf,ce,"cv");C.el.style.top=-m+"px";
 const board=el("div","","board3");board.style.cssText=`left:0;top:${-m}px;width:${W}px;height:${H}px`;board.style.setProperty("--c",b.col);
 bx.append(board,rs,L2.el,...(L1?[L1.el]:[]),C.el);root.append(shd,spine,bx);st.append(dim,root);
 const co=Math.cos(b.a),si=Math.sin(b.a),dx=Math.sign(vw/2-cx)*Math.min(18,Math.abs(vw/2-cx)*.1),P0=s=>face?[cx-hx-s*W/2,cy-hy]:[cx-hx+s*sw/2*co,cy-hy+s*sw/2*si];
 const s2=Math.min(.88,vw*.86/W),P2=[vw/2-hx-s2*W/2,vh/2-hy];
 const parts=[
  [dim,t=>({opacity:.74*ease2(seg(t,.1,.6))})],
  [root,t=>{
   // 引き抜き(0〜.16) → 手前へ運びながら回す(.12〜.5) → 開く(.42〜1)
   const u=out3(seg(t,0,.17)),a=ease2(seg(t,.1,.5)),q=ease2(seg(t,.15,.52)),e=ease2(seg(t,.42,1)),sp=s0*(1+.24*u),p0=P0(sp);
   const x=mix(mix(p0[0]+dx*u,P2[0],a),0,e),y=mix(mix(p0[1]+6*u,P2[1],a),0,e),s=mix(mix(sp,s2,a),1,e);
   return{transform:`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotateZ(${(b.a*(1-a)).toFixed(4)}rad) scale(${s.toFixed(4)}) rotateY(${face?0:(90*(1-q)).toFixed(2)}deg)`}}],
  // 引き抜いた分だけ、本の奥行きが見えてくる
  [bx,t=>({transform:`scaleX(${face?1:Math.max(.002,ease2(seg(t,.03,.24))).toFixed(4)})`})],
  [shd,t=>({opacity:(ease2(seg(t,0,.12))*(1-ease2(seg(t,.2,.45)))).toFixed(3)})],
  [spine,t=>({opacity:t>.6?0:1})],
  ...C.parts(t=>{const p=ease2(seg(t,.42,.86));return[p,22,mix(1.6,0,p)]}),
  ...(L1?L1.parts(t=>{const p=ease2(seg(t,.49,.93));return[p,78,mix(1,.5,p)]}):[]),
  ...L2.parts(t=>{const p=ease2(seg(t,.55,1));return[p,88,mix(.5,1,p)]})];
 // しまう時は逆再生。最後は構えてから一気に差し込む
 const back=p=>p<.8?1-.83*(p/.8):.17*(1-((p-.8)/.2)**1.8);
 let F={};const get=open=>F[open]||=(Object.values(F).length&&(st.getAnimations({subtree:true}).forEach(a=>a.cancel()),F={}),film(parts,open?1900:1450,open?p=>p:back));
 return{st,film:get,set:t=>get(true).seek(t),async play(open){const f=get(open);f.seek(0);await Promise.all([...st.querySelectorAll("img")].slice(0,12).map(i=>i.decode?.().catch(()=>{})));await frame2();return f.play()}};
}
const copyOf=i=>strip.querySelectorAll(".copy")[i]||strip.querySelector(".copy");
// ---- 本の開閉。部品を重ねず、1枚の画面にまとめて描く（途中で絵を作り直さないのでカクつかない）
const GLB={ok:null};
function glInit(){
 if(GLB.ok!==null)return GLB.ok;GLB.ok=false;
 try{
  const c=GLB.c=el("canvas","","glb"),o={alpha:true,antialias:true,depth:true,premultipliedAlpha:true},g=GLB.g=c.getContext("webgl2",o)||c.getContext("webgl",o);if(!g)return false;
  GLB.two=typeof WebGL2RenderingContext!=="undefined"&&g instanceof WebGL2RenderingContext;GLB.an=g.getExtension("EXT_texture_filter_anisotropic");
  const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(x));return x},p=g.createProgram();
  g.attachShader(p,sh(g.VERTEX_SHADER,"attribute vec3 p;attribute vec3 t;uniform vec2 V;varying vec3 v;void main(){v=t;float w=1.-p.z/2000.;gl_Position=vec4(p.x/V.x,-p.y/V.y,-p.z/4000.,w);}"));
  g.attachShader(p,sh(g.FRAGMENT_SHADER,"precision mediump float;varying vec3 v;uniform sampler2D T;uniform float A;void main(){vec4 c=texture2D(T,v.xy);if(c.a<.004)discard;c.rgb=mix(c.rgb,vec3(.1,.05,.016)*c.a,clamp(v.z,0.,1.));gl_FragColor=c*A;}"));
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error("link");g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());for(const[n,o_]of[["p",0],["t",12]]){const l=g.getAttribLocation(p,n);g.enableVertexAttribArray(l);g.vertexAttribPointer(l,3,g.FLOAT,false,24,o_)}
  GLB.V=g.getUniformLocation(p,"V");GLB.A=g.getUniformLocation(p,"A");g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
  c.addEventListener("webglcontextlost",()=>{GLB.ok=false;GLB.kept={}});GLB.kept={};GLB.ok=true;
 }catch(e){console.warn(e)}
 return GLB.ok;
}
function glTex(c){const g=GLB.g,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c);
 for(const k_ of[g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k_,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
 if(GLB.two){g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);if(GLB.an)g.texParameterf(g.TEXTURE_2D,GLB.an.TEXTURE_MAX_ANISOTROPY_EXT,4)}else g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
 c.width=c.height=1;return t}
const pen=(w,h,q,f)=>{const c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*q));c.height=Math.max(1,Math.round(h*q));const g=c.getContext("2d");g.scale(c.width/w,c.height/h);f(g);return c};
const kept=(key,f)=>GLB.kept[key]||=glTex(f());
const hide=new Image();hide.src="leather.jpg";
function paper(g,w,h,left){
 g.beginPath();g.roundRect?g.roundRect(0,0,w,h,left?[5,1,1,5]:[1,5,5,1]):g.rect(0,0,w,h);g.clip();
 g.fillStyle="#f3e9d2";g.fillRect(0,0,w,h);const cx=w*(left?.4:.6),cy=h*.4;
 g.save();g.translate(cx,cy);g.scale(1,(h*.6)/(w*.6));const r=g.createRadialGradient(0,0,0,0,0,w*.6*1.4142*.75);r.addColorStop(0,"#fbf4e2");r.addColorStop(1,"#fbf4e200");g.fillStyle=r;g.fillRect(-w*2,-h*2,w*4,h*4);g.restore();
 const l=g.createLinearGradient(left?w:0,0,left?0:w,0);l.addColorStop(0,"#8a6c4299");l.addColorStop(.03,"#cdb58955");l.addColorStop(.09,"#cdb58900");g.fillStyle=l;g.fillRect(0,0,w,h);
 const e=g.createLinearGradient(left?0:w,0,left?5:w-5,0);e.addColorStop(0,"#8a6c4288");e.addColorStop(1,"#8a6c4200");g.fillStyle=e;g.fillRect(0,0,w,h);
}
function leather(g,W,H,col,inner,mk){
 g.beginPath();g.rect(0,0,W,H);g.clip();
 g.fillStyle=col;g.fillRect(0,0,W,H);g.fillStyle="rgba(0,0,0,.38)";g.fillRect(0,0,W,H);
 if(hide.naturalWidth){g.save();g.globalCompositeOperation="soft-light";const s=110/hide.naturalWidth;g.scale(s,s);g.fillStyle=g.createPattern(hide,"repeat");g.fillRect(0,0,W/s,H/s);g.restore()}
 const l=g.createLinearGradient(inner?W:0,0,inner?0:W,0);if(inner){l.addColorStop(0,"#0008");l.addColorStop(.1,"#0000")}else for(const[o,c]of[[0,"#0009"],[.04,"#fff2"],[.08,"#0002"],[.6,"#0000"],[1,"#0005"]])l.addColorStop(o,c);g.fillStyle=l;g.fillRect(0,0,W,H);
 g.strokeStyle="#c9963f";g.globalAlpha=.85;
 if(inner){g.lineWidth=1;g.strokeRect(9.5,9.5,W-19,H-19);return}
 const x=W*.08,y=H*.045,w=W*.86,h=H*.91;g.lineWidth=2;g.strokeRect(x+1,y+1,w-2,h-2);g.lineWidth=1;g.strokeRect(x+7.5,y+7.5,w-15,h-15);
 const z=Math.min(w*.46,h*.4)/200;g.translate(x+w/2-100*z,y+h/2-100*z);g.scale(z,z);g.lineCap=g.lineJoin="round";for(const[d,q]of mk){g.lineWidth=q*1.15;g.stroke(new Path2D(d))}
}
// 左のページ（題名・飾り・しぼり込みボタン）を絵に写す
function paintPage(g,root){
 const R=root.getBoundingClientRect(),rr=(r,s)=>{g.beginPath();const q=Math.min(parseFloat(s.borderTopLeftRadius)||0,r.height/2);g.roundRect?g.roundRect(r.left-R.left,r.top-R.top,r.width,r.height,q):g.rect(r.left-R.left,r.top-R.top,r.width,r.height)};
 const walk=n=>{
  if(n.nodeType===3){if(!n.data.trim())return;const s=getComputedStyle(n.parentElement),a=document.createRange();g.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;g.fillStyle=s.color;g.textBaseline="alphabetic";const A=g.measureText("永").fontBoundingBoxAscent||parseFloat(s.fontSize)*.88;
   for(let i=0;i<n.data.length;i++){a.setStart(n,i);a.setEnd(n,i+1);const r=a.getBoundingClientRect();if(r.width)g.fillText(n.data[i],r.left-R.left,r.top-R.top+A)}return}
  if(n.nodeType!==1)return;const r=n.getBoundingClientRect(),s=getComputedStyle(n);if(!r.width||!r.height||s.display==="none")return;
  if(n.tagName==="svg"){g.save();g.translate(r.left-R.left,r.top-R.top);g.scale(r.width/200,r.height/200);g.strokeStyle=s.color;g.lineWidth=2;g.lineCap=g.lineJoin="round";for(const e of n.children){g.lineWidth=+e.getAttribute("stroke-width")||2;g.stroke(new Path2D(e.getAttribute("d")))}g.restore();return}
  if(n!==root&&!/, 0\)|transparent/.test(s.backgroundColor)){rr(r,s);g.fillStyle=s.backgroundColor;g.fill()}
  if(parseFloat(s.borderTopWidth)){rr(r,s);g.strokeStyle=s.borderTopColor;g.lineWidth=1;g.stroke()}
  else if(s.borderBottomStyle==="double"){g.fillStyle=s.borderBottomColor;const y=r.bottom-R.top;g.fillRect(r.left-R.left,y-3,r.width,1);g.fillRect(r.left-R.left,y-1,r.width,1)}
  if(n.tagName==="DETAILS"&&!n.open){walk(n.querySelector("summary"));return}
  n.childNodes.forEach(walk)};
 walk(root.querySelector(".in"));
}
function spineArt(b,W,H,q){
 const im=copyOf(0).querySelector(lit?"img.on":"img.off");
 return pen(W,H,q,g=>{
  const z=im.naturalWidth/D.W;g.save();g.scale(W/b.w,H/b.h);g.translate(b.w/2,b.h/2);g.rotate(-b.a);g.translate(-b.x,-b.c);g.drawImage(im,0,0,im.naturalWidth/z,im.naturalHeight/z);g.restore();
  const n=placed.get(b.k),t=elec(b)||b.k==="face"?"":(n?.title||b.t);if(!t)return;
  const top=b.y??26,hh=b.hh??48,s=H/b.h,L=[...t],fs=(n&&n.title!==b.t?Math.min(8.2,b.w*.34,b.h*hh*.0088/L.length):b.fs)*s;
  g.font=`700 ${fs}px ${getComputedStyle(document.documentElement).getPropertyValue("--serif")}`;g.textAlign="center";g.textBaseline="middle";g.fillStyle=n?(b.dark?"#1c0f05":"#ffe0a0"):b.dark?"#33200f":"#d9ad5c";g.globalAlpha=n?1:lit?.72:.34;
  const y0=H*(top+hh/2)/100-fs*1.09*(L.length-1)/2;L.forEach((c,i)=>{const y=y0+i*fs*1.09;if(/[ー〜～\-]/.test(c)){g.save();g.translate(W/2,y);g.rotate(Math.PI/2);g.fillText(c,0,0);g.restore()}else g.fillText(c,W/2,y)});
 });
}
// t=0:棚の中 → 引き抜く → 表紙を見せてページの場所へ → 開く → t=1:開いた状態
const SHOW=.53;
function glBook(b,copy){
 const g=GLB.g,cv=GLB.c,wide=wideR(),R=$("rp").getBoundingClientRect(),w=R.width,h=R.height,m=wide?10:5,W=w+m,H=h+2*m,face=b.k==="face",vw=innerWidth,vh=innerHeight,q=Math.min(2,devicePixelRatio||1);
 cv.width=vw*q;cv.height=vh*q;cv.style.width=vw+"px";cv.style.height=vh+"px";g.viewport(0,0,cv.width,cv.height);g.uniform2f(GLB.V,vw/2,vh/2);
 const cr=copyOf(copy).getBoundingClientRect(),cx=cr.left+b.x*k,cy=cr.top+b.c*k,hx=R.left,hy=R.top+h/2,s0=b.h*k/H,swR=H*b.w/b.h,sw=face?H*.1:Math.min(swR,w*.42),id=`${w|0}x${h|0}@${q}`;
 if(GLB.id!==id){for(const t of Object.values(GLB.kept))g.deleteTexture(t);GLB.kept={};GLB.id=id}
 const T={R:kept("R",()=>pen(w,h,q,c=>paper(c,w,h,false))),L:kept("L",()=>pen(w,h,q,c=>paper(c,w,h,true))),
  S:kept("S",()=>pen(200,200,1,c=>{c.shadowColor="#000";c.shadowBlur=36;c.shadowOffsetX=400;c.fillRect(-360,40,120,120)})),
  F:kept("F",()=>pen(256,4,1,c=>{const l=c.createLinearGradient(0,0,256,0);l.addColorStop(0,"rgba(30,16,5,.75)");l.addColorStop(1,"rgba(30,16,5,.12)");c.fillStyle=l;c.fillRect(0,0,256,4)})),
  P:kept("P",()=>pen(64,128,1,c=>{c.fillStyle="#d9c69c";c.fillRect(0,0,64,128);for(let y=0;y<128;y+=2){c.fillStyle=`rgba(${y%6?"92,66,34":"255,246,220"},${(.1+.32*Math.abs(Math.sin(y*12.9898)*43758.5453%1)).toFixed(3)})`;c.fillRect(0,y,64,1)}})),
  E:kept("E"+b.col,()=>pen(32,32,1,c=>{c.fillStyle=b.col;c.fillRect(0,0,32,32);c.fillStyle="rgba(0,0,0,.5)";c.fillRect(0,0,32,32);const l=c.createLinearGradient(0,0,0,32);l.addColorStop(0,"#fff3");l.addColorStop(.35,"#fff0");l.addColorStop(1,"#0006");c.fillStyle=l;c.fillRect(0,0,32,32)})),
  I:kept("I"+b.col,()=>pen(W,H,q,c=>leather(c,W,H,b.col,true)))};
 T.C=face?glTex(spineArt(b,W,H,q)):kept("C"+(elec(b)?b.k:b.col),()=>pen(W,H,q,c=>leather(c,W,H,b.col,false,markOf(b))));
 const own=face?[T.C]:[];if(!face){T.B=glTex(spineArt(b,swR,H,q));own.push(T.B)}else T.B=T.I;
 if(wide){T.N=glTex(pen(w,h,q,c=>{paper(c,w,h,true);try{paintPage(c,$("lp"))}catch(e){console.warn(e)}}));own.push(T.N)}else T.N=T.L;
 const co=Math.cos(b.a),si=Math.sin(b.a),dx=Math.sign(vw/2-cx)*Math.min(18,Math.abs(vw/2-cx)*.1),leaves=wide?4:3,SEG=22,rad=Math.PI/180;
 const draw=(t,v,a=1,cull=0,dw=true)=>{g.bindTexture(g.TEXTURE_2D,t);g.uniform1f(GLB.A,a);if(cull){g.enable(g.CULL_FACE);g.cullFace(cull>0?g.BACK:g.FRONT)}else g.disable(g.CULL_FACE);g.depthMask(dw);g.bufferData(g.ARRAY_BUFFER,new Float32Array(v),g.STREAM_DRAW);g.drawArrays(g.TRIANGLES,0,v.length/6)};
 // 四角形 a b / c d（左上・右上・左下・右下）。値は x,y,z,u,v,影
 const quad=(v,a,b_,c,d)=>v.push(...a,...c,...b_,...b_,...c,...d);
 // しなる板。front:表の絵 back:裏の絵
 const bent=(X,wd,ht,y0,a0,d,z0,fr,bk,th=0,ed)=>{
  const F=[],B=[],E=[],P=[],Qs=[];let x=0,z=z0;for(let i=0;i<=SEG;i++){const an=(a0+d*Math.min(i,SEG-1))*rad,am=(a0+d*(i-.5))*rad;P.push([x,z,i/SEG,Math.max(0,Math.sin(-am))]);Qs.push([x-th*Math.sin(am),z-th*Math.cos(am),i/SEG,P[i][3]]);x+=wd/SEG*Math.cos(an);z-=wd/SEG*Math.sin(an)}
  const V=(p,y,u,vv,s)=>[...X(p[0],y,p[1]),u,vv,s],y1=y0+ht;
  for(let i=0;i<SEG;i++){const[a,b_]=[P[i],P[i+1]],[c,e]=[Qs[i],Qs[i+1]];
   quad(F,V(a,y0,a[2],0,a[3]*.5),V(b_,y0,b_[2],0,b_[3]*.5),V(a,y1,a[2],1,a[3]*.5),V(b_,y1,b_[2],1,b_[3]*.5));
   quad(B,V(c,y0,1-c[2],0,c[3]*.41),V(e,y0,1-e[2],0,e[3]*.41),V(c,y1,1-c[2],1,c[3]*.41),V(e,y1,1-e[2],1,e[3]*.41));
   if(th>.05)for(const[y,k_]of[[y0,.02],[y1,.28]])quad(E,V(a,y,a[2],0,k_),V(b_,y,b_[2],0,k_),V(c,y,c[2],1,k_),V(e,y,e[2],1,k_))}
  if(th>.05){const a=P[SEG],c=Qs[SEG];quad(E,V(a,y0,0,0,.1),V(c,y0,0,1,.1),V(a,y1,1,0,.2),V(c,y1,1,1,.2));draw(ed,E)}
  draw(fr,F,1,1);draw(bk,B,1,-1)};
 const pose=(p,bend)=>{const B=bend*Math.sin(Math.PI*p);return[Math.max(-180,Math.min(0,-180*p-B*.42)),B/(SEG-1)]};
 const back=p=>1-p;
 const set=t=>{
  const u=1-(1-seg(t,0,.19))**2.2,a=ease2(seg(t,.09,.52)),r=ease2(seg(t,.13,.52)),dim=.74*ease2(seg(t,.08,.6)),sp=s0*(1+.16*u);
  const swT=face?sw:mix(swR,sw,ease2(seg(t,.16,.5))),p0=face?[cx-hx-sp*W/2,cy-hy]:[cx-hx+sp*swT/2*co,cy-hy+sp*swT/2*si],tx=mix(p0[0]+dx*u,0,a)+hx-vw/2,ty=mix(p0[1]+6*u,0,a)+hy-vh/2,s=mix(sp,1,a),rz=b.a*(1-a),ry=face?0:90*(1-r)*rad,c=Math.cos(ry),n=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
  const X=(x,y,z)=>{const x1=(x*c+z*n)*s,y1=y*s,z1=(z*c-x*n)*s;return[x1*cz-y1*sz+tx,x1*sz+y1*cz+ty,z1]};
  g.depthMask(true);g.clearColor(8/255*dim,5/255*dim,3/255*dim,dim);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  // 開いた後は、下にある本物のページが見えるように、右ページの所だけ暗幕をはずす
  if(t>=SHOW){g.enable(g.SCISSOR_TEST);g.scissor(Math.round(hx*q),Math.round((vh-hy-H/2)*q),Math.round(W*q),Math.round(H*q));g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.disable(g.SCISSOR_TEST);
   // 本の角の丸みの外は、暗幕のまま残す
   const rr=9,v=[];for(const s_ of[-1,1])for(let i=0;i<8;i++){const p=a_=>[W-rr+rr*Math.sin(a_),s_*(H/2-rr+rr*Math.cos(a_)),.02],a1=i/8*Math.PI/2,a2=(i+1)/8*Math.PI/2;v.push(...X(W,s_*H/2,.02),0,0,0,...X(...p(a1)),0,0,0,...X(...p(a2)),0,0,0)}
   if(!T.D)T.D=kept("D",()=>pen(4,4,1,c=>{c.fillStyle="rgb(8,5,3)";c.fillRect(0,0,4,4)}));draw(T.D,v,dim,0,false)}
  if(t<SHOW){
   // 閉じた本
   const th=swT*(face?.25:1),dep=face?1:Math.max(.002,ease2(seg(t,.03,.22))),Wd=W*dep,y0=-H/2,y1=H/2,sh_=ease2(seg(t,0,.1))*(1-ease2(seg(t,.3,.5)));
   if(sh_>.01){const v=[],e=.55;if(face)quad(v,[...X(-W*e,y0-H*.3,-th-3),0,0,0],[...X(W*(1+e),y0-H*.3,-th-3),1,0,0],[...X(-W*e,y1+H*.36,-th-3),0,1,0],[...X(W*(1+e),y1+H*.36,-th-3),1,1,0]);else quad(v,[...X(-2,y0-H*.3,-swT*(1+e)),0,0,0],[...X(-2,y0-H*.3,swT*e),1,0,0],[...X(-2,y1+H*.36,-swT*(1+e)),0,1,0],[...X(-2,y1+H*.36,swT*e),1,1,0]);g.disable(g.DEPTH_TEST);draw(T.S,v,.85*sh_,0,false);g.enable(g.DEPTH_TEST)}
   // 表紙の板（厚み tc）2枚、背の板、その内側に少し引っこんだ紙の束
   const tc=Math.max(3.5,Math.min(H*.0085,th*.16)),e=Math.max(5,H*.011);let v=[];
   const slab=(z0,z1)=>{for(const[y,k_]of[[y0,.0],[y1,.35]])quad(v,[...X(0,y,z0),0,0,k_],[...X(Wd,y,z0),1,0,k_],[...X(0,y,z1),0,1,k_],[...X(Wd,y,z1),1,1,k_]);quad(v,[...X(Wd,y0,z0),0,0,.12],[...X(Wd,y0,z1),0,1,.12],[...X(Wd,y1,z0),1,0,.25],[...X(Wd,y1,z1),1,1,.25])};
   if(Wd>12){
    slab(0,-tc);slab(-th+tc,-th);for(const[y,k_]of[[y0,.0],[y1,.35]])quad(v,[...X(0,y,0),0,0,k_],[...X(tc,y,0),0,1,k_],[...X(0,y,-th),1,0,k_],[...X(tc,y,-th),1,1,k_]);draw(T.E,v);
    // 板の内側（紙の束の外にはみ出た部分）
    v=[];quad(v,[...X(tc,y0,-tc),1,0,.45],[...X(Wd,y0,-tc),0,0,.45],[...X(tc,y1,-tc),1,1,.45],[...X(Wd,y1,-tc),0,1,.45]);quad(v,[...X(tc,y0,-th+tc),1,0,.35],[...X(Wd,y0,-th+tc),0,0,.35],[...X(tc,y1,-th+tc),1,1,.35],[...X(Wd,y1,-th+tc),0,1,.35]);draw(T.I,v);
    v=[];const zt=-tc,zb=-th+tc,W1=Wd-e;for(const[y,k_]of[[y0+e,.1],[y1-e,.4]])quad(v,[...X(tc,y,zt),0,0,k_+.18],[...X(W1,y,zt),1,0,k_],[...X(tc,y,zb),0,1,k_+.18],[...X(W1,y,zb),1,1,k_]);
    quad(v,[...X(W1,y0+e,zt),0,0,.12],[...X(W1,y0+e,zb),0,1,.12],[...X(W1,y1-e,zt),1,0,.26],[...X(W1,y1-e,zb),1,1,.26]);draw(T.P,v)}
   v=[];quad(v,[...X(0,y0,-th),1,0,.3],[...X(Wd,y0,-th),0,0,.3],[...X(0,y1,-th),1,1,.3],[...X(Wd,y1,-th),0,1,.3]);draw(T.I,v);
   v=[];const l=.34*Math.sin(ry);quad(v,[...X(0,y0,0),0,0,l],[...X(Wd,y0,0),1,0,l],[...X(0,y1,0),0,1,l],[...X(Wd,y1,0),1,1,l]);draw(T.C,v);
   v=[];const ls=.45*(1-Math.sin(ry));quad(v,[...X(0,y0,-th),0,0,ls],[...X(0,y0,0),1,0,ls],[...X(0,y1,-th),0,1,ls],[...X(0,y1,0),1,1,ls]);draw(T.B,v);
  }else{
   const o=ease2(seg(t,SHOW,.9)),XX=X,zf=(1.6*leaves+(wide?9:6)+Math.max(3.5,H*.0085)+1)*(1-ease2(seg(t,SHOW,.86))),last=ease2(seg(t,.58+.03*(leaves-1),1)),bun=(wide?9:6)*(1-ease2(seg(t,.8,.96)));
   {const v=[],a_=.62*(1-last);if(a_>.01){const y=h/2;quad(v,[...X(0,-y,.1),0,0,0],[...X(w,-y,.1),1,0,0],[...X(0,y,.1),0,1,0],[...X(w,y,.1),1,1,0]);draw(T.F,v,a_,0,false)}}
   {const[a0,d]=pose(o,24);const tk=Math.max(3.5,H*.0085)*Math.min(1,(1-ease2(seg(o,.75,1)))+0);bent((x,y,z)=>XX(x,y,z-zf),W,H,-H/2,a0,d,mix(1.6*leaves+bun+tk+1,.05,o),T.C,T.I,tk,T.E)}
   for(let j=0;j<leaves;j++){const p=ease2(seg(t,.58+.03*j,1-.022*(leaves-1-j))),[a0,d]=pose(p,72+6*j);bent((x,y,z)=>XX(x,y,z-zf),w,h,-h/2,a0,d,mix(1.6*(leaves-1-j)+.4+(j===0?bun:0),1.6*j+.5+(j===0?0:bun),p)+0,T.R,j===leaves-1?T.N:T.L,j===0?bun:0,T.P)}
  }
  $("reader").classList.toggle("show",t>=SHOW);
 };
 return{set,back,async play(open){
  const ms=open?1800:1600,f=open?p=>p:back;set(f(0));if(!cv.isConnected)document.body.append(cv);cv.style.display="block";g.finish();await frame2();
  // 処理が一瞬止まっても、絵が飛ばないように進み方をそろえる
  await new Promise(ok=>{let e=0,l=0;const go=t=>{e+=l?Math.min(26,t-l):0;l=t;const p=Math.min(1,e/ms);set(f(p));p<1?requestAnimationFrame(go):ok()};requestAnimationFrame(go)});
 },end(){cv.style.display="none";own.forEach(t=>g.deleteTexture(t))}};
}
async function openBook(b,copy,fill){const w=watch("open");try{return await openBook0(b,copy,fill)}finally{w()}}
async function openBook0(b,copy,fill){
 if(busy)return;busy=true;const R=$("reader"),gl=!RM.matches&&glInit();
 R.style.setProperty("--c",b.col);R.classList.remove("solo","show");R.classList.toggle("fly",gl);R.hidden=false;R.style.visibility=gl?"":"hidden";fill();
 opened={b,copy,kind};drawMark(b);
 if(RM.matches){R.style.visibility="";busy=false;focusPage();return}
 await Promise.all([...$("rp").querySelectorAll("img")].slice(0,6).map(i=>i.decode?.().catch(()=>{})));
 const g=hole(b);copyOf(copy).append(g);opened.g=g;
 try{
  if(gl){const B=glBook(b,copy);await B.play(true);R.classList.remove("fly","show");await frame2();B.end()}
  else{const B=makeBook(b,copy);document.body.append(B.st);await B.play(true);R.style.visibility="";await frame2();B.st.remove()}
 }catch(e){console.error(e);document.querySelectorAll(".stage").forEach(x=>x.remove());if(GLB.c)GLB.c.style.display="none";R.classList.remove("fly","show");R.style.visibility=""}
 busy=false;focusPage();
}
async function closeBook(){const w=watch("close");try{return await closeBook0()}finally{w()}}
async function closeBook0(){
 if(busy)return;const R=$("reader"),o=opened;
 const end=()=>{R.hidden=true;R.style.visibility="";R.classList.remove("fly","show");if(editing)stop();o?.g?.remove();opened=null;view="shelf";busy=false;tick();build()};
 if(R.hidden)return;
 if(!o||RM.matches||o.kind!==kind||!D.books.includes(o.b)||wall.clientWidth!==innerWidth){busy=true;if(!RM.matches)await R.animate([{opacity:1},{opacity:0}],{duration:220}).finished.catch(()=>{});end();return}
 busy=true;if(!o.g){o.g=hole(o.b);copyOf(o.copy).append(o.g)}
 try{
  if(glInit()){const B=glBook(o.b,o.copy);R.classList.add("fly","show");await B.play(false);o.g.remove();B.end()}
  else{const B=makeBook(o.b,o.copy);document.body.append(B.st);B.film(false).seek(0);await frame2();R.style.visibility="hidden";await B.play(false);o.g.remove();B.st.remove()}
 }catch(e){console.error(e);document.querySelectorAll(".stage").forEach(x=>x.remove());if(GLB.c)GLB.c.style.display="none"}
 end();
}
// 最初に開く時に待たせないよう、手が空いた時に準備しておく
setTimeout(()=>{if(!RM.matches)glInit()},1200);
function focusPage(){$("scroll").focus({preventScroll:true})}
// ---- ページの切り替え。開いている本の中では紙をめくる
const RANK={toc:0,cases:1,note:1,appendix:1,listView:0,padView:1,sceneView:1,addView:2};
function swap(id){
 view=id;VIEWS.forEach(v=>{if(v!=="shelf")$(v).hidden=v!==id});
 $("toToc").hidden=!(book===0&&["cases","addView","appendix"].includes(id));
 const bx=$("filterBox");if(id==="cases"&&wideR())$("lslot").append(bx);else if(bx.parentNode!==$("cases"))$("cases").prepend(bx);
 $("lorn").hidden=id==="cases"&&wideR();$("rmark").hidden=!["toc","note"].includes(id);$("scroll").scrollTop=0;$("lp").querySelector(".in").scrollTop=0;
}
function setTitle(t){$("title").textContent=t;$("ltitle").textContent=t}
function page(id){
 if(id==="shelf"){closeBook();return}
 const R=$("reader"),from=view,title=()=>setTitle(["toc","cases","addView","appendix"].includes(id)?id==="cases"?chapter||"すべての事例":id==="addView"?"写真を追加する":id==="appendix"?"付録":BOOKS[book][0]:"");
 if(R.hidden){R.hidden=false;R.classList.add("solo");R.style.setProperty("--c","#3a1d12");opened=null;drawMark(null);swap(id);title();if(!RM.matches)R.animate([{opacity:0},{opacity:1}],{duration:220});return}
 if(busy||RM.matches||from===id||from==="shelf"||R.style.visibility==="hidden"){swap(id);title();return}
 turn((RANK[id]??1)>=(RANK[from]??1),()=>{swap(id);title()});
}
function turn(fwd,change){
 busy=true;const S=$("spread"),W=wideR(),w=$("rp").offsetWidth,h=$("rp").offsetHeight,oldR=snap("rp"),oldL=W?snap("lp"):blank(w,h,"L");
 const lay=el("div","","turn3"),hold_=(n,id)=>{const e=el("div","","keep");e.style.cssText=`left:${$(id).offsetLeft}px;top:${$(id).offsetTop}px;width:${w}px;height:${h}px`;e.append(n);S.append(e);return e};
 // 新しい中身が決まるまで、前のページを上に置いておく
 const kR=hold_(oldR,"rp"),kL=W?hold_(oldL,"lp"):null;change();
 requestAnimationFrame(async()=>{
  try{
   const nR=snap("rp"),nL=W?snap("lp"):blank(w,h,"L"),q=sheet(w,h,innerWidth<900?7:11,fwd?oldR.cloneNode(true):nR,fwd?nL:oldL.cloneNode(true));
   lay.style.cssText=`left:${$("rp").offsetLeft}px;top:${$("rp").offsetTop}px;height:${h}px`;lay.append(q.el);S.append(lay);const F=film(q.parts(t=>[ease2(fwd?t:1-t),82,1]),820);F.seek(0);await frame2();
   if(fwd)kR.remove();else kL?.remove();
   await F.play();
  }catch(e){console.error(e)}
  kR.remove();kL?.remove();lay.remove();busy=false;focusPage();
 });
}
// 一覧などから本を開く：棚をその本まで動かしてから開く
async function openFrom(b,fill){
 $("reader").hidden=true;view="shelf";panX=b.x*k-wall.clientWidth/2;panY+=wall.clientHeight/2-b.c*k-topY();if(b.c>D.H*.24&&b.c<D.H*.76)panY=0;move();const px=mod(panX,D.W*k)+wall.clientWidth/2;
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));openBook(b,Math.floor(px/(D.W*k)),fill);
}
addEventListener("resize",()=>{if(!$("reader").hidden&&view!=="shelf")swapSide()});
function swapSide(){const bx=$("filterBox");if(view==="cases"){wideR()?$("lslot").append(bx):$("cases").prepend(bx);$("lorn").hidden=wideR()}}

// ---- 本の中身（メモ・写真・リンク）
let cur=null;// {b,n}
const NF=["nTitle","nMemo","nLinks"];
function setNoteMsg(t){$("nMsg").textContent=t}
function showNote(b,n,edit){
 cur={b,n,photos:[...(n?.photos||[])]};page("note");setTitle(n?.title||nameOf(b)||"新しい本");
 $("nTitle").value=n?.title??(nameOf(b)||"");$("nTitle").readOnly=elec(b);$("nMemo").value=n?.memo||"";$("nLinks").value=(n?.links||[]).join("\n");$("nFiles").value="";setNoteMsg("");
 noteMode(edit??!n);
}

function noteMode(edit){
 $("noteEdit").hidden=!edit;$("noteRead").hidden=edit;const n=cur.n;$("nCancel").hidden=!n;
 if(edit){drawNotePhotos();return}
 const L=(n.links||[]).filter(u=>/^https:\/\//.test(u)),R=$("noteRead"),g=el("div","","ngrid");
 (n.photos||[]).forEach((id,i)=>{const s=el("button","","shot"),im=el("img");s.type="button";im.src=blob(id);im.alt=`${n.title}の写真${i+1}を大きく見る`;s.append(im);s.onclick=()=>zoomList(n.photos.map((x,j)=>({id:x,cap:`${n.title}　${j+1}/${n.photos.length}枚`,p:{}})),i);g.append(s)});
 const m=el("div","","nmemo");for(const t of(n.memo||"メモはまだありません").split("\n"))m.append(el(t.startsWith("■")?"h2":"p",t.replace(/^■\s*/,"")||"\u00a0"));const ul=el("ul");L.forEach(u=>{const li=el("li"),a=el("a",u);a.href=u;li.append(a);ul.append(li)});
 const row=el("div","","row"),ed=el("button","編集する"),rm=el("button","この本を空に戻す");ed.type=rm.type="button";ed.onclick=()=>noteMode(true);
 rm.onclick=async()=>{if(rm.dataset.ok!=="1"){rm.dataset.ok="1";rm.textContent="もう一度押すとごみ箱へ移します";setTimeout(()=>{rm.dataset.ok="";rm.textContent="この本を空に戻す"},4000);return}
  try{await saveNote({...n,deleted:Date.now()});page("shelf");toast("ごみ箱へ移しました。「一覧」から戻せます")}catch{rm.textContent="移せませんでした"}};
 row.append(ed,rm);R.replaceChildren(m,...(L.length?[ul]:[]),g,row);
}
function drawNotePhotos(){
 $("nPhotos").replaceChildren(...cur.photos.map((id,i)=>{const d=el("div","","thumb"),im=el("img"),x=el("button","外す");im.src=blob(id);im.alt="写真"+(i+1);x.type="button";x.onclick=()=>{cur.photos.splice(i,1);drawNotePhotos();setNoteMsg("「保存する」を押すと反映されます")};d.append(im,x);return d}));
}
const clean=n=>{const {id:_,...d}=n;return d};
const saveNote=n=>db.doc("books/"+n.id).set(clean(n));
({}).onsubmit=async e=>{
 e.preventDefault();if(!db){setNoteMsg("この画面では保存できません。Claudeにログインして開いてください");return}
 const title=$("nTitle").value.trim();if(!title){setNoteMsg("題名を書いてください");$("nTitle").focus();return}
 const links=$("nLinks").value.split(/\s+/).filter(Boolean),bad=links.find(u=>!/^https:\/\//.test(u));if(bad){setNoteMsg("リンクは https:// から始まるものだけ入れられます："+bad);return}
 $("nSave").disabled=true;setNoteMsg("保存中…");
 try{
  for(const f of $("nFiles").files)cur.photos.push(await upload(f));
  $("nFiles").value="";
  const old=cur.n,n={...(old||{}),id:old?.id||String(Date.now()),slot:old?.slot||cur.b.k,title,memo:$("nMemo").value,links,photos:cur.photos,created:old?.created||Date.now(),updated:Date.now()};
  await saveNote(n);cur.n=n;notes=[...notes.filter(x=>x.id!==n.id),n];titles();setTitle(title);noteMode(false);
 }catch{setNoteMsg("保存できませんでした。通信を確認して、もう一度押してください");drawNotePhotos()}
 $("nSave").disabled=false;
};
({}).onclick=()=>{cur.photos=[...(cur.n.photos||[])];showNote(cur.b,cur.n,false)};
function zoomList(items,i){zs=items;$("track").replaceChildren(...zs.map(s=>{const im=el("img");im.src=blob(s.id);im.alt="";return im}));$("zoom").showModal();document.body.style.overflow="hidden";go(i)}

// ---- 写真パッド（8秒ごと。ライトを消すと止まる）
const pad=()=>padAll.filter(p=>!p.deleted&&!p.season);
let padI=0,padT=0;
function slide(p){const d=el("div","","sl"),b=el("img","","bg"),f=el("img","","fg");b.src=f.src=blob(p.asset);b.alt=f.alt="";d.append(b,f);return d}
function padStart(){
 clearInterval(padT);const L=pad(),S=[...strip.querySelectorAll(".screen")];if(!S.length)return;
 if(!L.length){S.forEach(s=>s.replaceChildren());return}
 padI%=L.length;S.forEach(s=>{if(s.childElementCount!==1||s.firstChild.dataset.id!==L[padI].id){const x=slide(L[padI]);x.dataset.id=L[padI].id;s.replaceChildren(x)}});
 if(lit&&L.length>1)padT=setInterval(padNext,8000);
}
function padNext(){
 if(document.hidden||!$("reader").hidden)return;const L=pad();if(L.length<2)return;padI=(padI+1)%L.length;
 strip.querySelectorAll(".screen").forEach(s=>{const old=s.lastElementChild,n=slide(L[padI]);n.dataset.id=L[padI].id;s.append(n);
  const o={duration:RM.matches?1:900,easing:"cubic-bezier(.5,0,.2,1)",fill:"both"};
  old?.animate([{transform:"none"},{transform:"translateX(-100%)"}],o);n.animate([{transform:"translateX(100%)"},{transform:"none"}],o).onfinish=()=>old?.remove()});
}
function showPad(){page("padView");setTitle("パッドの写真");drawPad()}
const padMsg=t=>$("pMsg").textContent=t;
function drawPad(){
 const mk=p=>{const d=el("div","","thumb"),im=el("img"),b=el("button",p.deleted?"パッドに戻す":"外す");im.src=blob(p.asset);im.alt="パッドの写真";b.type="button";
  b.onclick=async()=>{const {id,...q}=p;try{await db.doc("pad/"+id).set({...q,deleted:p.deleted?0:Date.now()})}catch{padMsg("変更できませんでした")}};d.append(im,b);
  if(p.deleted){const x=el("button","完全に消す");x.type="button";x.onclick=async()=>{if(x.dataset.ok!=="1"){x.dataset.ok="1";x.textContent="もう一度押すと消えます";setTimeout(()=>{x.dataset.ok="";x.textContent="完全に消す"},4000);return}
   try{await db.doc("pad/"+p.id).delete();await assets.delete(p.asset)}catch{padMsg("消せませんでした")}};d.append(x)}return d};
 const L=pad(),X=padAll.filter(p=>p.deleted&&!p.season);
 $("pList").replaceChildren(...L.map(mk));if(!L.length)$("pList").append(el("p","まだ写真がありません。"));
 $("pOff").hidden=!X.length;$("pOffList").replaceChildren(...X.map(mk));
}
({}).onchange=async e=>{
 if(!db||!assets){padMsg("この画面では保存できません。Claudeにログインして開いてください");return}
 const fs=[...e.target.files];let n=0;
 try{for(const f of fs){padMsg(`追加中… ${n+1}/${fs.length}`);const asset=await upload(f);await db.doc("pad/"+(Date.now()+n)).set({asset,created:Date.now()+n});n++}padMsg(`${n}枚を追加しました`)}
 catch{padMsg(`${n}枚まで追加しました。残りは追加できませんでした`)}
 e.target.value="";
};

// ---- 一覧
function showList(){page("listView");setTitle("一覧");drawList()}
function drawList(){
 const T=$("listView"),btn=(a,b,fn)=>{const x=el("button");x.type="button";x.append(el("span",a),el("span",b));x.onclick=fn;return x},sorted=[...notes].sort((a,b)=>a.title.localeCompare(b.title,"ja"));
 const bookOf=n=>D.books.find(b=>placed.get(b.k)===n)||{k:"",t:n.title};
 const out=[btn("新しい本を書く","",()=>{const mid=(D.bays[2]+D.bays[3])/2,b=D.books.filter(b=>/^ex\d/.test(b.k)&&!placed.has(b.k)&&!b.a&&b.w>=20).sort((a,c)=>Math.abs(a.x-mid)-Math.abs(c.x-mid))[0]||D.books.find(b=>/^nex/.test(b.k)&&!placed.has(b.k));if(!b){toast("空いている本がありません");return}openFrom(b,()=>{showNote(b,null);$("nTitle").value="";setTitle("新しい本")})}),
  btn("パッドの写真",pad().length+"枚",showPad),btn("季節の額縁","",showScene),el("h2","電気設備")];
 BOOKS.forEach(([n],i)=>{const b=D.books.find(x=>x.k==="e"+i),w=placed.get("e"+i);out.push(btn(n,i&&!w?"未設定":"",()=>openFrom(b,()=>i?showNote(b,w||null):(book=0,toc()))))});
 out.push(el("h2","書いた本"));if(!sorted.some(n=>!/^e\d+$/.test(n.slot)))out.push(el("p","まだありません。本棚の本を長押しして離すと書き始められます。"));
 sorted.filter(n=>!/^e\d+$/.test(n.slot)).forEach(n=>out.push(btn(n.title,"",()=>{const b=bookOf(n);b.k?openFrom(b,()=>showNote(b,n)):showNote(b,n)})));
 if(changed()){out.push(el("h2","本の並び"));const x=btn("最初の並びに戻す",kind==="pc"?"横長の画面用":"縦長の画面用",()=>{if(x.dataset.ok!=="1"){x.dataset.ok="1";x.firstChild.textContent="もう一度押すと、最初の並びに戻ります";setTimeout(()=>{x.dataset.ok="";x.firstChild.textContent="最初の並びに戻す"},4000);return}order[kind]={};saveOrder();redraw().then(()=>drawList())});out.push(x)}
 if(noteTrash.length){out.push(el("h2","本のごみ箱"));noteTrash.forEach(n=>{const r=el("div","","row"),a=el("button","元に戻す"),x=el("button","完全に消す");a.type=x.type="button";
  a.onclick=async()=>{const {deleted:_,...q}=n;try{await saveNote(q)}catch{a.textContent="戻せませんでした"}};
  x.onclick=async()=>{if(x.dataset.ok!=="1"){x.dataset.ok="1";x.textContent="もう一度押すと消えます（戻せません）";setTimeout(()=>{x.dataset.ok="";x.textContent="完全に消す"},4000);return}try{await db.doc("books/"+n.id).delete();for(const i of n.photos||[])await assets.delete(i)}catch{x.textContent="消せませんでした"}};
  r.append(el("span",n.title),a,x);out.push(r)})}
 T.replaceChildren(...out);
}
$("homeBtn").onclick=()=>glide(home(),0);

// ---- データを受け取る（index.html の読み込み処理から呼ばれる）
function shelfData(){
 db.collection("books").onSnapshot(q=>{const a=q.docs.map(d=>({...d.data(),id:d.id}));notes=a.filter(n=>!n.deleted);noteTrash=a.filter(n=>n.deleted);titles();if(view==="listView")drawList();booksReady=true;resumeNote()},()=>toast("書いた本を読み込めませんでした"));
 db.collection("layout").onSnapshot(q=>{for(const d of q.docs){const kd=d.id,s=d.data().o;if(!order[kd]||typeof s!=="string"||s===JSON.stringify(order[kd]))continue;let o;try{o=JSON.parse(s)}catch{continue}
  order[kd]=o;try{localStorage.setItem("shelf-order-"+kd,s)}catch{}if(kd===kind)redraw();else delete made[kd]}},()=>{});
 db.collection("pad").onSnapshot(q=>{padAll=q.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>a.created-b.created);padStart();sceneStart();if(view==="padView")drawPad();if(view==="sceneView")drawScene()},()=>toast("パッドの写真を読み込めませんでした"));
}
// ページが更新された時に、書きかけを戻す
function noteState(){return $("reader").hidden||view!=="note"||!cur?null:{slot:cur.b.k,id:cur.n?.id||"",edit:!$("noteEdit").hidden,photos:cur.photos,f:NF.map(i=>$(i).value)}}
let noteBack=null;
function resumeNote(){
 const s=noteBack;if(!s||!booksReady||!D)return;noteBack=null;const n=notes.find(x=>x.id===s.id)||null,b=D.books.find(x=>x.k===s.slot)||D.books.find(x=>/^ex/.test(x.k));
 if(s.id&&!n)return;showNote(b,n,s.edit);if(s.edit){NF.forEach((i,j)=>$(i).value=s.f[j]);cur.photos=s.photos||[];drawNotePhotos()}
}
new ResizeObserver(()=>{if($("reader").hidden)build()}).observe(wall);
build();
if(db)shelfData();// 先に保存先が用意できていた場合
