// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div id=\"sheet\"><div class=\"a\" id=\"clip\"></div>\n <div class=\"a h\" id=\"h\" data-slot=\"h\" data-fit=\"560\">오늘 할 일</div><div class=\"a\" id=\"cnt\">0/5</div><div class=\"a\" id=\"ul\"></div>\n <div class=\"a row\" style=\"top:290px\"><div class=\"a box\"><svg viewBox=\"0 0 74 74\"><path d=\"M19 38 L32 51 L56 24\"/></svg></div><div class=\"a tx\"><span data-slot=\"i1\" data-fit=\"630\">주제 정하기</span><i class=\"a st\"></i></div></div>\n <div class=\"a row\" style=\"top:455px\"><div class=\"a box\"><svg viewBox=\"0 0 74 74\"><path d=\"M19 38 L32 51 L56 24\"/></svg></div><div class=\"a tx\"><span data-slot=\"i2\" data-fit=\"630\">대본 쓰기</span><i class=\"a st\"></i></div></div>\n <div class=\"a row\" style=\"top:620px\"><div class=\"a box\"><svg viewBox=\"0 0 74 74\"><path d=\"M19 38 L32 51 L56 24\"/></svg></div><div class=\"a tx\"><span data-slot=\"i3\" data-fit=\"630\">촬영하기</span><i class=\"a st\"></i></div></div>\n <div class=\"a row\" style=\"top:785px\"><div class=\"a box\"><svg viewBox=\"0 0 74 74\"><path d=\"M19 38 L32 51 L56 24\"/></svg></div><div class=\"a tx\"><span data-slot=\"i4\" data-fit=\"630\">자막 넣기</span><i class=\"a st\"></i></div></div>\n <div class=\"a row\" style=\"top:950px\"><div class=\"a box\"><svg viewBox=\"0 0 74 74\"><path d=\"M19 38 L32 51 L56 24\"/></svg></div><div class=\"a tx\"><span data-slot=\"i5\" data-fit=\"630\">올리기</span><i class=\"a st\"></i></div></div>\n <div class=\"a\" id=\"shock\"></div><div class=\"a\" id=\"bits\" style=\"left:0;top:0\"></div>\n <div class=\"a\" id=\"stamp\"><div class=\"a in\"><span data-slot=\"done\" data-fit=\"216\">완료</span></div></div>\n</div>\n</div>",
  "defaults": {
    "h": "오늘 할 일",
    "i1": "주제 정하기",
    "i2": "대본 쓰기",
    "i3": "촬영하기",
    "i4": "자막 넣기",
    "i5": "올리기",
    "done": "완료"
  },
  "overrides": {},
  "seconds": 6.3
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const rows=$$(".row").map(r=>({r,box:r.querySelector(".box"),ck:r.querySelector("path"),tx:r.querySelector(".tx span"),st:r.querySelector(".st")}));
    const TC=i=>1.1+i*.62, TS=4.3, HIT=TS+.16, SX=650, SY=1218, rnd=M.rand(36);
    const bits=[...Array(14)].map((_,i)=>{const b=document.createElement("div"); b.className="a bit"; $("#bits").appendChild(b); return {b,a:i/14*Math.PI*2+rnd()*.4,d:90+rnd()*150,s:.6+rnd()*.9};});
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      // 종이가 아래에서 올라와 앉는다 — 도장이 찍히는 순간 쿵 흔들린다
      const up=out5(prog(t,.15,.6)), sh=t>=HIT?1-prog(t,HIT,.45):0, dt=t-HIT;
      $("#sheet").style.transform=`translate(${10*sh*Math.sin(dt*75)}px,${(1-up)*900+14*sh*Math.cos(dt*60)}px) rotate(${-1.2+(1-up)*6+.3*Math.sin(t*1.5)+1.2*sh*Math.sin(dt*50)}deg)`;
      $("#ul").style.transform=`scaleX(${out5(prog(t,.4,.5))})`;
      // 다섯 줄이 위에서부터 체크되며 줄이 그어진다
      let n=0, cb=0;
      rows.forEach((o,i)=>{const a=out5(prog(t,.4+i*.07,.4)), tc=TC(i), on=t>=tc, pop=Math.sin(clamp((t-tc)/.3)*Math.PI);
        o.r.style.opacity=a; o.r.style.transform=`translateX(${(1-a)*40+10*pop}px)`;
        o.box.style.background=on?"#1E1B16":"transparent"; o.box.style.transform=`scale(${1+.28*pop}) rotate(${-8*pop}deg)`; o.ck.style.strokeDashoffset=60*(1-out(prog(t,tc+.04,.25)));
        o.st.style.transform=`rotate(-.6deg) scaleX(${out5(prog(t,tc+.12,.4))})`; o.tx.style.opacity=lerp(1,.5,prog(t,tc+.2,.35));
        if(on){n++; cb=Math.max(cb,pop);} });
      $("#cnt").textContent=n+"/5"; $("#cnt").style.transform=`scale(${1+.16*cb})`; $("#cnt").style.background=n>=5?"#1E1B16":"transparent"; $("#cnt").style.color=n>=5?"#FFFDF6":"#1E1B16";
      // 다 끝나면 도장이 쿵
      const p=prog(t,TS,.16), st=$("#stamp"), set=Math.sin(clamp(dt/.3)*Math.PI)*(t>=HIT?1:0);
      st.style.transform=`rotate(${-12-(1-p)*14}deg) scale(${lerp(2.8,1,p*p)*(1-.05*set)})`; st.style.opacity=clamp(prog(t,TS,.05))*(t>=HIT?.93:.8);
      const rk=out(prog(t,HIT,.55)), sz=300+rk*300, so=$("#shock"); so.style.width=so.style.height=sz+"px"; so.style.left=(SX-sz/2)+"px"; so.style.top=(SY-sz/2)+"px"; so.style.opacity=t>=HIT?(1-rk)*.7:0; so.style.borderWidth=(10*(1-rk)+1)+"px";
      bits.forEach(o=>{const r=165+rk*o.d; o.b.style.left=(SX+Math.cos(o.a)*r)+"px"; o.b.style.top=(SY+Math.sin(o.a)*r)+"px"; o.b.style.transform=`scale(${(1-rk)*o.s})`; o.b.style.opacity=t>=HIT&&rk<1?1:0;});
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11","900 40px Noto Serif KR"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m36")
}
