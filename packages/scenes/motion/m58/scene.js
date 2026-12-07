// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"k\">CHECKS · 58</div>\n<div id=\"sum\"><div class=\"a\" id=\"fill\"></div><div class=\"a\" id=\"shine\"></div>\n <div class=\"a\" id=\"ringw\"><svg viewBox=\"0 0 180 180\"><circle cx=\"90\" cy=\"90\" r=\"76\" fill=\"none\" stroke=\"rgba(255,255,255,.14)\" stroke-width=\"16\"/><circle id=\"arc\" cx=\"90\" cy=\"90\" r=\"76\" fill=\"none\" stroke=\"#C4F24A\" stroke-width=\"16\" stroke-linecap=\"round\"/></svg><div class=\"a\" id=\"cnt\"></div></div>\n <div class=\"a\" id=\"big\"></div>\n <div class=\"a st\" id=\"st1\" data-slot=\"run\" data-fit=\"620\">검사하는 중</div><div class=\"a st\" id=\"st2\" data-slot=\"all\" data-fit=\"620\">전부 통과!</div>\n <div class=\"a pb\" id=\"pbw\"><b id=\"pb\"></b></div></div>\n<div id=\"rows\"></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"950\">이제 <em>올려도</em> 돼요</div>\n</div>",
  "defaults": {
    "run": "검사하는 중",
    "all": "전부 통과!",
    "items": "맞춤법|사진 크기|링크 연결|마지막 미리보기",
    "s1": "기다림",
    "s2": "도는 중",
    "s3": "통과",
    "last": "이제 {올려도} 돼요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const mw=(txt,font,ls)=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:pre"; m.style.font=font; if(ls) m.style.letterSpacing=ls; m.textContent=txt; $("#stage").appendChild(m); const w=m.offsetWidth; m.remove(); return w;};
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    let IT=M.txt("items","맞춤법|사진 크기|링크 연결|마지막 미리보기").split("|").map(s=>s.trim()).filter(Boolean).slice(0,4); if(!IT.length) IT=["검사"];
    const NI=IT.length, SL=[M.txt("s1","기다림"),M.txt("s2","도는 중"),M.txt("s3","통과")], SC=["#6E69B8","#fff","#C4F24A"];
    const R0=1.0, STEP=3.4/NI, TA=R0+NI*STEP+.1, CIRC=2*Math.PI*76;   // 첫 검사 시작, 한 항목에 걸리는 시간, 전부 통과하는 때
    const rows=IT.map((s,i)=>{const d=document.createElement("div"); d.className="a row"; d.style.top=(608+i*192)+"px";
      d.innerHTML=`<div class="a ic iw"></div><div class="a ic ir"></div><div class="a ic ip"></div><div class="a nm">${M.esc(s)}</div><div class="a sl"></div><div class="a ul"></div>`; $("#rows").appendChild(d); return d;});
    let SF=[46,46,46];
    const layout=()=>{SF=SL.map(s=>Math.min(46,46*230/Math.max(1,mw(s,'800 46px "Pretendard"'))));
      rows.forEach((d,i)=>{d.children[3].style.fontSize=Math.min(58,58*490/Math.max(1,mw(IT[i],'900 58px "Pretendard"',"-1.74px")))+"px";});};
    M.defer();
    Promise.all(['900 20px "Pretendard"','800 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); layout(); M.finish(); M.render(M.time||0);});
    const arc=$("#arc"); arc.setAttribute("stroke-dasharray",CIRC); $("#last").style.top=(608+NI*192+40)+"px";
    M.render=t=>{ M.time=t;
      const s=spring(prog(t,.1,.8)), allp=prog(t,TA,.5), bump=t>=TA?Math.exp(-(t-TA)*6):0;
      $("#sum").style.transform=`translateY(${(1-out5(prog(t,.1,.5)))*-200}px) scale(${lerp(.92,1,s)*(1+bump*.04)})`; $("#sum").style.opacity=clamp(prog(t,.1,.15));
      // 항목이 차례로: 기다림 → 도는 중 → 통과
      let done=0, frac=0;
      rows.forEach((d,i)=>{const [iw,ir,ip,nm,sl,ul]=d.children, t0=R0+i*STEP, t1=t0+STEP-.06, st=t<t0?0:t<t1?1:2, rin=out5(prog(t,.3+i*.1,.5)), pk=spring(prog(t,t1,.6)), fl=t>=t1?Math.exp(-(t-t1)*5):0, wv=Math.sin(clamp((t-TA-.1-i*.09)/.45)*Math.PI);
        if(st===2) done++; frac+=out(prog(t,t1,.3))/NI;
        d.style.opacity=rin; d.style.transform=`translateX(${(1-rin)*240-wv*18}px) scale(${1+fl*.025})`;
        d.style.background=st===1?"#2D2874":st===2?`rgb(${33+fl*40},${29+fl*60},${86+fl*10})`:"#211D56"; d.style.borderColor=st===1?"#fff":st===2?`rgba(196,242,74,${.35+fl*.65})`:"#332E7A";
        iw.style.opacity=st===0?1:0; iw.style.transform=`rotate(${t*40}deg)`; ir.style.opacity=st===1?1:0; ir.style.transform=`rotate(${t*520}deg)`;
        ip.style.opacity=st===2?1:0; ip.style.transform=`scale(${st===2?lerp(.3,1,pk)*(1+wv*.18):0})`;
        nm.style.opacity=st===0?.55:1; sl.textContent=SL[st]; sl.style.color=SC[st]; sl.style.fontSize=SF[st]+"px"; sl.style.opacity=st===1?.7+.3*Math.sin(t*10):1;
        ul.style.width=(st===1?100*inout(prog(t,t0,STEP-.06)):0)+"%";});
      // 맨 위 요약: 고리가 차오르고, 다 끝나면 연두색으로 덮이며 글자가 바뀐다
      arc.setAttribute("stroke-dashoffset",CIRC*(1-clamp(frac))); $("#cnt").textContent=done+"/"+NI; $("#pb").style.width=(100*clamp(frac))+"%";
      $("#fill").style.clipPath=`circle(${inout(allp)*1100}px at 134px 147px)`;
      $("#ringw").style.opacity=1-clamp(allp*4); $("#pbw").style.opacity=1-clamp(allp*3);
      const bg=spring(prog(t,TA+.05,.7)); $("#big").style.transform=`scale(${prog(t,TA+.05,.7)>0?bg:0}) rotate(${lerp(-40,0,out(prog(t,TA+.05,.5)))}deg)`;
      const o1=1-clamp(prog(t,TA,.14)), b2=back(prog(t,TA+.12,.45)); $("#st1").style.opacity=o1*(.75+.25*Math.sin(t*5)); $("#st1").style.transform=`translateY(${(1-o1)*-40}px)`;
      $("#st2").style.opacity=clamp(prog(t,TA+.12,.1)); $("#st2").style.transform=`translateY(${(1-b2)*50+22}px) scale(${lerp(.8,1,b2)})`; $("#st2").style.transformOrigin="0 60%";
      const sh=((t-TA-.5)%1.9)/1.0; $("#shine").style.opacity=t>=TA+.5&&sh<1?1:0; $("#shine").style.transform=`translateX(${lerp(-220,1000,sh)}px) skewX(-20deg)`;
      const e=out5(prog(t,TA+.55,.45)); $("#last").style.opacity=e; $("#last").style.transform=`translateY(${(1-e)*36}px)`;
    };
  }, "m58")
}
