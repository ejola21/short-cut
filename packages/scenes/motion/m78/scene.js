// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\">지난달과 견주기</div><div class=\"h\" id=\"h\"><span data-slot=\"h\" data-fit=\"900\">무엇이 더 팔렸을까</span></div>\n<div class=\"lg\" id=\"lg1\" style=\"left:90px\"><i style=\"background:#8DCCB3\"></i><span data-slot=\"la\" data-fit=\"300\">지난달</span></div>\n<div class=\"lg\" id=\"lg2\" style=\"left:480px\"><i style=\"background:#0E3B2E\"></i><span data-slot=\"lb\" data-fit=\"300\">이번 달</span></div>\n<div id=\"grid\" style=\"left:0;top:0\"><div class=\"a gl\" style=\"top:830px\"></div><div class=\"a gl\" style=\"top:1063px\"></div><div class=\"a gl\" style=\"top:1296px\"></div></div>\n<div id=\"plot\" style=\"left:0;top:0\"></div><div id=\"base\"></div>\n<div id=\"lead\"></div>\n<div id=\"tag\"><div class=\"a\" id=\"tail\"></div><b id=\"df\">+0</b><s data-slot=\"tag\">가장 많이 늘었어요</s></div>\n</div>",
  "defaults": {
    "k": "지난달과 견주기",
    "h": "무엇이 더 팔렸을까",
    "la": "지난달",
    "lb": "이번 달",
    "p1": "커피 120 150",
    "p2": "빵 90 170",
    "p3": "쿠키 70 85",
    "p4": "음료 140 160",
    "unit": "개",
    "tag": "가장 많이 늘었어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // "이름 지난값 이번값" 에서 맨 뒤 숫자 둘을 값으로 쓴다
    const pair=s=>{s=String(s).trim(); const ms=[...s.matchAll(/\d[\d,]*\.?\d*/g)], val=m=>parseFloat(m[0].replace(/,/g,""))||0;
      if(ms.length>=2){const m1=ms[ms.length-2]; return {n:s.slice(0,m1.index).replace(/[\s:·,\/]+$/,""),a:val(m1),b:val(ms[ms.length-1])};}
      if(ms.length===1) return {n:s.slice(0,ms[0].index).trim(),a:0,b:val(ms[0])}; return {n:s,a:0,b:0};};
    const D=["커피 120 150","빵 90 170","쿠키 70 85","음료 140 160"].map((d,i)=>pair(M.txt("p"+(i+1),d))), UNIT=M.txt("unit","개");
    const DEC=D.some(o=>!Number.isInteger(o.a)||!Number.isInteger(o.b))?1:0, F=x=>(DEC?Math.round(x*10)/10:Math.round(x)).toLocaleString("ko-KR",{minimumFractionDigits:DEC,maximumFractionDigits:DEC});
    const MAX=Math.max(...D.map(o=>Math.max(o.a,o.b)),1), PH=700, HH=v=>Math.max(10,v/MAX*PH), X=i=>90+i*236.67;
    let BEST=0; D.forEach((o,i)=>{if(o.b-o.a>D[BEST].b-D[BEST].a) BEST=i;}); const DIFF=D[BEST].b-D[BEST].a, GC=X(BEST)+95;
    const G=D.map((o,i)=>{const d=document.createElement("div"); d.className="a grp"; d.style.left=X(i)+"px";
      d.innerHTML=`<div class="a bar ba"></div><div class="a bar bb">${i===BEST&&DIFF>0?'<div class="a gain"></div>':""}</div><div class="a v va" data-w="100">${F(o.a)}</div><div class="a v vb" data-w="100">${F(o.b)}</div><div class="a nm" data-w="226">${M.esc(o.n)}</div>`;
      $("#plot").appendChild(d); const q=s=>d.querySelector(s), g={d,o,i,ba:q(".ba"),bb:q(".bb"),va:q(".va"),vb:q(".vb"),nm:q(".nm"),gain:q(".gain")}; g.va._full=F(o.a); g.vb._full=F(o.b); return g;});
    const tag=$("#tag"), df=$("#df"), DTXT=k=>(DIFF<0?"−":"+")+F(Math.abs(DIFF)*k)+M.esc(UNIT); let TW=330, BX=GC-165;
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-w]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), max=+el.dataset.w; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();
      // 이름표 폭은 다 올라간 숫자로 재서 굳혀 둔다(숫자가 올라가는 동안 흔들리지 않게). 화면 밖으로 나가지 않게 좌우를 막는다
      tag.style.width=""; tag.style.fontSize=""; df.innerHTML=DTXT(1); let w=tag.offsetWidth; if(w>900){const k=900/w; df.style.fontSize=(86*k)+"px"; tag.querySelector("s").style.fontSize=(40*k)+"px"; w=tag.offsetWidth;}
      TW=w; tag.style.width=TW+"px"; BX=clamp(GC-TW/2,70,1010-TW);};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2],["#lg1",.42],["#lg2",.52]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateX(${(1-a)*-40}px)`;});
      $("#base").style.transform=`scaleX(${out5(prog(t,.55,.6))})`; $("#grid").style.opacity=prog(t,.6,.5);
      const hl=inout(prog(t,3.55,.45));
      G.forEach(g=>{const {o,i}=g, t0=.8+i*.56, ka=back(prog(t,t0,.5)), kb=back(prog(t,t0+.2,.55)), ca=out(prog(t,t0,.5)), cb=out(prog(t,t0+.2,.55)), ha=HH(o.a)*ka, hb=HH(o.b)*kb;
        g.ba.style.height=Math.max(0,ha)+"px"; g.bb.style.height=Math.max(0,hb)+"px"; g.ba.hidden=ha<.01; g.bb.hidden=hb<.01;
        g.va.style.bottom=(ha+14)+"px"; g.vb.style.bottom=(hb+14)+"px"; g.va.textContent=F(o.a*ca); g.vb.textContent=F(o.b*cb);
        g.va.style.opacity=clamp(prog(t,t0+.05,.2)); g.vb.style.opacity=clamp(prog(t,t0+.25,.2));
        const na=out5(prog(t,t0-.1,.4)); g.nm.style.opacity=na; g.nm.style.transform=`translateY(${(1-na)*20}px)`;
        // 다 자란 뒤: 가장 많이 늘어난 쌍만 남기고 나머지는 물러난다. 늘어난 만큼은 주황으로 칠한다
        g.d.style.opacity=i===BEST?1:lerp(1,.45,hl);
        if(g.gain){const gh=(HH(o.b)-HH(o.a))*hl; g.gain.style.height=gh+"px"; g.gain.style.filter=`brightness(${1+.12*Math.sin(Math.max(0,t-4)*4)})`; g.vb.style.color=hl>.5?"#E8431F":"#0E3B2E";}
        if(i===BEST) g.d.style.transform=`translateY(${-6*Math.sin(clamp((t-3.55)/.5)*Math.PI)}px)`;});
      // 증가 폭 이름표: 맨 위에서 톡 튀어나오고 점선이 그 쌍까지 내려온다
      const tg=back(prog(t,3.9,.45)), bob=5*Math.sin(t*3)*clamp((t-4.4)/.4), o=D[BEST], top=1530-Math.max(HH(o.a),HH(o.b))-78, l=out5(prog(t,4.05,.4));
      tag.style.left=BX+"px"; $("#tail").style.left=(GC-BX-15)+"px"; tag.style.transformOrigin=`${GC-BX}px 180px`; tag.style.transform=`translateY(${bob}px) scale(${tg})`; tag.style.opacity=clamp(prog(t,3.9,.1));
      df.innerHTML=DTXT(out5(prog(t,3.95,.7)));
      const ly=762+bob, lh=Math.max(0,top-ly)*l; M.set($("#lead"),{left:GC+"px",top:ly+"px",height:lh+"px",opacity:lh>6?1:0});
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m78")
}
