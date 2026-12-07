// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"k\">BEFORE / AFTER · 51</div>\n<div class=\"tt\" id=\"tt\" data-slot=\"tt\" data-fit=\"940\">바꾸기 <em>전</em>과 <em>후</em></div>\n<div id=\"fr\"><div class=\"a\" id=\"L\"><img id=\"i1\"><div class=\"a lb\" id=\"lb\"><span data-slot=\"b\" data-fit=\"300\">전</span></div></div>\n <div class=\"a\" id=\"R\"><img id=\"i2\"><div class=\"a lb\" id=\"la\"><span data-slot=\"a\" data-fit=\"300\">후</span></div></div>\n <div class=\"a\" id=\"ln\"></div><div class=\"a\" id=\"rg\"></div><div class=\"a\" id=\"hd\"></div></div>\n<div class=\"bar\" id=\"bar\"><i id=\"kn\"></i></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"960\"><em>한 끗</em> 차이가 이만큼</div>\n</div>",
  "defaults": {
    "tt": "바꾸기 {전}과 {후}",
    "b": "전",
    "a": "후",
    "sub": "{한 끗} 차이가 이만큼"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    M.defer(); let left=2; [["#i1","before"],["#i2","after"]].forEach(([s,n])=>{const im=$(s); im.onload=im.onerror=()=>{ if(--left===0){M.finish(); M.render(M.time||0);} }; im.src="/scenes/_media/photos/"+n+".jpg";});
    // 가르는 선의 자리(0=왼쪽 끝 … 1=오른쪽 끝): 가운데 → 오른쪽(전이 넓게) → 왼쪽(후가 넓게) → 가운데
    const pos=t=>{let p=.5; p=lerp(p,.9,inout(prog(t,1.1,.8))); p=lerp(p,.1,inout(prog(t,2.2,1.15))); p=lerp(p,.5,back(prog(t,3.7,.8))); return p+Math.sin((t-4.6)*2.2)*.014*clamp(prog(t,4.6,.4));};
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#tt").style.opacity=a; $("#tt").style.transform=`translateY(${(1-a)*40}px)`;
      const c=spring(prog(t,.3,.8)); $("#fr").style.transform=`translateY(${(1-out(prog(t,.3,.45)))*240}px) scale(${lerp(.88,1,c)})`; $("#fr").style.opacity=clamp(prog(t,.3,.15));
      const p=pos(t), x=p*900, v=Math.abs(pos(t+.02)-pos(t-.02))*25;                 // v = 지금 움직이는 빠르기
      $("#L").style.clipPath=`inset(0 ${900-x}px 0 0)`; $("#R").style.clipPath=`inset(0 0 0 ${x}px)`;
      $("#ln").style.left=x+"px"; $("#hd").style.left=x+"px"; $("#rg").style.left=x+"px";
      $("#hd").style.transform=`scale(${back(prog(t,.75,.35))*(1+clamp(v)*.14)})`;
      const tap=Math.max(...[1.05,2.15,3.65].map(s=>{const k=clamp((t-s)/.45); return k>0&&k<1?k:0;})); $("#rg").style.transform=`scale(${lerp(.5,1.25,out(tap))})`; $("#rg").style.opacity=tap>0?1-tap:0;
      const lb=back(prog(t,.85,.35)), la=back(prog(t,.95,.35));
      $("#lb").style.transform=`scale(${lb*lerp(1,1.14,clamp((p-.6)/.25))})`; $("#la").style.transform=`scale(${la*lerp(1,1.14,clamp((.4-p)/.25))})`;
      $("#bar").style.opacity=clamp(prog(t,.8,.3)); $("#kn").style.left=(p*700)+"px";
      const e=back(prog(t,4.4,.45)); $("#sub").style.opacity=clamp(prog(t,4.4,.15)); $("#sub").style.transform=`translateY(${(1-e)*40}px)`;
    };
  }, "m51")
}
