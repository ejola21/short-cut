// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\">\n<div id=\"segs\"></div><div class=\"tag\">WORD BY WORD · 18</div><div class=\"no\" id=\"no\"></div>\n<div id=\"big\"></div>\n<div class=\"br\" id=\"b0\"></div><div class=\"br\" id=\"b1\"></div><div class=\"br\" id=\"b2\"></div><div class=\"br\" id=\"b3\"></div>\n<div id=\"kl\"></div>\n<div class=\"sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"900\">끝까지 보면 알려 드려요</span></div>\n</div>",
  "defaults": {
    "words": "솔직히|이건|아는|사람만|아는|꿀팁",
    "sub": "끝까지 보면 알려 드려요"
  },
  "overrides": {},
  "seconds": 5.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const WORDS=M.txt("words","솔직히|이건|아는|사람만|아는|꿀팁").split("|").map(s=>s.trim()).filter(Boolean).slice(0,8), N=WORDS.length;
    let BW=[], KW=[], SG=[], BOX={w:400,h:260};
    function build(){                                                       // 큰 단어·아래 문장·위 칸을 만들고, 각 단어를 화면 폭에 맞춘다
      $("#big").innerHTML=WORDS.map((w,i)=>`<div class="a bw${i===N-1?" last":""}"><span>${M.esc(w)}</span></div>`).join(""); BW=$$(".bw");
      BW.forEach((b,i)=>{const s=b.firstChild, lim=i===N-1?800:930; let fs=500,n=0; while(s.offsetWidth>lim&&n++<70){fs*=.95; s.style.fontSize=fs+"px";} b.fs=fs;});   // 마지막 단어는 모서리 표시 자리만큼 좁게
      const kl=$("#kl"); kl.style.fontSize=""; kl.innerHTML=WORDS.map(w=>`<span>${M.esc(w)}</span>`).join(""); KW=$$("span",kl);
      let fs=62,n=0; while((kl.scrollHeight>204||kl.scrollWidth>924)&&n++<40){fs*=.94; kl.style.fontSize=fs+"px";}
      $("#segs").innerHTML=WORDS.map(()=>"<i><b></b></i>").join(""); SG=$$("#segs b");
      const L=BW[N-1]; BOX={w:Math.min(L.firstChild.offsetWidth*.525+46,480),h:L.fs*.525+40};
    }
    build();
    const IV=N>1?clamp(2.75/(N-1),.4,.7):0, S=i=>.25+i*IV, TL=S(N-1);        // 단어 사이 간격, 마지막 단어가 뜨는 시각
    M.render=t=>{ M.time=t;
      let cur=-1; for(let i=0;i<N;i++) if(t>=S(i)) cur=i;
      // 한 단어가 화면을 채웠다가 다음 단어로 딱 바뀐다(들어오는 모양은 단어마다 다르게)
      BW.forEach((b,i)=>{b.style.visibility=i===cur?"visible":"hidden"; if(i!==cur) return; const u=t-S(i), k=out5(u/.16), dr=1+.035*clamp(u/Math.max(IV,.4)); let tr;
        if(i===N-1){const z=back(prog(t,TL,.34)); tr=`scale(${lerp(1.9,1,z)*(1+.05*clamp((t-TL)/(5.5-TL)))})`;}
        else if(i%4===0) tr=`translateY(${(1-k)*240}px) scale(${dr})`;
        else if(i%4===1) tr=`scale(${lerp(.5,1,k)*dr})`;
        else if(i%4===2) tr=`translateX(${(1-k)*-340}px) skewX(${(1-k)*-16}deg) scale(${dr})`;
        else tr=`scale(${dr},${lerp(.08,1,k)*dr})`;
        b.style.transform=tr; b.style.filter=k<1&&i<N-1?`blur(${(1-k)*10}px)`:"none";});
      // 위 칸이 단어마다 차오르고, 아래에는 말한 단어가 쌓여 문장이 된다
      SG.forEach((s,i)=>{s.style.width=(i<N-1?clamp((t-S(i))/IV):clamp((t-TL)/.3))*100+"%"; s.style.background=i===N-1?"#6C2BFF":"#0E0E10";});
      $("#no").textContent=Math.max(cur+1,1)+" / "+N;
      KW.forEach((w,i)=>{const on=t>=S(i), k=out5(prog(t,S(i),.2)); w.style.opacity=on?1:.2; w.style.transform=`translateY(${on?(1-k)*14:0}px)`;
        w.style.color=on&&i===N-1?"#6C2BFF":"#0E0E10"; w.style.borderBottomColor=i===cur?"#6C2BFF":"transparent";});
      // 마지막 단어에서 멈추면 모서리 표시가 조여 들어온다
      const g=out5(prog(t,TL+.3,.4)), pad=(1-g)*90+6*Math.sin(t*3.2), bw=BOX.w+pad, bh=BOX.h+pad;
      [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy],i)=>{const e=$("#b"+i); e.style.left=(540+sx*bw-(sx>0?90:0))+"px"; e.style.top=(800+sy*bh-(sy>0?90:0))+"px"; e.style.opacity=g;
        e.style.borderWidth=`${sy<0?14:0}px ${sx>0?14:0}px ${sy>0?14:0}px ${sx<0?14:0}px`;});
      const b=out5(prog(t,TL+.65,.45)); $("#sub").style.opacity=b*.8; $("#sub").style.transform=`translateY(${(1-b)*30}px)`;
    };
    // 글꼴이 늦게 불려 와도 글자 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['900 40px "Pretendard"','800 40px "Pretendard"','600 40px "Pretendard"','700 40px "Galmuri11"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); build(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m18")
}
