// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"rays\"></div>\n<div class=\"k c\" id=\"k\" data-slot=\"k\">한눈에 비교</div><div class=\"h c\" id=\"h\"><span data-slot=\"h\" data-fit=\"940\">같은 영상, 다른 결과</span></div>\n<div id=\"card\">\n <div class=\"a sep\" style=\"top:190px\"></div><div class=\"a sep\" style=\"top:395px\"></div><div class=\"a sep\" style=\"top:600px\"></div><div class=\"a sep\" style=\"top:805px\"></div>\n <div class=\"a hd ca\" id=\"ca\"><span data-slot=\"ca\" data-fit=\"226\">그냥<br>올릴 때</span></div>\n <div class=\"a\" id=\"rows\" style=\"left:0;top:0\"></div>\n <div class=\"a\" id=\"pw\"><div class=\"a\" id=\"pb\"><div class=\"a\" id=\"nv\"></div></div>\n  <div class=\"a hd cb\" id=\"cb\"><span data-slot=\"cb\" data-fit=\"232\">계획하고<br>올릴 때</span></div>\n  <svg class=\"a\" id=\"star\" viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"50\" r=\"48\" fill=\"#FFD84A\"/><path d=\"M50 22l8.2 17.6 19.3 2.3-14.2 13.2 3.7 19L50 64.800 33 74.100l3.700-19L22.500 41.900l19.300-2.300z\" fill=\"#0E1F4D\"/></svg>\n </div>\n</div>\n<div class=\"last c\" id=\"last\"><span data-slot=\"last\" data-fit=\"940\">차이는 <em>올리기 전</em>에 생겨요</span></div>\n</div>",
  "defaults": {
    "k": "한눈에 비교",
    "h": "같은 영상, 다른 결과",
    "ca": "그냥|올릴 때",
    "cb": "계획하고|올릴 때",
    "r1": "첫 장면에|눈이 멈춤",
    "r2": "끝까지|보게 됨",
    "r3": "저장하고|싶어짐",
    "r4": "다음 편이|궁금함",
    "lm": "xxxx",
    "last": "차이는 {올리기 전}에 생겨요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const ROWS=["첫 장면에|눈이 멈춤","끝까지|보게 됨","저장하고|싶어짐","다음 편이|궁금함"].map((d,i)=>M.txt("r"+(i+1),d));
    // 왼쪽 열 표시: o(체크) 가 아닌 글자는 모두 엑스로 본다
    const LM=[...String(M.txt("lm","xxxx")).replace(/\s/g,"")].map(c=>/[oO0○ㅇ✓✔]/.test(c)); while(LM.length<4) LM.push(false);
    const XP='<path d="M39 39L77 77M77 39L39 77"/>', CP='<path d="M33 60L51 77L84 41"/>', RY=i=>190+205*i+102;
    const mark=(par,x,y,chk)=>{const d=document.createElement("div"); d.className="a mk"; d.style.left=x+"px"; d.style.top=y+"px"; d.innerHTML=`<svg viewBox="0 0 116 116">${chk?CP:XP}</svg>`; par.appendChild(d); return d;};
    const R=ROWS.map((s,i)=>{const l=document.createElement("div"); l.className="a lb"; l.style.top=(190+205*i)+"px"; l.innerHTML=`<span>${M.fmt(s)}</span>`; $("#rows").appendChild(l);
      const a=mark($("#rows"),535,RY(i),LM[i]), b=mark($("#pw"),136,26+RY(i),true);
      a.style.background=LM[i]?"#E6EAF2":"#FFE4E4"; a.querySelector("path").style.stroke=LM[i]?"#7A8AA8":"#FF4B4B";
      return {l,ls:l.firstChild,a,b,bp:b.querySelector("path"),i,fr:1-(26+RY(i))/1062};});
    // 줄 이름은 칸 폭에서 저절로 줄이 바뀌고, 그래도 칸(폭 356 · 높이 186)을 넘으면 글자를 줄인다(글꼴이 다 온 뒤)
    const refit=()=>R.forEach(r=>{let fs=52, n=0; r.ls.style.fontSize=fs+"px"; while((r.ls.offsetHeight>186||r.ls.scrollWidth>358)&&n++<40){fs*=.94; r.ls.style.fontSize=fs+"px";}});
    const stamp=(el,t,t0)=>{const p=out5(prog(t,t0,.26)); el.style.opacity=clamp(prog(t,t0,.06)); return `rotate(${lerp(-22,0,p)}deg) scale(${lerp(2.4,1,p)})`;};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      $("#rays").style.backgroundPosition=`${t*26}px 0`;
      const ca=out5(prog(t,.3,.55)); $("#card").style.opacity=clamp(prog(t,.3,.2)); $("#card").style.transform=`translateY(${(1-ca)*90}px)`;
      // 오른쪽 열 강조: 남색이 아래에서 차오르고 열이 살짝 커진다. 지나간 자리의 체크는 노랑으로 바뀐다
      const f=inout(prog(t,3.7,.55)), pp=back(prog(t,3.75,.5)), idle=clamp((t-4.5)/.5);
      $("#nv").style.height=(f*100)+"%"; $("#pw").style.transform=`translateY(${-5*Math.sin(t*2.4)*idle}px) scale(${1+.045*pp})`;
      $("#pb").style.boxShadow=`0 ${30*f}px ${70*f}px rgba(14,31,77,${.4*f}),inset 0 0 0 3px rgba(31,141,245,${.22*(1-f)})`;
      $("#cb").style.color=f>.88?"#fff":"#0E1F4D"; $("#cb").style.opacity=$("#ca").style.opacity=prog(t,.6,.35)*1; $("#ca").style.opacity=prog(t,.6,.35)*lerp(1,.75,f);
      const st=back(prog(t,4.15,.45)); $("#star").style.transform=`rotate(${lerp(-60,0,out5(prog(t,4.15,.5)))+7*Math.sin(t*2.6)*idle}deg) scale(${st})`; $("#star").style.opacity=clamp(prog(t,4.15,.08));
      R.forEach(r=>{const {i}=r, r0=1.0+i*.62, la=out5(prog(t,r0,.4)), on=f>r.fr;
        r.l.style.opacity=la; r.l.style.transform=`translateX(${(1-la)*-50}px)`;
        r.a.style.transform=stamp(r.a,t,r0+.18); r.a.style.opacity=+r.a.style.opacity*lerp(1,.8,f);
        r.b.style.transform=stamp(r.b,t,r0+.42)+` scale(${1+.09*Math.max(0,Math.sin(t*4.2-i*.9))*idle})`;
        r.b.style.background=on?"#FFD84A":"#CFE3FF"; r.bp.style.stroke="#0E1F4D";});
      const ls=out5(prog(t,4.45,.5)); $("#last").style.opacity=ls; $("#last").style.transform=`translateY(${(1-ls)*36}px)`;
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m82")
}
