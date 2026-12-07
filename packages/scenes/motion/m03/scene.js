// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"grid\"></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\">WEEKLY · 예시 화면</div><div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"900\">이번 주 조회수</div>\n<div class=\"num\" id=\"num\"><span id=\"n\">0</span><span class=\"unit\" data-slot=\"unit\" data-fit=\"112\">회</span></div><div class=\"chip\" id=\"chip\" data-slot=\"chip\" data-fit=\"315\">지난주보다 ▲ 38%</div>\n<div id=\"plot\"><div class=\"a base\"></div><svg><path id=\"ln\"/></svg><div class=\"a pt\" id=\"pt\"></div><div class=\"a tag\" id=\"tag\" data-slot=\"tag\" data-fit=\"300\">일요일이 최고</div></div>\n<div class=\"note\" id=\"note\">※ 숫자는 화면을 보여 주기 위한 예시예요</div>\n</div>",
  "defaults": {
    "k": "WEEKLY · 예시 화면",
    "h": "이번 주 조회수",
    "to": "128400",
    "unit": "회",
    "chip": "지난주보다 ▲ 38%",
    "tag": "일요일이 최고"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,count}=M; const TO=+String(M.txt("to","128400")).replace(/[^0-9]/g,"")||128400;
    const V=[38,52,45,61,57,74,100], D=["월","화","수","목","금","토","일"], plot=$("#plot"), X=i=>20+i*128, PH=640;
    V.forEach((v,i)=>{const b=document.createElement("div"); b.className="a bar"+(i===6?" hot":""); b.style.left=X(i)+"px"; b.style.height=(v/100*PH*.86)+"px"; plot.appendChild(b);
      const d=document.createElement("div"); d.className="a d"+(i===6?" hot":""); d.style.left=X(i)+"px"; d.textContent=D[i]; plot.appendChild(d);});
    const bars=$$(".bar"), days=$$(".d"), P=V.map((v,i)=>[X(i)+46, PH-(v/100*PH*.86)-56]);
    const ln=$("#ln"); ln.setAttribute("d","M"+P.map(p=>p.join(" ")).join(" L")); const LEN=ln.getTotalLength(); ln.style.strokeDasharray=LEN;
    M.render=t=>{
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      const c=out5(prog(t,.5,2.2)); $("#n").textContent=count(0,TO,c); $("#num").style.opacity=clamp(prog(t,.4,.2));
      bars.forEach((b,i)=>{const k=back(prog(t,.7+i*.14,.6)); b.style.transform=`scaleY(${k})`; days[i].style.opacity=clamp(prog(t,.7+i*.14,.25));});
      const pop=back(prog(t,2.2,.4)); bars[6].style.filter=`brightness(${1+.25*Math.sin(clamp((t-2.2)/.5)*Math.PI)})`;
      $("#chip").style.transform=`scale(${back(prog(t,2.7,.4))})`; $("#chip").style.opacity=clamp(prog(t,2.7,.12));
      // 꺾은선이 왼쪽에서 그려지고 점이 끝을 따라간다
      const l=inout(prog(t,3.1,1.3)); ln.style.strokeDashoffset=LEN*(1-l); ln.style.opacity=l>0?1:0;
      const pos=ln.getPointAtLength(LEN*l); $("#pt").style.left=pos.x+"px"; $("#pt").style.top=pos.y+"px"; $("#pt").style.opacity=l>0?1:0; $("#pt").style.transform=`scale(${1+.25*Math.sin(t*9)*(l>=1?1:0)})`;
      const tg=back(prog(t,4.45,.4)); $("#tag").style.left=(P[6][0]-240)+"px"; $("#tag").style.top=(P[6][1]-120)+"px"; $("#tag").style.transform=`scale(${tg})`; $("#tag").style.opacity=clamp(prog(t,4.45,.1));
      $("#note").style.opacity=.9*prog(t,4.9,.4);
      $("#grid").style.backgroundPosition=`0 ${-t*14}px`;
    };
  }, "m03")
}
