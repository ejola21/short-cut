// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"pg\"></div>\n<div id=\"all\"><div class=\"a k\">BREAKING · 65</div>\n<div class=\"a bdg\" id=\"bdg\" data-slot=\"badge\" data-fit=\"280\">속보</div>\n<div class=\"a lab\" id=\"lab\"><i id=\"dot\"></i><span data-slot=\"lab\" data-fit=\"440\">방금 들어온 소식</span></div>\n<div class=\"a r1\" id=\"r1\"></div>\n<div class=\"a row\" style=\"top:560px\"><b data-slot=\"t1\" data-fit=\"920\">이번 주 토요일</b><div class=\"a sl\"></div></div>\n<div class=\"a row\" style=\"top:790px\"><b data-slot=\"t2\" data-fit=\"920\"><em>신메뉴</em> 나옵니다</b><div class=\"a sl\"></div></div>\n<div class=\"a r2\" id=\"r2\"></div><div class=\"a sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"920\">오전 11시부터 · 하루 50잔만</div>\n<div class=\"a st\" id=\"st\"></div>\n<div class=\"a rl\" id=\"rl\"></div><div class=\"a band\" id=\"band\"><div class=\"a\" id=\"tki\"></div><div class=\"a tab\" id=\"tab\" data-slot=\"badge\">속보</div></div>\n</div><div id=\"rw\"></div>\n</div>",
  "defaults": {
    "badge": "속보",
    "lab": "방금 들어온 소식",
    "t1": "이번 주 토요일",
    "t2": "{신메뉴} 나옵니다",
    "sub": "오전 11시부터 · 하루 50잔만",
    "tick": "이번 주 토요일 신메뉴 공개 · 첫날은 일찍 마감될 수 있어요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const TICK=M.txt("tick","이번 주 토요일 신메뉴 공개 · 첫날은 일찍 마감될 수 있어요"), unit=`<span>${M.esc(TICK)}</span><i></i>`, tki=$("#tki");
    const rows=$$(".row").map(r=>({b:r.querySelector("b"),sl:r.querySelector(".sl")})), TS=[1.0,1.5];
    let L=null, FR=false; M.defer();
    const layout=()=>{ tki.innerHTML=unit; const uw=tki.offsetWidth, n=Math.ceil(2400/uw)+2; tki.innerHTML=unit.repeat(n); return {uw, bw:$("#bdg").offsetWidth, tw:$("#tab").offsetWidth}; };
    M.render=t=>{ M.time=t; if(!FR) return; if(!L) L=layout();
      // 빨간 판이 화면을 쓸고 지나간다
      const w=inout(prog(t,.1,.42)); $("#rw").style.clipPath=`inset(0 0 0 ${w*100}%)`;
      // 속보 딱지가 쾅, 옆에 작은 줄
      const s=prog(t,.32,.2), hit=t>=.52?clamp(1-(t-.52)/.25):0, beat=Math.max(0,Math.sin((t-2.6)*Math.PI/.9))**8*clamp(prog(t,2.6,.2));
      $("#bdg").style.opacity=clamp(prog(t,.32,.06)); $("#bdg").style.transform=`scale(${lerp(2,1,s*s)*(1+.05*beat)})`;
      $("#all").style.transform=`translate(${Math.sin(t*90)*hit*10}px,${Math.cos(t*75)*hit*12}px)`;
      const a=out5(prog(t,.6,.45)); $("#lab").style.left=(80+L.bw+34)+"px"; $("#lab").style.opacity=a; $("#lab").style.transform=`translateX(${(1-a)*-40}px)`; $("#dot").style.opacity=Math.floor(t*2.2)%2?.2:1;
      $("#r1").style.transform=`scaleX(${out5(prog(t,.7,.6))})`;
      // 큰 제목 두 줄: 빨간 판이 오른쪽에서 밀고 들어와 지나가면 글자가 남는다
      rows.forEach((r,i)=>{const pa=out(prog(t,TS[i],.24)), pb=inout(prog(t,TS[i]+.22,.34)), on=t>=TS[i]+.22, k=out5(prog(t,TS[i]+.22,.5));
        r.sl.style.transformOrigin=pb>0?"0 50%":"100% 50%"; r.sl.style.transform=`scaleX(${pb>0?1-pb:pa})`;
        r.b.style.opacity=on?1:0; r.b.style.transform=`translateX(${(1-k)*150}px)`;});
      const d=out5(prog(t,2.15,.5)); $("#r2").style.transform=`scaleX(${d})`; $("#sub").style.opacity=d; $("#sub").style.transform=`translateY(${(1-d)*26}px)`;
      const e=out5(prog(t,2.4,.6)); $("#st").style.clipPath=`inset(0 ${(1-e)*100}% 0 0)`; $("#st").style.backgroundPosition=`${(t*50)%62.2254}px 0`; $("#st").style.opacity=.9;
      // 아래 띠: 글자가 왼쪽으로 계속 흐른다
      const b=inout(prog(t,.55,.5)); $("#band").style.clipPath=`inset(0 ${(1-b)*100}% 0 0)`; $("#rl").style.transform=`scaleX(${out5(prog(t,.5,.6))})`; $("#rl").style.transformOrigin="0 50%";
      tki.style.transform=`translateX(${L.tw+40-((t*250+L.uw*.2)%L.uw)}px)`;
      $("#tab").style.transform=`translateX(${(1-out5(prog(t,.8,.4)))*-(L.tw+20)}px)`;
    };
    Promise.all(["600","800","900"].map(w=>document.fonts.load(w+" 40px Pretendard","가A1").catch(()=>0))).then(()=>document.fonts.ready).then(()=>{ FR=true; M.finish(); M.render(M.time||0); });
  }, "m65")
}
