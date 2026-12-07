// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"sh\">\n<div class=\"a p\" id=\"p1\"><div class=\"a w\" data-slot=\"w1\" data-fit=\"930\">이거</div></div>\n<div class=\"a p\" id=\"p2\"><div class=\"a w\" data-slot=\"w2\" data-fit=\"930\">모르면</div></div>\n<div class=\"a p\" id=\"p3\"><div class=\"a w\" data-slot=\"w3\" data-fit=\"930\">손해</div><div class=\"a sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"900\">끝까지 보면 알아요</div><div class=\"a bar\" id=\"bar\"></div></div>\n<div class=\"a\" id=\"burst\"></div><div class=\"a tag\" id=\"tag\">THREE WORDS · 13</div><div class=\"a no\" id=\"no\">1 / 3</div><div class=\"a\" id=\"fl\"></div>\n</div></div>",
  "defaults": {
    "w1": "이거",
    "w2": "모르면",
    "w3": "손해",
    "sub": "끝까지 보면 알아요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const S=[.1,1.25,2.4], P=$$(".p"), W=$$(".w"), TY=[370,850,1320], INK=["#111","#FFE100","#fff"], BG=["#FFE100","#111","#FF3320"];
    const ANG=[-52,-31,-10,10,31,52,128,149,170,190,211,232], rays=ANG.map(()=>{const d=document.createElement("div"); d.className="a ray"; $("#burst").appendChild(d); return d;});
    M.render=t=>{ M.time=t;
      const a=inout(prog(t,3.55,.5));                                       // 세 칸으로 갈라지는 정도
      let cur=0; S.forEach((s,i)=>{ if(t>=s) cur=i; });
      // 단어가 멀리서 날아와 쿵 찍힌다(찍힌 뒤 살짝 눌렸다 돌아오고, 아주 천천히 커진다)
      W.forEach((w,i)=>{const s=S[i], h=s+.2, k=prog(t,s,.2), u=Math.max(0,t-h), pop=Math.sin(clamp((t-4.05-i*.12)/.3)*Math.PI);
        const sc=lerp(3.4,1,k*k*k)*(1-.09*Math.exp(-9*u)*Math.sin(22*u))*(1+.04*prog(t,h,1.2)*(1-a))*lerp(1,Math.min(.97,266/(parseFloat(w.style.fontSize)||430)),a)*(1+.07*pop)*(1+.012*a*Math.sin(t*2.6+i*1.3));
        w.style.transform=`translateY(${(TY[i]-860)*a}px) scale(${sc})`; w.style.filter=k<1?`blur(${(1-k)*16}px)`:"none"; w.style.opacity=clamp(prog(t,s,.04));
        P[i].style.visibility=t>=s||i===0?"visible":"hidden";});
      P[1].style.clipPath=`inset(${a*620}px 0 ${a*840}px 0)`; P[2].style.clipPath=`inset(${a*1080}px 0 0 0)`;
      // 찍히는 순간 화면이 흔들리고 하얗게 번쩍, 위아래로 선이 튄다
      const h=S[cur]+.2, u=t-h, amp=u>=0?34*Math.pow(1-clamp(u/.34),2):0;
      $("#sh").style.transform=`translate(${Math.sin(t*97)*amp}px,${Math.cos(t*83)*amp}px) rotate(${Math.sin(t*61)*amp*.03}deg)`;
      $("#stage").style.background=BG[cur];
      $("#fl").style.opacity=u>=0?.55*(1-clamp(u/.16)):0;
      const rk=prog(t,h,.34); $("#burst").style.color=INK[cur];
      rays.forEach((r,i)=>{r.style.transform=`rotate(${ANG[i]}deg) translateY(${-lerp(300,720,out(rk))}px) scaleY(${lerp(1,.25,rk)})`; r.style.opacity=u>=0&&rk<1?1:0;});
      $("#tag").style.color=a>.5?INK[0]:INK[cur]; $("#no").style.color=INK[cur]; $("#no").textContent=(cur+1)+" / 3"; $("#no").style.opacity=1-clamp(prog(t,3.5,.2));
      // 마지막: 작은 줄과 밑줄
      const b=out5(prog(t,4.3,.45)); $("#sub").style.opacity=b; $("#sub").style.transform=`translateY(${(1-b)*36}px)`;
      const bw=out5(prog(t,4.55,.5))*(260+18*Math.sin(t*4)); $("#bar").style.width=bw+"px"; $("#bar").style.left=(540-bw/2)+"px";
    };
    // 글꼴이 늦게 불려 와도 글자 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['900 40px "Pretendard"','800 40px "Pretendard"','700 40px "Galmuri11"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m13")
}
