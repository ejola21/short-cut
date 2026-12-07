// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"k\">TERMINAL · 57</div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"950\">명령 <em>한 줄</em>이면 끝</div>\n<div id=\"win\"><div class=\"a bar\"><i style=\"left:34px\"></i><i style=\"left:70px\"></i><i style=\"left:106px\"></i><div class=\"a fn\" data-slot=\"file\" data-fit=\"600\">내 작업 폴더</div></div>\n <div class=\"a\" id=\"scr\"><div class=\"a rw\" id=\"r0\" style=\"top:0\"><span class=\"pr\">$ </span><span id=\"cmd\"></span><span class=\"car\" id=\"car\"></span></div>\n  <div class=\"a pg\" id=\"pg\"><span>[</span><span id=\"blk\"></span><span style=\"position:absolute;left:694px\">]</span><span class=\"pct\" id=\"pct\"></span></div>\n  <div class=\"a\" id=\"okb\"><span class=\"ck\" id=\"ck\"></span><span data-slot=\"ok\" data-fit=\"700\">다 됐어요!</span></div>\n  <div class=\"a rw\" id=\"r9\"><span class=\"pr\">$ </span><span class=\"car\" id=\"car2\"></span></div></div></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"950\">기다리는 동안 <em>커피 한 잔</em></div>\n<div class=\"ksh\" style=\"left:212px;width:124px\"></div><div class=\"ksh\" style=\"left:356px;width:124px\"></div><div class=\"ksh\" style=\"left:500px;width:124px\"></div><div class=\"ksh\" style=\"left:644px;width:230px\"></div>\n<div class=\"key\" style=\"left:206px;width:124px\"></div><div class=\"key\" style=\"left:350px;width:124px\"></div><div class=\"key\" style=\"left:494px;width:124px\"></div>\n<div class=\"key\" id=\"ent\" style=\"left:638px;width:230px\"><svg viewBox=\"0 0 84 66\"><path d=\"M70 6 V36 H18\" fill=\"none\" stroke=\"#3BE37E\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M30 20 L12 36 L30 52\" fill=\"none\" stroke=\"#3BE37E\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div>\n</div>",
  "defaults": {
    "hd": "명령 {한 줄}이면 끝",
    "file": "내 작업 폴더",
    "cmd": "소식지 만들기 --이번주",
    "out": "재료 모으는 중|글 다듬는 중|그림 붙이는 중|마무리 확인 중",
    "ok": "다 됐어요!",
    "last": "기다리는 동안 {커피 한 잔}"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const mw=(txt,font,ls)=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:pre"; m.style.font=font; if(ls) m.style.letterSpacing=ls; m.textContent=txt; $("#stage").appendChild(m); const w=m.offsetWidth; m.remove(); return w;};
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    const CMD=[...M.txt("cmd","소식지 만들기 --이번주")]; let OUT=M.txt("out","재료 모으는 중|글 다듬는 중|그림 붙이는 중|마무리 확인 중").split("|").map(s=>s.trim()).filter(Boolean).slice(0,4); if(!OUT.length) OUT=["준비하는 중"];
    const NO=OUT.length, rnd=M.rand(57), scr=$("#scr"), SPIN=["|","/","-","\\"];
    // 글자마다 치는 때를 씨앗으로 정해 둔다(사람이 치듯 조금씩 다르게)
    const KT=[]; {let s=0; const g=CMD.map(()=>.6+rnd()*.9); const tot=g.reduce((a,b)=>a+b,0)||1; g.forEach(v=>{s+=v; KT.push(.75+1.1*s/tot);});}
    const TE=2.05, SP=1.32/NO, TP=TE+.2+NO*SP, TK=TP+.92;   // 엔터, 출력 줄 간격, 진행 막대 시작, 성공 줄
    const rows=OUT.map((s,i)=>{const d=document.createElement("div"); d.className="a rw"; d.style.top=(100+i*80)+"px"; d.innerHTML=`<span class="sp"></span><span class="ot">${M.esc(s)}</span><span class="tmr">${(.2+rnd()*.9).toFixed(1)}s</span>`; scr.appendChild(d); return d;});
    const YP=100+NO*80+20, pg=$("#pg"), okb=$("#okb"), r9=$("#r9"); pg.style.top=YP+"px"; okb.style.top=(YP+98)+"px"; r9.style.top=(YP+236)+"px";
    const NBK=20, blk=[...Array(NBK)].map((_,i)=>{const b=document.createElement("i"); b.style.left=(32+i*33)+"px"; $("#blk").appendChild(b); return b;});
    const keys=$$(".key"), cmdEl=$("#cmd");
    const layout=()=>{const f='700 48px "Galmuri11"'; cmdEl.parentNode.style.fontSize=Math.min(48,48*730/Math.max(1,mw(CMD.join(""),f)))+"px";
      rows.forEach((d,i)=>{d.querySelector(".ot").style.fontSize=Math.min(48,48*650/Math.max(1,mw(OUT[i],f)))+"px";});};
    M.defer();
    Promise.all(['900 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); layout(); M.finish(); M.render(M.time||0);});
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#hd").style.opacity=a; $("#hd").style.transform=`translateY(${(1-a)*-40}px)`;
      const w=spring(prog(t,.2,.85)), okp=prog(t,TK,.5), bump=t>=TK?Math.exp(-(t-TK)*7):0;
      $("#win").style.transform=`translateY(${(1-out5(prog(t,.2,.5)))*220}px) scale(${lerp(.9,1,w)*(1+bump*.02)})`; $("#win").style.opacity=clamp(prog(t,.2,.15));
      $("#win").style.boxShadow=`0 40px 90px rgba(16,70,40,.32),0 0 0 ${6*clamp(okp*3)}px rgba(59,227,126,${.55*clamp(okp*3)}),0 0 ${70+20*Math.sin(t*3)}px rgba(59,227,126,${.5*clamp(okp*2)})`;
      // 명령이 한 글자씩 쳐지고 엔터
      let n=0; KT.forEach(k=>{if(t>=k) n++;}); const typing=t>=.75&&t<TE;
      cmdEl.textContent=CMD.slice(0,n).join(""); $("#car").style.opacity=t<TE?(typing||Math.floor(t*3)%2===0?1:0):0;
      keys.forEach((k,j)=>{const ent=j===3, dn=ent?clamp(1-Math.abs(t-TE)/.13):(typing&&n<CMD.length&&n%3===j?1:0), kin=out5(prog(t,.45+j*.06,.4));
        k.style.transform=`translateY(${dn*12+(1-kin)*80}px)`; k.style.opacity=kin; $$(".ksh")[j].style.opacity=kin;});
      // 출력 줄이 아래에서 하나씩 올라온다: 도는 표시 → 끝나면 초록 꺾쇠와 걸린 시간
      rows.forEach((d,i)=>{const t0=TE+.2+i*SP, k=out5(prog(t,t0,.3)), done=t>=t0+SP, sp=d.children[0];
        d.style.opacity=clamp(prog(t,t0,.1)); d.style.transform=`translateY(${(1-k)*40}px)`; sp.textContent=done?">":SPIN[Math.floor(t*14)%4]; sp.style.color=done?"#3BE37E":"#FFC857";
        d.children[1].style.color=done?"#7E9488":"#DDE8E1"; d.children[2].style.opacity=done?1:0;});
      // 진행 막대가 칸칸이 찬다
      const pk=prog(t,TP,.8), pe=inout(pk), on=Math.round(pe*NBK), po=out5(prog(t,TP-.05,.25));
      pg.style.opacity=clamp(prog(t,TP-.05,.1)); pg.style.transform=`translateY(${(1-po)*34}px)`; blk.forEach((b,i)=>{b.style.background=i<on?(pk>=1?"#3BE37E":"#DDE8E1"):"#22302A";}); $("#pct").textContent=Math.round(pe*100)+"%";
      // 초록색 성공 줄
      const ok=out5(prog(t,TK,.35)), ckp=back(prog(t,TK+.12,.4));
      okb.style.opacity=clamp(prog(t,TK,.05)); okb.style.clipPath=`inset(0 ${(1-ok)*100}% 0 0 round 20px)`; okb.style.transform=`scale(${1+bump*.03})`; $("#ck").style.transform=`rotate(-45deg) scale(${prog(t,TK+.12,.4)>0?ckp:0})`;
      r9.style.opacity=t>=TK+.5?1:0; $("#car2").style.opacity=Math.floor(t*3)%2===0?1:0;
      const e=out5(prog(t,TK+.6,.45)); $("#last").style.opacity=e; $("#last").style.transform=`translateY(${(1-e)*36}px)`;
    };
  }, "m57")
}
