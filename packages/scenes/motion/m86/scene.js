// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"board\"></div>\n<div id=\"ms\"></div>\n<div class=\"tag\" id=\"tag\">FLIP TILES · 86</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"900\">뒤집어 보면</div>\n<div class=\"subw\" id=\"subw\"><span class=\"sub\" id=\"sub\" data-slot=\"sub\" data-w=\"930\"><em>이번 주</em> 달라진 세 가지</span></div>\n</div>",
  "defaults": {
    "top": "뒤집어 보면",
    "word": "새 소식",
    "sub": "{이번 주} 달라진 세 가지"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M; const WORD=M.fmt(M.txt("word","새 소식"));
    const COLS=6, ROWS=11, S=180, Y0=-30, C0=["#FFF4E6","#FFD9E0"], C1=["#17171C","#26262E"], C2=["#FF3D8B","#FF5FA0"], T=[], board=$("#board");
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const d=document.createElement("div"); d.className="a t"; d.style.left=(c*S)+"px"; d.style.top=(Y0+r*S)+"px";
      d.innerHTML=`<div class="f"><div class="w" style="left:${-(c*S+3)}px;top:${-(Y0+r*S+3)}px"><span>${WORD}</span></div></div>`; board.appendChild(d);
      T.push({el:d, f:d.firstChild, w:d.firstChild.firstChild, showsWord:r>=3&&r<=7&&c<COLS-1, p:(c+r)%2, d1:(c+r)*.075, d2:Math.hypot(c-2.5,r-5)*.16, d3:(c+(ROWS-1-r))*.05});}
    // 크기가 변하는(scale) 글자는 공용 맞춤이 폭을 작게 재므로, 변형과 무관한 offsetWidth 로 직접 맞춘다(글꼴이 다 온 뒤 한 번 더)
    const fitOwn=()=>$$("[data-w]").forEach(el=>{const max=+el.dataset.w; if(!el.dataset.fs) el.dataset.fs=parseFloat(getComputedStyle(el).fontSize); let fs=+el.dataset.fs, n=0; el.style.fontSize=fs+"px"; while(el.offsetWidth>max&&n++<70){fs*=.95; el.style.fontSize=fs+"px";}});
    fitOwn(); M.defer(); // 낱말 폭은 글꼴이 다 온 뒤에 재서, 넘치면 모든 판의 글자를 같이 줄인다
    const ready=()=>{const ms=$("#ms"); ms.innerHTML=WORD; const w=ms.offsetWidth||1, fs=Math.min(300,300*800/w); T.forEach(o=>o.w.style.fontSize=fs+"px"); fitOwn(); M.finish(); M.render(M.time||0);};
    document.fonts.load("900 300px Pretendard",$("#ms").textContent+"가A1").then(()=>document.fonts.ready).then(ready,ready);
    M.render=t=>{ M.time=t;
      $("#tag").style.opacity=.5*prog(t,1.3,.4);
      for(const o of T){
        const k1=inout(prog(t,.45+o.d1,.5)), k2=inout(prog(t,2.45+o.d2,.55)), sh=Math.sin(clamp(prog(t,4.55+o.d3,.42))*Math.PI);
        const st=k2>=.5?2:k1>=.5?1:0, breathe=t<.45+o.d1?1+.012*Math.sin(t*5+o.d1*9):1;
        let tr, dim;
        if(k2>0&&k2<1){ tr=`rotateX(${(k2<.5?k2:k2-1)*-180}deg)`; dim=Math.sin(k2*Math.PI); }
        else if(k1>0&&k1<1){ tr=`rotateY(${(k1<.5?k1:k1-1)*180}deg)`; dim=Math.sin(k1*Math.PI); }
        else { tr=`scale(${breathe*(1-sh*.1)})`; dim=-sh*.5; }
        o.el.style.transform="perspective(700px) "+tr;
        o.f.style.background=(st===2?C2:st===1?C1:C0)[o.p];
        o.f.style.filter=`brightness(${1-dim*.38})`;
        o.w.style.visibility=st===2&&o.showsWord?"visible":"hidden";
      }
      const a=out5(prog(t,1.5,.45)), up=inout(prog(t,2.5,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*30+lerp(-80,0,up)}px) scale(${lerp(1.5,1,up)})`;
      const s=back(prog(t,3.75,.5)); $("#subw").style.opacity=clamp(prog(t,3.75,.15)); $("#subw").style.transform=`translateY(${(1-s)*60+Math.sin(t*2.2)*3}px) scale(${lerp(.8,1,s)})`;
    };
  }, "m86")
}
