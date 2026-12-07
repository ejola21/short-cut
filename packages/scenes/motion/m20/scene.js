// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\">\n<div id=\"top\"><div class=\"a\" id=\"hat\"></div></div>\n<div id=\"bot\"><div class=\"a ring\" id=\"r1\"><i></i></div><div class=\"a ring\" id=\"r2\"><i></i></div></div>\n<div id=\"dv\"></div><div id=\"hd\"></div>\n<div class=\"g\" id=\"B\"><div class=\"a c ch\" id=\"bc\"><span data-slot=\"bl\" data-fit=\"420\">전</span></div><div class=\"a c wd\" id=\"bwd\"><span id=\"bw\" data-slot=\"bw\" data-fit=\"760\">뒤죽박죽</span></div><div class=\"a\" id=\"stk\"></div><div class=\"a c ds\" id=\"bds\"><span data-slot=\"bd\" data-fit=\"900\">어디에 뭐가 있는지 모르던 책상</span></div></div>\n<div class=\"g\" id=\"A\"><div class=\"a c ch\" id=\"ac\"><span data-slot=\"al\" data-fit=\"420\">후</span></div><div class=\"a\" id=\"und\"></div><div class=\"a c wd\" id=\"awd\"><span id=\"aw\" data-slot=\"aw\" data-fit=\"700\">한눈에</span></div><div class=\"a c ds\" id=\"ads\"><span data-slot=\"ad\" data-fit=\"700\">자리만 정해 주면 끝나는 정리</span></div></div>\n</div>",
  "defaults": {
    "bl": "전",
    "bw": "뒤죽박죽",
    "bd": "어디에 뭐가 있는지 모르던 책상",
    "al": "후",
    "aw": "한눈에",
    "ad": "자리만 정해 주면 끝나는 정리"
  },
  "overrides": {},
  "seconds": 5.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    function build(){                                                       // 큰 단어 폭에 맞춰 지우는 줄과 밑줄 길이를 정한다
      const wb=$("#bw").offsetWidth+70, wa=$("#aw").offsetWidth+20;
      M.set($("#stk"),{left:(540-wb/2)+"px",width:wb+"px"}); M.set($("#und"),{left:(540-wa/2)+"px",width:wa+"px"});
    }
    build();
    M.render=t=>{ M.time=t;
      // 가운데 선이 그어지며 위아래 두 칸으로 갈라진다 → 손잡이가 까딱 → 선이 위로 올라가 아래 칸이 넓어진다
      const k0=inout(prog(t,.05,.45)), hint=Math.sin((t-1.9)*13)*12*clamp(prog(t,1.9,.15))*(1-clamp(prog(t,2.38,.1)));
      const mv=back(prog(t,2.45,.7)), m=out5(prog(t,2.5,.7)), idle=clamp(prog(t,3.4,.5)), Y=lerp(960,540,mv)+hint+Math.sin(t*1.5)*5*idle;
      $("#top").style.height=Y+"px"; $("#bot").style.top=Y+"px"; $("#bot").style.clipPath=`inset(0 ${(1-k0)*100}% 0 0)`;
      $("#dv").style.top=(Y-8)+"px"; $("#dv").style.transform=`scaleX(${k0})`;
      const grab=Math.sin(clamp((t-1.85)/1.4)*Math.PI); $("#hd").style.top=(Y-65)+"px"; $("#hd").style.transform=`scale(${back(prog(t,.42,.4))*(1+.12*grab)})`;
      $("#hat").style.transform=`translateX(${(t*26)%79.2}px)`;
      // 위 칸(전): 작아지고 흐려지며 줄이 그어진다
      const cb=lerp(540,338,m); $("#B").style.transform=`translateY(${cb}px) scale(${lerp(1,.68,m)})`; $("#B").style.opacity=lerp(1,.86,m);
      $("#bc").style.transform=`scale(${back(prog(t,.45,.4))})`;
      const b1=out5(prog(t,.55,.45)); $("#bwd").style.opacity=b1; $("#bwd").style.transform=`translateY(${(1-b1)*60}px)`;
      const b2=out5(prog(t,.78,.4)); $("#bds").style.opacity=b2; $("#bds").style.transform=`translateY(${(1-b2)*30}px)`;
      $("#stk").style.transform=`rotate(-5deg) scaleX(${out5(prog(t,3.15,.4))})`;
      // 아래 칸(후): 커지며 가운데로 오고 밑줄과 고리가 생긴다
      const pop=Math.sin(clamp((t-3.1)/.35)*Math.PI), ca=lerp(1315,1105,m)+Math.sin(t*1.5)*5*idle;
      $("#A").style.transform=`translateY(${ca}px) scale(${lerp(1,1.3,m)*(1+.05*pop+.008*idle*Math.sin(t*3))})`;
      $("#ac").style.transform=`scale(${back(prog(t,1.15,.4))})`;
      const a1=back(prog(t,1.25,.45)); $("#awd").style.opacity=clamp(prog(t,1.25,.12)); $("#awd").style.transform=`scale(${lerp(.6,1,a1)})`;
      const a2=out5(prog(t,1.48,.4)); $("#ads").style.opacity=a2; $("#ads").style.transform=`translateY(${(1-a2)*30}px)`;
      $("#und").style.transform=`scaleX(${out5(prog(t,3.3,.45))})`;
      [["#r1",0],["#r2",.5]].forEach(([id,o])=>{const r=((t-3.2)*.45+o)%1, e=$(id); e.style.top=(ca-40*1.3-Y)+"px"; e.style.transform=`scale(${lerp(.7,1.9,r)})`; e.style.opacity=t>3.2?(1-r)*.34*clamp(prog(t,3.2,.5)):0;});
    };
    // 글꼴이 늦게 불려 와도 글자 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['900 40px "Pretendard"','800 40px "Pretendard"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); build(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m20")
}
