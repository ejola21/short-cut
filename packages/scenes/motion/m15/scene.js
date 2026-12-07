// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"rule\"></div><div id=\"rule2\"></div>\n<div class=\"tag\">WORD ROLLER · 15</div>\n<div class=\"pre\" id=\"pre\" data-slot=\"pre\" data-fit=\"900\">오늘은</div>\n<div id=\"win\"><div class=\"a\" id=\"col\"></div><div class=\"a sh t\"></div><div class=\"a sh b\"></div><div class=\"a ptr\" id=\"pt\"></div>\n <div class=\"a\" id=\"fill\"><div class=\"a rw\" id=\"fw\"></div><div class=\"a ptr\" id=\"pt2\"></div></div></div>\n<div id=\"dots\"></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"900\">고민 끝, 이걸로 정했어요</div>\n<div class=\"star\" id=\"s1\" style=\"left:890px;top:730px;width:110px;height:110px\"></div><div class=\"star\" id=\"s2\" style=\"left:96px;top:1244px;width:54px;height:54px\"></div>\n</div>",
  "defaults": {
    "pre": "오늘은",
    "words": "맛집|카페|여행|집콕",
    "sub": "고민 끝, 이걸로 정했어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const WORDS=M.txt("words","맛집|카페|여행|집콕").split("|").map(s=>s.trim()).filter(Boolean).slice(0,6), N=WORDS.length, col=$("#col"); let RW=[], DT=[];
    function build(){                                                       // 단어 줄을 만들고 긴 단어는 창 폭에 맞게 줄인다
      col.innerHTML=WORDS.map(w=>`<div class="rw"><span>${M.esc(w)}</span></div>`).join(""); RW=$$(".rw",col);
      RW.forEach(r=>{const s=r.firstChild; let fs=240,n=0; while(s.offsetWidth>760&&n++<60){fs*=.95; s.style.fontSize=fs+"px";}});
      $("#fw").innerHTML=RW[N-1].innerHTML; $("#dots").innerHTML=WORDS.map(()=>"<i></i>").join(""); DT=$$("#dots i");
    }
    build();
    const STEP=N>1?Math.min(.8,2.4/(N-1)):0, T=i=>1.15+i*STEP, TS=N>1?T(N-2)+.34:1.3;     // 넘어가는 시각들, 멈추는 시각
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#pre").style.opacity=a; $("#pre").style.transform=`translateY(${(1-a)*50}px)`;
      // 창이 왼쪽에서 펴지고, 단어가 한 칸씩 굴러 올라간다(넘칠 듯 갔다가 제자리)
      let p=0, v=0; for(let i=0;i<N-1;i++){const k=prog(t,T(i),.34); p+=back(k); v=Math.max(v,Math.sin(k*Math.PI));}
      const wi=out5(prog(t,.35,.5)), hit=Math.sin(clamp((t-TS)/.32)*Math.PI), fl=4*Math.sin(t*1.8)*clamp(prog(t,TS+.5,.5));
      $("#win").style.transform=`translateY(${fl}px) scale(${wi*(1+.045*hit)},${1+.045*hit})`; $("#win").style.opacity=clamp(prog(t,.35,.1));
      col.style.transform=`translateY(${-p*260}px)`; col.style.filter=v>.05?`blur(${v*5}px)`:"none";
      RW.forEach((r,i)=>{r.style.opacity=lerp(1,.32,clamp(Math.abs(i-p)));});
      const nudge=v*10; $("#pt").style.transform=`translateX(${-nudge+3*Math.sin(t*5)}px)`; $("#pt2").style.transform=`translateX(${3*Math.sin(t*5)}px)`;
      $("#rule").style.transform=`translateY(${-p*100}px)`; $("#rule2").style.transform=`translateY(${-p*260+260}px)`;
      // 마지막 단어에서 멈추면 창이 노랗게 번진다
      const f=inout(prog(t,TS+.02,.42)); $("#fill").style.clipPath=`circle(${f*1050}px at 876px 215px)`;
      const cur=Math.round(clamp(p,0,N-1)); DT.forEach((d,i)=>{const on=i===cur; d.style.width=(on?64:22)+"px"; d.style.background=on?"#FFE14A":"#06281B"; d.style.opacity=on?1:.45;});
      $("#dots").style.opacity=wi;
      const b=out5(prog(t,TS+.4,.45)); $("#sub").style.opacity=b; $("#sub").style.transform=`translateY(${(1-b)*36}px)`;
      [["#s1",TS+.12,1],["#s2",TS+.3,-1]].forEach(([id,s,d])=>{const k=spring(prog(t,s,.7)); $(id).style.transform=`scale(${k*(1+.12*Math.sin(t*4+d))}) rotate(${d*(t-s)*26}deg)`; $(id).style.opacity=t>=s?1:0;});
    };
    // 글꼴이 늦게 불려 와도 글자 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['900 40px "Pretendard"','800 40px "Pretendard"','700 40px "Galmuri11"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); build(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m15")
}
