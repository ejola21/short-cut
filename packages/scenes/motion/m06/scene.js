// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k\">SHAPES · 06</div><div class=\"k2\" id=\"cnt\">00</div>\n<div id=\"grid\"></div><div class=\"plate\" id=\"plate\" data-slot=\"plate\" data-fit=\"700\">매일 <em>다르게</em></div>\n<div class=\"foot\" id=\"foot\" data-slot=\"foot\" data-fit=\"960\">같은 조각, <em>다른 그림</em></div>\n</div>",
  "defaults": {
    "plate": "매일 {다르게}",
    "foot": "같은 조각, {다른 그림}"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M; const COL=["#1B1B1F","#FF5A1F","#C8F04A","#3E6BFF","#EFE9DC"], rnd=M.rand(7), grid=$("#grid"), T=[];
    for(let r=0;r<5;r++)for(let c=0;c<4;c++){const d=document.createElement("div"); d.className="a t"; d.style.left=c*240+"px"; d.style.top=r*240+"px";
      const kind=Math.floor(rnd()*4), a=COL[Math.floor(rnd()*4)], b=COL[4]; const i=document.createElement("i");
      if(kind===0){i.style.background=a; i.style.borderRadius="0 100% 0 0";}             // 4분원
      else if(kind===1){i.style.background=a; i.style.borderRadius="50%"; i.style.transform="scale(.82)";}   // 원
      else if(kind===2){i.style.background=`linear-gradient(135deg,${a} 50%,${b} 50%)`;}  // 대각 반쪽
      else {i.style.background=a; i.style.borderRadius="100% 0 100% 0";}                  // 잎 모양
      d.style.background=kind===1?COL[(Math.floor(rnd()*3)+1)%4+0]==a?COL[0]:"#D9D2C2":"#D9D2C2"; d.appendChild(i); grid.appendChild(d); T.push({d,i,r,c,kind,turn:Math.floor(rnd()*4)});}
    M.render=t=>{
      // 타일이 대각선 물결로 톡톡 나타나고, 0.9초마다 90도씩 차례로 돈다
      let steps=0;
      T.forEach(o=>{const wv=(o.r+o.c)*.07, a=back(prog(t,.15+wv,.45)); let rot=o.turn*90;
        for(let n=0;n<4;n++){const k=inout(prog(t,1.3+n*.95+wv,.5)); rot+=90*k;}
        o.d.style.transform=`scale(${a})`; o.d.style.opacity=clamp(prog(t,.15+wv,.1)); o.i.style.transform=(o.kind===1?"scale(.82) ":"")+`rotate(${rot}deg)`;});
      for(let n=0;n<4;n++) if(t>1.3+n*.95) steps=n+1; $("#cnt").textContent=String(steps+1).padStart(2,"0");
      const p=back(prog(t,2.6,.5)), po=inout(prog(t,4.7,.4)); $("#plate").style.transform=`scale(${p*(1-po*.0)}) rotate(${lerp(-6,0,out(prog(t,2.6,.5)))}deg) translateY(${po*-0}px)`; $("#plate").style.opacity=clamp(prog(t,2.6,.1));
      const f=out5(prog(t,4.2,.5)); $("#foot").style.opacity=f; $("#foot").style.transform=`translateY(${(1-f)*30}px)`;
    };
  }, "m06")
}
