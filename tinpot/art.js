// All pixel art is drawn in code: crests, faces, player sprites, stadium.
'use strict';
const mkC=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const SKIN=['#f6d3b3','#e8b48c','#c98d62','#9c6540','#6f432b','#4e2f22'],HAIR=['#2a1d1a','#4a2c1c','#7a4a22','#c98f3c','#e9d08a','#a83f22','#15131a','#8b8b93'];
const rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)),mix=(a,b,t)=>{const A=rgb(a),B=rgb(b);return'#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')},dark=(c,t=.3)=>mix(c,'#1a0d22',t),light=(c,t=.3)=>mix(c,'#ffffff',t);
const cdist=(a,b)=>{const A=rgb(a),B=rgb(b);return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])};
const look=f=>{const r=rng(f+5);return{skin:Math.floor(r()*6),hair:Math.floor(r()*8),style:Math.floor(r()*6),beard:r()<.28,band:r()<.1}};
const patAt=(pat,x,y,w,h)=>pat==='s'?x%4<2:pat==='h'?y%4<2:pat==='d'?Math.abs(x*h/w-(h-y))<h*.2:pat==='v'?x>=w/2:false;
function outline(c,col='#1d1026'){const w=c.width,h=c.height,o=mkC(w,h),g=o.getContext('2d'),s=c.getContext('2d').getImageData(0,0,w,h).data;g.fillStyle=col;const a=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&s[(y*w+x)*4+3]>40;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!a(x,y)&&(a(x-1,y)||a(x+1,y)||a(x,y-1)||a(x,y+1)))g.fillRect(x,y,1,1);g.drawImage(c,0,0);return o}
/* ---- players ---- */
const SPR=new Map();
// face: d(own) u(p) s(ide, facing right). pose: 0-3 run, 4 stand, k kick, j joy, l slide, g dive
function sprite(kit,f,face,pose,gk){const key=kit.c1+kit.c2+kit.pat+f+face+pose;let c=SPR.get(key);if(c)return c;const L=look(f),wide=pose==='l'||pose==='g',b=mkC(wide?20:15,wide?13:20),g=b.getContext('2d'),sk=SKIN[L.skin],hr=HAIR[L.hair],c1=kit.c1,c2=kit.c2,sh=kit.sh||dark(c1,.45),so=kit.c2,P=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const shirt=(x,y,w,h)=>{for(let i=0;i<w;i++)for(let j=0;j<h;j++)P(x+i,y+j,1,1,patAt(kit.pat,i,j,w,h)?c2:i===0?dark(c1,.18):c1)};
  if(wide){P(1,8,4,2,sk);shirt(5,5,6,4);P(11,6,3,3,sh);P(14,7,3,2,sk);P(17,7,2,2,'#26222e');P(2,3,4,4,sk);P(1,2,4,2,hr);P(5,9,1,2,sk);if(pose==='g'){P(0,8,2,2,'#f5c93a');P(0,5,2,2,'#f5c93a')}}
  else{const ud=face!=='s',n=+pose,run=pose>=0&&pose<=3,bob=run&&n%2?1:0,y=1+(pose==='j'?0:bob);
    // legs
    const leg=(x,dy,l)=>{P(x,y+12,2,l-2,sk);P(x,y+12+l-3,2,2,so);P(x,y+12+l-1,2,1,'#26222e')};
    if(pose==='k'&&!ud){leg(5,0,5);P(8,y+12,3,2,sk);P(11,y+11,2,2,'#26222e')}
    else if(run){if(ud){leg(5,0,n===1?3:5);leg(8,0,n===3?3:5)}else if(n%2){P(5,y+12,4,2,sk);P(6,y+14,2,2,so);P(6,y+16,3,1,'#26222e')}else{P(3,y+13,2,2,sk);P(2,y+15,2,1,'#26222e');P(9,y+13,2,2,sk);P(10,y+15,2,1,'#26222e');P(5,y+12,4,1,sk)}}
    else{leg(5,0,5);leg(8,0,5)}
    P(4,y+10,7,2,sh);P(4,y+12,ud?3:5,1,sh);if(ud)P(8,y+12,3,1,sh);
    shirt(4,y+6,7,5);
    if(pose==='j'){P(2,y+2,2,5,sk);P(11,y+2,2,5,sk);P(3,y+6,1,2,c1);P(11,y+6,1,2,c1)}
    else if(ud){const s=run?(n===1?1:n===3?-1:0):0;P(3,y+6,1,2,c1);P(3,y+8+s,1,2,sk);P(11,y+6,1,2,c1);P(11,y+8-s,1,2,sk)}
    else{const s=run?[2,0,-2,0][n]:0;P(7,y+7,2,2,dark(c1,.2));P(7+s,y+9,2,2,sk)}
    // head
    P(5,y+1,5,5,sk);P(5,y,5,2,hr);if(face==='d'){P(6,y+3,1,1,'#26222e');P(8,y+3,1,1,'#26222e');if(L.beard)P(5,y+5,5,1,hr)}else if(face==='u')P(5,y,5,4,hr);else{P(5,y+1,2,3,hr);P(9,y+3,1,1,'#26222e');if(L.beard)P(7,y+5,3,1,hr)}
    if(L.style===1){P(4,y,1,4,hr);P(10,y,1,4,hr)}if(L.style===2)P(6,y-1,3,1,hr);if(L.style===3){P(4,y-1,7,2,hr);P(4,y+1,1,1,hr);P(10,y+1,1,1,hr)}if(L.style===4&&face!=='d')P(face==='s'?3:7,y+1,2,4,hr);if(L.band)P(5,y+1,5,1,c2);
    if(gk){P(3,y+10,1,1,'#f5c93a');P(11,y+10,1,1,'#f5c93a')}}
  c=outline(b);if(SPR.size>2600)SPR.clear();SPR.set(key,c);return c}
