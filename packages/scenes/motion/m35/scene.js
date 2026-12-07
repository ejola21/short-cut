// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"940\">잘되는 계정의 습관</div>\n<svg class=\"ring\" viewBox=\"0 0 1080 1920\"><circle id=\"outer\" cx=\"540\" cy=\"960\" r=\"480\"/><g id=\"arcs\"></g><circle id=\"flash\" cx=\"540\" cy=\"960\" r=\"320\"/><circle id=\"run\" r=\"19\"/></svg>\n<div class=\"mid\" id=\"mid\" data-slot=\"mid\" data-fit=\"310\">반복</div>\n<div class=\"node\" id=\"n1\"><div class=\"a on\"></div><div class=\"a in\"><span data-slot=\"s1\" data-fit=\"220\" data-h=\"150\">찍기</span></div><div class=\"a no\">1</div></div>\n<div class=\"node\" id=\"n2\"><div class=\"a on\"></div><div class=\"a in\"><span data-slot=\"s2\" data-fit=\"220\" data-h=\"150\">올리기</span></div><div class=\"a no\">2</div></div>\n<div class=\"node\" id=\"n3\"><div class=\"a on\"></div><div class=\"a in\"><span data-slot=\"s3\" data-fit=\"220\" data-h=\"150\">반응 보기</span></div><div class=\"a no\">3</div></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"940\">한 바퀴 돌 때마다 <em>조금씩</em> 늘어요</div>\n</div>",
  "defaults": {
    "h": "잘되는 계정의 습관",
    "s1": "찍기",
    "s2": "올리기",
    "s3": "반응 보기",
    "mid": "반복",
    "last": "한 바퀴 돌 때마다 {조금씩} 늘어요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const CX=540, CY=960, R=320, A=[-90,30,150], rad=d=>d*Math.PI/180, P=a=>[CX+R*Math.cos(rad(a)),CY+R*Math.sin(rad(a))], NS="http://www.w3.org/2000/svg";
    const nodes=[$("#n1"),$("#n2"),$("#n3")]; nodes.forEach((n,i)=>{const p=P(A[i]); n.style.left=(p[0]-135)+"px"; n.style.top=(p[1]-135)+"px";});
    // 단계 사이를 잇는 굽은 화살표 셋(시계 방향)
    const ARC=A.map(a=>{const a1=a+30, a2=a+86, p=document.createElementNS(NS,"path"), h=document.createElementNS(NS,"path"), e=P(a2);
      p.setAttribute("class","arc"); p.setAttribute("d",`M${P(a1).join(" ")} A${R} ${R} 0 0 1 ${e.join(" ")}`); h.setAttribute("class","ah"); h.setAttribute("d","M26 0 L-16 -25 L-16 25 Z");
      $("#arcs").appendChild(p); $("#arcs").appendChild(h); const len=R*rad(a2-a1); p.style.strokeDasharray=len+1; return {p,h,len,e,rot:a2+90};});
    const TN=[.4,1.2,2.0], TA=[.8,1.6,2.4], T2=3.0, SEG=.75;
    const refit=()=>{$$("[data-h]").forEach(el=>{const max=+el.dataset.h; let fs=parseFloat(getComputedStyle(el).fontSize), n=0; while((el.offsetHeight>max||el.scrollWidth>el.clientWidth+1)&&n++<40){fs*=.94; el.style.fontSize=fs+"px";}});
      const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]:not([data-h])").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.45)); $("#h").style.opacity=a; $("#h").style.transform=`translateY(${(1-a)*30}px)`;
      $("#outer").setAttribute("transform",`rotate(${t*9} ${CX} ${CY})`); $("#outer").style.opacity=prog(t,.3,.6);
      // 지금 불이 켜진 단계: 만들어지는 동안은 막 생긴 것, 고리가 닫힌 뒤에는 도는 점이 막 닿은 것
      let act, since, seg=0, f=0;
      if(t<T2){ const k=t>=2.85?3:t>=2.0?2:t>=1.2?1:0; act=k%3; since=t-[.4,1.2,2.0,2.85][k]; }
      else { seg=Math.floor((t-T2)/SEG); f=(t-T2)/SEG-seg; act=seg%3; since=seg?f*SEG:t-2.85; }
      nodes.forEach((n,i)=>{const k=spring(prog(t,TN[i],.7)), on=i===act&&t>=TN[i], bump=on?Math.sin(clamp(since/.35)*Math.PI):0;
        n.style.transform=`scale(${lerp(.3,1,k)*(1+.1*bump+(on?.05:0))})`; n.style.opacity=clamp(prog(t,TN[i],.1)); n.style.zIndex=on?3:2; n.querySelector(".on").style.opacity=on?clamp(since/.12):0;});
      // 화살표가 차례로 그어져 고리가 닫힌다(점이 지나가는 화살표는 연두색)
      ARC.forEach((o,i)=>{const k=inout(prog(t,TA[i],.45)), hk=back(prog(t,TA[i]+.33,.3)), hot=t>=T2&&act===i, col=hot?"#D4FF3A":"#fff";
        o.p.style.strokeDashoffset=(o.len+1)*(1-k); o.p.style.opacity=k>0?1:0; o.p.style.stroke=col; o.h.style.fill=col;
        o.h.setAttribute("transform",`translate(${o.e[0]} ${o.e[1]}) rotate(${o.rot}) scale(${Math.max(hk,.001)*(hot?1.2:1)})`); o.h.style.opacity=hk>0?1:0;});
      const fk=out(prog(t,2.85,.7)), fl=$("#flash"); fl.setAttribute("r",R+fk*150); fl.style.strokeWidth=14*(1-fk)+1; fl.style.opacity=fk>0?(1-fk)*.9:0;
      const m=back(prog(t,2.9,.5)); $("#mid").style.transform=`scale(${m*(1+.035*Math.sin(t*4))}) rotate(${(1-out5(prog(t,2.9,.6)))*-25}deg)`; $("#mid").style.opacity=clamp(prog(t,2.9,.1));
      // 점이 고리를 따라 계속 돈다
      const ang=A[0]+120*(seg+inout(f)), rp=P(ang), run=$("#run"); run.setAttribute("cx",rp[0]); run.setAttribute("cy",rp[1]); run.style.opacity=t>=T2?1:0;
      const l=out5(prog(t,3.9,.45)); $("#last").style.opacity=l; $("#last").style.transform=`translateY(${(1-l)*30}px)`;
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m35")
}
