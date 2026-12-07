// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"sun\"></div>\n<svg class=\"wires\" viewBox=\"0 0 1080 1920\"><path class=\"w\" id=\"w1\" d=\"M540 610 L540 680 Q540 740 480 740 L350 740 Q290 740 290 800 L290 1050\"/><path class=\"w\" id=\"w2\" d=\"M540 610 L540 680 Q540 740 600 740 L730 740 Q790 740 790 800 L790 1050\"/><path id=\"sel\"/><circle id=\"run\" r=\"17\"/></svg>\n<div id=\"qb\"><div class=\"a in\"><span data-slot=\"q\" data-fit=\"680\" data-h=\"236\">촬영이<br>처음인가요?</span></div><div class=\"a\" id=\"qm\">Q</div></div>\n<div class=\"pill\" id=\"p1\" style=\"left:290px\"><span data-slot=\"y\" data-fit=\"330\">예</span></div><div class=\"pill\" id=\"p2\" style=\"left:790px\"><span data-slot=\"n\" data-fit=\"330\">아니오</span></div>\n<div class=\"res\" id=\"r1\" style=\"left:65px\"><div class=\"a dk\"></div><div class=\"a in\"><span data-slot=\"ry\" data-fit=\"390\" data-h=\"270\">휴대폰 하나로<br>시작하기</span></div><div class=\"a ck\"><svg viewBox=\"0 0 88 88\"><path d=\"M24 46 L39 60 L65 30\"/></svg></div></div>\n<div class=\"res\" id=\"r2\" style=\"left:565px\"><div class=\"a dk\"></div><div class=\"a in\"><span data-slot=\"rn\" data-fit=\"390\" data-h=\"270\">조명부터<br>바꿔 보기</span></div><div class=\"a ck\"><svg viewBox=\"0 0 88 88\"><path d=\"M24 46 L39 60 L65 30\"/></svg></div></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"940\"><em>일단 한 편</em>부터 찍어요</div>\n</div>",
  "defaults": {
    "q": "촬영이|처음인가요?",
    "y": "예",
    "n": "아니오",
    "ry": "휴대폰 하나로|시작하기",
    "rn": "조명부터|바꿔 보기",
    "hot": "1",
    "last": "{일단 한 편}부터 찍어요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const HOT=/2/.test(String(M.txt("hot","1")))?1:0, W=[$("#w1"),$("#w2")], LEN=W[0].getTotalLength(), PL=[$("#p1"),$("#p2")], RS=[$("#r1"),$("#r2")], sel=$("#sel");
    W.forEach(w=>w.style.strokeDasharray=LEN+1); sel.setAttribute("d",W[HOT].getAttribute("d")); sel.style.strokeDasharray=LEN+1;
    // 상자 안 글자가 높이를 넘으면 줄인다(줄바꿈되는 글자용)
    const refit=()=>{$$("[data-h]").forEach(el=>{const max=+el.dataset.h; let fs=parseFloat(getComputedStyle(el).fontSize), n=0; while(el.offsetHeight>max&&n++<40){fs*=.94; el.style.fontSize=fs+"px";}});
      const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]:not([data-h])").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      $("#sun").style.transform=`scale(${1+.04*Math.sin(t*1.3)})`;
      // 질문 상자가 톡, Q 딱지가 굴러 들어와 까딱거린다
      const q=back(prog(t,.15,.55)); $("#qb").style.transform=`translateY(${(1-out(prog(t,.15,.4)))*80}px) scale(${lerp(.7,1,q)})`; $("#qb").style.opacity=clamp(prog(t,.15,.12));
      const qk=back(prog(t,.4,.45)); $("#qm").style.transform=`rotate(${(1-out5(prog(t,.4,.6)))*-200-8+7*Math.sin(t*3)}deg) scale(${qk})`;
      // 선이 내려오다 두 갈래로 갈라진다 → 갈래 이름 → 결과 상자
      const d=inout(prog(t,1.0,.9)), pick=inout(prog(t,3.1,.75)), dim=out(prog(t,3.9,.5)), e=spring(prog(t,3.9,.8)), c=clamp(prog(t,3.9,.2)), idle=clamp((t-4.6)/.5);
      W.forEach((w,i)=>{w.style.strokeDashoffset=(LEN+1)*(1-d); w.style.opacity=(d>0?1:0)*(i===HOT?1:lerp(1,.4,dim));});
      PL.forEach((p,i)=>{const t0=1.7+i*.15, k=back(prog(t,t0,.4)), on=i===HOT&&t>=3.75, bump=i===HOT?.18*Math.sin(clamp((t-3.75)/.35)*Math.PI):0;
        p.style.transform=`translate(-50%,-50%) scale(${k*(1+bump)})`; p.style.opacity=clamp(prog(t,t0,.1))*(i===HOT?1:lerp(1,.5,dim)); p.style.background=on?"#FFF4E2":"#1D1210"; p.style.color=on?"#1D1210":"#FFF4E2";});
      RS.forEach((r,i)=>{const t0=2.05+i*.25, k=spring(prog(t,t0,.8)), hot=i===HOT, sp=r.querySelector(".in span");
        r.style.transform=hot?`translateY(${(1-out(prog(t,t0,.4)))*-70-20*e+6*idle*Math.sin(t*2.6)}px) scale(${lerp(.75,1,k)*(1+.07*e)})`:`translateY(${(1-out(prog(t,t0,.4)))*-70+16*dim}px) scale(${lerp(.75,1,k)*lerp(1,.92,dim)})`;
        r.style.opacity=clamp(prog(t,t0,.12))*(hot?1:lerp(1,.5,dim)); r.style.zIndex=hot?2:1;
        r.querySelector(".dk").style.opacity=hot?c:0; sp.style.color=hot&&c>.5?"#FFF4E2":"#1D1210";
        const ck=r.querySelector(".ck"); ck.style.transform=`scale(${hot?back(prog(t,4.2,.4)):0}) rotate(${hot?(1-out5(prog(t,4.2,.5)))*-90:0}deg)`;});
      // 고르기: 밝은 선이 한쪽 길을 따라 내려가고, 점이 그 길을 계속 돈다
      sel.style.strokeDashoffset=(LEN+1)*(1-pick); sel.style.opacity=pick>0?1:0;
      const lp=t<3.85?pick:((t-3.85)%1.7)/1.7, pt=W[HOT].getPointAtLength(LEN*clamp(t<3.85?lp:inout(clamp(lp*1.5)))), run=$("#run");
      run.setAttribute("cx",pt.x); run.setAttribute("cy",pt.y); run.style.opacity=t<3.1?0:(t<3.85?1:(lp<.62?1:0));
      const l=out5(prog(t,4.6,.45)); $("#last").style.opacity=l; $("#last").style.transform=`translateY(${(1-l)*36}px)`;
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m34")
}