/* ---- portrait for cards ---- */
const IMG=new Map();function cached(k,f){let u=IMG.get(k);if(!u){u=f().toDataURL();IMG.set(k,u)}return u}
function face(p,c1='#e4412f',c2='#fff4ec'){return cached('f'+p.f+c1+c2,()=>{const c=mkC(20,20),g=c.getContext('2d'),P=(x,y,w,h,k)=>{g.fillStyle=k;g.fillRect(x,y,w,h)},L=look(p.f),s=SKIN[L.skin],h=HAIR[L.hair],d=dark(s,.2),r=rng(p.f);
  P(3,16,14,4,c1);P(8,16,4,2,c2);P(2,17,1,3,c1);P(17,17,1,3,c1);P(8,13,4,4,d);P(5,4,10,10,s);P(6,14,8,1,s);P(4,8,1,3,d);P(15,8,1,3,d);P(14,5,1,9,d);
  P(7,8,2,2,'#fff');P(11,8,2,2,'#fff');P(8,8,1,2,'#26222e');P(12,8,1,2,'#26222e');P(7,7,2,1,dark(h,.2));P(11,7,2,1,dark(h,.2));P(9,10,2,1,d);P(8,12,r()<.5?4:3,1,'#9a4a44');
  P(5,2,10,3,h);if(L.style===0)P(5,5,2,1,h);if(L.style===1){P(4,3,1,8,h);P(15,3,1,8,h)}if(L.style===2){P(8,0,4,3,h)}if(L.style===3){P(3,1,14,4,h);P(3,5,2,3,h);P(15,5,2,3,h)}if(L.style===4){P(4,3,2,12,h);P(14,3,2,12,h)}if(L.style===5)P(5,5,10,1,h);
  if(L.beard){P(5,11,1,3,h);P(14,11,1,3,h);P(6,13,8,2,h);P(8,12,4,1,'#9a4a44')}if(L.band)P(5,5,10,1,c2);return c})}
