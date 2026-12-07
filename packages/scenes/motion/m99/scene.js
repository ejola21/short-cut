// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bgr\"></div><div id=\"bgg\"></div><div id=\"grid\"></div>\n<div class=\"c lab\" id=\"lab\">CHANGES · 99</div>\n<div class=\"c pw\"><div class=\"pill\" id=\"pb\"><svg viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"50\" r=\"50\"/><path d=\"M32 32 L68 68 M68 32 L32 68\"/></svg><span data-slot=\"bad\" data-fit=\"620\">문제 있음</span></div></div>\n<div class=\"c pw\"><div class=\"pill\" id=\"pg\"><svg viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"50\" r=\"50\"/><path d=\"M27 52 L44 68 L74 34\"/></svg><span data-slot=\"ok\" data-fit=\"620\">해결</span></div></div>\n<div id=\"ring\"></div>\n<div id=\"card\">\n <div class=\"hd\"><i></i><i></i><i></i><b><span data-slot=\"file\" data-fit=\"430\">안내문 고치기</span></b><div class=\"cnt\" id=\"cm\">−0</div><div class=\"cnt\" id=\"cp\">+0</div></div>\n <div class=\"sep\"></div>\n <div class=\"row\"><div class=\"no\">3</div><div class=\"sg\"></div><div class=\"tx\"><div class=\"w\"><span data-slot=\"c1\" data-fit=\"730\">제목: 여름 신메뉴 안내</span></div></div></div>\n <div class=\"row del\" id=\"d1\"><div class=\"no\">4</div><div class=\"sg\">−</div><div class=\"tx\"><div class=\"w\"><span data-slot=\"d1\" data-fit=\"730\">기간: 아직 미정</span><div class=\"strike\"></div></div><div class=\"cur\"></div></div></div>\n <div class=\"row add\" id=\"a1\"><div class=\"no\">4</div><div class=\"sg\">+</div><div class=\"tx\"><div class=\"w\"><span data-slot=\"a1\" data-fit=\"730\">기간: 7월 1일부터</span></div><div class=\"cur\"></div></div></div>\n <div class=\"row\"><div class=\"no\">5</div><div class=\"sg\"></div><div class=\"tx\"><div class=\"w\"><span data-slot=\"c2\" data-fit=\"730\">장소: 매장 1층</span></div></div></div>\n <div class=\"row del\" id=\"d2\"><div class=\"no\">6</div><div class=\"sg\">−</div><div class=\"tx\"><div class=\"w\"><span data-slot=\"d2\" data-fit=\"730\">상태: 준비 중</span><div class=\"strike\"></div></div><div class=\"cur\"></div></div></div>\n <div class=\"row add\" id=\"a2\"><div class=\"no\">6</div><div class=\"sg\">+</div><div class=\"tx\"><div class=\"w\"><span data-slot=\"a2\" data-fit=\"730\">상태: 주문 가능</span></div><div class=\"cur\"></div></div></div>\n <div class=\"sep\"></div>\n</div>\n<div class=\"c last\" id=\"last\"><span data-slot=\"last\" data-fit=\"900\">고치면 바로 <em>초록불</em></span></div>\n</div>",
  "defaults": {
    "bad": "문제 있음",
    "ok": "해결",
    "file": "안내문 고치기",
    "c1": "제목: 여름 신메뉴 안내",
    "d1": "기간: 아직 미정",
    "a1": "기간: 7월 1일부터",
    "c2": "장소: 매장 1층",
    "d2": "상태: 준비 중",
    "a2": "상태: 주문 가능",
    "last": "고치면 바로 {초록불}"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const H=150, FX=[{s:1.6,h:.95,D:$("#d1"),A:$("#a1")},{s:3.05,h:1.15,D:$("#d2"),A:$("#a2")}], DONE=4.55;
    FX.forEach(f=>{f.n=[...$(".w span",f.A).textContent].length||1;});
    const rows=$$("#card .row");
    M.render=t=>{
      const ok=inout(prog(t,DONE,.45));
      $("#bgg").style.opacity=ok; $("#grid").style.backgroundPosition=`0 ${t*-12}px`; $("#lab").style.opacity=.55*clamp(prog(t,.2,.3));
      // 위쪽 상태: 문제 있음 → 해결
      const pb=$("#pb"), pg=$("#pg"), f1=inout(prog(t,DONE,.2)), f2=back(prog(t,DONE+.2,.4));
      if(t<.1){pb.style.opacity=0; pb.style.transform="none";} else {const k=back(prog(t,.1,.45)), wig=Math.sin(t*26)*3.5*(1-clamp(prog(t,.55,.5)))+Math.sin(t*2.2)*1.2; pb.style.opacity=f1<1?clamp(prog(t,.1,.1)):0; pb.style.transform=`rotate(${wig}deg) scale(${lerp(.4,1,k)},${lerp(.4,1,k)*(1-f1)})`;}
      if(t<DONE+.2){pg.style.opacity=0; pg.style.transform="none";} else {pg.style.opacity=1; pg.style.transform=`scale(${1+Math.sin(prog(t,DONE+.5,.5)*Math.PI)*.05},${lerp(0,1,f2)})`;}
      // 카드와 줄
      const cu=out5(prog(t,.25,.6)); $("#card").style.transform=`translateY(${(1-cu)*220}px)`; $("#card").style.opacity=clamp(prog(t,.25,.2));
      $("#card").style.borderColor=ok>.5?"#157A41":"#1C2434";
      rows.forEach((r,i)=>{if(!r.classList.contains("add")) r.style.opacity=clamp(prog(t,.45+i*.06,.25));});
      let nm=0, np=0;
      FX.forEach(f=>{const D=f.D, A=f.A, dw=$(".w span",D).offsetWidth, aw=$(".w span",A).offsetWidth;
        const hl=out(prog(t,f.h,.35)), st=out(prog(t,f.s,.3)), er=inout(prog(t,f.s+.3,.32)), sw=inout(prog(t,f.s+.56,.3)), ty=prog(t,f.s+.8,.6), tk=Math.floor(ty*f.n+.001)/f.n;
        D.style.backgroundSize=`${hl*100}% 100%`; D.style.boxShadow=`inset ${12*hl}px 0 0 #E5484D`; $(".sg",D).style.opacity=hl; $(".w",D).style.color=hl>.5?"#C2282D":"#1C2434";
        $(".strike",D).style.width=(st*(dw+12))+"px"; $(".w",D).style.clipPath=`inset(-20px ${er*(dw+8)}px -20px -10px)`;
        D.style.height=(H*(1-sw))+"px"; A.style.height=(H*sw)+"px";
        $(".w",A).style.clipPath=`inset(-20px ${(1-tk)*aw}px -20px 0)`;
        const dc=$(".cur",D), ac=$(".cur",A), blink=Math.sin(t*14)>-.3?1:0;
        dc.style.opacity=(t>=f.s&&sw<.5)?blink:0; dc.style.left=((er>0?(1-er)*dw:st*dw)+8)+"px";
        ac.style.opacity=(sw>.5&&t<f.s+1.55)?(ty<1?1:blink):0; ac.style.left=(tk*aw+8)+"px";
        if(er>=1) nm++; if(ty>=1) np++;
        const fl=Math.sin(prog(t,f.s+1.4,.4)*Math.PI); A.style.background=fl>0?`rgb(${lerp(213,180,fl)},${lerp(243,236,fl)},${lerp(223,196,fl)})`:"#D5F3DF";});
      const cm=$("#cm"), cp=$("#cp"); cm.textContent="−"+nm; cp.textContent="+"+np;
      cm.style.opacity=cp.style.opacity=clamp(prog(t,.6,.3));
      cm.style.transform=`scale(${1+Math.max(...FX.map(f=>Math.sin(prog(t,f.s+.62,.3)*Math.PI)))*.2})`; cp.style.transform=`scale(${1+Math.max(...FX.map(f=>Math.sin(prog(t,f.s+1.4,.3)*Math.PI)))*.2})`;
      // 다 고쳐지면 초록 테두리가 한 번 번진다
      const R=$("#ring"), rk=out5(prog(t,DONE+.2,.8)); R.style.height=$("#card").offsetHeight+"px"; R.style.opacity=t<DONE+.2?0:(1-rk)*.9; R.style.transform=`scale(${1+rk*.09},${1+rk*.12})`;
      const L=$("#last"), c=out5(prog(t,DONE+.55,.45)); L.style.opacity=clamp(prog(t,DONE+.55,.2)); L.style.transform=`translateY(${(1-c)*40}px)`;
    };
  }, "m99")
}
