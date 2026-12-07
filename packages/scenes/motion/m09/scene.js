// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"k\">PHOTOS · 09</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"980\">사진 <em>다섯 장</em>이면</div>\n<div id=\"cards\"></div><div class=\"dots\" id=\"dots\"><i></i><i></i><i></i><i></i><i></i></div>\n<div class=\"end\" id=\"end\" data-slot=\"last\" data-fit=\"960\"><em>한 편</em>이 돼요</div>\n</div>",
  "defaults": {
    "top": "사진 {다섯 장}이면",
    "last": "{한 편}이 돼요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const SRC=["001","014","027","041","058"], wrap=$("#cards"), C=[]; M.defer(); let left=SRC.length;
    SRC.forEach((s,i)=>{const d=document.createElement("div"); d.className="a pc"; const im=new Image(); im.onload=im.onerror=()=>{ if(--left===0){M.finish(); M.render(M.time||0);} }; im.src="/scenes/_media/photos/"+s+".jpg";
      const n=document.createElement("div"); n.className="a no"; n.textContent=i+1; d.appendChild(im); d.appendChild(n); wrap.appendChild(d); C.push(d);});
    const dots=$$("#dots i");
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*40}px)`;
      const fan=out5(prog(t,1.2,.7)), row=inout(prog(t,2.7,.7)), pick=Math.min(4,Math.floor(clamp((t-3.5)/2.2)*5)), away=0;
      C.forEach((d,i)=>{const o=i-2, inn=spring(prog(t,.3+i*.12,.7));
        // 1) 한 장씩 쌓임 → 2) 부채꼴로 펼침 → 3) 한 줄로 늘어서고 한 장씩 앞으로 나옴
        const rotFan=o*13*fan*(1-row), xRow=o*200*row, sel=(t>3.5&&i===pick)?out5(prog(t,3.5+pick*.44,.3)):0, wob=Math.sin(t*1.6+i)*1.2;
        d.style.zIndex=sel>0?20:(10-Math.abs(o));
        d.style.transformOrigin=row>.5?"50% 50%":"50% 130%";
        d.style.transform=`translate(${xRow+o*6*(1-fan)}px,${(1-out(prog(t,.3+i*.12,.4)))*900 - o*4*(1-fan) - sel*70}px) rotate(${rotFan+(1-fan)*o*2+wob*(1-sel)}deg) scale(${lerp(.7,1,inn)*lerp(1,.5,row)*(1+sel*.7)})`;
        d.style.opacity=clamp(prog(t,.3+i*.12,.12));
        dots[i].style.background=(t>3.5&&i<=pick)?"#E5482D":"#C9C0AC"; dots[i].style.transform=`scale(${t>3.5&&i===pick?1.5:1})`;});
      $("#dots").style.opacity=row;
      const e=back(prog(t,5.2,.5)); $("#end").style.transform=`scale(${lerp(.8,1,e)}) translateY(${(1-e)*40}px)`; $("#end").style.opacity=clamp(prog(t,5.2,.15));
    };
  }, "m09")
}