/* ---- crests ---- */
const GLY=['..#..|.###.|#####|.###.|..#..','#.#.#|#####|.###.|.###.|#####','..#..|..#..|#####|..#..|.###.','.#.#.|#####|#####|.###.|..#..','..##.|.##..|#####|..##.|.##..','#...#|##.##|#####|.#.#.|.###.','.###.|#.#.#|#####|.###.|#.#.#','..#..|.#.#.|#.#.#|.#.#.|..#..','##.##|#####|.###.|..#..|..#..','.##..|####.|.####|..##.|...#.'];
const SHP=[(x,y)=>y<9||Math.abs(x-7.5)<8-(y-8)*.95,(x,y)=>(x-7.5)**2+(y-8.5)**2<66,(x,y)=>Math.abs(x-7.5)+Math.abs(y-8.5)*.9<8.8,(x,y)=>y<13||(x%5<3&&y<17),(x,y)=>x>0&&x<15&&y<16-(Math.abs(x-7.5)<3?0:2)&&y>(x%5===2?-1:1)];
function crest(c){return cached('c'+c.id+c.name+c.c1,()=>{const h=hash(c.id+c.sh),s=SHP[h%5],g0=GLY[(h>>>4)%10].split('|'),b=mkC(18,20),g=b.getContext('2d');for(let y=0;y<18;y++)for(let x=0;x<16;x++)if(s(x,y)){g.fillStyle=patAt(c.pat,x,y,16,18)?c.c2:x<3?light(c.c1,.2):x>12?dark(c.c1,.15):c.c1;g.fillRect(x+1,y+1,1,1)}
  g.fillStyle=dark(c.c1,.5);g.beginPath();g.fillRect(4,5,10,9);g.fillStyle='#fff4ec';g0.forEach((row,y)=>[...row].forEach((q,x)=>{if(q==='#')g.fillRect(6+x+(x>2?0:0),7+y,1,1)}));return outline(b)})}
