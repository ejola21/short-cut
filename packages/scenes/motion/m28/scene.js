// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"lab\" id=\"lab\">BEFORE / AFTER · 28</div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"940\">뭐가 더 <em>눈에 띌까요?</em></div>\n<div class=\"gl\" id=\"gl\"></div>\n<div class=\"pw\" id=\"L\" style=\"left:90px\"><div class=\"a ph\"><div class=\"a plain\" style=\"inset:0\"><div class=\"a g\" style=\"left:34px;top:60px;width:120px;height:26px\"></div><div class=\"a p1\" data-slot=\"t1\" data-fit=\"330\">오늘의 메뉴</div><div class=\"a g\" style=\"left:34px;top:250px;width:260px;height:24px\"></div><div class=\"a g\" style=\"left:34px;top:296px;width:200px;height:24px\"></div><div class=\"a g\" style=\"left:34px;top:446px;width:332px;height:240px;border-radius:36px\"></div><div class=\"a g\" style=\"left:34px;top:712px;width:332px;height:92px;border-radius:46px\"></div></div></div><div class=\"a tg\"><b style=\"background:#8E9592;color:#F6F0DD\"><span data-slot=\"la\" data-fit=\"330\">그냥 올림</span></b></div></div>\n<div class=\"pw\" id=\"R\" style=\"left:570px\"><div class=\"a ph\"><div class=\"a plain\" style=\"inset:0\"><div class=\"a g\" style=\"left:34px;top:60px;width:120px;height:26px\"></div><div class=\"a p1\" data-slot=\"t1\" data-fit=\"330\">오늘의 메뉴</div><div class=\"a g\" style=\"left:34px;top:250px;width:260px;height:24px\"></div><div class=\"a g\" style=\"left:34px;top:296px;width:200px;height:24px\"></div><div class=\"a g\" style=\"left:34px;top:446px;width:332px;height:240px;border-radius:36px\"></div><div class=\"a g\" style=\"left:34px;top:712px;width:332px;height:92px;border-radius:46px\"></div></div>\n  <div class=\"a deco\" id=\"deco\"><div class=\"a t2\" id=\"t2\" data-slot=\"t2\" data-fit=\"330\">오늘의<br>메뉴</div>\n   <div class=\"a cd\" id=\"cd\"><div class=\"a pt\" id=\"pt\"></div><div class=\"a lf\" id=\"lf\"></div></div>\n   <div class=\"a st\" id=\"st\"><span data-slot=\"tag\" data-fit=\"118\">NEW</span></div>\n   <div class=\"a pl\" id=\"pl\"><svg viewBox=\"0 0 100 100\" id=\"hrt\"><path fill=\"#F0492B\" d=\"M50 88C20 66 6 50 6 32C6 18 17 8 30 8C39 8 46 13 50 20C54 13 61 8 70 8C83 8 94 18 94 32C94 50 80 66 50 88Z\"/></svg><i id=\"pli\"></i></div></div></div>\n <div class=\"a tg\"><b style=\"background:#F6F0DD;color:#10201F\"><span data-slot=\"lb\" data-fit=\"330\">꾸며서 올림</span></b></div></div>\n<div class=\"vs\" id=\"vs\">VS</div>\n<div id=\"sps\"></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"940\">꾸미면 <em>한 번 더</em> 봐요</div><div class=\"ul\" id=\"ul\"></div>\n</div>",
  "defaults": {
    "hd": "뭐가 더 {눈에 띌까요?}",
    "la": "그냥 올림",
    "lb": "꾸며서 올림",
    "t1": "오늘의 메뉴",
    "t2": "오늘의|메뉴",
    "tag": "NEW",
    "last": "꾸미면 {한 번 더} 봐요"
  },
  "overrides": {},
  "seconds": 6.2
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); s.classList.remove("nofx");};
    M.wait(Promise.all(["900","800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가")).concat(document.fonts.load("700 10px Galmuri11","1"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    const SP=[[436,470],[1002,560],[975,1340],[462,1310],[560,400],[1014,930],[440,900],[690,1452]], sps=SP.map(()=>{const d=document.createElement("div"); d.className="a sp"; $("#sps").appendChild(d); return d;});
    const lines=$$("#L .g, #L .p1");
    M.render=t=>{ M.time=t;
      $("#lab").style.opacity=.55*prog(t,.05,.3);
      const a=out5(prog(t,.1,.5)); $("#hd").style.opacity=clamp(prog(t,.1,.25)); $("#hd").style.transform=`translateY(${(1-a)*-50}px)`;
      // 폰 두 대가 양쪽에서 들어온다. 처음엔 둘 다 밋밋하다
      const li=out5(prog(t,.3,.65)), ri=out5(prog(t,.45,.65)), f=spring(prog(t,3.4,.9)), fo=out5(prog(t,3.4,.6));
      $("#L").style.transform=`translate(${(1-li)*-560-14*fo}px,${10*fo}px) rotate(${(1-li)*-8-3*fo}deg) scale(${lerp(1,.86,fo)})`; $("#L").style.opacity=clamp(prog(t,.3,.2))*(1-.42*fo);
      $("#R").style.transform=`translate(${(1-ri)*560-72*fo}px,${9*Math.sin(t*1.7)*fo}px) rotate(${(1-ri)*8+1.2*Math.sin(t*1.3)*fo}deg) scale(${lerp(1,1.16,f)})`; $("#R").style.opacity=clamp(prog(t,.45,.2)); $("#R").style.zIndex=3;
      lines.forEach((g,i)=>{g.style.opacity=prog(t,.95+i*.1,.5);});
      const v=back(prog(t,.95,.4)), vo=inout(prog(t,3.2,.3)); $("#vs").style.transform=`scale(${v*(1-vo)}) rotate(${8*Math.sin(t*3)}deg)`;
      // 오른쪽 폰만 차례로 꾸며진다: 색이 차오르고 → 큰 글자 → 그림 → 딱지 → 하트
      const w=inout(prog(t,1.5,.5)); $("#deco").style.clipPath=`inset(${(1-w)*100}% 0 0 0)`;
      const tk=back(prog(t,1.8,.45)); $("#t2").style.transform=`translateY(${(1-tk)*70}px) scale(${lerp(.7,1,tk)})`; $("#t2").style.opacity=clamp(prog(t,1.8,.12));
      const ck=out5(prog(t,2.1,.5)); $("#cd").style.transform=`translateY(${(1-ck)*120}px)`; $("#cd").style.opacity=clamp(prog(t,2.1,.15));
      $("#pt").style.transform=`scale(${spring(prog(t,2.25,.7))}) rotate(${t*40}deg)`; $("#lf").style.transform=`scale(${back(prog(t,2.4,.45))}) rotate(${10*Math.sin(t*2.2)}deg)`;
      const sk=spring(prog(t,2.55,.8)); $("#st").style.transform=`scale(${sk}) rotate(${lerp(-120,12,out5(prog(t,2.55,.6)))+5*Math.sin(t*2.6)}deg)`;
      const pk=back(prog(t,2.75,.4)); $("#pl").style.transform=`scale(${pk})`; $("#pli").style.width=(200*out5(prog(t,2.95,.6)))+"px";
      $("#hrt").style.transform=`scale(${1+.22*Math.max(0,Math.sin(t*6))*clamp(prog(t,2.9,.2))})`;
      // 오른쪽이 앞으로 나오고 빛이 번진다
      $("#gl").style.transform=`scale(${lerp(.4,1,fo)*(1+.05*Math.sin(t*2.4))})`; $("#gl").style.opacity=fo;
      sps.forEach((d,i)=>{const k=spring(prog(t,3.55+i*.06,.6)); d.style.left=SP[i][0]+"px"; d.style.top=SP[i][1]+"px"; d.style.transform=`scale(${k*(.55+.45*Math.sin(t*4.5+i*1.7))*(i%2?1:.7)}) rotate(${t*50+i*20}deg)`; d.style.opacity=clamp(prog(t,3.55+i*.06,.1));});
      // 결론 한 줄
      const l=out5(prog(t,4.3,.5)); $("#last").style.opacity=clamp(prog(t,4.3,.2)); $("#last").style.transform=`translateY(${(1-l)*60}px)`;
      $("#ul").style.transform=`scaleX(${out5(prog(t,4.65,.5))})`;
    };
  }, "m28")
}
