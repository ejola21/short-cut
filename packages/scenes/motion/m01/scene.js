// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\">\n<div id=\"A\"><div class=\"a lab\">MOTION STUDY · 01</div>\n <div class=\"a row\" style=\"top:520px\"><b data-slot=\"l1\" data-fit=\"930\">움직이면</b></div><div class=\"a row\" style=\"top:820px\"><b data-slot=\"l2\" data-fit=\"930\">눈이</b></div><div class=\"a row\" style=\"top:1120px\"><b><span data-slot=\"l3\" data-fit=\"860\">가요</span><span class=\"dot\">.</span></b></div>\n <div class=\"a rule\"></div><div class=\"a tick\" id=\"tk\"></div></div>\n<div id=\"B\"><div class=\"a sm\" style=\"top:560px\" id=\"bs\" data-slot=\"s\">3초 안에</div><div class=\"a big\" id=\"b1\" data-slot=\"b1\" data-fit=\"980\">멈추면</div><div class=\"a big\" id=\"b2\"><span data-slot=\"b2\" data-fit=\"900\">넘겨요</span><span class=\"dot\">.</span></div></div>\n<div id=\"C\"><div class=\"a c1\" id=\"c1\" data-slot=\"c1\">그래서,</div><div class=\"a c2\" id=\"c2\" data-slot=\"c2\" data-fit=\"940\">움직여요</div><div class=\"a ul\" id=\"ul\"></div><div class=\"a end\" id=\"en\">글자 모션 · 01</div></div>\n</div>",
  "defaults": {
    "l1": "움직이면",
    "l2": "눈이",
    "l3": "가요",
    "s": "3초 안에",
    "b1": "멈추면",
    "b2": "넘겨요",
    "c1": "그래서,",
    "c2": "움직여요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M; const rows=$$("#A .row b");
    M.render=t=>{
      // 장면 1: 세 줄이 가려진 틀 아래에서 한 줄씩 올라온다
      rows.forEach((b,i)=>{const k=out5(prog(t,.25+i*.42,.55)); b.style.transform=`translateY(${(1-k)*105}%) skewY(${(1-k)*6}deg)`;});
      $("#tk").style.left=(80+920*clamp(t/2.6))+"px";
      // 장면 2: 검은 판이 아래에서 올라와 덮고, 큰 글자가 확 줄어들며 자리 잡은 뒤 뒤집혀 바뀐다
      const w=inout(prog(t,2.45,.4)); $("#B").style.clipPath=`inset(${(1-w)*100}% 0 0 0)`;
      const z=out5(prog(t,2.6,.5)), fl=inout(prog(t,3.55,.36));
      $("#b1").style.transform=`scale(${lerp(2.6,1,z)}) rotateX(${fl*90}deg)`; $("#b1").style.filter=`blur(${(1-z)*26}px)`; $("#b1").style.opacity=fl<.5?1:0;
      $("#b2").style.transform=`rotateX(${(1-fl)*-90}deg) scale(${1+.06*Math.sin(clamp((t-3.9)/.3)*Math.PI)})`; $("#b2").style.opacity=fl>=.5?1:0;
      const s=out(prog(t,2.9,.3)); $("#bs").style.opacity=.65*s; $("#bs").style.transform=`translateY(${(1-s)*30}px)`;
      // 장면 3: 주황 원이 번지며 덮고, 굵은 글자와 밑줄
      const r=inout(prog(t,4.5,.5)); $("#C").style.clipPath=`circle(${r*2300}px at 540px 1500px)`;
      const a=out5(prog(t,4.75,.4)), b=back(prog(t,4.9,.5));
      $("#c1").style.opacity=a; $("#c1").style.transform=`translateX(${(1-a)*-60}px)`;
      $("#c2").style.transformOrigin="0 100%"; $("#c2").style.transform=`translateY(${(1-b)*120}px) scale(${lerp(.9,1,b)})`; $("#c2").style.opacity=clamp(prog(t,4.9,.15));
      $("#ul").style.width=(900*out5(prog(t,5.2,.5)))+"px"; $("#en").style.opacity=prog(t,5.4,.3);
    };
  }, "m01")
}
