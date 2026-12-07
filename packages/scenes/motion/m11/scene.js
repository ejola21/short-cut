// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"glow\"></div><div class=\"k\">CODE · 11</div>\n<div class=\"win\" id=\"win\"><div class=\"a bar\"><i style=\"left:34px;background:#FF5F57\"></i><i style=\"left:74px;background:#FEBC2E\"></i><i style=\"left:114px;background:#28C840\"></i><div class=\"a fn\" data-slot=\"file\">plan.json</div></div>\n <div class=\"a ln\" id=\"ln\"></div><pre class=\"a\" id=\"code\"></pre></div>\n<div class=\"run\" id=\"run\">▶ <span data-slot=\"btn\">만들기</span></div><div class=\"pg\" id=\"pg\"><b id=\"pb\"></b></div><div class=\"pct\" id=\"pct\"></div>\n<div class=\"toast\" id=\"toast\"><span data-slot=\"done\">완성.mp4</span> <em>✓</em></div>\n<div class=\"end\" id=\"end\" data-slot=\"last\" data-fit=\"980\">몇 줄이면 <em>한 편</em></div>\n<svg class=\"cur\" id=\"cur\" viewBox=\"0 0 64 90\"><path d=\"M6 4 L6 66 L22 52 L34 82 L46 77 L34 48 L56 48 Z\"/></svg>\n</div>",
  "defaults": {
    "file": "plan.json",
    "code": "{|  \"phrase\": \"Take it easy\",|  \"meaning\": \"부담 갖지 마\",|  \"lesson\": \"오늘의 영어\"|}",
    "btn": "만들기",
    "done": "완성.mp4",
    "last": "몇 줄이면 {한 편}"
  },
  "overrides": {
    "code": "{|  \"phrase\": \"Take it easy\",|  \"meaning\": \"부담 갖지 마\",|  \"lesson\": \"오늘의 영어\"|}",
    "done": "오늘의 영어.mp4"
  },
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const SRC=M.txt("code","{|  \"phrase\": \"Take it easy\",|  \"meaning\": \"부담 갖지 마\",|  \"lesson\": \"오늘의 영어\"|}").split("|").slice(0,7).join("\n"), LINES=SRC.split("\n").length;
    $("#ln").textContent=[...Array(LINES)].map((_,i)=>i+1).join("\n");
    const paint=s=>M.esc(s).replace(/("[^"\n]*")(\s*:)?/g,(m,q,c)=>c?`<span class="ky">${q}</span><span class="p">:</span>`:`<span class="s">${q}</span>`).replace(/([{}\[\],])/g,'<span class="p">$1</span>');
    M.render=t=>{
      const w=spring(prog(t,.15,.8)); $("#win").style.transform=`translateY(${(1-out(prog(t,.15,.45)))*200}px) scale(${lerp(.9,1,w)})`; $("#win").style.opacity=clamp(prog(t,.15,.15));
      const n=Math.floor(inout(prog(t,.6,2.0))*SRC.length), typing=t<2.7; $("#code").innerHTML=paint(SRC.slice(0,n))+((typing||Math.floor(t*3)%2===0)&&t<3.3?'<span class="car"></span>':"");
      // 커서가 만들기 단추를 누른다 → 진행 막대 → 완성 알림
      const r=back(prog(t,2.5,.4)), press=clamp(1-Math.abs(t-3.3)/.09), gone=prog(t,3.4,.2);
      $("#run").style.transform=`scale(${r*(1-.1*press)*(1-gone)})`; $("#run").style.opacity=clamp(prog(t,2.5,.1))*(1-gone);
      const mv=inout(prog(t,2.75,.45)); $("#cur").style.left=lerp(820,560,mv)+"px"; $("#cur").style.top=lerp(1560,1330,mv)+"px"; $("#cur").style.opacity=clamp(prog(t,2.7,.12))*(1-gone); $("#cur").style.transform=`scale(${1-.16*press})`;
      const pg=inout(prog(t,3.5,1.2)), pgo=prog(t,4.75,.2); $("#pg").style.opacity=clamp(prog(t,3.45,.15))*(1-pgo); $("#pb").style.width=(100*pg)+"%"; $("#pct").textContent=Math.round(pg*100)+"%"; $("#pct").style.opacity=clamp(prog(t,3.45,.15))*(1-pgo);
      const ts=spring(prog(t,4.85,.7)); $("#toast").style.transform=`scale(${lerp(.4,1,ts)}) rotate(${lerp(-5,0,out(prog(t,4.85,.5)))}deg)`; $("#toast").style.opacity=clamp(prog(t,4.85,.1));
      const e=out5(prog(t,5.4,.45)); $("#end").style.opacity=e; $("#end").style.transform=`translateY(${(1-e)*30}px)`;
      $("#glow").style.transform=`scale(${1+.1*Math.sin(t*1.7)+pg*.25})`;
    };
  }, "m11")
}
