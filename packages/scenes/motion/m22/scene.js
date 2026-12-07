// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"halo\" id=\"halo\"></div>\n<div class=\"lab\" id=\"lab\">NOTIFICATION · 22</div>\n<div class=\"nc\"><div class=\"a ic\" style=\"background:#FFD93B\"><svg viewBox=\"0 0 100 100\"><path fill=\"#16123A\" d=\"M24 26h52a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H50L34 84V70H24a10 10 0 0 1-10-10V36a10 10 0 0 1 10-10z\"/></svg></div><div class=\"a tt\" data-slot=\"t1\" data-fit=\"590\">새 댓글</div><div class=\"a dd\" data-slot=\"d1\" data-fit=\"660\">정보 감사해요, 저장했어요</div><div class=\"a ud\"></div></div>\n<div class=\"nc\"><div class=\"a ic\" style=\"background:#16123A\"><svg viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"50\" r=\"27\" fill=\"none\" stroke=\"#FFD93B\" stroke-width=\"9\"/><path d=\"M50 36V51L61 58\" fill=\"none\" stroke=\"#FFD93B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div><div class=\"a tt\" data-slot=\"t2\" data-fit=\"590\">예약 알림</div><div class=\"a dd\" data-slot=\"d2\" data-fit=\"660\">내일 오전 11시 방문 예약</div><div class=\"a ud\"></div></div>\n<div class=\"nc\"><div class=\"a ic\" style=\"background:#E6E0FF\"><svg viewBox=\"0 0 100 100\"><path fill=\"#5B3DF5\" d=\"M27 40h46l5 40H22z\"/><path d=\"M39 44V34a11 11 0 0 1 22 0V44\" fill=\"none\" stroke=\"#5B3DF5\" stroke-width=\"8\" stroke-linecap=\"round\"/></svg></div><div class=\"a tt\" data-slot=\"t3\" data-fit=\"590\">새 주문</div><div class=\"a dd\" data-slot=\"d3\" data-fit=\"660\">방금 주문 1건이 들어왔어요</div><div class=\"a ud\"></div></div>\n<svg class=\"wave\" id=\"wave\" viewBox=\"0 0 600 300\"><path d=\"M118 96a80 80 0 0 0 0 108\"/><path d=\"M70 60a130 130 0 0 0 0 180\"/><path d=\"M482 96a80 80 0 0 1 0 108\"/><path d=\"M530 60a130 130 0 0 1 0 180\"/></svg>\n<svg class=\"bell\" id=\"bell\" viewBox=\"0 0 200 200\"><circle cx=\"100\" cy=\"26\" r=\"12\"/><path d=\"M100 34C66 34 50 60 50 92V124L32 152H168L150 124V92C150 60 134 34 100 34Z\"/><path id=\"clap\" d=\"M80 162a20 20 0 0 0 40 0z\"/></svg>\n<div class=\"bd\" id=\"bd\"><span id=\"num\"></span></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"900\">읽지 않음</div>\n</div>",
  "defaults": {
    "t1": "새 댓글",
    "d1": "정보 감사해요, 저장했어요",
    "t2": "예약 알림",
    "d2": "내일 오전 11시 방문 예약",
    "t3": "새 주문",
    "d3": "방금 주문 1건이 들어왔어요",
    "n": "3",
    "last": "읽지 않음"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const N=M.txt("n","3"), NUM=/^\d+$/.test(N.trim())?+N:null, cards=$$(".nc"), E=[.45,1.55,2.65], num=$("#num");
    const layout=()=>{num.style.fontSize="78px"; num.textContent=N; let fs=78,k=0; while(num.getBoundingClientRect().width>104&&k++<60){fs*=.95; num.style.fontSize=fs+"px";}};   // 긴 숫자는 줄인다
    layout();
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); layout(); s.classList.remove("nofx");};
    M.wait(Promise.all(["900","800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가")).concat(document.fonts.load("700 10px Galmuri11","1"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    M.render=t=>{ M.time=t;
      $("#lab").style.opacity=.6*prog(t,.05,.3);
      // 알림 카드가 위에서 떨어져 맨 위 자리에 앉고, 먼저 온 카드는 아래로 밀린다
      cards.forEach((c,i)=>{const k=spring(prog(t,E[i],.8)), o=clamp(prog(t,E[i],.1)); let push=0; for(let j=i+1;j<3;j++) push+=back(prog(t,E[j]+.1,.5));
        const hit=clamp(1-Math.abs(t-(E[i]+.24))/.1);
        c.style.transform=`translateY(${lerp(-620,0,k)+push*260}px) rotate(${lerp(i%2?7:-7,0,out(prog(t,E[i],.5)))}deg) scale(${1+.03*hit-.02*push},${1-.05*hit-.02*push})`; c.style.opacity=o; c.style.zIndex=10+i;
        c.querySelector(".ud").style.transform=`scale(${.8+.25*Math.sin(t*4-i)})`;});
      // 종이 울리고, 배지 숫자가 하나씩 오른다
      let ring=0, cnt=0, pop=0; E.forEach(e=>{const d=t-(e+.24); if(d>0){ring+=Math.exp(-3.2*d)*Math.sin(d*24); cnt++; pop=spring(prog(t,e+.24,.55));}});
      const fin=t-4.0; if(fin>0) ring+=.8*Math.exp(-2.6*fin)*Math.sin(fin*24);
      const bi=back(prog(t,.15,.5)); $("#bell").style.transform=`scale(${bi}) rotate(${ring*17+1.6*Math.sin(t*2.1)}deg)`; $("#bell").style.opacity=clamp(prog(t,.15,.12));
      $("#clap").style.transform=`translateX(${ring*-16}px)`;
      $("#wave").style.opacity=clamp(Math.abs(ring)*2.2+ (fin>0?.35+.25*Math.sin(t*5):0)); $("#wave").style.transform=`scale(${1+.06*Math.abs(ring)})`;
      $("#halo").style.transform=`scale(${bi*(1+.05*Math.abs(ring)+.02*Math.sin(t*1.7))})`;
      num.textContent=cnt>=3?N:(NUM!=null?Math.max(1,Math.round(NUM*cnt/3)):cnt);
      const fp=fin>0?.22*Math.sin(clamp(fin/.4)*Math.PI):0;
      $("#bd").style.transform=`translate(${ring*26}px,${Math.abs(ring)*-8}px) scale(${cnt?lerp(.3,1,pop)+fp:0})`;
      // 마지막 한마디
      const a=out5(prog(t,3.95,.5)); $("#last").style.opacity=clamp(prog(t,3.95,.2)); $("#last").style.transform=`translateY(${(1-a)*70}px) scale(${lerp(.9,1,back(prog(t,3.95,.5)))})`;
    };
  }, "m22")
}