function flag(id){return cached('g'+id,()=>{const c=mkC(18,12),g=c.getContext('2d'),[t,k]=LG[id].flag,C=k.map(x=>COL[x]);if(t==='v')C.forEach((q,i)=>{g.fillStyle=q;g.fillRect(i*6,0,6,12)});else if(t==='h')C.forEach((q,i)=>{g.fillStyle=q;g.fillRect(0,i*4,18,4)});else if(t==='c'){g.fillStyle=C[0];g.fillRect(0,0,18,12);g.fillStyle=C[1];g.fillRect(7,3,4,6);g.fillRect(6,4,6,4)}else{g.fillStyle=C[0];g.fillRect(0,0,18,12);g.fillStyle=C[1];for(let y=0;y<10;y++){const w=y<5?y:9-y;g.fillRect(9-w*1.6,1+y,w*3.2,1)}g.fillStyle=C[2];g.fillRect(7,4,4,4)}return c})}
/* ---- the Pot: every trophy in the game is a tin cooking pot ---- */
function drawPot(g,x,y,u,metal='#cfd3dc'){const P=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(x+a*u,y+b*u,w*u,h*u)},d=dark(metal,.35),l=light(metal,.6);P(7,0,2,1,d);P(6,1,4,1,metal);P(3,2,10,1,l);P(2,3,12,1,d);P(2,4,12,8,metal);P(3,12,10,1,d);P(3,4,2,8,l);P(11,4,3,8,mix(metal,d,.5));P(0,5,2,1,d);P(0,6,1,2,d);P(0,8,2,1,d);P(14,5,2,1,d);P(15,6,1,2,d);P(14,8,2,1,d);P(6,7,4,1,d);P(7,6,2,3,d);P(5,13,6,1,'#7a4a22');P(4,14,8,2,'#5c3318')}
const potImg=m=>cached('p'+m,()=>{const c=mkC(16,16);drawPot(c.getContext('2d'),0,0,1,m);return c});
/* ---- stadium ---- */
const S=4,MG=14; // pixels per metre, margin in metres
function buildStadium(port,A,B,weather){const W=(port?PW:PL)+MG*2,H=(port?PL:PW)+MG*2,M=(x,y)=>port?[(y+MG)*S,(PL-x+MG)*S]:[(x+MG)*S,(y+MG)*S],cs=[mkC(W*S,H*S),mkC(W*S,H*S)],r=rng(9);const snow=weather==='snow',ga=snow?'#dfe9ee':'#3f9a57',gb=snow?'#d2dfe6':'#48a660',ln=snow?'#e4412f':'#f2f7e8';
  cs.forEach((c,up)=>{const g=c.getContext('2d'),q=(x0,y0,x1,y1,k)=>{const a=M(x0,y0),b=M(x1,y1);g.fillStyle=k;g.fillRect(Math.round(Math.min(a[0],b[0])),Math.round(Math.min(a[1],b[1])),Math.round(Math.abs(a[0]-b[0])),Math.round(Math.abs(a[1]-b[1])))};
    g.fillStyle='#33203c';g.fillRect(0,0,W*S,H*S);q(-5,-5,PL+5,PW+5,snow?'#c9d6de':'#35864c');for(let i=0;i<14;i++)q(i*7.5,0,(i+1)*7.5,PW,i%2?ga:gb);
    const r2=rng(3);for(let i=0;i<2600;i++){const x=r2()*PL,y=r2()*PW,a=M(x,y);g.fillStyle=r2()<.5?'rgba(255,255,255,.10)':'rgba(10,40,30,.10)';g.fillRect(a[0]|0,a[1]|0,r2()<.3?2:1,1)}
    const L=(x0,y0,x1,y1)=>q(x0-.12,y0-.12,x1+.13,y1+.13,ln);L(0,0,PL,0);L(0,PW,PL,PW);L(0,0,0,PW);L(PL,0,PL,PW);L(52.5,0,52.5,PW);
    for(const s of[0,1]){const X=v=>s?PL-v:v,bx=(d,w)=>{const a=Math.min(X(0),X(d)),b=Math.max(X(0),X(d));L(a,GY-w,b,GY-w);L(a,GY+w,b,GY+w);L(X(d),GY-w,X(d),GY+w)};bx(16.5,20.16);bx(5.5,9.16);L(X(11),GY,X(11),GY);for(let a=-.93;a<=.93;a+=.02){const x=X(11+Math.cos(a)*9.15),y=GY+Math.sin(a)*9.15;L(x,y,x,y)}}
    for(let a=0;a<6.283;a+=.02)L(52.5+Math.cos(a)*9.15,GY+Math.sin(a)*9.15,52.5+Math.cos(a)*9.15,GY+Math.sin(a)*9.15);q(52.1,GY-.4,52.9,GY+.4,ln);
    // boards
    const br=[A.c1,A.c2,B.c1,B.c2,'#e4412f','#fff4ec','#7be3b4'];for(let i=-5;i<PL+5;i+=5){q(i,-6,i+5,-5,br[hash('a'+i)%7]);q(i,PW+5,i+5,PW+6,br[hash('b'+i)%7])}for(let i=-5;i<PW+5;i+=5){q(-6,i,-5,i+5,br[hash('c'+i)%7]);q(PL+5,i,PL+6,i+5,br[hash('d'+i)%7])}
    // crowd, drawn in screen space; frame 1 has arms up
    for(let y=0;y<H*S;y+=5)for(let x=(y/5%2)*2;x<W*S;x+=4){const rr=[r(),r(),r()],wx=x/S,wy=y/S;if(wx>MG-7&&wx<W-MG+6&&wy>MG-7.5&&wy<H-MG+6)continue;const away=port?wy<H*.3:wx>W*.68,k=away?B:A;if(rr[0]<.06)continue;const body=rr[1]<.62?k.c1:rr[1]<.8?k.c2:pick(['#8f93a3','#e4412f','#fff4ec','#7be3b4','#5d4a78'],r);const u=up&&rr[2]<.9?1:0;g.fillStyle=body;g.fillRect(x,y+2-u,3,3);g.fillStyle=SKIN[Math.floor(rr[2]*6)];g.fillRect(x+1,y-u,1,2);if(u){g.fillRect(x,y-1,1,2);g.fillRect(x+2,y-1,1,2)}}});
  return{cs,W:W*S,H:H*S,M}}
