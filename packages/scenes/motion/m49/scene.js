// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"tt\" id=\"tt\" data-slot=\"tt\" data-fit=\"400\">오늘의<br><em>기록</em></div>\n<svg id=\"ul\" viewBox=\"0 0 300 40\"><path id=\"ulp\" d=\"M8 22 Q45 4 82 22 T156 22 T230 22 T292 20\"/></svg>\n<div class=\"pl\"><div class=\"a ph\"><img><div class=\"a dv\"></div></div><div class=\"a cp\"><span data-slot=\"c1\" data-fit=\"360\">아침 준비</span></div><div class=\"a tape\"></div></div>\n<div class=\"pl\"><div class=\"a ph\"><img><div class=\"a dv\"></div></div><div class=\"a cp\"><span data-slot=\"c2\" data-fit=\"360\">점심 한 컷</span></div><div class=\"a tape\"></div></div>\n<div class=\"pl\"><div class=\"a ph\"><img><div class=\"a dv\"></div></div><div class=\"a cp\"><span data-slot=\"c3\" data-fit=\"360\">저녁 마무리</span></div><div class=\"a tape\"></div></div>\n<svg id=\"cam\" viewBox=\"0 0 220 200\"><rect x=\"48\" y=\"150\" width=\"124\" height=\"44\" rx=\"4\" fill=\"#FDFCF8\" id=\"slip\"/><rect x=\"10\" y=\"30\" width=\"200\" height=\"132\" rx=\"26\" fill=\"#FDFCF8\"/><rect x=\"10\" y=\"118\" width=\"200\" height=\"44\" rx=\"0\" fill=\"#E6E1D4\"/><rect x=\"10\" y=\"140\" width=\"200\" height=\"22\" rx=\"0\" fill=\"#FDFCF8\"/><rect x=\"30\" y=\"16\" width=\"46\" height=\"18\" rx=\"6\" fill=\"#FF7A59\"/><circle cx=\"110\" cy=\"92\" r=\"44\" fill=\"#26302C\"/><circle cx=\"110\" cy=\"92\" r=\"28\" fill=\"#1F5C4E\"/><circle cx=\"98\" cy=\"80\" r=\"8\" fill=\"#fff\"/><rect x=\"152\" y=\"46\" width=\"42\" height=\"24\" rx=\"6\" fill=\"#FFD84A\" id=\"fl\"/><rect x=\"40\" y=\"158\" width=\"140\" height=\"10\" rx=\"5\" fill=\"#26302C\"/></svg>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"420\">세 장이면<br>충분해요</div>\n</div>",
  "defaults": {
    "tt": "오늘의|{기록}",
    "c1": "아침 준비",
    "c2": "점심 한 컷",
    "c3": "저녁 마무리",
    "sub": "세 장이면|충분해요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const SRC=["027","014","041"], POS=[[320,480,-4],[778,895,5],[315,1310,-6]], T0=[.45,1.35,2.25], pls=$$(".pl");
    M.defer(); let left=SRC.length;
    pls.forEach((p,i)=>{const im=p.querySelector("img"); im.onload=im.onerror=()=>{ if(--left===0){M.finish(); M.render(M.time||0);} }; im.src="/scenes/_media/photos/"+SRC[i]+".jpg";});
    const UL=$("#ulp").getTotalLength(); $("#ulp").style.strokeDasharray=UL;
    M.render=t=>{ M.time=t;
      const a=back(prog(t,.12,.45)); $("#tt").style.transform=`rotate(4deg) scale(${lerp(.7,1,a)})`; $("#tt").style.opacity=clamp(prog(t,.12,.12));
      $("#ulp").style.strokeDashoffset=UL*(1-inout(prog(t,.5,.6))); $("#ul").style.transform=`rotate(4deg)`; $("#ul").style.opacity=t>.5?1:0;
      // 사진이 위에서 한 장씩 툭 떨어져 비스듬히 겹친다 → 붙임 종이 → 사진이 서서히 또렷해짐 → 아래 글
      pls.forEach((p,i)=>{const [x,y,r]=POS[i], s=T0[i], k=prog(t,s,.42), f=k*k, d=t-(s+.42), sd=i%2?-1:1;
        const thud=d>=0?Math.sin(clamp(d/.3)*Math.PI)*Math.exp(-d*5):0, sway=Math.sin(t*1.3+i*2.1)*.7*clamp(d);
        p.style.transform=`translate(${x+(1-f)*sd*90}px,${y-(1-f)*1750}px) rotate(${r+(1-out(k))*sd*26+thud*sd*-5+sway}deg) scale(${lerp(1.22,1,f)+thud*.035})`;
        p.style.boxShadow=`0 ${lerp(120,26,clamp(k))}px ${lerp(140,56,clamp(k))}px rgba(0,0,0,${lerp(.18,.36,clamp(k))})`;
        p.querySelector(".dv").style.opacity=1-inout(clamp((d-.05)/1.1))*1;
        p.querySelector("img").style.transform=`scale(${1.04+.02*Math.sin(t*.9+i)})`;
        const tp=p.querySelector(".tape"), tk=back(clamp((d-.12)/.3)); tp.style.transform=`rotate(${[-5,4,-3][i]}deg) scaleX(${tk})`; tp.style.opacity=d>.12?1:0;
        const cp=p.querySelector(".cp"), ck=out(clamp((d-.3)/.45)); cp.style.clipPath=`inset(0 ${(1-ck)*100}% 0 0)`; });
      // 사진기와 마무리 글
      const c=spring(prog(t,3.5,.7)); $("#cam").style.transform=`scale(${c}) rotate(${lerp(-14,6,out(prog(t,3.5,.5)))+Math.sin(t*2.2)*1.5}deg)`; $("#cam").style.opacity=clamp(prog(t,3.5,.08));
      $("#fl").style.fill=(t>4.0&&t<4.12)||(t>5.0&&t<5.1)?"#fff":"#FFD84A"; $("#slip").style.transform=`translateY(${lerp(-40,0,out5(prog(t,4.1,.5)))}px)`;
      const e=out5(prog(t,4.0,.45)); $("#sub").style.opacity=e; $("#sub").style.transform=`translateY(${(1-e)*30}px)`;
    };
  }, "m49")
}
