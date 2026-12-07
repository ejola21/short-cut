// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"k\">MUSIC · 10</div>\n<div class=\"np\" id=\"np\"><div class=\"a disc\" id=\"disc\"></div><div class=\"a song\" data-slot=\"song\" data-fit=\"600\">오늘의 릴스 BGM</div><div class=\"a by\" data-slot=\"by\" data-fit=\"600\">오늘의 선곡 · 0:06</div></div>\n<div class=\"ring\" id=\"ring\"></div><div class=\"beat\" id=\"beat\"></div>\n<div id=\"eq\"></div><div class=\"bar\"><b id=\"pb\"></b></div><div id=\"tks\"></div>\n<div class=\"end\" id=\"end\" data-slot=\"last\" data-fit=\"980\">박자에 맞춰 <em>컷</em></div>\n</div>",
  "defaults": {
    "song": "오늘의 릴스 BGM",
    "by": "오늘의 선곡 · 0:06",
    "beats": "하나|둘|셋|컷!",
    "last": "박자에 맞춰 {컷}"
  },
  "overrides": {
    "song": "영어 한 문장 듣기"
  },
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const WORDS=M.txt("beats","하나|둘|셋|컷!").split("|").filter(Boolean), BPM=.5, T0=1.0, eq=$("#eq"), B=[]; const N=28;
    for(let i=0;i<N;i++){const d=document.createElement("div"); d.className="a b"; d.style.left=(i*32+3)+"px"; d.style.height="360px"; eq.appendChild(d); B.push(d);}
    const NB=8; for(let i=0;i<NB;i++){const d=document.createElement("div"); d.className="tk"; d.style.left=(120+840*(T0+i*BPM)/6-3)+"px"; $("#tks").appendChild(d);}
    const beatEl=$("#beat"); let last=-1;
    M.render=t=>{
      const a=out5(prog(t,.1,.5)); $("#np").style.opacity=a; $("#np").style.transform=`translateY(${(1-a)*-60}px)`; $("#disc").style.transform=`rotate(${t*200}deg)`;
      // 박자: 0.5초마다 한 번. 박자 직후 값이 1에서 0으로 떨어진다.
      const bt=(t-T0)/BPM, bi=Math.floor(bt), ph=bt-bi, hit=t>=T0?Math.exp(-ph*5):0;
      B.forEach((d,i)=>{const base=.18+.3*(.5+.5*Math.sin(t*5.1+i*.7))*(.5+.5*Math.sin(t*2.3+i*1.9)), h=clamp(base+hit*(.35+.3*Math.sin(i*2.1+bi)**2)); d.style.transform=`scaleY(${h*clamp(prog(t,.4+i*.015,.3))})`; d.style.background=hit>.5&&i%3===bi%3?"#FFD84A":"#B79CFF";});
      if(t>=T0&&bi<NB){ if(bi!==last){beatEl.textContent=WORDS[bi%WORDS.length]; last=bi;} const fin=(bi%WORDS.length)===WORDS.length-1;
        beatEl.style.opacity=1; beatEl.style.transform=`scale(${1+hit*.28}) rotate(${fin?-4*hit:0}deg)`; beatEl.style.color=fin?"#FFD84A":"#fff"; }
      else { beatEl.style.opacity=t<T0?0:clamp(1-prog(t,T0+NB*BPM,.2)); if(t<T0) last=-1; }
      $("#ring").style.transform=`scale(${.6+(1-hit)*.9})`; $("#ring").style.opacity=t>=T0&&bi<NB?hit*.7:0;
      $("#pb").style.width=(100*clamp(t/6))+"%";
      const e=back(prog(t,5.0,.45)); $("#end").style.opacity=clamp(prog(t,5.0,.12)); $("#end").style.transform=`scale(${lerp(.85,1,e)})`;
      $("#bg").style.filter=`brightness(${1+hit*.18})`;
    };
  }, "m10")
}
