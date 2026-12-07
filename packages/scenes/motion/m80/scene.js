// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"dots\"></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\">이번 달 한눈에</div><div class=\"h\" id=\"h\"><span data-slot=\"h\" data-fit=\"900\">핵심 숫자 세 가지</span></div>\n<div id=\"cards\" style=\"left:0;top:0\"></div>\n<div class=\"note\" id=\"note\"><span data-slot=\"note\" data-fit=\"900\">지난달보다 <em>모두</em> 올랐어요</span></div>\n</div>",
  "defaults": {
    "k": "이번 달 한눈에",
    "h": "핵심 숫자 세 가지",
    "c1": "새로 온 손님 128명",
    "c2": "다시 온 손님 46%",
    "c3": "받은 후기 312개",
    "note": "지난달보다 {모두} 올랐어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // "이름 숫자단위" 에서 맨 뒤 숫자를 값으로, 그 뒤 글자를 단위로, 앞 글자를 이름으로 쓴다
    const item=s=>{s=String(s).trim(); const ms=[...s.matchAll(/\d[\d,]*\.?\d*/g)]; if(!ms.length) return {n:"",v:null,u:s,dec:0};
      const m=ms[ms.length-1], raw=m[0].replace(/,/g,""); return {n:s.slice(0,m.index).trim(),v:parseFloat(raw)||0,dec:Math.min(2,(raw.split(".")[1]||"").length),u:s.slice(m.index+m[0].length).trim()};};
    const D=["새로 온 손님 128명","다시 온 손님 46%","받은 후기 312개"].map((d,i)=>item(M.txt("c"+(i+1),d)));
    const VAL=(o,k)=>(o.v==null?"":(o.v*k).toLocaleString("ko-KR",{minimumFractionDigits:o.dec,maximumFractionDigits:o.dec}))+`<span class="u"${o.v==null?' style="font-size:.7em;margin-left:0;color:#0A2F34"':""}>${M.esc(o.u)}</span>`;
    const DC=[[690,150,330],[640,-150,300],[730,60,360]];
    const C=D.map((o,i)=>{const d=document.createElement("div"); d.className="a cd"; d.style.top=(480+i*366)+"px";
      d.innerHTML=`<div class="a dc" style="left:${DC[i][0]}px;top:${DC[i][1]}px;width:${DC[i][2]}px;height:${DC[i][2]}px"></div><div class="a bd">${i+1}</div><div class="a nm" data-w="700">${M.esc(o.n)}</div><div class="a nu" data-w="820"></div><div class="a sh"></div>`;
      $("#cards").appendChild(d); const q=s=>d.querySelector(s), c={d,o,i,dc:q(".dc"),bd:q(".bd"),nm:q(".nm"),nu:q(".nu"),sh:q(".sh")}; c.nu._full=VAL(o,1); c.nu.innerHTML=c.nu._full; return c;});
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-w]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), max=+el.dataset.w; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateX(${(1-a)*-40}px)`;});
      $("#dots").style.backgroundPosition=`${t*8}px ${-t*10}px`;
      C.forEach(c=>{const {o,i}=c, t0=.5+i*.7, dir=i%2?1:-1, a=out5(prog(t,t0,.65)), fl=5*Math.sin(t*2.1+i*1.3)*clamp((t-3.9)/.6);
        // 카드가 좌우에서 번갈아 밀려 들어와 멈추고, 숫자가 올라간다
        c.d.style.transform=`translate(${dir*(1-a)*1150}px,${fl}px) rotate(${dir*(1-a)*7}deg)`; c.d.style.opacity=t>=t0?1:0;
        const k=out5(prog(t,t0+.3,1.15)), hit=Math.sin(clamp((t-t0-1.3)/.4)*Math.PI);
        c.nu.innerHTML=VAL(o,k); c.nu.style.transform=`scale(${1+.06*hit})`;
        c.bd.style.transform=`scale(${back(prog(t,t0+.3,.4))})`; const na=out5(prog(t,t0+.35,.4)); c.nm.style.opacity=na; c.nm.style.transform=`translateX(${(1-na)*30}px)`;
        c.dc.style.transform=`scale(${back(prog(t,t0+.45,.6))*(1+.04*Math.sin(t*2.6+i))})`;
        const sp=prog(t,4.15+i*.35,.7); c.sh.style.left=(-200+1300*sp)+"px"; c.sh.style.opacity=sp>0&&sp<1?.8:0;});
      const no=out5(prog(t,3.9,.5)); $("#note").style.opacity=no; $("#note").style.transform=`translateY(${(1-no)*30}px)`;
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m80")
}
