// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k c\" id=\"k\" data-slot=\"k\">손님이 지나가는 길</div><div class=\"h c\" id=\"h\"><span data-slot=\"h\" data-fit=\"940\">본 사람에서 산 사람까지</span></div>\n<div id=\"fun\" style=\"left:0;top:0\"></div><div id=\"dots\" style=\"left:0;top:0\"></div><div id=\"txs\" style=\"left:0;top:0\"></div><div id=\"sps\" style=\"left:0;top:0\"></div>\n<div class=\"c\" id=\"tag\"><div><span data-slot=\"tag\" data-w=\"800\">처음의 <em>7%</em>가 끝까지 왔어요</span></div></div>\n</div>",
  "defaults": {
    "k": "손님이 지나가는 길",
    "h": "본 사람에서 산 사람까지",
    "f1": "영상을 본 사람 1200",
    "f2": "소개를 눌러 본 사람 480",
    "f3": "문의한 사람 150",
    "f4": "산 사람 84",
    "unit": "명",
    "tag": "처음의 {7%}가 끝까지 왔어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // "이름 숫자" 에서 맨 뒤 숫자를 값으로 쓴다. "-" 만 적은 단은 뺀다(2~4단)
    const item=s=>{s=String(s).trim(); const ms=[...s.matchAll(/\d[\d,]*\.?\d*/g)]; if(!ms.length) return {n:s,v:null,dec:0};
      const m=ms[ms.length-1], raw=m[0].replace(/,/g,""); return {n:s.slice(0,m.index).replace(/[\s:·]+$/,""),v:parseFloat(raw)||0,dec:Math.min(1,(raw.split(".")[1]||"").length)};};
    const DEF=["영상을 본 사람 1200","소개를 눌러 본 사람 480","문의한 사람 150","산 사람 84"];
    let RAW=DEF.map((d,i)=>M.txt("f"+(i+1),d)).filter(s=>!/^[-–—]$/.test(String(s).trim())); if(RAW.length<2) RAW=DEF;
    const D=RAW.map(item), NT=D.length, UNIT=M.esc(M.txt("unit","명"));
    const Y0=490, FH=980, GAP=16, TH=(FH-GAP*(NT-1))/NT, W=y=>lerp(900,330,(y-Y0)/FH), TY=i=>Y0+i*(TH+GAP);
    const COLS=["#FFC0D0","#FF98B3","#FF6F97","#F0326E"], COL=i=>i===NT-1?"#3A0F2E":COLS[Math.round(i*(NT>3?1:1.5))];
    const VAL=(o,k)=>o.v==null?"":`${(o.v*k).toLocaleString("ko-KR",{minimumFractionDigits:o.dec,maximumFractionDigits:o.dec})}<span class="u">${UNIT}</span>`;
    const FN=Math.min(56,TH*.2), FV=Math.min(124,TH*.43);
    const T=D.map((o,i)=>{const y=TY(i), wa=W(y), wb=W(y+TH), d=document.createElement("div"); d.className="a tier"; d.style.top=y+"px"; d.style.height=TH+"px";
      d.style.clipPath=`polygon(${450-wa/2}px 0,${450+wa/2}px 0,${450+wb/2}px 100%,${450-wb/2}px 100%)`; d.innerHTML=`<div class="a ph"></div><div class="a fl" style="background:${COL(i)}"></div>`; $("#fun").appendChild(d);
      const x=document.createElement("div"); x.className="a tx"+(i===NT-1?" last":""); x.style.height=TH+"px"; x.style.top=y+"px";
      const big=o.v==null; x.innerHTML=`<div class="n" style="font-size:${big?FV*.6:FN}px;margin-top:${big?(TH-FV*.6*1.15)/2:(TH-FN*1.15-FV*1.04)/2}px"><span data-w="${Math.round(W(y+TH*(big?.6:.4))-96)}">${M.esc(o.n)}</span></div><div class="v" style="font-size:${FV}px"><span data-w="${Math.round(W(y+TH*.8)-76)}"></span></div>`;
      $("#txs").appendChild(x); const vs=x.querySelector(".v span"); vs._full=VAL(o,1); vs.innerHTML=vs._full; return {d,x,o,i,fl:d.querySelector(".fl"),vs};});
    const rnd=M.rand(81), DOTS=[...Array(22)].map(()=>{const e=document.createElement("div"); e.className="a dot"; $("#dots").appendChild(e); return {e,fx:rnd()*2-1,ph:rnd(),sp:.16+rnd()*.12,sz:.6+rnd()*.8};});
    // 맨 아래 단 양옆의 반짝 선
    const LY=TY(NT-1)+TH/2, LW=W(LY)/2, SP=[-1,1].flatMap(s=>[-30,0,30].map(a=>{const e=document.createElement("div"); e.className="a sp"; $("#sps").appendChild(e); return {e,s,a};}));
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-w]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), max=+el.dataset.w; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    const F0=i=>.9+i*(2.05/(NT-1)), HIT=F0(NT-1)+.8;
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      const pop=Math.sin(clamp((t-HIT)/.5)*Math.PI), FK=[];
      T.forEach(r=>{const {i,o}=r, last=i===NT-1, a=out5(prog(t,.4+i*.1,.45)), f=inout(prog(t,F0(i),.55)); FK[i]=f;
        // 위 단부터 차례로 물이 차듯 채워지고, 채워진 단에 이름과 숫자가 붙는다
        const sc=last?1+.07*pop:1; r.d.style.opacity=a; r.d.style.transform=`scale(${lerp(.9,1,a)*sc})`; r.fl.style.height=(f*100)+"%";
        if(last) r.fl.style.filter=`brightness(${1+.18*(.5+.5*Math.sin((t-HIT)*3.2))*clamp((t-HIT)/.4)})`;
        const ta=out5(prog(t,F0(i)+.18,.45)), c=out5(prog(t,F0(i)+.18,.7)); r.x.style.opacity=ta; r.x.style.transform=`translateY(${(1-ta)*-26}px) scale(${sc})`; r.vs.innerHTML=VAL(o,c);});
      DOTS.forEach(d=>{const y=Y0+((d.ph+t*d.sp)%1)*FH, i=Math.min(NT-1,Math.floor((y-Y0)/(TH+GAP))), ly=(y-TY(i))/TH, vis=ly<=1&&ly<FK[i]-.04;
        M.set(d.e,{left:(540+d.fx*(W(y)/2-34))+"px",top:y+"px",opacity:vis?(i===NT-1?.28:.5):0,transform:`scale(${d.sz})`});});
      SP.forEach((s,j)=>{const k=out5(prog(t,HIT+.05+Math.abs(s.a)/300,.45)), tw=1+.14*Math.sin(t*5+j);
        M.set(s.e,{left:(540+s.s*(LW+26))+"px",top:LY+"px",opacity:clamp(prog(t,HIT+.05,.1)),transform:`rotate(${s.s<0?180-s.a:s.a}deg) translateX(${lerp(0,54,k)}px) scaleX(${k*tw})`});});
      const tg=back(prog(t,HIT+.3,.45)); $("#tag").style.transform=`translateY(${4*Math.sin(t*3)}px) scale(${tg})`; $("#tag").style.opacity=clamp(prog(t,HIT+.3,.1));
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m81")
}
