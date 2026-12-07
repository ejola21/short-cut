// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><canvas id=\"cv\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"tag\" id=\"tag\">HOURGLASS · 92</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"900\">신청은 오늘까지</div>\n<div class=\"bigw\" id=\"bigw\"><span class=\"big\" data-slot=\"big\" data-w=\"950\">곧 마감</span></div>\n<div class=\"left\" id=\"left\" data-slot=\"left\" data-fit=\"940\"><em>오늘 밤 12시</em>에 닫아요</div>\n</div>",
  "defaults": {
    "top": "신청은 오늘까지",
    "big": "곧 마감",
    "left": "{오늘 밤 12시}에 닫아요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M; const g=$("#cv").getContext("2d"), rnd=M.rand(92);
    // 유리 모양: 목(y 760)에서 멀어질수록 넓어진다. 안쪽 반폭 hwIn(y)
    const NECK=760, HH=320, hw=y=>14+186*Math.pow(Math.sin(Math.min(1,Math.abs(y-NECK)/HH)*Math.PI/2),1.25), hwIn=y=>Math.max(hw(y)-10,5);
    const glass=ins=>{g.beginPath(); for(let y=NECK-HH+ins;y<=NECK+HH-ins;y+=8) g.lineTo(540-Math.max(hw(y)-ins,5),y); g.lineTo(540-Math.max(hw(NECK+HH-ins)-ins,5),NECK+HH-ins); for(let y=NECK+HH-ins;y>=NECK-HH+ins;y-=8) g.lineTo(540+Math.max(hw(y)-ins,5),y); g.lineTo(540+Math.max(hw(NECK-HH+ins)-ins,5),NECK-HH+ins); g.closePath();};
    // 모래 양(넓이)에서 윗면 높이·아래 더미 높이를 거꾸로 찾는다
    const SG=55, SL=.5, surf=(dx,ys,dip)=>ys+dip*Math.exp(-dx*dx/(2*SG*SG)), mound=(dx,py)=>py+SL*(Math.sqrt(dx*dx+900)-30);
    const topArea=(ys,dip)=>{let a=0; for(let y=452;y<NECK;y+=4){ if(y<=ys) continue; const w=hwIn(y); a+=y>=ys+dip?2*w:2*Math.max(0,w-SG*Math.sqrt(2*Math.log(dip/(y-ys))));} return a*4;};
    const botArea=py=>{let a=0; for(let y=Math.max(py,NECK);y<1070;y+=4){const q=(y-py)/SL+30; a+=2*Math.min(Math.sqrt(Math.max(0,q*q-900)),hwIn(y));} return a*4;};
    const solve=(f,target,lo,hi)=>{for(let i=0;i<18;i++){const m=(lo+hi)/2; f(m)>target?lo=m:hi=m;} return (lo+hi)/2;};
    const FULL=topArea(430,1);
    // 모래 알갱이 수백 개(처음 값만): 위·아래 통 안의 점, 떨어지는 줄기, 튀는 알, 윗면을 미끄러지는 알
    const GT=[], GB=[], FALL=[], SPL=[], SLIDE=[], TONE=["#E9C46F","#FFFFFF","#F6D98F","#D9AE55"];
    while(GT.length<900){const y=452+rnd()*306, dx=(rnd()*2-1)*200; if(Math.abs(dx)<hwIn(y)-3) GT.push({dx,y,r:1.6+rnd()*2,c:TONE[Math.floor(rnd()*4)]});}
    while(GB.length<900){const y=764+rnd()*306, dx=(rnd()*2-1)*200; if(Math.abs(dx)<hwIn(y)-3) GB.push({dx,y,r:1.6+rnd()*2,c:TONE[Math.floor(rnd()*4)]});}
    for(let i=0;i<80;i++) FALL.push({o:rnd(), j:rnd()-.5, r:2+rnd()*2.4});
    for(let i=0;i<70;i++) SPL.push({o:rnd(), d:rnd()<.5?-1:1, far:40+rnd()*120, h:14+rnd()*44, r:1.8+rnd()*2.2});
    for(let i=0;i<46;i++) SLIDE.push({o:rnd(), d:i%2?-1:1, r:2+rnd()*2});
    const rr=(x,y,w,h,r)=>{g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); g.fill();};
    // 크기가 변하는(scale) 큰 글자는 변형과 무관한 offsetWidth 로 직접 맞춘다(글꼴이 다 온 뒤 한 번 더)
    const fitOwn=()=>$$("[data-w]").forEach(el=>{const max=+el.dataset.w; if(!el.dataset.fs) el.dataset.fs=parseFloat(getComputedStyle(el).fontSize); let fs=+el.dataset.fs, n=0; el.style.fontSize=fs+"px"; while(el.offsetWidth>max&&n++<70){fs*=.95; el.style.fontSize=fs+"px";}});
    M.defer(); fitOwn(); const go=()=>{fitOwn(); M.finish(); M.render(M.time||0);};
    Promise.all(["800 40px Pretendard","900 40px Pretendard"].map(f=>document.fonts.load(f,"가A1").catch(()=>0))).then(()=>document.fonts.ready).then(go,go);
    M.render=t=>{ M.time=t;
      $("#tag").style.opacity=.5*prog(t,.1,.4);
      const run=clamp((t-.55)/5.95), f=.82-.6*run, dip=10+48*clamp((t-.55)/1.4), ys=solve(v=>topArea(v,dip),f*FULL,440,775), py=solve(botArea,(.94-f)*FULL,690,1076);
      const tick=t>1.3?Math.exp(-5*((t-1.3)%1))*Math.sin(((t-1.3)%1)*26)*.022:0, flip=back(prog(t,.02,.55)), pop=out(prog(t,0,.3));
      g.clearRect(0,0,1080,1920);
      g.fillStyle="rgba(60,34,6,.2)"; g.beginPath(); g.ellipse(540,1150,300*pop,26*pop,0,0,6.2832); g.fill();
      g.save(); g.translate(540,NECK); g.rotate((1-flip)*Math.PI+tick); g.scale(lerp(.8,1,pop),lerp(.8,1,pop)); g.translate(-540,-NECK); g.globalAlpha=pop;
      // 기둥과 유리
      g.fillStyle="#22140A"; rr(302,436,16,648,8); rr(762,436,16,648,8);
      glass(0); g.fillStyle="#3B2612"; g.fill();
      g.save(); glass(10); g.clip();
      // 위 통: 가운데가 패인 윗면 아래를 채운다
      g.fillStyle="#FFEBB5"; g.beginPath(); for(let dx=-210;dx<=210;dx+=10) g.lineTo(540+dx,surf(dx,ys,dip)); g.lineTo(750,NECK+4); g.lineTo(330,NECK+4); g.closePath(); g.fill();
      for(const p of GT){ if(p.y>surf(p.dx,ys,dip)+4){g.fillStyle=p.c; g.beginPath(); g.arc(540+p.dx,p.y,p.r,0,6.2832); g.fill();} }
      // 아래 통: 쌓이는 더미
      g.fillStyle="#FFEBB5"; g.beginPath(); for(let dx=-210;dx<=210;dx+=10) g.lineTo(540+dx,mound(dx,py)); g.lineTo(750,1076); g.lineTo(330,1076); g.closePath(); g.fill();
      for(const p of GB){ if(p.y>mound(p.dx,py)+4){g.fillStyle=p.c; g.beginPath(); g.arc(540+p.dx,p.y,p.r,0,6.2832); g.fill();} }
      // 떨어지는 줄기와 알갱이
      if(t>.55){const head=Math.min(py+4,NECK+(t-.55)*(t-.55)*2600); g.fillStyle="#FFEBB5"; g.fillRect(536.5,NECK-12,7,head-NECK+12);
        for(const p of FALL){const q=(t*2.3+p.o)%1, y=lerp(NECK-4,py,q*q*.6+q*.4); if(y>head) continue; g.fillStyle=q>.5?"#FFFFFF":"#F6D98F"; g.beginPath(); g.arc(540+p.j*(7+q*14),y,p.r,0,6.2832); g.fill();}
        if(head>=py) for(const p of SPL){const q=(t*1.7+p.o)%1, dx=p.d*q*p.far, y=mound(dx,py)-4*q*(1-q)*p.h-2; g.globalAlpha=pop*(1-q); g.fillStyle="#FFF6DC"; g.beginPath(); g.arc(540+dx,y,p.r,0,6.2832); g.fill();}
        g.globalAlpha=pop;
        for(const p of SLIDE){const q=(t*.75+p.o)%1, dx=p.d*(hwIn(ys+dip*.3)-8)*(1-q)*(1-q); g.globalAlpha=pop*Math.sin(q*Math.PI)*.9; g.fillStyle="#FFFFFF"; g.beginPath(); g.arc(540+dx,surf(dx,ys,dip)-1,p.r,0,6.2832); g.fill();}
        g.globalAlpha=pop; }
      g.restore();
      // 유리에 비친 빛, 위아래 받침
      g.strokeStyle="rgba(255,255,255,.16)"; g.lineWidth=9; g.lineCap="round"; g.beginPath(); for(let y=478;y<=660;y+=8) g.lineTo(540-(hw(y)-34),y); g.stroke(); g.beginPath(); for(let y=900;y<=1040;y+=8) g.lineTo(540-(hw(y)-34),y); g.stroke();
      g.fillStyle="#22140A"; rr(272,392,536,48,16); rr(272,1080,536,48,16); g.fillStyle="rgba(255,233,168,.28)"; rr(296,404,488,6,3); rr(296,1092,488,6,3);
      g.restore(); g.globalAlpha=1;
      const a=out5(prog(t,.9,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*-30}px)`;
      const b=spring(prog(t,1.3,.8)), beat=t>2.3?Math.pow(Math.max(0,Math.cos(((t-1.3)%1)*Math.PI*2)),10)*.035:0; $("#bigw").style.opacity=clamp(prog(t,1.3,.12)); $("#bigw").style.transform=`scale(${lerp(.5,1,b)+beat})`;
      const l=out5(prog(t,1.95,.5)); $("#left").style.opacity=l; $("#left").style.transform=`translateY(${(1-l)*36}px)`;
    };
  }, "m92")
}
