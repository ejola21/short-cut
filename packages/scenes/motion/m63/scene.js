// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"moon\" id=\"moon\"></div><div class=\"fr\" id=\"fr\"></div>\n<svg width=\"0\" height=\"0\" style=\"position:absolute\"><filter id=\"rough\" x=\"-10%\" y=\"-10%\" width=\"120%\" height=\"120%\"><feTurbulence type=\"fractalNoise\" baseFrequency=\".09\" numOctaves=\"2\" seed=\"7\" result=\"n\"/><feDisplacementMap in=\"SourceGraphic\" in2=\"n\" scale=\"7\"/></filter></svg>\n<div id=\"pts\"></div><div id=\"rules\"></div><div id=\"cols\"></div>\n<div class=\"seal\" id=\"seal\"></div>\n<div class=\"fl\" id=\"fl\"></div><div class=\"foot\" id=\"foot\"><span data-slot=\"foot\" data-fit=\"820\">서두르지 않는 하루</span></div>\n</div>",
  "defaults": {
    "quote": "좋은 것은|천천히|익어 갑니다",
    "by": "오늘의 한마디",
    "seal": "진심",
    "foot": "서두르지 않는 하루"
  },
  "overrides": {},
  "seconds": 7
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const LINES=M.txt("quote","좋은 것은|천천히|익어 갑니다").split("|").map(s=>s.trim()).filter(Boolean).slice(0,4), BY=[...M.txt("by","오늘의 한마디")].slice(0,10), SEAL=[...M.txt("seal","진심").replace(/\s/g,"")].slice(0,4);
    // 자리 잡기: 줄은 오른쪽에서 왼쪽으로, 글자는 위에서 아래로. 띄어쓰기는 반 칸.
    const NC=LINES.length, unit=s=>[...s].reduce((n,c)=>n+(c===" "?.45:1),0), maxU=Math.max(...LINES.map(unit));
    const TOP=400, AVH=1110, pitchX=Math.min(250,(NC>3?800:760)/NC), FS=Math.min(176,AVH/(maxU*1.07),pitchX*.8), stepY=FS*1.07;
    const SIGW=170, total=NC*pitchX+SIGW, right=540+total/2, CH=[], colX=[];
    LINES.forEach((ln,ci)=>{const cx=right-pitchX*(ci+.5); colX.push(cx); let y=TOP; [...ln].forEach(c=>{ if(c===" "){ y+=stepY*.45; return; }
      const el=document.createElement("div"); el.className="a ch"; el.textContent=c; el.style.fontSize=FS+"px"; el.style.width=FS*1.4+"px"; el.style.left=(cx-FS*.7)+"px"; el.style.top=y+"px"; $("#cols").appendChild(el); CH.push({el,ci,y}); y+=stepY; });});
    const blockH=maxU*stepY, yoff=Math.max(0,(AVH-blockH)/2); CH.forEach(c=>{c.y+=yoff; c.el.style.top=c.y+"px";});
    // 줄 사이 가는 세로줄
    const RX=[]; for(let i=0;i<=NC;i++) RX.push(right-pitchX*i);
    const rules=RX.map(x=>{const d=document.createElement("div"); d.className="a rule"; d.style.left=(x-1.5)+"px"; d.style.top=(TOP+yoff-50)+"px"; d.style.height=(blockH+90)+"px"; $("#rules").appendChild(d); return d;});
    // 맨 왼쪽: 작은 세로 글자 + 붉은 도장(낙관)
    const sx=right-NC*pitchX-SIGW/2-10, sealS=150, byH=BY.length*58, sigBottom=TOP+yoff+blockH-10, sealY=sigBottom-sealS, byY=sealY-34-byH;
    const by=BY.map((c,i)=>{const d=document.createElement("div"); d.className="a by"; d.textContent=c; d.style.left=sx+"px"; d.style.top=(byY+i*58)+"px"; $("#cols").appendChild(d); return d;});
    const seal=$("#seal"); seal.style.left=sx+"px"; seal.style.top=sealY+"px";
    {const n=SEAL.length, fs=n===1?96:n===2?56:48; SEAL.forEach((c,i)=>{const b=document.createElement("b"); b.textContent=c; b.style.fontSize=fs+"px";
       if(n===1){ b.style.top=(75-fs/2-4)+"px"; } else if(n===2){ b.style.top=(75+(i-1)*fs*1.02-2)+"px"; } else { b.style.left=(i<2?75:21)+"px"; b.style.right="auto"; b.style.width="54px"; b.style.top=(24+(i%2)*52)+"px"; }
       seal.appendChild(b);});}
    const rnd=M.rand(63), pts=[...Array(7)].map((_,i)=>{const d=document.createElement("div"); d.className="a pt"; $("#pts").appendChild(d); return {el:d,x:120+rnd()*840,sp:60+rnd()*50,ph:rnd()*20,sw:40+rnd()*60,s:.7+rnd()*.7};});
    const N=CH.length, T0=.35, DT=Math.min(.3,3.5/N), TE=T0+N*DT;      // 글자가 다 내려앉는 때
    let FR=false; M.defer();
    M.render=t=>{ M.time=t; if(!FR) return;
      const m=out(prog(t,0,1.2)); $("#moon").style.opacity=m; $("#moon").style.transform=`translateY(${(1-m)*120-t*9}px)`;
      $("#fr").style.opacity=.16*out(prog(t,.1,.8));
      rules.forEach((r,i)=>{r.style.transform=`scaleY(${inout(prog(t,.15+i*.12,.9))})`;});
      // 한 글자씩 위에서 내려앉는다(먹이 번지듯 흐렸다가 또렷해짐)
      CH.forEach((c,i)=>{const k=out5(prog(t,T0+i*DT,.75)), o=clamp(prog(t,T0+i*DT,.4)); c.el.style.opacity=o; c.el.style.transform=`translateY(${(1-k)*-90}px) scale(${lerp(1.12,1,k)})`; c.el.style.filter=k<1?`blur(${(1-k)*9}px)`:"";});
      by.forEach((d,i)=>{const k=out(prog(t,TE+.15+i*.07,.4)); d.style.opacity=.75*k; d.style.transform=`translateY(${(1-k)*-16}px)`;});
      // 도장이 꾹
      const ts=TE+.75, s=prog(t,ts,.22), hit=Math.sin(clamp((t-ts-.2)/.3)*Math.PI);
      seal.style.opacity=clamp(prog(t,ts,.08))*.94; seal.style.transform=`scale(${lerp(1.9,1,s*s)*(1-.05*hit)}) rotate(${lerp(-14,-4,out(s))}deg)`;
      $("#cols").style.transform=`translateY(${hit*5}px)`;
      const f=out5(prog(t,ts+.45,.6)); $("#foot").style.opacity=.85*f; $("#foot").style.transform=`translateY(${(1-f)*20}px)`; $("#fl").style.transform=`scaleX(${f})`;
      // 꽃잎 몇 장이 천천히 떨어진다
      pts.forEach(p=>{const y=((t+p.ph)*p.sp)%2100-120; p.el.style.left=(p.x+Math.sin((t+p.ph)*.9)*p.sw)+"px"; p.el.style.top=y+"px"; p.el.style.transform=`rotate(${(t+p.ph)*40}deg) scale(${p.s})`; p.el.style.opacity=.3*clamp(prog(t,.2,1));});
    };
    Promise.all(["600 40px Pretendard","900 40px Noto Serif KR"].map(f=>document.fonts.load(f,"가A1").catch(()=>0))).then(()=>document.fonts.ready).then(()=>{ FR=true; M.finish(); M.render(M.time||0); });
  }, "m63")
}
