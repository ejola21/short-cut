// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"grid\"></div>\n<div class=\"lab\" id=\"lab\">SEARCH · 21</div>\n<div class=\"bar\" id=\"bar\"><svg class=\"a mag\" id=\"mag\" viewBox=\"0 0 68 68\"><circle cx=\"28\" cy=\"28\" r=\"20\"/><path d=\"M44 44 L62 62\"/></svg>\n <div class=\"a q\"><span id=\"tx\"></span><span class=\"car\" id=\"car\"></span></div>\n <div class=\"a go\" id=\"go\"><svg viewBox=\"0 0 56 56\"><path d=\"M8 28 H46 M30 10 L48 28 L30 46\"/></svg></div></div>\n<div class=\"load\" id=\"load\"><b id=\"lb\"></b></div>\n<div class=\"gh\" style=\"top:540px\"><i></i><i style=\"left:274px;top:84px;width:420px;height:50px\"></i><i style=\"left:274px;top:172px;width:300px;height:36px\"></i></div>\n<div class=\"gh\" style=\"top:890px\"><i></i><i style=\"left:274px;top:84px;width:360px;height:50px\"></i><i style=\"left:274px;top:172px;width:240px;height:36px\"></i></div>\n<div class=\"gh\" style=\"top:1240px\"><i></i><i style=\"left:274px;top:84px;width:400px;height:50px\"></i><i style=\"left:274px;top:172px;width:280px;height:36px\"></i></div>\n<div class=\"res\" id=\"c1\" style=\"top:540px\"><div class=\"a hl\" id=\"hl\"><i id=\"sh\"></i></div><div class=\"a th\" id=\"th1\">1</div><div class=\"a tt\" data-slot=\"r1\" data-fit=\"590\">창가 자리 브런치</div><div class=\"a ss\" data-slot=\"s1\" data-fit=\"590\">걸어서 5분 · 오늘 영업</div><div class=\"a tg\" id=\"tg\"><span data-slot=\"tag\" data-fit=\"200\">추천</span></div></div>\n<div class=\"res\" id=\"c2\" style=\"top:890px\"><div class=\"a th\">2</div><div class=\"a tt\" data-slot=\"r2\" data-fit=\"590\">골목 안 작은 빵집</div><div class=\"a ss\" data-slot=\"s2\" data-fit=\"590\">아침 8시부터</div></div>\n<div class=\"res\" id=\"c3\" style=\"top:1240px\"><div class=\"a th\">3</div><div class=\"a tt\" data-slot=\"r3\" data-fit=\"590\">루프탑 샐러드 바</div><div class=\"a ss\" data-slot=\"s3\" data-fit=\"590\">예약하면 바로 입장</div></div>\n</div>",
  "defaults": {
    "q": "주말 브런치 맛집",
    "r1": "창가 자리 브런치",
    "s1": "걸어서 5분 · 오늘 영업",
    "tag": "추천",
    "r2": "골목 안 작은 빵집",
    "s2": "아침 8시부터",
    "r3": "루프탑 샐러드 바",
    "s3": "예약하면 바로 입장"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const Q=M.txt("q","주말 브런치 맛집"), tx=$("#tx"), cards=[$("#c1"),$("#c2"),$("#c3")], ghosts=$$(".gh");
    const layout=()=>{tx.style.fontSize="60px"; tx.textContent=Q; let fs=60,n=0; while(tx.getBoundingClientRect().width>610&&n++<60){fs*=.95; tx.style.fontSize=fs+"px";}};   // 긴 검색어는 줄인다
    layout();
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); layout(); s.classList.remove("nofx");};
    M.wait(Promise.all(["900","800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가")).concat(document.fonts.load("700 10px Galmuri11","1"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    const mix=(a,b,k)=>`rgb(${a.map((v,i)=>Math.round(lerp(v,b[i],k))).join(",")})`;
    M.render=t=>{ M.time=t;
      $("#lab").style.opacity=.6*prog(t,.05,.3);
      // 검색창이 위에서 톡 내려온다
      const b=back(prog(t,.1,.55)), hit=clamp(1-Math.abs(t-2.02)/.1);
      $("#bar").style.transform=`translateY(${(1-b)*-220}px) scale(${1-.03*hit})`; $("#bar").style.opacity=clamp(prog(t,.1,.15));
      $("#bar").style.borderColor=t>.6?"#2B50FF":"#1A1B20";
      // 검색어가 한 자씩 쳐진다
      const n=Math.floor(clamp((t-.7)/1.2)*Q.length+.001); tx.textContent=Q.slice(0,n);
      $("#car").style.opacity=t<.6?0:(t<1.95?1:(Math.floor(t*2.5)%2===0?1:0));
      $("#mag").style.transform=`rotate(${-20*Math.sin(clamp((t-.7)/1.2)*Math.PI*3)*(t<1.9?1:0)}deg)`;
      // 보내기 단추가 눌리고, 찾는 중 막대가 지나간다
      $("#go").style.transform=`scale(${lerp(0,1,back(prog(t,.45,.4)))*(1-.2*hit)})`;
      const l=inout(prog(t,2.05,.55)), lo=prog(t,2.6,.25); $("#lb").style.transform=`scaleX(${l})`; $("#load").style.opacity=clamp(prog(t,2.0,.1))*(1-lo);
      // 결과가 오기 전에는 빈 자리 틀이 깜빡이며 기다린다
      ghosts.forEach((g,i)=>{const a=out(prog(t,.35+i*.14,.4)), gone=prog(t,2.6+i*.3,.2); g.style.opacity=a*(1-gone)*(.62+.38*Math.sin(t*5-i*1.1)); g.style.transform=`translateY(${(1-a)*50}px)`;});
      // 결과 카드 3개가 차례로 떠오르고, 첫 결과가 파랗게 강조된다
      const h=inout(prog(t,3.85,.5)), hb=spring(prog(t,3.85,.9));
      cards.forEach((c,i)=>{const k=out5(prog(t,2.6+i*.3,.6)), o=clamp(prog(t,2.6+i*.3,.18));
        if(i===0){c.style.transform=`translateY(${(1-k)*170-12*h+3*Math.sin(t*2.2)*h}px) rotate(${(1-k)*-2}deg) scale(${1+.035*hb})`; c.style.opacity=o; c.style.boxShadow=`0 ${12+10*h}px 0 #1A1B20`;}
        else{c.style.transform=`translateY(${(1-k)*170+14*h}px) rotate(${(1-k)*(i===1?2:-2)}deg) scale(${1-.03*h})`; c.style.opacity=o*(1-.4*h);}});
      $("#hl").style.clipPath=`circle(${h*1150}px at 139px 149px)`;
      $("#c1").querySelector(".tt").style.color=mix([26,27,32],[255,255,255],clamp(h*1.6));
      $("#c1").querySelector(".ss").style.color=mix([108,111,122],[214,222,255],clamp(h*1.6));
      $("#th1").style.background=mix([228,233,255],[255,255,255],h); $("#th1").style.transform=`scale(${1+.08*Math.sin(clamp((t-4.1)/.35)*Math.PI)}) rotate(${-6*h+2*Math.sin(t*2.6)*h}deg)`;
      const sw=((t-4.5)%1.6)/.7; $("#sh").style.left=(t>4.5&&sw<1?lerp(-200,980,sw):-300)+"px";
      const g=spring(prog(t,4.2,.7)); $("#tg").style.transform=`scale(${g}) rotate(${lerp(-24,-7,out(prog(t,4.2,.5)))+2.5*Math.sin(t*3.2)}deg)`; $("#tg").style.opacity=clamp(prog(t,4.2,.08));
    };
  }, "m21")
}
