// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k c\" id=\"k\" data-slot=\"k\">이번 달 점검</div><div class=\"h c\" id=\"h\"><span data-slot=\"h\" data-fit=\"940\">손님 만족도</span></div>\n<div id=\"panel\"></div>\n<svg id=\"g\" viewBox=\"0 0 1080 1920\"><g id=\"tr\"></g><g id=\"fl\"></g><g id=\"tks\"></g>\n <g id=\"nd\"><polygon points=\"232,1010 540,993 592,1010 540,1027\" fill=\"#F3F5F6\"/><circle cx=\"540\" cy=\"1010\" r=\"40\" fill=\"#F3F5F6\"/><circle cx=\"540\" cy=\"1010\" r=\"15\" fill=\"#1D252B\"/></g></svg>\n<div class=\"end\" id=\"e0\" style=\"left:140px;top:1050px\">0</div><div class=\"end\" id=\"e1\" style=\"left:940px;top:1050px\">100</div>\n<div class=\"c\" id=\"num\" data-w=\"800\"><span id=\"n\">0</span><span class=\"unit\" data-slot=\"unit\">점</span></div>\n<div class=\"chip\" style=\"left:111px\"><i></i><span data-slot=\"z1\" data-w=\"190\">낮음</span></div>\n<div class=\"chip\" style=\"left:405px\"><i></i><span data-slot=\"z2\" data-w=\"190\">보통</span></div>\n<div class=\"chip\" style=\"left:699px\"><i></i><span data-slot=\"z3\" data-w=\"190\">좋음</span></div>\n<div class=\"say c\" id=\"say\"><span data-slot=\"say\" data-fit=\"880\">지난달보다 <em>12점</em> 올랐어요</span></div>\n</div>",
  "defaults": {
    "k": "이번 달 점검",
    "h": "손님 만족도",
    "to": "82",
    "max": "100",
    "unit": "점",
    "z1": "낮음",
    "z2": "보통",
    "z3": "좋음",
    "say": "지난달보다 {12점} 올랐어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // 값·눈금 끝: 적어 준 글자에서 숫자만 골라 쓴다
    const pick=s=>parseFloat(String(s).replace(/[^0-9.]/g,""));
    let MAX=pick(M.txt("max","100")); if(!(MAX>0)) MAX=100;
    let TO=pick(M.txt("to","82")); if(!(TO>=0)) TO=82;
    const DEC=Number.isInteger(TO)?0:1, FR=clamp(TO/MAX), ZI=Math.min(2,Math.floor(FR*3));
    const F=x=>(DEC?Math.round(x*10)/10:Math.round(x)).toLocaleString("ko-KR",{minimumFractionDigits:DEC,maximumFractionDigits:DEC});
    const COL=["#FF5A47","#FFB629","#22D07E"], hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)), mix=(a,b,k)=>{const A=hx(a),B=hx(b); return `rgb(${A.map((v,i)=>Math.round(lerp(v,B[i],k))).join(",")})`;};
    const CX=540, CY=1010, R=400, TH=88, NS="http://www.w3.org/2000/svg";
    const pt=(a,r)=>[CX-r*Math.cos(Math.PI*a), CY-r*Math.sin(Math.PI*a)], arc=(a0,a1)=>{const p=pt(a0,R), q=pt(a1,R); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)} A${R} ${R} 0 0 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`;};
    const mk=(tag,par,at)=>{const e=document.createElementNS(NS,tag); for(const k in at) e.setAttribute(k,at[k]); par.appendChild(e); return e;};
    const G=.007, Z=[0,1,2].map(i=>{const d=arc(i/3+(i?G:0),(i+1)/3-(i<2?G:0));
      return {tr:mk("path",$("#tr"),{d,stroke:COL[i],"stroke-width":TH,"stroke-opacity":.16,pathLength:100}), fl:mk("path",$("#fl"),{d,stroke:COL[i],"stroke-width":TH,pathLength:100})};});
    const TK=[...Array(13)].map((_,j)=>{const a=j/12, p=pt(a,338), q=pt(a,j%4?318:300); return mk("line",$("#tks"),{class:"tk",x1:p[0],y1:p[1],x2:q[0],y2:q[1]});});
    $("#e1").textContent=MAX.toLocaleString("ko-KR"); if($("#e1").textContent.length>5) M.set($("#e1"),{left:"auto",right:"84px",marginLeft:"0",width:"auto"}); const chips=$$(".chip"), nd=$("#nd"), numEl=$("#num"), nEl=$("#n");
    $("#stage").style.setProperty("--zc",COL[ZI]);
    // 폭 맞추기: 톡 튀어나오는(크기가 바뀌는) 글자는 숨은 자로 재서 줄인다. 큰 숫자는 다 올라간 값으로 잰다(글꼴이 다 온 뒤)
    numEl._full=`${F(TO)}<span style="font-size:.36em;letter-spacing:0;margin-left:10px">${$("#num .unit").innerHTML}</span>`;
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-w]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), max=+el.dataset.w; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      const pa=out5(prog(t,.25,.55)); $("#panel").style.opacity=pa; $("#panel").style.transform=`translateY(${(1-pa)*70}px)`;
      // 바늘: 0 에서 값까지 올라가고, 닿은 뒤 살짝 떨다가 멈춘다
      const e=inout(prog(t,1.25,2.1)), dt=t-3.35, wob=dt>0?(.014*Math.sin(dt*17)*Math.exp(-dt*4)+.0022*Math.sin(t*7.3)):0;
      const p=clamp(FR*e+(FR>0?wob:0)), zf=Math.min(p*3,2.9999), zi=Math.floor(zf);
      Z.forEach((z,i)=>{const tk=out(prog(t,.4+i*.13,.45)), k=clamp(p*3-i), last=i===ZI&&dt>0, pul=last?.5+.5*Math.sin(dt*4-1.5):0;
        z.tr.style.strokeDasharray=`${tk*100} 200`; z.fl.style.strokeDasharray=`${k*100} 200`; z.fl.style.strokeWidth=TH+pul*10; z.fl.style.filter=last?`drop-shadow(0 0 ${10+pul*22}px ${COL[i]})`:"none";});
      TK.forEach((l,j)=>l.style.opacity=clamp(prog(t,.5+j*.035,.2)));
      const ns=back(prog(t,.85,.45)); nd.setAttribute("transform",`translate(${CX} ${CY}) scale(${Math.max(ns,.001)}) rotate(${p*180}) translate(${-CX} ${-CY})`); nd.style.opacity=clamp(prog(t,.85,.1));
      $("#e0").style.opacity=$("#e1").style.opacity=prog(t,.9,.3);
      // 큰 숫자: 바늘과 같이 올라가고, 지나는 구간 색으로 바뀐다
      const col=COL[zi], na=out5(prog(t,1.0,.4));
      nEl.textContent=F(TO*e); nEl.style.color=col; numEl.style.opacity=na; numEl.style.transform=`translateY(${(1-na)*40}px) scale(${1+.07*Math.sin(clamp((t-3.4)/.42)*Math.PI)})`;
      chips.forEach((c,i)=>{const a=back(prog(t,.95+i*.1,.4)), on=i===zi&&t>1.2, hit=i===ZI?Math.sin(clamp((t-3.45)/.45)*Math.PI):0;
        c.style.opacity=clamp(prog(t,.95+i*.1,.12)); c.style.transform=`scale(${a*(on?1.07:1)*(1+.1*hit)})`;
        c.style.background=on?COL[i]:"transparent"; c.style.borderColor=on?COL[i]:"#3A464F"; c.style.color=on?"#12171B":"#8593A0"; c.firstChild.style.background=on?"#12171B":COL[i];});
      const sa=out5(prog(t,4.0,.5)); $("#say").style.opacity=sa; $("#say").style.transform=`translateY(${(1-sa)*36}px)`;
    };
    M.defer();
    Promise.all(["900 40px Pretendard","800 40px Pretendard","600 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m77")
}
