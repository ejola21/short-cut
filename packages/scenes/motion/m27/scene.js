// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"lab\">STORY · 27</div>\n<div class=\"ph\" id=\"ph\">\n <div class=\"a pn\" id=\"p1\" style=\"background:#E8472B\"><div class=\"a ring1\" id=\"ring1\"></div><div class=\"a dot1\" id=\"dot1\"></div>\n  <div class=\"a tx\"><div class=\"ix\">01 / 03</div><div class=\"bt\" data-slot=\"a1\" data-fit=\"700\">이번 주<br>소식</div><div class=\"sb\" data-slot=\"s1\" data-fit=\"700\">넘기면서 확인하세요</div></div></div>\n <div class=\"a pn\" id=\"p2\" style=\"background:#2146D0\"><div class=\"a\" id=\"quad\" style=\"left:372px;top:972px;width:400px;height:400px\"><div class=\"a qd\" style=\"left:0;top:0;background:#FFF3DC\"></div><div class=\"a qd\" style=\"left:200px;top:0;background:#FFC93C\"></div><div class=\"a qd\" style=\"left:0;top:200px;background:#FFC93C\"></div><div class=\"a qd\" style=\"left:200px;top:200px;background:#FFF3DC\"></div></div>\n  <div class=\"a tx\"><div class=\"ix\">02 / 03</div><div class=\"bt\" data-slot=\"a2\" data-fit=\"700\">신메뉴<br>나와요</div><div class=\"sb\" data-slot=\"s2\" data-fit=\"700\">금요일부터 만나요</div></div></div>\n <div class=\"a pn\" id=\"p3\" style=\"background:#16161D\"><div class=\"a star\" id=\"star\"></div><div class=\"a stc\" id=\"stc\"></div>\n  <div class=\"a tx\"><div class=\"ix\">03 / 03</div><div class=\"bt\" data-slot=\"a3\" data-fit=\"700\">주말엔<br><em>반값</em></div><div class=\"sb\" data-slot=\"s3\" data-fit=\"700\">토·일 이틀만 열려요</div></div></div>\n <div class=\"a bars\"><i style=\"left:0\"><b></b></i><i style=\"left:249px\"><b></b></i><i style=\"left:498px\"><b></b></i></div>\n <div class=\"a av\"></div><div class=\"a who\" data-slot=\"who\" data-fit=\"500\">오늘의 소식</div><div class=\"a xx\"></div>\n <div class=\"a rep\"></div><svg class=\"a ht\" viewBox=\"0 0 100 100\"><path fill=\"none\" stroke=\"#FFF3DC\" stroke-width=\"8\" stroke-linejoin=\"round\" d=\"M50 84C24 64 12 50 12 34C12 22 21 14 32 14C40 14 46 18 50 25C54 18 60 14 68 14C79 14 88 22 88 34C88 50 76 64 50 84Z\"/></svg>\n <div class=\"a tapr\" id=\"tapr\"></div>\n</div>\n</div>",
  "defaults": {
    "who": "오늘의 소식",
    "a1": "이번 주|소식",
    "s1": "넘기면서 확인하세요",
    "a2": "신메뉴|나와요",
    "s2": "금요일부터 만나요",
    "a3": "주말엔|{반값}",
    "s3": "토·일 이틀만 열려요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); s.classList.remove("nofx");};
    M.wait(Promise.all(["800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가")).concat(document.fonts.load("700 10px Galmuri11","1"),document.fonts.load("900 10px Noto Serif KR","가"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    $("#star").style.clipPath="polygon("+[...Array(24)].map((_,i)=>{const a=i/24*Math.PI*2, r=i%2?36:50; return (50+r*Math.cos(a)).toFixed(1)+"% "+(50+r*Math.sin(a)).toFixed(1)+"%";}).join(",")+")";
    const S=[.5,2.4,4.3], L=1.9, P=[$("#p1"),$("#p2"),$("#p3")], fills=$$(".bars b"), quads=$$(".qd");   // 장마다 시작 시각, 한 장 길이
    const part=(p,c)=>p.querySelector(c);
    M.render=t=>{ M.time=t;
      const tap=Math.max(clamp(1-Math.abs(t-S[1]+.06)/.1),clamp(1-Math.abs(t-S[2]+.06)/.1));
      const e=back(prog(t,.05,.55)); $("#ph").style.transform=`translateY(${(1-out5(prog(t,.05,.55)))*140}px) scale(${lerp(.9,1,e)-.012*tap})`; $("#ph").style.opacity=clamp(prog(t,.05,.2));
      // 위쪽 진행 막대 3칸이 차례로 찬다
      fills.forEach((b,i)=>{b.style.width=(100*clamp((t-S[i])/L))+"%";});
      // 오른쪽을 톡 누르면 다음 장이 비스듬히 밀고 들어온다
      [1,2].forEach(i=>{const k=inout(prog(t,S[i],.42)); P[i].style.clipPath=`polygon(${lerp(100,-30,k)}% 0,100% 0,100% 100%,${lerp(130,0,k)}% 100%)`; part(P[i-1],".tx").style.marginLeft=(-90*k)+"px";
        });
      const q=Math.max(...[1,2].map(i=>{const x=prog(t,S[i]-.32,.42); return x>0&&x<1?x:0;})); $("#tapr").style.transform=`scale(${lerp(.4,1.25,out(q))})`; $("#tapr").style.opacity=q>0?(1-q)*.95:0;
      // 장마다 글자가 다르게 들어온다: 1 아래에서, 2 옆에서, 3 크게 있다가 줄어들며
      P.forEach((p,i)=>{const u=t-S[i], k=out5(prog(u,.12,.6)), bt=part(p,".bt"), sb=part(p,".sb"), ix=part(p,".ix"), s=out5(prog(u,.5,.45)), x=out(prog(u,.02,.3));
        if(i===0) bt.style.transform=`translateY(${(1-k)*140}px) rotate(${(1-k)*4}deg)`;
        if(i===1) bt.style.transform=`translateX(${(1-k)*300}px) skewX(${(1-k)*-16}deg)`;
        if(i===2){bt.style.transform=`scale(${lerp(1.5,1,k)})`; bt.style.filter=`blur(${(1-k)*16}px)`;}
        bt.style.opacity=clamp(prog(u,.12,.18)); sb.style.opacity=s; sb.style.transform=`translateY(${(1-s)*36}px)`; ix.style.opacity=.75*x; ix.style.transform=`translateX(${(1-x)*-30}px)`;});
      // 장마다 움직이는 도형
      const r1=back(prog(t,S[0]+.15,.6)); $("#ring1").style.transform=`scale(${r1*(1+.03*Math.sin(t*2.4))})`;
      const oa=t*1.7; $("#dot1").style.transform=`translate(${Math.cos(oa)*205}px,${Math.sin(oa)*205}px) scale(${r1})`;
      quads.forEach((d,i)=>{const v=Math.max(0,(t-S[1]-.1)*.9-i*.22), st=Math.floor(v)+inout(v-Math.floor(v)), a=back(prog(t,S[1]+.1+i*.1,.45)); d.style.transform=`rotate(${st*90}deg) scale(${a})`;});
      const st=spring(prog(t,S[2]+.2,.8)); $("#star").style.transform=`rotate(${t*26}deg) scale(${st*(1+.04*Math.sin(t*3))})`; $("#stc").style.transform=`scale(${st*(1+.12*Math.sin(t*3+1))})`;
    };
  }, "m27")
}
