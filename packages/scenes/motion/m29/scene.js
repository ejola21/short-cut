// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\">이번 달 기준</div><div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"940\">손님은 어디서 왔을까</div>\n<svg viewBox=\"0 0 1080 1920\"><g id=\"ring\"><circle id=\"ticks\" cx=\"540\" cy=\"800\" r=\"366\"/><circle id=\"track\" cx=\"540\" cy=\"800\" r=\"285\"/>\n<circle class=\"seg\" id=\"g3\" cx=\"540\" cy=\"800\" r=\"285\" transform=\"rotate(-90 540 800)\"/><circle class=\"seg\" id=\"g2\" cx=\"540\" cy=\"800\" r=\"285\" transform=\"rotate(-90 540 800)\"/><circle class=\"seg\" id=\"g1\" cx=\"540\" cy=\"800\" r=\"285\" transform=\"rotate(-90 540 800)\"/></g>\n<circle id=\"pulse\" cx=\"540\" cy=\"800\" r=\"330\"/><circle id=\"head\" r=\"22\"/></svg>\n<div class=\"num\" id=\"num\"><span id=\"n\">0</span><span class=\"pc\">%</span></div><div class=\"cap\" id=\"cap\" data-slot=\"cap\" data-fit=\"400\">영상을 보고</div>\n<div id=\"rows\" style=\"left:0;top:0\"></div>\n</div>",
  "defaults": {
    "k": "이번 달 기준",
    "h": "손님은 어디서 왔을까",
    "p": "68",
    "cap": "영상을 보고",
    "l1": "영상",
    "l2": "검색 22",
    "l3": "소개 10"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // 숫자만 골라 쓰기
    const num=(s,d)=>{const m=String(s).replace(/,/g,"").match(/\d+(\.\d+)?/); return m?parseFloat(m[0]):d;};
    const item=s=>{s=String(s).trim(); const m=s.match(/^(.*?)[\s:·]*(\d[\d,]*\.?\d*)\s*%?$/); return m&&m[1]?{n:m[1],v:parseFloat(m[2].replace(/,/g,""))}:{n:s,v:null};};
    const P=clamp(num(M.txt("p","68"),68),0,100), dec=x=>Number.isInteger(x)?0:1, F=(x,d)=>x.toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});
    const L=[item(M.txt("l1","영상")),item(M.txt("l2","검색 22")),item(M.txt("l3","소개 10"))]; L[0].v=P;
    // 도넛 조각: 첫 조각 = 가운데 숫자, 나머지 둘은 범례 숫자(없으면 남은 몫을 나눔), 합이 100 을 넘지 않게
    const rem=100-P; let v2=L[1].v, v3=L[2].v;
    if(v2==null&&v3==null){v2=rem*.65; v3=rem*.35;} else if(v2==null) v2=Math.max(0,rem-v3); else if(v3==null) v3=Math.max(0,rem-v2);
    v2=clamp(v2,0,rem); v3=clamp(v3,0,rem-v2);
    const SEG=[P,v2,v3], C=2*Math.PI*285, GAP=SEG.filter(v=>v>0).length>1||P<100?12:0, segs=[$("#g1"),$("#g2"),$("#g3")], COL=["#FF3F7F","#6E56F8","#B9A9F2"];
    const rows=L.map((o,i)=>{const d=document.createElement("div"); d.className="a row r"+i; if(!o.n.trim() || o.n.codePointAt(0) === 0x200b && o.n.length === 1) d.style.display="none"; d.style.top=(1215+i*122)+"px";
      d.innerHTML=`<i class="a sw" style="background:${COL[i]}"></i><div class="a nm" data-fit="${o.v==null?720:480}">${M.esc(o.n)}</div>`+(o.v==null?"":`<div class="a vl"><span class="v">0</span>%</div>`); $("#rows").appendChild(d); return d;});
    // 범례가 뜨는 시각 = 그 조각이 차오르기 시작하는 시각(차오르는 곡선을 거꾸로 풀어 구함)
    const TOT=(SEG[0]+SEG[1]+SEG[2])||1, inv=f=>f<.5?Math.cbrt(f/4):1-Math.cbrt(2*(1-f))/2, T0=[0,SEG[0],SEG[0]+SEG[1]].map((s,i)=>Math.max(.9+2.0*inv(clamp(s/TOT)),1.25+i*.3));
    {const n=F(P,dec(P)).length; if(n>2) $("#num").style.fontSize=(n>3?150:172)+"px";}
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      // 빈 고리가 톡 나타나고, 바깥 점선 고리는 천천히 돈다
      const tr=back(prog(t,.4,.5)); $("#ring").setAttribute("transform",`translate(540 800) scale(${Math.max(tr,.001)}) translate(-540 -800)`); $("#ring").style.opacity=clamp(prog(t,.4,.15));
      $("#ticks").setAttribute("transform",`rotate(${t*7} 540 800)`);
      // 12시에서 시계 방향으로 차오른다 — 가운데 숫자는 첫 조각이 찬 만큼
      const sw=inout(prog(t,.9,2.0)), S=sw*(SEG[0]+SEG[1]+SEG[2])/100*C, pk=Math.sin(clamp((t-2.95)/.5)*Math.PI), idle=clamp((t-3.5)/.5);
      let st=0; segs.forEach((c,i)=>{const len=SEG[i]/100*C, vis=clamp(S-st-GAP/2,0,Math.max(0,len-GAP)); c.style.strokeDasharray=`${vis} ${C*2}`; c.style.strokeDashoffset=-(st+GAP/2); c.style.opacity=vis>0?1:0; st+=len;});
      segs[0].style.strokeWidth=96+16*pk+4*idle*Math.sin(t*3.2);
      const ang=-Math.PI/2+S/C*2*Math.PI, hd=$("#head"); hd.setAttribute("cx",540+285*Math.cos(ang)); hd.setAttribute("cy",800+285*Math.sin(ang)); hd.style.opacity=clamp(prog(t,.9,.12))*(1-prog(t,2.9,.25));
      const now=sw>=1?P:Math.min(P,S/C*100); $("#n").textContent=F(dec(P)?Math.round(now*10)/10:Math.round(now),dec(P));
      $("#num").style.opacity=clamp(prog(t,.7,.25)); $("#num").style.transform=`scale(${1+.07*pk})`;
      const pr=out(prog(t,2.95,.7)), pu=$("#pulse"); pu.setAttribute("r",336+pr*120); pu.style.strokeWidth=10*(1-pr)+1; pu.style.opacity=pr>0?(1-pr)*.8:0;
      const c=out5(prog(t,2.7,.4)); $("#cap").style.opacity=c; $("#cap").style.transform=`translateY(${(1-c)*20}px)`;
      // 범례 세 줄: 자기 조각이 차오르기 시작할 때 오른쪽에서 들어오고 숫자가 올라간다
      rows.forEach((r,i)=>{const t0=T0[i], k=back(prog(t,t0,.5)); r.style.transform=`translateX(${(1-k)*150}px)`; r.style.opacity=clamp(prog(t,t0,.15));
        const v=r.querySelector(".v"); if(v){const d=dec(L[i].v), x=L[i].v*out(prog(t,t0+.05,.6)); v.textContent=F(d?Math.round(x*10)/10:Math.round(x),d);}});
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m29")
}
