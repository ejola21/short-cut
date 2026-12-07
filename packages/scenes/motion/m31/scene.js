// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"glow\"></div>\n<div class=\"k\" id=\"k\" data-slot=\"k\">월별 팔로워</div><div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"900\">여섯 달의 기록</div>\n<svg viewBox=\"0 0 1080 1920\"><defs><linearGradient id=\"ag\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#4DF0B0\" stop-opacity=\".34\"/><stop offset=\"1\" stop-color=\"#4DF0B0\" stop-opacity=\"0\"/></linearGradient>\n<clipPath id=\"c1\"><rect id=\"c1r\" x=\"0\" y=\"0\" width=\"0\" height=\"1920\"/></clipPath><clipPath id=\"c2\"><rect id=\"c2r\" x=\"0\" y=\"0\" width=\"0\" height=\"1920\"/></clipPath></defs>\n<g id=\"grid\"></g><line id=\"base\" x1=\"90\" y1=\"1460\" x2=\"990\" y2=\"1460\"/>\n<path id=\"area\" clip-path=\"url(#c1)\"/><g clip-path=\"url(#c2)\"><line id=\"gline\" x1=\"90\" x2=\"990\"/></g><line id=\"pole\"/>\n<path id=\"ln\"/><g id=\"pts\"></g><circle id=\"ring\"/><g id=\"sps\"></g><circle id=\"cdot\" r=\"17\"/><circle id=\"halo\" r=\"40\"/><circle id=\"hd\" r=\"17\"/></svg>\n<div id=\"xls\" style=\"left:0;top:0\"></div>\n<div class=\"gl\" id=\"gl\"></div>\n<div class=\"tag\" id=\"tag\"><span data-slot=\"tag\" data-fit=\"700\">목표 달성</span></div>\n<div class=\"bub\" id=\"bub\"><i id=\"bp\"></i><b id=\"bv\">0</b></div>\n<div id=\"flash\"></div>\n</div>",
  "defaults": {
    "k": "월별 팔로워",
    "h": "여섯 달의 기록",
    "vals": "120 150 140 210 330 420",
    "labs": "1월 2월 3월 4월 5월 6월",
    "goal": "300",
    "gl": "목표",
    "unit": "명",
    "tag": "목표 달성"
  },
  "overrides": {},
  "seconds": 6.2
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 숫자 목록·이름표 목록 읽기(띄어 쓰기로 나눔 — 띄어 쓴 곳이 없으면 쉼표로 나눔)
    const list=s=>{s=String(s).trim(); return (/[\s\/|]/.test(s)?s.split(/[\s\/|]+/):s.split(",")).map(x=>x.replace(/,$/,"").trim()).filter(x=>x!=="");};
    const nums=s=>list(s).map(x=>parseFloat(x.replace(/[^0-9.]/g,""))).filter(x=>!isNaN(x)).slice(0,12);
    let V=nums(M.txt("vals","120 150 140 210 330 420")); if(V.length<2) V=[120,150,140,210,330,420];
    const LB=list(M.txt("labs","1월 2월 3월 4월 5월 6월")), UNIT=M.txt("unit","명");
    const gN=parseFloat(String(M.txt("goal","300")).replace(/[^0-9.]/g,"")), G=isNaN(gN)?300:gN;
    const DEC=[...V,G].some(x=>!Number.isInteger(x))?1:0, F=x=>(DEC?Math.round(x*10)/10:Math.round(x)).toLocaleString("ko-KR",{minimumFractionDigits:DEC,maximumFractionDigits:DEC});
    // 자리 계산
    const X0=110,X1=970,YT=640,YB=1460,N=V.length, X=i=>X0+(X1-X0)*i/(N-1), lo=Math.min(...V,G), hi=Math.max(...V,G), rg=Math.max(hi-lo,1e-6), vb=Math.max(0,lo-rg*.25), vt=hi+rg*.4, Yv=v=>YB-(v-vb)/(vt-vb)*(YB-YT);
    const PT=V.map((v,i)=>[X(i),Yv(v)]), SL=PT.slice(1).map((p,i)=>Math.hypot(p[0]-PT[i][0],p[1]-PT[i][1])), CUM=[0]; SL.forEach(l=>CUM.push(CUM[CUM.length-1]+l)); const LEN=CUM[N-1], GY=Yv(G);
    const at=s=>{let j=0; while(j<N-2&&s>CUM[j+1]) j++; const f=clamp((s-CUM[j])/SL[j]); return {x:lerp(PT[j][0],PT[j+1][0],f), y:lerp(PT[j][1],PT[j+1][1],f), v:lerp(V[j],V[j+1],f)};};
    // 목표선을 처음 넘는 곳
    let Lc=-1; if(V[0]>=G) Lc=0; else for(let i=0;i<N-1;i++) if(V[i]<G&&V[i+1]>=G){Lc=CUM[i]+SL[i]*(G-V[i])/(V[i+1]-V[i]); break;}
    const HIT=Lc>=0, T1=1.3, TD=2.8, TC=HIT?T1+TD*Lc/LEN:99, CP=HIT?at(Lc):{x:0,y:0};
    const NS="http://www.w3.org/2000/svg", mk=(tag,par,at)=>{const e=document.createElementNS(NS,tag); for(const k in at) e.setAttribute(k,at[k]); par.appendChild(e); return e;};
    [0,1,2,3].forEach(i=>mk("line",$("#grid"),{class:"gr",x1:90,x2:990,y1:YT+(YB-YT)*i/4,y2:YT+(YB-YT)*i/4}));
    const d="M"+PT.map(p=>p.join(" ")).join(" L"); $("#ln").setAttribute("d",d); $("#ln").style.strokeDasharray=LEN+1; $("#area").setAttribute("d",d+` L${X1} ${YB} L${X0} ${YB} Z`);
    $("#gline").setAttribute("y1",GY); $("#gline").setAttribute("y2",GY);
    const pts=PT.map(p=>mk("circle",$("#pts"),{class:"pt",cx:p[0],cy:p[1],r:13})), sps=[...Array(10)].map(()=>mk("line",$("#sps"),{class:"sp"}));
    const step=N>8?2:1, xls=PT.map((p,i)=>{const e=document.createElement("div"); e.className="a xl"; e.style.left=p[0]+"px"; e.textContent=(i%step===0||i===N-1&&step===1)?(LB[i]||""):""; $("#xls").appendChild(e); return e;});
    $("#gl").textContent=`${M.txt("gl","목표")} ${G.toLocaleString("ko-KR")}${UNIT}`;
    const refit=()=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden"; stage.appendChild(m);
      $$("[data-fit]").forEach(el=>{const cs=getComputedStyle(el), max=+el.dataset.fit; ["fontFamily","fontWeight","fontSize","fontVariantNumeric","letterSpacing"].forEach(p=>m.style[p]=cs[p]); m.innerHTML=el._full||el.innerHTML; const w=m.offsetWidth; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w)+"px";}); m.remove();};
    M.render=t=>{ M.time=t;
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      $("#glow").style.transform=`translate(${30*Math.sin(t*.7)}px,${40*Math.cos(t*.5)}px)`;
      // 바닥선·눈금·이름표 → 점선 목표선이 왼쪽에서 그어진다(점선은 계속 흐른다)
      const b=out5(prog(t,.45,.6)); $("#base").setAttribute("x2",90+900*b); $("#grid").style.opacity=prog(t,.5,.5);
      const gk=inout(prog(t,.8,.55)); $("#c2r").setAttribute("width",90+910*gk); $("#gline").style.strokeDashoffset=-t*26;
      // 꺾은선이 왼쪽에서 그려지고, 머리 점과 숫자 풍선이 따라간다
      const l=prog(t,T1,TD), s=l*LEN, hp=at(s), done=prog(t,T1+TD,.5);
      $("#ln").style.strokeDashoffset=(LEN+1)*(1-l); $("#ln").style.opacity=l>0?1:0; $("#c1r").setAttribute("width",hp.x); $("#area").style.opacity=l>0?1:0;
      pts.forEach((p,i)=>{const k=back(prog(t,T1+TD*CUM[i]/LEN-.02,.3)); p.setAttribute("r",13*k); p.style.opacity=k>0?1:0;});
      xls.forEach((e,i)=>{const a=clamp(prog(t,.55+i*.06,.3)), on=s>=CUM[i]-1&&l>0, cur=on&&(i===N-1||s<CUM[i+1]-1); e.style.opacity=a; e.style.color=cur?"#4DF0B0":on?"#C9EBDD":"#4E8A75"; e.style.transform=`translateY(${cur?-6:0}px)`;});
      const pulse=.5+.5*Math.sin(t*5); $("#hd").setAttribute("cx",hp.x); $("#hd").setAttribute("cy",hp.y); $("#halo").setAttribute("cx",hp.x); $("#halo").setAttribute("cy",hp.y); $("#halo").setAttribute("r",34+16*pulse);
      const hv=clamp(prog(t,T1-.1,.15)); $("#hd").style.opacity=hv; $("#halo").style.opacity=hv;
      $("#bv").textContent=F(l>=1?V[N-1]:hp.v)+UNIT; const bu=$("#bub"), bw=bu.offsetWidth, bl=clamp(hp.x-bw/2,70,1010-bw);
      bu.style.left=bl+"px"; bu.style.top=(hp.y-128)+"px"; $("#bp").style.left=clamp(hp.x-bl,30,bw-30)+"px";
      bu.style.transform=`translateY(${-6*done*Math.sin(t*3)}px) scale(${back(prog(t,T1-.05,.35))*(1+.12*Math.sin(clamp((t-T1-TD)/.4)*Math.PI))})`; bu.style.opacity=clamp(prog(t,T1-.05,.1));
      // 목표선: 이름은 왼쪽 위(깃대와 겹치면 오른쪽 아래로)
      const g=$("#gl"), gw=g.offsetWidth, right=HIT&&CP.x<X0+gw+200; g.style.left=(right?X1-gw:X0)+"px"; g.style.top=(right?GY+16:GY-58)+"px"; g.style.opacity=prog(t,1.05,.3);
      // 넘는 순간: 화면이 번쩍, 고리와 불꽃이 퍼지고, 그 자리에 깃발처럼 이름표가 꽂힌다
      const fk=out(prog(t,TC,.7)), on=HIT&&t>=TC, tg=$("#tag"), tw=tg.offsetWidth;
      $("#flash").style.opacity=on?.3*(1-out(prog(t,TC,.45))):0; $("#gline").style.strokeWidth=5+(on?6*(1-fk):0);
      const rg2=$("#ring"); rg2.setAttribute("cx",CP.x); rg2.setAttribute("cy",GY); rg2.setAttribute("r",20+fk*150); rg2.style.strokeWidth=12*(1-fk)+1; rg2.style.opacity=on?(1-fk):0;
      sps.forEach((e,i)=>{const a=i/10*Math.PI*2+.3, r1=36+fk*110, r2=r1+46*(1-fk); e.setAttribute("x1",CP.x+Math.cos(a)*r1); e.setAttribute("y1",GY+Math.sin(a)*r1); e.setAttribute("x2",CP.x+Math.cos(a)*r2); e.setAttribute("y2",GY+Math.sin(a)*r2); e.style.opacity=on&&fk<1?1:0;});
      const cd=$("#cdot"); cd.setAttribute("cx",CP.x); cd.setAttribute("cy",GY); cd.setAttribute("r",17*back(prog(t,TC,.3))); cd.style.opacity=on?1:0;
      const pk=out5(prog(t,TC+.05,.35)), po=$("#pole"); po.setAttribute("x1",CP.x); po.setAttribute("x2",CP.x); po.setAttribute("y1",GY-22); po.setAttribute("y2",lerp(GY-22,636,pk)); po.style.opacity=on&&GY-22>636?1:0;
      tg.style.left=clamp(CP.x-tw/2,70,1010-tw)+"px"; tg.style.transform=`rotate(${2.2*Math.sin(t*2.6)}deg) scale(${spring(prog(t,TC+.25,.7))})`; tg.style.opacity=HIT?clamp(prog(t,TC+.25,.08)):0;
    };
    M.defer();
    Promise.all(["600 40px Pretendard","800 40px Pretendard","900 40px Pretendard","700 40px Galmuri11"].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
  }, "m31")
}
