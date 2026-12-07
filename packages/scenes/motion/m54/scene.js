// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"blob\"></div><div class=\"k\">MIX TAPE · 54</div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"950\">이번 주 <em>플레이리스트</em></div>\n<div id=\"cas\">\n <div class=\"a lbl\"><div class=\"a bdg\" id=\"bdg\">A</div><div class=\"a ttl\"><span id=\"ttl\"></span><span class=\"car\" id=\"car\"></span></div><div class=\"a rule\"></div><div class=\"a st1\"></div><div class=\"a st2\"></div>\n  <div class=\"a win\"><div class=\"a pack\" id=\"pl\"></div><div class=\"a pack\" id=\"pr\"></div><div class=\"a hub\" id=\"hl\" style=\"left:120px;top:69px\"></div><div class=\"a hub\" id=\"hr\" style=\"left:420px;top:69px\"></div></div></div>\n <div class=\"a trap\"><i style=\"left:120px;top:60px;width:34px;height:34px\"></i><i style=\"left:214px;top:96px;width:26px;height:26px\"></i><i style=\"left:326px;top:96px;width:26px;height:26px\"></i><i style=\"left:412px;top:60px;width:34px;height:34px\"></i></div>\n <div class=\"a scr\" style=\"left:16px;top:16px\"></div><div class=\"a scr\" style=\"left:882px;top:16px\"></div><div class=\"a scr\" style=\"left:16px;top:542px\"></div><div class=\"a scr\" style=\"left:882px;top:542px\"></div>\n</div>\n<div id=\"side\"><b id=\"sa\" data-slot=\"sa\" data-fit=\"540\">A면</b><b id=\"sb\" data-slot=\"sb\" data-fit=\"540\">B면</b></div>\n<div id=\"cnt\">000</div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"950\">뒤집으면 <em>또 다른 분위기</em></div>\n</div>",
  "defaults": {
    "hd": "이번 주 {플레이리스트}",
    "a1": "출근길에 듣는 노래",
    "b1": "퇴근길에 듣는 노래",
    "sa": "A면",
    "sb": "B면",
    "last": "뒤집으면 {또 다른 분위기}"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const mw=(txt,font,ls)=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:pre"; m.style.font=font; if(ls) m.style.letterSpacing=ls; m.textContent=txt; $("#stage").appendChild(m); const w=m.offsetWidth; m.remove(); return w;};
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    const TA=[...M.txt("a1","출근길에 듣는 노래")], TB=[...M.txt("b1","퇴근길에 듣는 노래")], sideCh=s=>([...s.trim()][0]||"").toUpperCase();
    const CA=sideCh($("#sa").textContent)||"A", CB=sideCh($("#sb").textContent)||"B"; let fsA=62, fsB=62;
    const layout=()=>{const f=s=>Math.min(62,62*640/Math.max(1,mw(s.join(""),'900 62px "Pretendard"',"-1.86px"))); fsA=f(TA); fsB=f(TB);};
    M.defer();
    Promise.all(['900 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); layout(); M.finish(); M.render(M.time||0);});
    const cas=$("#cas"), ttl=$("#ttl"), car=$("#car"), pl=$("#pl"), pr=$("#pr"), TF=2.75, FD=.95, TM=TF+FD/2;   // 뒤집기 시작, 걸리는 시간, 한가운데
    const pack=(el,cx,r)=>{el.style.left=(cx-r)+"px"; el.style.top=(69-r)+"px"; el.style.width=el.style.height=(r*2)+"px";};
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#hd").style.opacity=a; $("#hd").style.transform=`translateY(${(1-a)*-40}px)`;
      $("#blob").style.transform=`translate(${Math.sin(t*.9)*30}px,${Math.cos(t*.7)*24}px)`;
      // 테이프가 위에서 툭 떨어져 자리 잡고, 중간에 한 번 뒤집힌다
      const c=spring(prog(t,.25,.9)), f=inout(prog(t,TF,FD)), sx=Math.max(.012,Math.abs(Math.cos(f*Math.PI))), up=Math.sin(f*Math.PI), B=t>=TM;
      cas.style.transform=`translateY(${(1-out5(prog(t,.25,.55)))*-420-up*46+Math.sin(t*2.1)*5}px) rotate(${lerp(-9,0,out(prog(t,.25,.7)))+up*(f<.5?5:-5)+Math.sin(t*1.5)*.5}deg) scale(${lerp(.9,1,c)*sx*(1+up*.05)},${lerp(.9,1,c)*(1+up*.05)})`;
      cas.style.opacity=clamp(prog(t,.25,.12)); cas.style.filter=`brightness(${1-up*.22})`;
      $("#bdg").textContent=B?CB:CA;
      // 라벨 제목이 한 글자씩 쓰인다 (앞면 → 뒤집힌 뒤 뒷면)
      const T=B?TB:TA, k=B?prog(t,TM+.5,.9):prog(t,.95,1.0), n=Math.floor(k*T.length+.001), typing=k>0&&k<1;
      ttl.textContent=T.slice(0,n).join(""); ttl.parentNode.style.fontSize=(B?fsB:fsA)+"px"; car.style.opacity=typing||Math.floor(t*3)%2===0?1:0;
      // 두 바퀴가 돌고, 감긴 테이프가 한쪽에서 다른 쪽으로 넘어간다
      const p=B?clamp((t-TM)/(6.5-TM)):clamp(t/TM);
      pack(pl,120,B?lerp(86,70,p):lerp(100,76,p)); pack(pr,420,B?lerp(76,92,p):lerp(60,84,p));
      $("#hl").style.transform=`rotate(${-t*250}deg)`; $("#hr").style.transform=`rotate(${-t*190-40}deg)`;
      // 아래 큰 글자가 한 칸 굴러 올라가며 바뀌고, 숫자판이 다시 0부터 센다
      const s=back(prog(t,.6,.45)), r=inout(prog(t,TF+.2,.42));
      $("#side").style.opacity=clamp(prog(t,.6,.12)); $("#side").style.transform=`translateY(${(1-s)*60}px)`;
      $("#sa").style.transform=`translateY(${-r*105}%)`; $("#sb").style.transform=`translateY(${(1-r)*105}%)`;
      const cn=Math.floor(Math.max(0,B?t-TM:t-.7)*9), co=back(prog(t,.75,.4)); $("#cnt").textContent=String(cn).padStart(3,"0"); $("#cnt").style.transform=`scale(${prog(t,.75,.4)>0?co:0})`;
      const e=out5(prog(t,5.05,.45)); $("#last").style.opacity=e; $("#last").style.transform=`translateY(${(1-e)*36}px)`;
    };
  }, "m54")
}
