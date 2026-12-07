// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><canvas id=\"cv\" width=\"1080\" height=\"1920\"></canvas>\n<div class=\"hill\" style=\"left:380px;top:1716px;width:1100px;height:520px;background:#06202C\"></div><div class=\"hill\" style=\"left:-340px;top:1752px;width:1300px;height:520px;background:#03121A\"></div>\n<div class=\"tag\" id=\"tag\">CONSTELLATION · 91</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"880\">오늘 밤 하늘에는</div>\n<div class=\"name\" id=\"name\" data-slot=\"name\" data-fit=\"940\">밤 편지</div>\n<div class=\"ln\" id=\"ln\"></div>\n<div class=\"line\" id=\"line\" data-slot=\"line\" data-fit=\"940\"><em>매주 금요일</em> 밤에 띄워요</div>\n</div>",
  "defaults": {
    "top": "오늘 밤 하늘에는",
    "name": "밤 편지",
    "line": "{매주 금요일} 밤에 띄워요"
  },
  "overrides": {},
  "seconds": 7
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M; const g=$("#cv").getContext("2d"), rnd=M.rand(91);
    // 바탕 별 수백 개(처음 값만). 위치·밝기는 seek 에서 t 로 계산한다
    const ST=[], TINT=["255,255,255","205,228,255","255,238,205"];
    for(let i=0;i<420;i++){const z=Math.pow(rnd(),2.4); ST.push({x:rnd()*1180-50, y:rnd()*1760-20, r:1.1+z*3, a:.35+rnd()*.6, f:.8+rnd()*3.2, ph:rnd()*6.28, c:TINT[Math.floor(rnd()*3)]});}
    // 별자리(종이비행기 모양): 별 여섯 개와 잇는 순서
    const CX=540, CY=824, K=[[-250,-70],[0,-120],[250,-170],[135,20],[20,210],[-40,40]].map(p=>({x:CX+p[0]*1.16,y:CY+p[1]*1.16}));
    const SEG=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[5,2]], T0=1.25, DT=.3;
    SEG.forEach((s,i)=>{s.t=T0+i*DT;}); K.forEach((k,i)=>{const first=SEG.find(s=>s[1]===i); k.lit=i===0?T0-.15:first.t+DT-.05; k.big=(i===2||i===0||i===4)?1.25:1;});
    const LOOP=[0,1,2,3,4,5,0].map(i=>K[i]), LEN=LOOP.slice(1).map((p,i)=>Math.hypot(p.x-LOOP[i].x,p.y-LOOP[i].y)), TOT=LEN.reduce((a,b)=>a+b,0);
    const shoot=(t,t0,x0,y0,x1,y1)=>{const k=prog(t,t0,.65); if(k<=0||k>=1) return; const e=out(k), x=lerp(x0,x1,e), y=lerp(y0,y1,e), dx=x1-x0, dy=y1-y0, d=Math.hypot(dx,dy), tl=230*Math.sin(k*Math.PI);
      const gr=g.createLinearGradient(x,y,x-dx/d*tl,y-dy/d*tl); gr.addColorStop(0,`rgba(255,255,255,${Math.sin(k*Math.PI)})`); gr.addColorStop(1,"rgba(255,255,255,0)"); g.strokeStyle=gr; g.lineWidth=4; g.lineCap="round"; g.beginPath(); g.moveTo(x,y); g.lineTo(x-dx/d*tl,y-dy/d*tl); g.stroke();};
    M.render=t=>{ M.time=t;
      $("#tag").style.opacity=.5*prog(t,.1,.4);
      g.clearRect(0,0,1080,1920); g.shadowBlur=0;
      // 밤하늘이 아주 천천히 돈다
      const an=(t-3.5)*.0042, ca=Math.cos(an), sa=Math.sin(an), fin=clamp(prog(t,0,.8));
      for(const s of ST){const dx=s.x-540, dy=s.y-3300, x=540+dx*ca-dy*sa, y=3300+dx*sa+dy*ca; g.fillStyle=`rgba(${s.c},${s.a*fin*(.55+.45*Math.sin(t*s.f+s.ph))})`; g.beginPath(); g.arc(x,y,s.r,0,6.2832); g.fill();}
      shoot(t,.5,900,230,560,470); shoot(t,4.9,300,300,90,450);
      // 선이 차례로 이어진다
      const done=clamp(prog(t,T0+SEG.length*DT,.5)), flash=Math.sin(clamp(prog(t,T0+SEG.length*DT-.05,.7))*Math.PI);
      g.fillStyle=`rgba(255,217,138,${.05*done+.14*flash})`; g.beginPath(); [0,1,2,3,4,5].forEach((i,n)=>n?g.lineTo(K[i].x,K[i].y):g.moveTo(K[i].x,K[i].y)); g.closePath(); g.fill();
      g.lineCap="round"; g.shadowColor="rgba(255,217,138,.9)"; g.shadowBlur=16; g.strokeStyle=`rgba(255,226,160,${.8+.12*Math.sin(t*2.2)})`; g.lineWidth=3.5;
      for(const s of SEG){const k=inout(prog(t,s.t,DT)); if(k<=0) continue; const a=K[s[0]], b=K[s[1]]; g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(lerp(a.x,b.x,k),lerp(a.y,b.y,k)); g.stroke();}
      // 다 이어지면 빛 한 점이 선을 따라 돈다
      if(t>3.5){let d=((t-3.5)*.24%1)*TOT, i=0; while(d>LEN[i]){d-=LEN[i]; i++;} const a=LOOP[i], b=LOOP[i+1], k=d/LEN[i]; g.fillStyle="#fff"; g.shadowBlur=24; g.beginPath(); g.arc(lerp(a.x,b.x,k),lerp(a.y,b.y,k),6,0,6.2832); g.fill();}
      g.shadowBlur=0;
      K.forEach((k,i)=>{const hint=Math.sin(clamp(prog(t,.45+i*.1,.45))*Math.PI), on=clamp(prog(t,k.lit,.25)), tw=.85+.15*Math.sin(t*3+i*1.7), R=(7+on*5+hint*4)*k.big*tw;
        const gr=g.createRadialGradient(k.x,k.y,0,k.x,k.y,R*5); gr.addColorStop(0,`rgba(255,226,160,${.25+.4*on+.3*hint})`); gr.addColorStop(1,"rgba(255,226,160,0)"); g.fillStyle=gr; g.beginPath(); g.arc(k.x,k.y,R*5,0,6.2832); g.fill();
        g.fillStyle="#FFFBEF"; g.beginPath(); g.arc(k.x,k.y,R,0,6.2832); g.fill();
        g.strokeStyle=`rgba(255,251,239,${.75*on})`; g.lineWidth=2.5; const L=R*3.2*on; g.beginPath(); g.moveTo(k.x-L,k.y); g.lineTo(k.x+L,k.y); g.moveTo(k.x,k.y-L); g.lineTo(k.x,k.y+L); g.stroke();
        const rg=out(prog(t,k.lit,.55)); if(rg>0&&rg<1){g.strokeStyle=`rgba(255,226,160,${1-rg})`; g.lineWidth=3; g.beginPath(); g.arc(k.x,k.y,lerp(12,58,rg),0,6.2832); g.stroke();}});
      const a=inout(prog(t,.3,.7)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*-20}px)`;
      const n=inout(prog(t,3.45,.9)); $("#name").style.opacity=n; $("#name").style.filter=n<1?`blur(${(1-n)*14}px)`:"none"; $("#name").style.transform=`translateY(${(1-n)*30+Math.sin(t*1.1)*3}px)`;
      const lw=200*out5(prog(t,4.1,.6)); M.set($("#ln"),{left:(540-lw/2)+"px",width:lw+"px"});
      const l=inout(prog(t,4.3,.7)); $("#line").style.opacity=l; $("#line").style.transform=`translateY(${(1-l)*24}px)`;
    };
  }, "m91")
}
