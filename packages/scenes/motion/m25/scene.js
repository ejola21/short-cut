// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"blob\" id=\"bl1\" style=\"left:-180px;top:240px;width:560px;height:560px\"></div><div class=\"blob\" id=\"bl2\" style=\"left:760px;top:1180px;width:640px;height:640px\"></div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"940\"><em>답장</em>은 빠를수록 좋아요</div>\n<div class=\"ph\" id=\"ph\">\n <div class=\"a top\"><div class=\"a av\"><svg viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"40\" r=\"17\" fill=\"#fff\"/><path d=\"M19 96a31 31 0 0 1 62 0z\" fill=\"#fff\"/></svg></div><i class=\"a on\" id=\"on\"></i><div class=\"a who\" data-slot=\"who\" data-fit=\"560\">단골 손님</div></div>\n <div class=\"a chat\">\n  <div class=\"a bb L\" id=\"m1\"><span data-slot=\"m1\">오늘 영업하나요?</span></div>\n  <div class=\"a bb R\" id=\"m2\"><span data-slot=\"m2\">네! 밤 9시까지 해요</span></div>\n  <div class=\"a bb L ty\" id=\"ty\"><i style=\"left:54px\"></i><i style=\"left:94px\"></i><i style=\"left:134px\"></i></div>\n  <div class=\"a bb L\" id=\"m3\"><span data-slot=\"m3\">7시에 2명 예약할게요</span></div>\n  <div class=\"a bb R\" id=\"m4\"><span data-slot=\"m4\">예약 완료! 이따 봬요</span><div class=\"a hr\" id=\"hr\"><svg viewBox=\"0 0 100 100\"><path fill=\"#FF3F6C\" d=\"M50 88C20 66 6 50 6 32C6 18 17 8 30 8C39 8 46 13 50 20C54 13 61 8 70 8C83 8 94 18 94 32C94 50 80 66 50 88Z\"/></svg></div></div>\n </div>\n <div class=\"a inp\"><div class=\"a pl\"></div><div class=\"a tp\" id=\"tp\"></div><div class=\"a cr\" id=\"cr\"></div><div class=\"a sd\" id=\"sd\"><svg viewBox=\"0 0 40 40\"><path d=\"M20 34V8M8 19L20 7L32 19\" fill=\"none\" stroke=\"#fff\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div></div>\n</div>\n</div>",
  "defaults": {
    "hd": "{답장}은 빠를수록 좋아요",
    "who": "단골 손님",
    "m1": "오늘 영업하나요?",
    "m2": "네! 밤 9시까지 해요",
    "m3": "7시에 2명 예약할게요",
    "m4": "예약 완료! 이따 봬요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const m1=$("#m1"), m2=$("#m2"), ty=$("#ty"), m3=$("#m3"), m4=$("#m4"), dots=$$("#ty i"); let H={};
    const layout=()=>{H={a:m1.offsetHeight,b:m2.offsetHeight,ty:ty.offsetHeight,c:m3.offsetHeight,d:m4.offsetHeight};};   // 말풍선 높이(글자 길이에 따라 달라짐)
    layout();
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); layout(); s.classList.remove("nofx");};
    M.wait(Promise.all(["900","800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    const TA=.7, TB=1.55, TC=2.35, TS=3.35, TD=4.3, G=34;                          // 말풍선이 나오는 시각(상대1·나1·점 세 개·상대2·나2)
    const pop=(el,t0,t)=>{const k=back(prog(t,t0,.42)); el.style.transform=`scale(${lerp(.3,1,k)})`; el.style.opacity=clamp(prog(t,t0,.1));};
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#hd").style.opacity=clamp(prog(t,.1,.25)); $("#hd").style.transform=`translateY(${(1-a)*-50}px)`;
      $("#bl1").style.transform=`translate(${20*Math.sin(t*.9)}px,${24*Math.cos(t*.7)}px)`; $("#bl2").style.transform=`translate(${-22*Math.sin(t*.8+1)}px,${18*Math.cos(t*.6)}px)`;
      const p=out5(prog(t,.05,.6)); $("#ph").style.transform=`translateY(${5*Math.sin(t*1.4)}px) scale(${lerp(1.1,1,p)})`; $("#ph").style.opacity=clamp(prog(t,.05,.25));
      $("#on").style.transform=`scale(${1+.18*Math.sin(t*4)})`;
      // 새 말풍선이 맨 아래에 생기고, 먼저 온 것은 위로 밀린다
      const sw=inout(prog(t,TS,.25)), hC=lerp(H.ty,H.c,sw), aB=out5(prog(t,TB,.45)), aC=out5(prog(t,TC,.45)), aD=out5(prog(t,TD,.45));
      const yD=24, yC=yD+(H.d+G)*aD, yB=yC+(hC+G)*aC, yA=yB+(H.b+G)*aB;
      m1.style.bottom=yA+"px"; m2.style.bottom=yB+"px"; ty.style.bottom=yC+"px"; m3.style.bottom=yC+"px"; m4.style.bottom=yD+"px";
      pop(m1,TA,t); pop(m2,TB,t); pop(m4,TD,t);
      // 입력 중 점 세 개 → 상대 말로 바뀜
      const tk=back(prog(t,TC,.4)); ty.style.transform=`scale(${lerp(.3,1,tk)})`; ty.style.opacity=clamp(prog(t,TC,.1))*(1-prog(t,TS-.04,.1));
      dots.forEach((d,i)=>{const w=Math.max(0,Math.sin(t*10-i*1.1)); d.style.transform=`translateY(${-16*w}px)`; d.style.opacity=.45+.55*w;});
      const mk=back(prog(t,TS,.4)); m3.style.transform=`scale(${lerp(.6,1,mk)})`; m3.style.opacity=clamp(prog(t,TS,.1));
      // 내가 칠 때는 입력창에 글자 막대가 자라고, 보내기 단추가 눌린다
      const w1=prog(t,TB-.55,.48)*(t<TB?1:0), w2=prog(t,TD-.6,.52)*(t<TD?1:0), w=Math.max(w1,w2);
      $("#tp").style.width=(w*400)+"px"; $("#tp").style.opacity=w>0?1:0; $("#cr").style.left=(110+w*400)+"px"; $("#cr").style.opacity=Math.floor(t*3)%2===0||w>0?1:0;
      const pr=Math.max(clamp(1-Math.abs(t-TB)/.1),clamp(1-Math.abs(t-TD)/.1)); $("#sd").style.transform=`scale(${1-.22*pr})`;
      // 마지막 답에 하트
      const h=spring(prog(t,5.0,.6)); $("#hr").style.transform=`scale(${h*(1+.06*Math.sin(t*5))}) rotate(${lerp(-30,-8,out(prog(t,5.0,.4)))}deg)`; $("#hr").style.opacity=clamp(prog(t,5.0,.06));
    };
  }, "m25")
}
