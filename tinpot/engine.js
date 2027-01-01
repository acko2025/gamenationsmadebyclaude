// Match simulation. No drawing in here, so it can also run headless. Units are metres and seconds.
// Team 0 always attacks towards x=105, team 1 towards x=0.
'use strict';
const PL=105,PW=68,GY=34,GH=3.66,BAR=2.44;
const DIFFS=[{n:'Park bench',sp:.86,re:.6,tk:2.3,err:1.7,ac:.3},{n:'Amateur',sp:.92,re:.45,tk:1.8,err:1.35,ac:.42},{n:'Semi-pro',sp:.97,re:.34,tk:1.45,err:1.1,ac:.52},{n:'Pro',sp:1,re:.25,tk:1.2,err:.95,ac:.62},{n:'World class',sp:1.05,re:.17,tk:.95,err:.8,ac:.72}];
const hyp=Math.hypot,gauss=()=>(R()+R()+R()+R()-2)*1.0;
class Match{
  constructor(o){this.o=Object.assign({half:90,diff:2,lock:null,ko:false,human:true,weather:'clear',offside:true,startMin:0,score:[0,0]},o);
    this.T=o.teams;this.score=this.o.score.slice();this.half=this.o.startMin>=45?2:1;this.el=(this.o.startMin%45)/45*this.o.half;
    this.evq=[];this.goals=[];this.cards=[];this.subs=[5,5];this.time=0;this.kid=0;this.done=false;this.heat=.3;
    this.stats=[0,1].map(()=>({shots:0,on:0,pass:0,passOk:0,tackles:0,fouls:0,corners:0,poss:0,saves:0}));
    this.ps=[];for(const t of[0,1])FORMS[this.T[t].form].forEach((s,i)=>this.ps.push(this.mk(this.T[t].xi[i],t,i,s)));
    this.ball={x:52.5,y:GY,z:0,vx:0,vy:0,vz:0,owner:null,target:null,last:null,prev:null,spin:0};
    this.lockP=this.o.lock?this.ps.find(p=>p.t===0&&p.d.id===this.o.lock):null;this.ctl=this.lockP||this.ps[9];this.swCd=0;this.charge=0;
    this.kickoff(this.half===2?1:0)}
  mk(d,t,i,s){return{d,t,i,slot:s[0],fx:s[1],fy:s[2],x:0,y:0,vx:0,vy:0,dx:t?-1:1,dy:0,st:1,cd:0,stun:0,lunge:0,slide:0,tk:R(),think:0,anim:0,yc:0,off:false,rt:6.2,g:0,as:0,pc:0,ps:0,tc:0,sv:0,tried:0,ph:R()*9,e:fitPen(d.p,s[0]),jx:0,jy:0,kickT:0,joy:0}}
  ev(k,d={}){this.evq.push({k,...d})}
  s(p,i){return(p.d.s[i]-p.e*.6)/99}
  team(t){return this.ps.filter(p=>p.t===t&&!p.off)}
  kp(t){return this.ps[t*11]}
  get min(){return Math.min(this.half*45+9,Math.floor((this.half-1)*45+this.el/this.o.half*45)+1)}
  anchor(p){const m=p.t,b=this.ball,bx=(m?PL-b.x:b.x)/PL,by=m?PW-b.y:b.y,att=this.possT===m,men=this.T[m].mentality*.035;
    let x,y;if(p.i===0){x=clamp(2+bx*9,2,11);y=GY+(by-GY)*.12}
    else{x=PL*(p.fx*.55+bx*.5-.04+(att?.1:-.03)+men);y=p.fy*PW;y+=(by-y)*(att?.1:.28);
      if(att){x+=Math.sin(this.time*.55+p.ph)*4*(p.fx>.4?1:.4);y+=Math.cos(this.time*.42+p.ph*2)*4}}
    x=clamp(x,2,PL-3);y=clamp(y,2,PW-2);return m?[PL-x,PW-y]:[x,y]}
  offLine(t){const xs=this.team(1-t).map(p=>t?PL-p.x:p.x).sort((a,b)=>b-a);return Math.max(xs[1]||PL,t?PL-this.ball.x:this.ball.x,PL/2)}
  kickoff(t){this.st='set';this.rs={type:'kick',t,x:52.5,y:GY};this.possT=t;const b=this.ball;Object.assign(b,{x:52.5,y:GY,z:0,vx:0,vy:0,vz:0,target:null,last:null,prev:null});
    for(const p of this.ps){if(p.off)continue;let x=Math.min(PL*p.fx*.58+1,50),y=p.fy*PW;if(hyp(x-52.5,y-GY)<10&&p.t!==t)x=42;if(p.t){x=PL-x;y=PW-y}Object.assign(p,{x,y,vx:0,vy:0,stun:0,lunge:0,slide:0,dx:p.t?-1:1,dy:0,joy:0})}
    const k=this.team(t).sort((a,b)=>b.fx-a.fx)[0];k.x=52.5-(t?-.6:.6);k.y=GY;b.owner=k;this.setT=0;this.ev('whistle')}
  restart(type,t,x,y){this.st='dead';this.ball.owner=null;this.ball.target=null;this.possT=t;this.rs={type,t,x,y};this.dead=type==='corner'||type==='free'?1.8:1.3;
    const c=type==='gk'?this.kp(t):this.team(t).filter(p=>p.i).sort((a,b)=>hyp(a.x-x,a.y-y)-hyp(b.x-x,b.y-y))[0];this.rs.p=this.lockP&&this.lockP.t===t&&type!=='gk'&&R()<.5?this.lockP:c;if(type==='corner')this.stats[t].corners++;this.ev(type,{t})}
  place(){const r=this.rs,b=this.ball,p=r.p;Object.assign(b,{x:r.x,y:r.y,z:0,vx:0,vy:0,vz:0,owner:p,last:p,prev:null});p.x=r.x-(p.t?-.5:.5);p.y=r.y;
    const gx=p.t?0:PL,d=hyp(gx-p.x,GY-p.y)||1;p.dx=(gx-p.x)/d;p.dy=(GY-p.y)/d;if(r.type==='throw'){p.dx*=.5;p.dy=r.y<5?.9:-.9}p.stun=p.slide=p.lunge=0;this.st='set';this.setT=0}
  /* ---------- kicking ---------- */
  kick(p,vx,vy,vz,target){const b=this.ball;this.kid++;b.owner=null;b.vx=vx;b.vy=vy;b.vz=vz;b.z=Math.max(b.z,.1);b.prev=b.last;b.last=p;b.target=target||null;b.shot=null;p.cd=.38;p.kickT=.22;this.saved=false;this.offs=null;
    if(this.st==='set'){this.noOff=this.rs.type!=='free';this.st='play'}else this.noOff=false}
  passTo(p,q,mode){ // mode: 'pass' to feet, 'thru' into space, 'lob'
    const b=this.ball,f=p.t?-1:1,line=this.offLine(p.t),off=this.o.offside&&!(this.st==='set'&&this.rs.type!=='free')&&(p.t?PL-q.x:q.x)>line+.4&&(p.t?PL-q.x:q.x)>PL/2;
    let d=hyp(q.x-p.x,q.y-p.y),t=clamp(d/21,.2,1.5),lead=mode==='thru'?clamp(d*.35,5,11):0;
    let tx=q.x+q.vx*t*.8+f*lead,ty=q.y+q.vy*t*.8;tx=clamp(tx,2,PL-2);ty=clamp(ty,2,PW-2);d=hyp(tx-b.x,ty-b.y)||1;
    const sk=this.s(p,2),pr=this.press(p)<1.5?1.3:1,ai=p===this.ctl&&this.o.human?.8:p.t&&this.o.human?DIFFS[this.o.diff].err:1,er=gauss()*(.11-.09*sk)*pr*ai;
    const a=Math.atan2(ty-b.y,tx-b.x)+er;this.stats[p.t].pass++;p.ps++;
    if(mode==='lob'||(mode==='thru'&&d>24)){const tt=clamp(d/18,.7,1.9),v=d/tt*(1+gauss()*.06);this.kick(p,Math.cos(a)*v,Math.sin(a)*v,8*tt,q)}
    else{const v=clamp(8.5+d*.9,11,30);this.kick(p,Math.cos(a)*v,Math.sin(a)*v,.6,q)}
    if(off)this.offs=q;this.ev('pass')}
  shoot(p,pow,lat,head){const b=this.ball,gx=p.t?0:PL,d=hyp(gx-b.x,GY-b.y),sk=this.s(p,1),pr=this.press(p);
    const spd=(head?13:19+pow*13)*(.88+.18*sk),er=(.8+d*.125)*(1.28-sk)*(pr<1.6?1.5:1)*(pow>.9?1.5:1)*(p.t&&this.o.human?DIFFS[this.o.diff].err:1)*(head?1.3:1);
    const ty=GY+lat*3.05+gauss()*er,tz=Math.max(.15,.25+pow*1.55+gauss()*er*.55),dx=gx-b.x,dy=ty-b.y,dd=hyp(dx,dy),t=dd/spd;
    this.kick(p,dx/dd*spd,dy/dd*spd,(tz-b.z+8*t*t)/t);b.shot={p,pow,rolled:false};b.spin=(R()-.5)*2;this.stats[p.t].shots++;this.heat=1;this.ev('shot',{p,d,pow})}
  press(p){let m=99;for(const q of this.ps)if(q.t!==p.t&&!q.off&&q.stun<=0){const d=hyp(q.x-p.x,q.y-p.y);if(d<m)m=d}return m}
  lane(p,q){let m=9;const dx=q.x-p.x,dy=q.y-p.y,l=dx*dx+dy*dy||1;for(const o of this.ps)if(o.t!==p.t&&!o.off){const u=clamp(((o.x-p.x)*dx+(o.y-p.y)*dy)/l,0,1);if(u<.08)continue;const d=hyp(p.x+dx*u-o.x,p.y+dy*u-o.y)/(.55+u*.6);if(d<m)m=d}return m}
  // Best team-mate in the direction the player is pointing.
  findMate(p,dx,dy,mode){let b=null,bs=-1e9;const l=hyp(dx,dy)||1;dx/=l;dy/=l;for(const q of this.ps){if(q.t!==p.t||q===p||q.off)continue;const ex=q.x-p.x,ey=q.y-p.y,d=hyp(ex,ey);if(d<2)continue;const c=(ex*dx+ey*dy)/d;if(c<.25)continue;
      const s=c*c*34-Math.abs(d-(mode==='thru'?22:13))*.45+Math.min(this.lane(p,q),4)*1.4-(q.i?0:14)+(mode==='thru'?(p.t?-ex:ex)*.15:0);if(s>bs){bs=s;b=q}}
    if(!b){bs=1e9;for(const q of this.ps)if(q.t===p.t&&q!==p&&!q.off&&q.i){const d=hyp(q.x-p.x,q.y-p.y);if(d<bs){bs=d;b=q}}}return b}
  /* ---------- main step ---------- */
  step(dt,inp){if(this.done)return;this.time+=dt;this.heat+=((this.danger()-this.heat)*dt)*.7;const b=this.ball;
    if(this.st==='pen'){this.penStep(dt);return}
    if(this.st==='goal'||this.st==='break'){this.dead-=dt;this.celebrate(dt);if(this.dead<=0){if(this.st==='goal')this.kickoff(1-this.rs.t);else this.nextHalf()}return}
    if(this.st==='play'){this.el+=dt;if(b.owner)this.stats[b.owner.t].poss+=dt;
      if(this.el>=this.o.half){const near=b.x<24||b.x>81;if(!near&&!b.shot||this.el>this.o.half*1.09){this.endHalf();return}}}
    if(this.st==='dead'){this.dead-=dt;if(this.dead<=0)this.place()}
    if(this.st==='set')this.setT+=dt;
    if(this.o.human)this.pickCtl(dt);
    const chase=[this.chaser(0),this.chaser(1)];
    for(const p of this.ps){if(p.off)continue;p.cd-=dt;p.tk-=dt;p.stun-=dt;p.kickT-=dt;
      let dx=0,dy=0,sp=.75;const human=this.o.human&&p===this.ctl;
      if(p.slide>0){p.slide-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-1.5*dt;p.vy*=1-1.5*dt;this.slideHit(p);if(p.slide<=0)p.stun=.65;continue}
      if(p.stun>0){p.vx*=1-8*dt;p.vy*=1-8*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;continue}
      const taker=this.st==='set'&&b.owner===p;
      if(human&&inp){[dx,dy,sp]=this.human(p,inp,dt)}
      else if(b.owner===p){if(taker){this.aiSet(p);}else[dx,dy,sp]=this.aiBall(p,dt)}
      else[dx,dy,sp]=this.aiOff(p,chase,dt);
      if(b.owner!==p&&taker)continue;
      if(taker){if(dx||dy){const l=hyp(dx,dy);p.dx=dx/l;p.dy=dy/l}p.vx=p.vy=0;if(this.st==='set')continue}
      this.move(p,dx,dy,sp,dt)}
    this.separate();this.ballStep(dt)}
  move(p,dx,dy,sp,dt){const l=hyp(dx,dy),own=this.ball.owner===p;let mx=(5.1+this.s(p,0)*3.5)*(.8+.2*p.st)*(own?.91:1);if(p.t&&this.o.human)mx*=DIFFS[this.o.diff].sp;if(p.lunge>0){p.lunge-=dt;mx*=1.3;this.lungeHit(p)}if(this.st==='dead')mx*=1.35;
    let v=0;if(l>.01){v=mx*sp*Math.min(1,l);dx/=l;dy/=l}
    const ac=Math.min(1,dt*(own?7.5+this.s(p,3)*4:9));p.vx+=(dx*v-p.vx)*ac;p.vy+=(dy*v-p.vy)*ac;p.x=clamp(p.x+p.vx*dt,-3,PL+3);p.y=clamp(p.y+p.vy*dt,-3,PW+3);
    const q=hyp(p.vx,p.vy);p.anim+=q*dt;if(q>.6){const k=Math.min(1,dt*13);p.dx+=(p.vx/q-p.dx)*k;p.dy+=(p.vy/q-p.dy)*k;const n=hyp(p.dx,p.dy)||1;p.dx/=n;p.dy/=n}
    p.st=clamp(p.st+(sp>.9&&q>4?-dt*.055*(1.4-this.s(p,5)):dt*.045),.15,1)}
  separate(){const a=this.ps;for(let i=0;i<22;i++)for(let j=i+1;j<22;j++){const p=a[i],q=a[j];if(p.off||q.off)continue;const dx=q.x-p.x,dy=q.y-p.y,d=hyp(dx,dy);if(d<.9&&d>.001){const k=(.9-d)/2/d;p.x-=dx*k;p.y-=dy*k;q.x+=dx*k;q.y+=dy*k}}
    if(this.st==='set'||this.st==='dead'){const r=this.rs,min=r.type==='throw'?3:r.type==='kick'?9.2:8;for(const p of a)if(p.t!==r.t&&!p.off){const dx=p.x-r.x,dy=p.y-r.y,d=hyp(dx,dy)||1;if(d<min){p.x=r.x+dx/d*min;p.y=r.y+dy/d*min}if(r.type==='kick')p.x=p.t?Math.max(p.x,53):Math.min(p.x,52)}
      if(r.type==='kick')for(const p of a)if(p.t===r.t&&!p.off)p.x=p.t?Math.max(p.x,53):Math.min(p.x,52)}}
  danger(){const x=this.ball.x,n=Math.min(x,PL-x);return clamp(1-n/38,.15,.85)}
  /* ---------- who chases ---------- */
  ballAt(t){const b=this.ball,k=b.z>.6?.1:.6,f=(1-Math.exp(-k*t))/k;return[b.x+b.vx*f,b.y+b.vy*f]}
  reach(p){const mx=5.2+this.s(p,0)*3.4;for(let t=0;t<3.2;t+=.16){const[x,y]=this.ballAt(t);if(hyp(x-p.x,y-p.y)<mx*t+.6)return t+(p.stun>0?p.stun:0)}return 3.3+hyp(this.ball.x-p.x,this.ball.y-p.y)/8}
  chaser(t){const b=this.ball;let m=null,bs=1e9;for(const p of this.ps){if(p.t!==t||p.off||p.stun>.4)continue;if(!p.i&&!(hyp(b.x-p.x,b.y-p.y)<9&&!b.owner))continue;const s=b.owner?hyp(b.x+(t?-1:1)*-1.5-p.x,b.y-p.y):this.reach(p)-(b.target===p?.45:0);if(s<bs){bs=s;m=p}}return m}
  /* ---------- human ---------- */
  pickCtl(dt){this.swCd-=dt;if(this.lockP&&!this.lockP.off){this.ctl=this.lockP;return}const b=this.ball;
    if(b.owner&&b.owner.t===0){this.ctl=b.owner;return}
    if(b.target&&b.target.t===0&&!b.target.off&&!b.owner){this.ctl=b.target;return}
    if(this.st!=='play'||this.swCd>0)return;const c=this.chaser(0);if(c&&c.i&&c!==this.ctl){const f=p=>hyp(p.x-b.x,p.y-b.y);if(this.ctl.off||this.ctl.stun>.3||!this.ctl.i||f(this.ctl)>f(c)+5)this.ctl=c}}
  switchP(){if(this.lockP)return;const b=this.ball,l=this.team(0).filter(p=>p.i&&p!==this.ctl).sort((p,q)=>hyp(p.x-b.x+2,p.y-b.y)-hyp(q.x-b.x+2,q.y-b.y));if(l[0]){this.ctl=l[0];this.swCd=1.6}}
  human(p,I,dt){const b=this.ball,own=b.owner===p;let dx=I.x,dy=I.y,l=hyp(dx,dy);const fx=l>.2?dx:p.dx,fy=l>.2?dy:p.dy;
    if(own){
      if(I.shootDown&&!this.charging){this.charging=true;this.charge=0}
      if(this.charging)this.charge=Math.min(1,this.charge+dt*1.5);
      if(I.pass||(this.st==='set'&&this.setT>9)||(!p.i&&this.setT>9)){const q=this.findMate(p,fx,fy,'pass');this.charging=false;if(q){const wide=this.st==='set'&&this.rs.type==='corner';this.passTo(p,q,wide||(this.st==='set'&&hyp(q.x-p.x,q.y-p.y)>26)?'lob':'pass')}}
      else if(I.thru){const q=this.findMate(p,fx,fy,'thru');this.charging=false;if(q){const wide=p.x>82&&Math.abs(p.y-GY)>14;this.passTo(p,q,wide||this.st==='set'?'lob':'thru')}}
      else if(this.charging&&(I.shootUp||this.charge>=1)){const far=p.x<62;this.charging=false;if(far){const v=17+this.charge*9;this.kick(p,fx/hyp(fx,fy)*v,fy/hyp(fx,fy)*v,9+this.charge*3);this.ev('pass')}
        else{const k=this.kp(1);const lat=Math.abs(I.y)>.25?clamp(I.y*1.25,-1,1):(k.y>GY?-1:1)*.62;this.shoot(p,Math.max(.15,this.charge),lat)}}
      return[dx,dy,I.sprint&&p.st>.2?1:.74]}
    this.charging=false;
    if(b.owner&&b.owner.t===0){if(I.pass&&this.lockP){const o=b.owner;if(o.i&&this.st==='play'&&hyp(o.x-p.x,o.y-p.y)<45){this.passTo(o,p,'pass')}}}
    else if(this.st==='play'){if(I.pass&&b.owner)this.switchP();
      if(b.owner&&b.owner.t===1){if(I.shootDown&&p.tk<=0){p.lunge=.32;p.tk=.55;p.hit=false}
        else if(I.thru&&p.tk<=0){this.doSlide(p,fx,fy)}}
      else if(!b.owner&&I.shootDown&&hyp(b.x-p.x,b.y-p.y)<1.6&&p.cd<=0){p.cd=.3;if(p.x>78)this.shoot(p,.55,clamp(I.y*1.2,-1,1));else this.kick(p,fx*20,fy*20,7)}}
    if(!b.owner&&this.st==='play'&&(b.target===p||hyp(b.x-p.x,b.y-p.y)<4)&&(l<.25||b.target===p)){const t=Math.min(this.reach(p),2.5),[x,y]=this.ballAt(t),ex=x-p.x,ey=y-p.y,d=hyp(ex,ey)||1,k=Math.min(1,d/.7);
      const w=l<.25?0:.35;return[ex/d*k*(1-w)+dx*w,ey/d*k*(1-w)+dy*w,1]}
    return[dx,dy,I.sprint&&p.st>.2?1:.78]}
  doSlide(p,fx,fy){const l=hyp(fx,fy)||1;p.slide=.48;p.tk=1.6;p.hit=false;p.vx=fx/l*10.5;p.vy=fy/l*10.5;p.dx=fx/l;p.dy=fy/l;this.ev('slide',{p})}
  win(p,o,clean){this.stats[p.t].tackles++;p.tc++;p.rt+=.14;o.rt-=.04;o.stun=.42;o.cd=.5;this.ball.last=p;this.ball.target=null;this.kid++;this.ev('tackle',{p});
    if(clean){this.take(p)}else{const b=this.ball;b.owner=null;b.vx=p.dx*7+gauss()*3;b.vy=p.dy*7+gauss()*3;b.z=.1;b.vz=1}}
  lungeHit(p){const o=this.ball.owner;if(p.hit||!o||o.t===p.t||this.st!=='play')return;if(hyp(this.ball.x-p.x,this.ball.y-p.y)<1.45){p.hit=true;if(!o.i)return;
      const h=this.o.human&&p===this.ctl,ch=.5+(this.s(p,4)-this.s(o,3))*.75+(this.s(p,5)-this.s(o,5))*.2+(h?.1:0)+(this.o.human&&p.t?(this.o.diff-2)*.05:0);
      if(R()<ch)this.win(p,o,R()<.55);else if(R()<.11)this.foul(p,o,false);else{p.stun=.42;this.ev('beat',{p:o})}}}
  slideHit(p){const o=this.ball.owner;if(p.hit||this.st!=='play')return;const db=hyp(this.ball.x-p.x,this.ball.y-p.y);
    if(o&&o.t!==p.t&&o.i&&(db<1.5||hyp(o.x-p.x,o.y-p.y)<1.1)){p.hit=true;const behind=o.dx*p.dx+o.dy*p.dy>.55;if(R()<(behind?.55:.16))this.foul(p,o,true);else this.win(p,o,R()<.3)}
    else if(!o&&db<1.3&&this.ball.z<1){p.hit=true;this.kick(p,p.dx*14,p.dy*14,2)}}
  foul(p,o,hard){const t=o.t;this.stats[p.t].fouls++;p.rt-=.25;o.stun=.9;this.heat=.9;const r=R();let card=null;if(r<(hard?.38:.1)){card='yellow';p.yc++;if(p.yc>1||(hard&&r<.03)){card='red';if(p.i&&!(this.lockP===p))p.off=true;p.rt-=1.2}this.cards.push({t:p.t,n:p.d.n,id:p.d.id,c:card,m:this.min})}
    this.ev('foul',{p,card});const x=clamp(o.x,1,PL-1),y=clamp(o.y,1,PW-1),ax=t?x:PL-x;if(ax<16.5&&Math.abs(y-GY)<20.1){this.startPen(t);this.ev('penalty',{t})}else this.restart('free',t,x,y)}
  /* ---------- AI on the ball ---------- */
  aiSet(p){if(this.o.human&&p===this.ctl)return;const r=this.rs;if(this.setT<(r.type==='kick'?.6:.9))return;const gx=p.t?0:PL,d=hyp(gx-p.x,GY-p.y);
    if(r.type==='free'&&d<27&&R()<.75){this.shoot(p,.6,pick([-1,1])*.85);return}
    if(r.type==='corner'){const l=this.team(p.t).filter(q=>q!==p&&q.i&&Math.abs(q.x-gx)<20);if(l.length){this.passTo(p,pick(l),'lob');return}}
    const q=this.bestPass(p,true);if(q)this.passTo(p,q.q,hyp(q.q.x-p.x,q.q.y-p.y)>24?'lob':'pass')}
  bestPass(p,force){const f=p.t?-1:1,line=this.offLine(p.t);let b=null;for(const q of this.ps){if(q.t!==p.t||q===p||q.off||(!q.i&&!force))continue;const d=hyp(q.x-p.x,q.y-p.y);if(d<4||d>42)continue;const qx=p.t?PL-q.x:q.x;if(this.o.offside&&qx>line+.2&&qx>PL/2&&R()<.93)continue;
      const ln=this.lane(p,q),op=this.press(q),pr=(q.x-p.x)*f;const s=clamp(pr,-12,22)*.07+Math.min(op,8)*.14+Math.min(ln,4)*.42-Math.abs(d-14)*.045-(q.i?0:1.5)+(R()-.5)*.5;if(!b||s>b.s)b={q,s,ln,pr,d}}return b}
  aiBall(p,dt){const f=p.t?-1:1,gx=p.t?0:PL,D=this.o.human&&p.t?DIFFS[this.o.diff]:DIFFS[3],d=hyp(gx-p.x,GY-p.y),pr=this.press(p);p.think-=dt;
    if(!p.i){p.hold=(p.hold||0)+dt;if(p.hold>1.1){const q=this.bestPass(p,true);p.hold=0;if(q)this.passTo(p,q.q,q.d>25||q.ln<2?'lob':'pass');else this.kick(p,f*22,gauss()*6,11)}return[0,0,0]}
    if(p.think<=0){p.think=D.re+R()*.3;const ang=Math.abs(p.y-GY)/(Math.abs(gx-p.x)+1);
      let sc=d<11?.95:d<17?.75:d<22?.45:d<30?.22*(1+this.s(p,1)):0;if(ang>1.5)sc*=.3;
      if(R()<sc){const k=this.kp(1-p.t);this.shoot(p,.35+R()*.45,(k.y>GY?-1:1)*(.55+R()*.45));return[0,0,0]}
      const deep=(p.t?PL-p.x:p.x)>84&&Math.abs(p.y-GY)>12;if(deep&&R()<.55){const l=this.team(p.t).filter(q=>q!==p&&q.i&&Math.abs(q.x-gx)<19&&Math.abs(q.y-GY)<13);if(l.length){this.passTo(p,pick(l),R()<.65?'lob':'pass');return[0,0,0]}}
      const b=this.bestPass(p);if(b){p.hold=(p.hold||0)+1;const need=(pr<1.5?1.2:pr<2.8?2.3:3.3)-Math.min(p.hold,8)*.1;if(b.s>need-(R()<.16?.8:0)&&b.ln>1.1){const ahead=b.pr>6&&b.q.fx>.45&&R()<.34;this.passTo(p,b.q,ahead?'thru':b.d>33?'lob':'pass');return[0,0,0]}}
      if(pr<1.5&&(p.t?PL-p.x:p.x)<22){this.kick(p,f*19,(p.y>GY?1:-1)*7,10);this.ev('clear',{p});return[0,0,0]}
      // pick a dribbling line: towards goal, bending away from whoever is in front
      let tx=gx-p.x,ty=(GY-p.y)*(d<30?1:.25);const l=hyp(tx,ty)||1;tx/=l;ty/=l;for(const q of this.ps)if(q.t!==p.t&&!q.off){const ex=q.x-p.x,ey=q.y-p.y,e=hyp(ex,ey);if(e<6&&ex*tx+ey*ty>-.5){const k=(6-e)/6*1.5;tx-=ex/e*k*.55;ty-=ey/e*k}}
      if(p.y<4)ty+=.8;if(p.y>PW-4)ty-=.8;if((p.t?p.x:PL-p.x)<3)tx-=f*.8;p.jx=tx;p.jy=ty}
    return[p.jx,p.jy,pr<7||d<35?.98:.78]}
  /* ---------- AI off the ball ---------- */
  aiOff(p,ch,dt){const b=this.ball,f=p.t?-1:1,go=(x,y,sp,ease=1.2)=>{const ex=x-p.x,ey=y-p.y,d=hyp(ex,ey);if(d<.25)return[0,0,0];const k=Math.min(1,d/ease);return[ex/d*k,ey/d*k,sp]};
    if(!p.i&&this.st==='play')return this.keeper(p,dt,go);
    if(this.st==='dead'||this.st==='set'){const r=this.rs;if(r.p===p&&this.st==='dead')return go(r.x-f*.5,r.y,1);
      if(r.type==='corner'&&p.i){const att=p.t===r.t,gx=r.t?0:PL,s=r.t?1:-1;if(att?p.fx>.45||p.slot==='CB':p.fx<.8){const k=p.i;return go(gx+s*(att?4.5:3)+s*(k*37%8),GY-9+(k*53%18),.95)}}
      if(r.type!=='kick'){const[x,y]=this.anchor(p);return go(x,y,.8,3)}return[0,0,0]}
    const press=ch[p.t]===p;
    if(!b.owner){if(press||b.target===p){const t=Math.min(this.reach(p),2.6),[x,y]=this.ballAt(t);return go(clamp(x,-1,PL+1),clamp(y,-1,PW+1),1,.5)}}
    else if(b.owner.t!==p.t&&b.owner.i){const o=b.owner;
      if(press){const mate=this.o.human&&!p.t;const D=this.o.human&&p.t?DIFFS[this.o.diff]:DIFFS[3],d=hyp(o.x-p.x,o.y-p.y);
        if(d<1.7&&p.tk<=0&&p.lunge<=0){p.tk=D.tk*(mate?1.7:1)*(.7+R()*.7);if(R()<D.ac){p.lunge=.3;p.hit=false}}
        const gx=p.t?PL:0,l=hyp(gx-o.x,GY-o.y)||1,back=clamp(d*.4,.9,4.5);return go(o.x+o.vx*.25+(gx-o.x)/l*back,o.y+o.vy*.25+(GY-o.y)/l*back,1,.6)}
      // mark: shade the anchor towards the nearest attacker, goal side
      let[x,y]=this.anchor(p);if(p.fx<.6){let m=null,md=11;for(const q of this.ps)if(q.t!==p.t&&!q.off&&q.i&&q!==o){const d=hyp(q.x-x,q.y-y);if(d<md){md=d;m=q}}if(m){x+=(m.x-f*2.6-x)*.45;y+=(m.y-y)*.45}}
      return go(x,y,hyp(x-p.x,y-p.y)>7?1:.75,2.5)}
    let[x,y]=this.anchor(p);
    if(b.owner&&b.owner.t===p.t&&p.i){const line=this.offLine(p.t),px=p.t?PL-p.x:p.x;p.run=(p.run||0)-dt;
      if(p.fx>.6&&p.run<-3-p.ph*.4&&(p.t?PL-b.x:b.x)>38){p.run=1.7}
      let tx=p.t?PL-x:x;if(p.run>0){tx=px+12;y+=(GY-y)*.35}if(p.fx>.6&&(p.t?PL-b.x:b.x)>78)tx=Math.max(tx,92);tx=Math.min(tx,line-.6);x=p.t?PL-tx:tx;
      // drift off markers so there is always a short option
      for(const q of this.ps)if(q.t===p.t&&q!==p&&!q.off){const d=hyp(q.x-x,q.y-y);if(d<6&&d>.1){x+=(x-q.x)/d*(6-d)*.5;y+=(y-q.y)/d*(6-d)*.5}}
      return go(x,clamp(y,2,PW-2),p.run>0?1:.74,2)}
    return go(x,y,hyp(x-p.x,y-p.y)>9?1:.72,2.5)}
  keeper(p,dt,go){const b=this.ball,gx=p.t?PL:0,f=p.t?-1:1,g=p.d.o/99-(p.e>20?.35:0);
    if(b.shot&&!b.owner&&b.shot.p.t!==p.t&&(b.vx*-f)>4){const tt=Math.abs((p.x-b.x)/b.vx),yc=b.y+b.vy*tt;p.react=(p.react||0)+dt;if(p.react>.3-.2*g){const d=yc-p.y,sp=3.6+g*4.2;const m=clamp(d,-sp*dt,sp*dt);p.y+=m;p.dive=Math.abs(d)>.8?Math.sign(d):0;p.vx=p.vy=0}return[0,0,0]}
    p.react=0;p.dive=0;const d=hyp(b.x-gx,b.y-GY);
    if(!b.owner&&d<15&&this.reach(p)<Math.min(...this.team(1-p.t).map(q=>this.reach(q)))-.05){const[x,y]=this.ballAt(Math.min(this.reach(p),2));return go(x,y,1,.4)}
    const o=b.owner;if(o&&o.t!==p.t&&d<13&&Math.abs(o.y-GY)<9&&this.team(p.t).every(q=>!q.i||hyp(q.x-o.x,q.y-o.y)>1.7||Math.abs(q.x-gx)>Math.abs(o.x-gx)))return go(o.x,o.y,.95,.5);
    const out=clamp(d*.11,.7,d>50?9:3.6),l=d||1;return go(gx+(b.x-gx)/l*out,GY+(b.y-GY)/l*out,.85,.8)}
  /* ---------- ball ---------- */
  take(p){const b=this.ball,prev=b.last;if(this.offs===p&&!this.noOff){this.offs=null;this.ev('offside',{p});this.restart('free',1-p.t,clamp(p.x,2,PL-2),p.y);return}
    if(prev&&prev!==p&&prev.t===p.t&&b.target){this.stats[p.t].passOk++;prev.pc++;prev.rt+=.025}else if(prev&&prev.t!==p.t&&b.target){p.rt+=.07;prev.rt-=.03}
    if(prev!==p)b.prev=prev;b.owner=p;b.last=p;b.target=null;b.shot=null;b.z=0;b.vx=b.vy=b.vz=0;p.hold=0;p.think=.12+R()*.2;this.possT=p.t;this.offs=null;this.setT=0}
  ballStep(dt){const b=this.ball;
    if(b.owner){const o=b.owner;if(this.st==='set'){return}const q=hyp(o.vx,o.vy),r=.55+.28*Math.abs(Math.sin(o.anim*1.5))*Math.min(1,q/5);b.x+=(o.x+o.dx*r-b.x)*Math.min(1,dt*22);b.y+=(o.y+o.dy*r-b.y)*Math.min(1,dt*22);b.spin+=q*dt;this.bounds();return}
    if(this.st==='dead'){b.vx*=1-3*dt;b.vy*=1-3*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z=Math.max(0,b.z-6*dt);if(this.dead<.5&&this.rs.type!=='goal'){b.x+=(this.rs.x-b.x)*dt*9;b.y+=(this.rs.y-b.y)*dt*9}return}
    const ox=b.x;b.vz-=16*dt;b.z+=b.vz*dt;if(b.z<0){b.z=0;b.vz=b.vz<-1.5?-b.vz*.5:0;if(b.vz)this.ev('bounce')}
    const v=hyp(b.vx,b.vy);if(v>.05){const dr=b.z>.15?.12*v:(.6*v+1)*(this.o.weather==='rain'?.82:this.o.weather==='snow'?1.25:1),k=Math.max(0,v-dr*dt)/v;b.vx*=k;b.vy*=k}
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.spin+=v*dt;
    if(b.shot){const k=this.kp(1-b.shot.p.t),dist=hyp(b.x-k.x,b.y-k.y);if(!k.off&&!b.shot.rolled&&dist<1.35&&b.z<2.7&&k.cd<=0){b.shot.rolled=true;const g=k.d.o/99-(k.e>20?.35:0),sh=b.shot.p;this.stats[sh.t].on++;
        if(R()<.29+g*.66-(v-19)*.019-(dist>.8?.14:0)){this.stats[k.t].saves++;k.sv++;k.rt+=.3;this.ev('save',{p:k,sh});this.heat=1;if(v<22&&R()<.65){b.target=null;this.take(k)}else{const f=k.t?-1:1;b.last=k;b.shot=null;b.target=null;b.vx=(R()<.45?-f*6:f*(4+R()*6));b.vy=(b.y>GY?1:-1)*(5+R()*6);b.vz=3;k.cd=.5}return}}}
    // posts and bar
    for(const gx of[0,PL])if((ox-gx)*(b.x-gx)<0||Math.abs(b.x-gx)<.12)if(b.z<BAR+.15&&(Math.abs(Math.abs(b.y-GY)-GH)<.16||(Math.abs(b.y-GY)<GH&&Math.abs(b.z-BAR)<.13))&&v>6){b.x=ox;b.vx*=-.55;b.vy+=gauss()*3;b.target=null;this.ev('post');this.heat=1}
    this.bounds();if(this.st!=='play'||b.owner)return;
    let n=null,nd=9;for(const p of this.ps){if(p.off||p.cd>0||p.stun>0||p.slide>0)continue;const d=hyp(b.x-p.x,b.y-p.y),r=(p.i?.92:1.15)+(b.target===p?.35:0);if(d<r&&d<nd){nd=d;n=p}}
    if(!n)return;
    if(!n.i&&b.z<2.6&&!(b.shot&&b.shot.p.t!==n.t)){if(Math.abs(n.x-(n.t?PL:0))<17){this.take(n);return}}
    if(b.z>1.25&&b.z<2.5&&n.i){if(n.tried===this.kid)return;n.tried=this.kid;if(R()>.55+this.s(n,5)*.35)return;const f=n.t?-1:1,gx=n.t?0:PL,d=hyp(gx-n.x,GY-n.y);this.ev('header');
      if(this.offs===n&&!this.noOff){this.take(n);return}
      if(b.target&&b.last.t===n.t){this.stats[n.t].passOk++;b.last.pc++}
      if(d<14)this.shoot(n,.25+R()*.3,(R()*2-1)*.95,true);else if(this.o.human&&n===this.ctl||b.target===n){b.vx*=.25;b.vy*=.25;b.vz=-1;b.z=1.1}else this.kick(n,f*(9+R()*5),gauss()*7,4);return}
    if(b.z>1.25)return;
    if(v>15&&b.target!==n&&b.last&&b.last!==n){if(n.tried===this.kid)return;n.tried=this.kid;const c=clamp(.95-v*.034,.08,.5);if(R()>c)return;if(v>20){b.vx*=-.2;b.vy=b.vy*.3+gauss()*6;b.vz=2;b.last=n;b.target=null;b.shot=null;this.ev('block',{p:n});return}}
    this.take(n)}
  bounds(){const b=this.ball;if(this.st!=='play')return;
    if(b.x<-.1||b.x>PL+.1){const at=b.x>50?0:1,inG=Math.abs(b.y-GY)<GH&&b.z<BAR;if(inG){this.goal(at);return}
      const lt=b.last?b.last.t:0;if(b.shot){this.ev('miss',{p:b.shot.p})}if(lt===at)this.restart('gk',1-at,at?6:PL-6,GY+(b.y>GY?4:-4));else this.restart('corner',at,at?.6:PL-.6,b.y>GY?PW-.6:.6)}
    else if(b.y<-.1||b.y>PW+.1)this.restart('throw',b.last?1-b.last.t:0,clamp(b.x,1,PL-1),b.y<0?.2:PW-.2)}
  goal(t,pen){const b=this.ball;let s=pen||b.last;let og=false;if(!pen){if(b.shot)s=b.shot.p;else if(s&&s.t!==t&&b.prev&&b.prev.t===t&&false)s=b.prev;og=s.t!==t}
    this.score[t]++;let as=null;if(!og){s.g++;s.rt+=1.15;if(!pen&&b.prev&&b.prev!==s&&b.prev.t===t){as=b.prev;as.as++;as.rt+=.75}}else s.rt-=1;if(!pen&&b.shot&&!b.shot.rolled)this.stats[t].on++;
    for(const p of this.team(1-t))if(p.i<5)p.rt-=.22;for(const p of this.team(t))p.rt+=.08;
    this.goals.push({t,n:s.d.n,id:s.d.id,m:this.min,as:as&&as.d.id,asn:as&&as.d.n,og,pen:!!pen});this.scorer=s;this.st='goal';this.dead=4;this.rs={t,type:'goal'};b.vx*=.15;b.vy*=.2;b.shot=null;this.heat=1;this.ev('goal',{t,p:s,as,og})}
  celebrate(dt){const b=this.ball;b.z=Math.max(0,b.z-5*dt);if(b.x>PL)b.x=Math.min(b.x+b.vx*dt,PL+1.7);if(b.x<0)b.x=Math.max(b.x+b.vx*dt,-1.7);if(this.st!=='goal')return;const s=this.scorer,t=this.rs.t,cx=t?8:97,cy=s.y>GY?63:5;
    for(const p of this.ps){if(p.off)continue;p.slide=p.lunge=0;p.stun=0;if(p.t===t&&p.i){const q=p===s||s.t!==t?[cx,cy]:[s.x+Math.cos(p.i*2)*2.4,s.y+Math.sin(p.i*2)*2.4],ex=q[0]-p.x,ey=q[1]-p.y,d=hyp(ex,ey);p.joy=d<5?1:0;this.move(p,d>.6?ex/d:0,d>.6?ey/d:0,d<40?.95:.6,dt)}else this.move(p,0,0,0,dt)}this.separate()}
  endHalf(){this.ev('whistle',{long:1});this.ball.owner=null;this.st='break';this.dead=this.half===1?2:1.6;this.ev(this.half===1?'half':'full')}
  nextHalf(){if(this.half===1){this.half=2;this.el=0;for(const p of this.ps)p.st=Math.min(1,p.st+.35);this.kickoff(1);this.ev('second')}
    else if(this.o.ko&&this.score[0]===this.score[1]&&!this.pens){this.shootout()}else this.finish()}
  finish(){this.done=true;this.ev('end')}
  /* ---------- penalties: both in play and shoot-outs share one scene ---------- */
  startPen(t){const p=this.lockP&&this.lockP.t===t?this.lockP:this.team(t).filter(q=>q.i).sort((a,b)=>b.d.s[1]-a.d.s[1])[0];this.st='pen';this.ball.owner=null;this.pen={t,p,ph:'aim',tm:0,single:true}}
  shootout(){this.pens=[[],[]];this.order=[0,1].map(t=>this.team(t).filter(q=>q.i).sort((a,b)=>b.d.s[1]-a.d.s[1]));this.st='pen';this.ball.owner=null;this.ev('shootout');this.nextPen(0)}
  nextPen(t){const n=this.pens[t].length,o=this.order[t];this.pen={t,p:o[n%o.length],ph:'aim',tm:0,single:false}}
  needle(){return Math.sin(this.pen.tm*4.2)}
  penTap(z){const k=this.pen;if(!k||k.ph!=='aim'||!this.o.human)return;if(k.t===0){if(k.tm>.35)this.penGo(z,Math.abs(this.needle()),ri(0,5))}else if(k.dive==null)k.dive=z}
  penGo(z,miss,dive){const k=this.pen,sk=this.s(k.p,1),g=this.kp(1-k.t).d.o/99,hi=z<3;k.z=z;k.dv=dive;k.ph='fly';k.tm=0;
    const off=R()<clamp(miss*.5+(hi?.07:0)-.28*sk+.06,.015,.6),same=z===dive,col=z%3===dive%3;k.res=off?'miss':same&&R()<.55+g*.4?'save':!same&&col&&R()<.15+g*.25?'save':'goal';this.ev('shot',{p:k.p,d:11,pow:.7})}
  penStep(dt){const k=this.pen,hum=this.o.human;k.tm+=dt;if(k.ph==='aim'){if(k.t===0&&hum){if(k.tm>10)this.penGo(ri(0,5),.5,ri(0,5))}else if(k.tm>(hum?3:1))this.penGo(ri(0,5),R()*.5,k.dive==null?ri(0,5):k.dive)}
    else if(k.ph==='fly'&&k.tm>.55){k.ph='done';k.tm=0;this.heat=1;this.ev(k.res==='goal'?'pengoal':k.res==='save'?'save':'miss',{t:k.t,p:k.res==='save'?this.kp(1-k.t):k.p,sh:k.p})}
    else if(k.ph==='done'&&k.tm>1.5){if(k.single){const t=k.t;this.pen=null;if(k.res==='goal'){this.ball.x=t?-1:PL+1;this.ball.y=GY;k.p.x=t?11:94;k.p.y=GY;this.goal(t,k.p)}else{this.stats[t].shots++;k.p.rt-=.5;this.restart('gk',1-t,t?6:PL-6,GY+4)}}
      else{this.pens[k.t].push(k.res==='goal'?1:0);const[a,b]=this.pens,s=x=>x.reduce((p,c)=>p+c,0),A=s(a),B=s(b),la=Math.max(0,5-a.length),lb=Math.max(0,5-b.length);if(a.length<=5&&b.length<=5?(A>B+lb||B>A+la):(a.length===b.length&&A!==B)||Math.abs(A-B)>1)this.finish();else if(a.length>=5&&a.length===b.length&&A!==B)this.finish();else this.nextPen(1-k.t)}}}
  sub(t,outId,inP){if(!this.subs[t])return false;const p=this.ps.find(q=>q.t===t&&q.d.id===outId&&!q.off);if(!p)return false;const old={d:p.d,rt:p.rt,g:p.g,as:p.as,sv:p.sv,t};(this.gone=this.gone||[]).push(old);this.T[t].bench=this.T[t].bench.filter(q=>q!==inP);p.d=inP;p.e=fitPen(inP.p,p.slot);p.st=1;p.rt=6.2;p.g=p.as=p.sv=p.yc=0;this.subs[t]--;this.ev('sub',{t,p});return true}
  result(){const all=this.ps.concat(this.gone||[]).map(p=>({id:p.d.id,n:p.d.n,t:p.t,r:clamp(Math.round(p.rt*10)/10,3,10),g:p.g,as:p.as,sv:p.sv,tc:p.tc||0,pos:p.d.p}));const w=this.score[0]===this.score[1]?null:this.score[0]>this.score[1]?0:1;for(const p of all)if(p.t===w)p.r=Math.min(10,Math.round((p.r+.3)*10)/10);
    return{g:this.score.slice(),pens:this.pens?this.pens.map(x=>x.reduce((a,c)=>a+c,0)):null,ev:this.goals.map(g=>({t:g.t,m:g.m,id:g.og?null:g.id,n:g.n+(g.og?' (og)':g.pen?' (pen)':''),as:g.as})),ratings:all.sort((a,b)=>b.r-a.r),stats:this.stats,cards:this.cards}}
}
