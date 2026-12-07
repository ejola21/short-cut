// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"halo\" id=\"h1\" style=\"width:1180px;height:1180px;margin:-590px 0 0 -590px;opacity:.55\"></div><div class=\"halo\" id=\"h2\" style=\"width:800px;height:800px;margin:-400px 0 0 -400px\"></div>\n<div class=\"rip\"></div><div class=\"rip\"></div>\n<div id=\"bars\"></div>\n<div id=\"disc\"><svg viewBox=\"0 0 100 100\"><path d=\"M30 14 L86 46 Q92 50 86 54 L30 86 Q22 90 22 80 V20 Q22 10 30 14Z\" fill=\"#FFF3DC\"/></svg></div>\n<div class=\"c tag\" id=\"tag\"><i id=\"dot\"></i><span data-slot=\"tag\" data-fit=\"800\">지금 재생 중</span></div>\n<div id=\"band\"><div class=\"a eq\"><i style=\"left:0\"></i><i style=\"left:33px\"></i><i style=\"left:66px\"></i></div><div class=\"a tt\"><span data-slot=\"t1\" data-fit=\"700\">월요일 아침 <em>기분 전환</em></span></div></div>\n<div class=\"c sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"900\">가볍게 몸 푸는 첫 번째 곡</span></div>\n<div id=\"ln\"><div class=\"a\" id=\"lf\"></div><div class=\"a\" id=\"kn\"></div></div>\n</div>",
  "defaults": {
    "tag": "지금 재생 중",
    "t1": "월요일 아침 {기분 전환}",
    "sub": "가볍게 몸 푸는 첫 번째 곡"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const N=48, R=244, T0=.75, BEAT=.5;
    const bars=[...Array(N)].map((_,i)=>{const e=document.createElement("div"); e.className="a bar"; $("#bars").appendChild(e); return e;});
    const rv=(i,b)=>M.rand(i*131+b*977+5)();                                  // 막대 i 가 b 번째 박자에 튀는 정도(0~1), 언제 불러도 같은 값
    const rips=$$(".rip"), eqs=$$("#band .eq i");
    M.render=t=>{
      const bt=(t-T0)/BEAT, b=Math.floor(bt), ph=bt-b, on=t>=T0, kick=on?Math.exp(-ph*5):0, strong=on&&b%2===0?kick:kick*.5;
      // 막대: 둥글게 돌아가며 자라난 뒤 박자마다 들썩
      bars.forEach((e,i)=>{const j=i<=N/2?i:N-i, g=out5(prog(t,.25+i/N*.55,.4));
        const cur=on?rv(j,b)*Math.min(ph/.14,1)*Math.exp(-ph*1.7):0, prev=on&&b>0?rv(j,b-1)*Math.exp(-(ph+1)*1.7):0;
        const v=clamp(.2+.16*Math.sin(j*.9+t*4.2)+.86*Math.max(cur,prev)*(.6+.4*Math.sin(j*.55+b*1.3)**2));
        e.style.height=(g*(36+236*v))+"px"; e.style.opacity=g>0?1:0;
        e.style.transform=`rotate(${i/N*360+t*5}deg) translateY(${-R-strong*10}px)`; e.style.background=v>.7?"#FFD84A":"#FFF3DC";});
      // 가운데 재생 단추
      const dk=back(prog(t,.05,.45)), press=Math.sin(prog(t,.6,.25)*Math.PI)*.12;
      $("#disc").style.transform=`scale(${dk*(1-press+strong*.07)})`;
      $("#h2").style.transform=`scale(${out5(prog(t,.1,.6))*(1+strong*.05)})`; $("#h1").style.transform=`scale(${out5(prog(t,.2,.7))*(1+kick*.03)})`;
      rips.forEach((r,k)=>{const bb=b-((b+k)%2), u=bt-bb; if(!on||bb<0){r.style.opacity=0;r.style.transform="none";r.style.borderWidth="8px";return;} const q=clamp(u/2); r.style.transform=`scale(${lerp(1,2.3,out(q))})`; r.style.opacity=(1-q)*.7; r.style.borderWidth=lerp(8,2,q)+"px";});
      // 글자
      $("#tag").style.opacity=clamp(prog(t,.5,.3)); $("#dot").style.opacity=.35+.65*(on?kick:0);
      const B=$("#band"), k=back(prog(t,1.45,.5)); B.style.opacity=clamp(prog(t,1.45,.1)); B.style.transform=t<1.45?"none":`translateY(${(1-k)*160}px) rotate(${lerp(-9,-2,k)}deg) scale(${1+strong*.02})`;
      eqs.forEach((e,i)=>e.style.height=(18+54*Math.abs(Math.sin(t*(7+i*2.3)+i*2)))+"px");
      const c=out5(prog(t,2.0,.45)); $("#sub").style.opacity=clamp(prog(t,2.0,.2)); $("#sub").style.transform=`translateY(${(1-c)*36}px)`;
      const lo=clamp(prog(t,2.3,.3)), pr=clamp((t-T0)/40)+.18; $("#ln").style.opacity=lo; $("#lf").style.width=(700*pr)+"px"; $("#kn").style.left=(700*pr)+"px"; $("#kn").style.transform=`scale(${1+kick*.25})`;
    };
  }, "m97")
}
