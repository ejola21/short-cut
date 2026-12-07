// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div id=\"grid\" style=\"left:0;top:0\"><div class=\"a gl\" style=\"left:314px\"></div><div class=\"a gl\" style=\"left:539px\"></div><div class=\"a gl\" style=\"left:764px\"></div><div class=\"a gl\" style=\"left:988px\"></div></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\">이번 달 판매</div><div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"900\">가장 많이 팔린 메뉴</div>\n<div id=\"rows\" style=\"left:0;top:0\"></div>\n<div class=\"tag\" id=\"tag\" style=\"top:532px\"><span data-slot=\"tag\" data-fit=\"520\">이번 달 1등</span></div>\n</div>",
  "defaults": {
    "k": "이번 달 판매",
    "h": "가장 많이 팔린 메뉴",
    "b1": "아메리카노 310",
    "b2": "케이크 150",
    "b3": "라떼 480",
    "b4": "샌드위치 260",
    "unit": "개",
    "tag": "이번 달 1등"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // "이름 숫자" 에서 맨 뒤 숫자만 골라 값으로 쓴다
    const item=s=>{s=String(s).trim(); const m=s.match(/^(.*?)[\s:·]*(\d[\d,]*\.?\d*)\s*\S{0,3}$/); return m&&m[1]?{n:m[1],v:parseFloat(m[2].replace(/,/g,""))||0}:{n:s,v:0};};
    const UNIT=M.esc(M.txt("unit","개")), D=["아메리카노 310","케이크 150","라떼 480","샌드위치 260"].map((d,i)=>item(M.txt("b"+(i+1),d)));
    const F=(x,d)=>(d?Math.round(x*10)/10:Math.round(x)).toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d}); D.forEach(o=>o.dec=Number.isInteger(o.v)?0:1);
    const MAX=Math.max(...D.map(o=>o.v),1), RANK=[]; D.map((_,i)=>i).sort((a,b)=>D[b].v-D[a].v||a-b).forEach((i,r)=>RANK[i]=r);
    const Y=i=>640+i*250, BW=o=>Math.max(44,o.v/MAX*900), VAL=(x,d)=>`${F(x,d)}<span style="font-size:.6em;margin-left:6px;opacity:.6">${UNIT}</span>`;
    const rows=D.map((o,i)=>{const d=document.createElement("div"); d.className="a row";
      d.innerHTML=`<div class="a rk${RANK[i]?"":" top"}">${RANK[i]+1}</div><div class="a nm" data-fit="460">${M.esc(o.n)}</div><div class="a vl" data-fit="330"></div><div class="a tr"></div><div class="a br">${RANK[i]?"":'<div class="a hot"></div><div class="a sh"></div>'}</div>`;
      $("#rows").appendChild(d); const q=s=>d.querySelector(s), r={d,o,i,rk:RANK[i],badge:q(".rk"),nm:q(".nm"),vl:q(".vl"),br:q(".br"),hot:q(".hot"),sh:q(".sh")}; r.vl._full=VAL(o.v,o.dec); r.vl.innerHTML=r.vl._full; return r;});
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateX(${(1-a)*-40}px)`;});
      $("#grid").style.opacity=prog(t,.4,.5);
      const hit=Math.sin(clamp((t-3.5)/.45)*Math.PI);
      rows.forEach(r=>{const {i,rk,o}=r, a=out5(prog(t,.45+i*.12,.45)), g=out5(prog(t,.8+i*.15,.95)), s=inout(prog(t,2.35+rk*.07,.75)), dir=Math.sign(rk-i);
        // 막대가 자라며 숫자가 올라가고 → 길이 순으로 자리를 바꿔 줄 선다(올라가는 줄은 오른쪽으로, 내려가는 줄은 왼쪽으로 비켜 지나감)
        r.d.style.top=lerp(Y(i),Y(rk),s)+"px"; r.d.style.opacity=a*(1-(dir>0?.5:0)*Math.sin(s*Math.PI)); r.d.style.zIndex=dir<0?3:1;
        r.d.style.transform=`translateX(${(1-a)*-70-dir*40*Math.sin(s*Math.PI)}px) scale(${1+(rk?0:.035*hit)-.03*Math.abs(dir)*Math.sin(s*Math.PI)*(dir>0?1:-1)})`;
        r.br.style.width=(BW(o)*g)+"px"; r.vl.innerHTML=VAL(o.v*g,o.dec);
        // 줄 서고 나면 순위 숫자가 톡, 이름이 옆으로 비켜 준다
        const b0=3.15+rk*.1; r.badge.style.transform=`scale(${back(prog(t,b0,.4))})`; r.badge.style.opacity=clamp(prog(t,b0,.1)); r.nm.style.left=(84*out5(prog(t,b0,.35)))+"px";
        if(!rk){ r.hot.style.width=(out5(prog(t,3.5,.5))*100)+"%"; r.vl.style.color=t>=3.6?"#2BE4D0":"#EEF3FF";
          const lp=((t-4.1)%1.9)/1.9; r.sh.style.left=(-160+(BW(o)+320)*lp)+"px"; r.sh.style.opacity=t>4.1&&lp<.55?1:0; }
      });
      const tg=back(prog(t,3.9,.45)); $("#tag").style.transform=`translateY(${5*Math.sin(t*3.2)}px) scale(${tg})`; $("#tag").style.opacity=clamp(prog(t,3.9,.1));
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m30")
}
