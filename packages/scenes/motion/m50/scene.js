// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"700\">이번 달 모아 보기</div><div class=\"cnt\" id=\"cnt\"><span id=\"cn\">0</span><b>/6</b></div>\n<div id=\"grid\"></div>\n<div id=\"band\"><div class=\"a\" id=\"tr\"></div></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"960\">마음에 드는 걸 <em>저장</em>해 두세요</div>\n</div>",
  "defaults": {
    "top": "이번 달 모아 보기",
    "tt": "{인기} 게시물 여섯",
    "sub": "마음에 드는 걸 {저장}해 두세요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const SRC=["001","014","027","041","058","073"], C=[], T0=.55, GAP=.36; M.defer(); let left=SRC.length;
    SRC.forEach((s,i)=>{const d=document.createElement("div"); d.className="a cell"; d.style.left=(48+(i%2)*500)+"px"; d.style.top=(290+Math.floor(i/2)*416)+"px";
      d.innerHTML=`<div class="a n">${i+1}</div><div class="a im"></div><div class="a fr"></div>`; const im=new Image(); im.onload=im.onerror=()=>{ if(--left===0){M.finish(); M.render(M.time||0);} }; im.src="/scenes/_media/photos/"+s+".jpg";
      d.querySelector(".im").appendChild(im); $("#grid").appendChild(d); C.push(d);});
    // 띠: 제목을 여러 번 이어 붙여 흘려보내다가 한가운데에 멈춘다. 너무 길면 글자를 줄인다.
    const TT=M.fmt(M.txt("tt","{인기} 게시물 여섯").replace(/\|/g," ")), tr=$("#tr"), N=11, MID=5;
    tr.innerHTML=Array(N).fill(`<span class="w">${TT}</span><i></i>`).join("");
    const ws=$$("#tr .w"); {let fs=100,k=0; while(ws[0].offsetWidth>900&&k++<60){fs*=.95; tr.style.fontSize=fs+"px";}}
    const U=ws[1].offsetLeft-ws[0].offsetLeft, X0=600-(ws[MID].offsetLeft+ws[MID].offsetWidth/2);   // U = 한 벌의 폭 · X0 = 가운데 벌이 띠 한가운데 오는 자리
    const DIR=["inset(0 100% 0 0)","inset(100% 0 0 0)","inset(0 0 0 100%)","inset(0 0 100% 0)","inset(0 100% 0 0)","inset(100% 0 0 0)"];
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateX(${(1-a)*-40}px)`; $("#cnt").style.opacity=a;
      let n=0;
      C.forEach((d,i)=>{const s=T0+i*GAP, box=back(prog(t,.15+i*.05,.4)), k=out5(prog(t,s,.5)), im=d.querySelector(".im"), fr=d.querySelector(".fr"); if(t>=s+.1) n=i+1;
        d.style.transform=`scale(${lerp(.86,1,box)+Math.sin(clamp(prog(t,s,.4))*Math.PI)*.03})`; d.style.opacity=clamp(prog(t,.15+i*.05,.15));
        // 칸마다 다른 쪽에서 사진이 밀려 들어온다
        const [aa,bb,cc,dd]=DIR[i].match(/[\d.]+/g).map(Number); im.style.clipPath=`inset(${aa*(1-k)}% ${bb*(1-k)}% ${cc*(1-k)}% ${dd*(1-k)}%)`;
        im.firstChild.style.transform=`scale(${lerp(1.3,1.04,k)+.035*Math.sin(t*.8+i*1.3)})`;
        const hl=clamp(prog(t,s,.08))*(1-clamp(prog(t,s+.3,.3))), fin=Math.sin(clamp(prog(t,4.9+i*.09,.35))*Math.PI); fr.style.opacity=Math.max(hl,fin); });
      $("#cn").textContent=n; $("#cnt").style.transform=`scale(${1+Math.sin(clamp(((t-T0-.1)%GAP)/.2)*Math.PI)*.12*(t>T0&&t<T0+6*GAP?1:0)})`;
      // 가운데 띠
      const b=out5(prog(t,2.95,.5)); $("#band").style.transform=`rotate(-3deg) translateX(${(1-b)*-1300}px)`; $("#band").style.opacity=t>2.9?1:0;
      tr.style.transform=`translateX(${X0+U*3*(1-out(prog(t,3.0,2.5)))-(t-5.4>0?(t-5.4)*14:0)}px)`;
      const e=out5(prog(t,4.5,.45)); $("#sub").style.opacity=e; $("#sub").style.transform=`translateY(${(1-e)*30}px)`;
    };
  }, "m50")
}
