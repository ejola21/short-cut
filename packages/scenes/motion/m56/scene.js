// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"k\">TEMPO · 56</div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"900\">곧 시작합니다</div>\n<div id=\"num\"></div>\n<div id=\"halo\"></div><div id=\"disc\"><div class=\"a go\" id=\"go\" data-slot=\"go\" data-fit=\"540\">시작!</div><div class=\"a sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"470\">지금부터 따라 하세요</div></div>\n<div id=\"dots\"></div>\n<div class=\"tk\" id=\"tkr\" style=\"left:820px\" data-slot=\"tk1\" data-fit=\"190\">똑</div><div class=\"tk\" id=\"tkl\" style=\"left:60px\" data-slot=\"tk2\" data-fit=\"190\">딱</div>\n<div id=\"mt\"><div class=\"a body\"><div class=\"a face\"></div></div><div class=\"a foot\"></div><div class=\"a\" id=\"arm\"><div class=\"a rod\"></div><div class=\"a wt\"></div></div><div class=\"a cap\"></div></div>\n<div id=\"flash\"></div>\n</div>",
  "defaults": {
    "hd": "곧 시작합니다",
    "nums": "4|3|2|1",
    "go": "시작!",
    "sub": "지금부터 따라 하세요",
    "tk1": "똑",
    "tk2": "딱"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const mw=(txt,font,ls)=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:pre"; m.style.font=font; if(ls) m.style.letterSpacing=ls; m.textContent=txt; $("#stage").appendChild(m); const w=m.offsetWidth; m.remove(); return w;};
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    let NUMS=M.txt("nums","4|3|2|1").split("|").map(s=>s.trim()).filter(Boolean).slice(0,6); if(!NUMS.length) NUMS=["4","3","2","1"];
    const NB=NUMS.length, T0=.9, B=3.2/NB, TG=T0+NB*B, AMP=22; let FS=NUMS.map(()=>560);   // 첫 박자, 박자 간격, 다 세는 때, 바늘이 기우는 각도
    const layout=()=>{FS=NUMS.map(s=>Math.min(560,560*820/Math.max(1,mw(s,'900 560px "Pretendard"',"-28px"))));};
    M.defer();
    Promise.all(['900 20px "Pretendard"','800 20px "Pretendard"','600 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); layout(); M.finish(); M.render(M.time||0);});
    const dots=$("#dots"), DW=NB*48+(NB-1)*40; dots.style.left=((1080-DW)/2)+"px"; dots.style.width=DW+"px";
    const D=NUMS.map((_,i)=>{const d=document.createElement("div"); d.className="a dt"; d.style.left=(i*88)+"px"; dots.appendChild(d); return d;});
    const num=$("#num");
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)), gone=prog(t,TG-.05,.2); $("#hd").style.opacity=a*(1-gone); $("#hd").style.transform=`translateY(${(1-a)*-30-gone*30}px)`;
      // 박자: 바늘이 한쪽 끝에 닿을 때마다 한 번
      const bt=(t-T0)/B, bi=Math.floor(bt), ph=bt-bi, on=t>=T0, hit=on?Math.exp(-ph*B*7):0, right=bi%2===0;
      // 메트로놈: 아래에서 올라와 서고, 바늘이 가운데에서 오른쪽으로 갔다가 좌우로 똑딱인다
      const m=out5(prog(t,.05,.6)); $("#mt").style.transform=`translateY(${(1-m)*700}px) scale(1,${1-hit*.012})`;
      const th=on?AMP*Math.cos(Math.PI*bt):AMP*inout(prog(t,.4,T0-.4)); $("#arm").style.transform=`rotate(${th}deg)`;
      // 소리 글자가 바늘이 닿는 쪽에서 튄다
      [["#tkr",right,10],["#tkl",!right,-10]].forEach(([id,act,rot])=>{const k=on&&act?prog(ph*B,0,B*.85):1, p=back(clamp(k*3.2)); const el=$(id);
        el.style.opacity=on&&act?clamp(1-(k-.55)/.45):0; el.style.transform=`translateY(${-p*46}px) rotate(${rot}deg) scale(${lerp(.4,1,p)})`;});
      // 큰 글자: 박자마다 다음 글자로 바뀐다
      const cnt=on&&bi<NB;
      if(cnt){const k=out5(prog(ph*B,0,.3)), ex=prog(ph*B,B-.1,.1), lastN=bi===NB-1; num.textContent=NUMS[bi]; num.style.fontSize=FS[bi]+"px"; num.style.color=lastN?"#E8371F":"#17130A";
        num.style.opacity=clamp(prog(ph*B,0,.06))*(1-ex); num.style.transform=`translateX(${ex*(right?-1:1)*90}px) rotate(${lerp(right?7:-7,0,k)}deg) scale(${lerp(1.5,1,k)*(1-ex*.2)})`;}
      else num.style.opacity=0;
      D.forEach((d,i)=>{const f=t>=T0+i*B, cur=cnt&&bi===i, g=t>=TG; d.style.background=f?(g?"#E8371F":"#17130A"):"transparent"; d.style.borderColor=g?"#E8371F":"#17130A";
        d.style.transform=`translateY(${g?-Math.abs(Math.sin(clamp((t-TG-i*.07)/.5)*Math.PI))*26:0}px) scale(${1+(cur?hit*.45:0)})`; d.style.opacity=clamp(prog(t,.3+i*.08,.25));});
      // 다 세면 검은 원이 튀어나오며 시작 글자
      const s=spring(prog(t,TG,.75)), gp=prog(t,TG,.75)>0, gh=t>=TG?hit:0;
      $("#disc").style.transform=`scale(${gp?lerp(.2,1,s)*(1+gh*.03):0})`; $("#disc").style.opacity=clamp(prog(t,TG,.06));
      $("#halo").style.opacity=clamp(prog(t,TG+.25,.3))*.5; $("#halo").style.transform=`rotate(${t*24}deg) scale(${1+gh*.02})`;
      const g2=back(prog(t,TG+.1,.45)); $("#go").style.transform=`scale(${lerp(.5,1,g2)}) rotate(${lerp(-8,0,out(prog(t,TG+.1,.5)))}deg)`;
      const s2=out5(prog(t,TG+.4,.4)); $("#sub").style.opacity=s2; $("#sub").style.transform=`translateY(${(1-s2)*24}px)`;
      $("#flash").style.opacity=t>=TG?(1-prog(t,TG,.3))*.55:0;
    };
  }, "m56")
}