/* ---- home poster ---- */
function drawHome(cv,t){const b=cv.getBoundingClientRect(),h=132,w=Math.max(150,Math.round(h*b.width/Math.max(1,b.height)));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;cv._s=null}const g=cv.getContext('2d'),P=(x,y,a,c,k)=>{g.fillStyle=k;g.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(c))};
  ['#e4412f','#ea5a3c','#f0764b','#f5945d','#f9b274','#fccf92'].forEach((c,i)=>P(0,i*11,w,12,c));
  const sx=w*.7;g.fillStyle='#fff0c4';for(let i=-13;i<=13;i++){const q=Math.sqrt(169-i*i);P(sx-q,48+i,q*2,1,'#fff0c4')}
  for(let i=0;i<4;i++){const x=((i*71+t*(2+i))%(w+60))-40,y=10+i*9;P(x,y,26,3,'#fbc39b');P(x+5,y-2,13,2,'#fbc39b')}
  // hill town
  const r=rng(4);for(let x=0;x<w;x+=2){const y=56+Math.sin(x*.035)*6+Math.sin(x*.09)*2;P(x,y,2,60,'#b5446a')}
  for(let x=2;x<w;x+=9){const hh=8+r()*13,y=60+Math.sin(x*.035)*6-hh+4,k=r()<.5?'#8c3160':'#9c3a66';P(x,y,8,hh+20,k);if(r()<.55){P(x+1,y-2,6,2,'#6b2450');P(x+3,y-4,2,2,'#6b2450')}for(let j=0;j<3;j++)if(r()<.6)P(x+1+j*2,y+3+(j%2)*4,1,2,(Math.floor(t*.4+x+j)%7)?'#ffd98f':'#8c3160')}
  // floodlights
  for(const x of[w*.07,w*.93]){P(x,18,2,62,'#4a1c48');P(x-7,11,16,8,'#4a1c48');for(let i=0;i<4;i++)for(let j=0;j<2;j++)P(x-6+i*4,12+j*4,2,2,'#fff6d6')}
  // crowd
  P(0,70,w,24,'#43193f');for(let y=0;y<5;y++)for(let x=(y%2)*2;x<w;x+=4){const k=hash(x*7+y*131),j=Math.sin(t*5+x*.12)>.3&&k%3?1:0;P(x,71+y*4-j,3,4,['#e4412f','#fff4ec','#7be3b4','#f5c93a','#7243a8','#77bdea'][k%6]);P(x+1,70+y*4-j,1,2,SKIN[k%5])}
  for(let i=0;i<4;i++){const x=w*(.14+i*.24),q=Math.sin(t*3+i*2);P(x,58,1,18,'#2b1030');for(let k=0;k<12;k++)P(x+1+k,58+Math.sin(t*6+k*.5+i)*1.3+q*.5,1,8,['#7be3b4','#fff4ec','#f5c93a','#e4412f'][(i+(k>5?1:0))%4])}
  P(0,92,w,3,'#fff4ec');P(0,95,w,40,'#3f9a57');for(let i=0;i<8;i++)P(i*w/8,95,w/16,40,'#48a660');P(0,118,w,1,'#f2f7e8');
  const K1={c1:'#fff4ec',c2:'#e4412f',pat:'h',sh:'#2b1030'},K2={c1:'#7243a8',c2:'#7be3b4',pat:'d',sh:'#2b1030'},fr=Math.floor(t*8)%4,dr=(s,x,y,z,f)=>{g.save();g.imageSmoothingEnabled=false;g.translate(Math.round(x),Math.round(y));if(f)g.scale(-1,1);g.drawImage(s,-s.width*z/2,-s.height*z,s.width*z,s.height*z);g.restore()},sh=(x,y,a)=>P(x-a/2,y-1,a,2,'rgba(20,40,30,.35)');
  // three players passing the ball round
  const T=t%3/3,pt=[[w*.2,122],[w*.5,113],[w*.8,124]],seg=Math.floor(t/1.1)%3,u=(t/1.1)%1,a=pt[seg],c=pt[(seg+1)%3];[[pt[0],11,K1,0],[pt[1],27,K2,1],[pt[2],42,K1,1]].forEach(([p,f,k,fl],i)=>{const kick=i===seg&&u<.25;sh(p[0],p[1],20);dr(sprite(k,f,'s',kick?'k':i===(seg+1)%3&&u>.6?fr:4),p[0],p[1]-(i===1&&u>.85?2:0),i===1?2:2.5,fl)});
  const bx=a[0]+(c[0]-a[0])*u,by=a[1]+(c[1]-a[1])*u,bz=Math.sin(u*3.14)*34;sh(bx,by,6);P(bx-3,by-6-bz,5,5,'#1d1026');P(bx-2,by-7-bz,4,6,'#fff');P(bx-3,by-6-bz,6,4,'#fff');P(bx-1+Math.sin(t*9),by-5-bz,2,2,'#2b1030');
  drawPot(g,Math.round(w*.5-12),Math.round(17+Math.sin(t*1.6)*2),1.5,'#dfe3ea')}
