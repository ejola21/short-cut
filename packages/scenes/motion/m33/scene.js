// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\" data-fit=\"710\">오늘의 일정</div><div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"710\">촬영하는 날 시간표</div>\n<div id=\"clock\"><i id=\"hh\"></i><i id=\"mh\"></i><b></b></div>\n<div id=\"track\"></div><div id=\"line\"></div><div id=\"list\" style=\"left:0;top:0\"></div><div id=\"head\"></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"900\"><em>하루</em>면 한 편 완성</div>\n</div>",
  "defaults": {
    "k": "오늘의 일정",
    "h": "촬영하는 날 시간표",
    "e1": "오전 9시|소품 준비",
    "e2": "오전 11시|촬영 시작",
    "e3": "오후 2시|편집하기",
    "e4": "저녁 8시|올리기",
    "last": "{하루}면 한 편 완성"
  },
  "overrides": {},
  "seconds": 6.2
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // "시각|할 일" 을 둘로 나눈다(| 가 없으면 숫자가 든 첫 낱말을 시각으로 본다)
    const E=["오전 9시|소품 준비","오전 11시|촬영 시작","오후 2시|편집하기","저녁 8시|올리기"].map((d,i)=>{const s=String(M.txt("e"+(i+1),d)).trim(), k=s.indexOf("|");
      if(k>=0) return {tm:s.slice(0,k).trim(), tx:s.slice(k+1).replace(/\|/g," ").trim()}; const m=s.match(/^(\S*\d\S*)\s+(.+)$/); return m?{tm:m[1],tx:m[2]}:{tm:"",tx:s};});
    const NY=i=>600+i*250, T0=.6, TL=2.9, TI=i=>T0+TL*(NY(i)-500)/970, list=$("#list");
    const items=E.map((e,i)=>{const mk=(c)=>{const d=document.createElement("div"); d.className=c; list.appendChild(d); return d;};
      const rip=mk("a rip"), dot=mk("a dot"), card=mk("a card"+(e.tm?"":" solo")); dot.style.top=NY(i)+"px"; card.style.top=(NY(i)-95)+"px";
      card.innerHTML=`<div class="a hl"></div>`+(e.tm?`<div class="a tm" data-fit="660">${M.esc(e.tm)}</div>`:"")+`<div class="a tx" data-fit="670">${M.esc(e.tx)}</div>`;
      return {rip,dot,card,hl:card.querySelector(".hl"),tm:card.querySelector(".tm"),tx:card.querySelector(".tx")};});
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      // 시계: 톡 나타나 바늘이 계속 돈다
      const ck=back(prog(t,.3,.5)); $("#clock").style.transform=`scale(${ck}) rotate(${(1-ck)*-40}deg)`; $("#mh").style.transform=`rotate(${t*150}deg)`; $("#hh").style.transform=`rotate(${40+t*150/6}deg)`;
      // 선이 위에서 아래로 그어진다
      $("#track").style.transform=`scaleY(${out5(prog(t,.45,.5))})`;
      const g=prog(t,T0,TL), hy=500+970*g; $("#line").style.height=(970*g)+"px"; $("#head").style.top=hy+"px"; $("#head").style.opacity=clamp(prog(t,T0-.1,.15));
      $("#head").style.transform=`scale(${1+.22*Math.sin(t*6)})`;
      // 선이 닿으면 점이 켜지고, 시각·할 일 카드가 옆에 붙는다(막 붙은 카드가 파랗게)
      items.forEach((o,i)=>{const ti=TI(i), on=t>=ti, k=spring(prog(t,ti,.7)), r=out(prog(t,ti,.6)), hl=clamp(prog(t,ti,.15))*(i<3?1-prog(t,TI(i+1),.25):1);
        o.dot.style.background=on?"#2F5BFF":"#fff"; o.dot.style.borderColor=on?"#fff":"#C2D2F8"; o.dot.style.boxShadow=on?"0 0 0 6px #2F5BFF":"none"; o.dot.style.opacity=clamp(prog(t,.5+i*.08,.3));
        o.dot.style.transform=`scale(${.8+.2*clamp(prog(t,ti,.1))+.35*Math.sin(clamp((t-ti)/.35)*Math.PI)})`;
        const sz=60+r*110; o.rip.style.width=o.rip.style.height=sz+"px"; o.rip.style.top=(NY(i)-sz/2)+"px"; o.rip.style.marginLeft=(-sz/2)+"px"; o.rip.style.opacity=on?(1-r):0;
        o.card.style.transform=`translate(${(1-out5(prog(t,ti,.4)))*-50}px,${hl*3*Math.sin(t*4)}px) scale(${lerp(.6,1,k)})`; o.card.style.opacity=clamp(prog(t,ti,.1));
        o.hl.style.opacity=hl; o.tx.style.color=hl>.5?"#fff":"#0F1F4B"; if(o.tm) o.tm.style.color=hl>.5?"#CFE0FF":"#2F5BFF";});
      const l=out5(prog(t,3.8,.45)); $("#last").style.opacity=l; $("#last").style.transform=`translateY(${(1-l)*30}px)`;
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m33")
}
