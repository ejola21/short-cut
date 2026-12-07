// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"960\">말 <em>한마디</em>면 돼요</div>\n<div class=\"card\" id=\"card\"><div class=\"a inp\"><span id=\"tx\"></span><span class=\"car\" id=\"car\"></span></div><div class=\"a btn\" id=\"btn\"></div>\n <div id=\"list\" class=\"a\" style=\"inset:0\"><div class=\"a li\" style=\"top:200px\"><span data-slot=\"i1\">컷편집</span><i></i></div><div class=\"a li\" style=\"top:304px\"><span data-slot=\"i2\">자막</span><i></i></div><div class=\"a li\" style=\"top:408px\"><span data-slot=\"i3\">효과 · 효과음</span><i></i></div><div class=\"a bar\" style=\"top:566px\"><b id=\"pb\"></b></div></div></div>\n<div class=\"ph\" id=\"ph\"><div class=\"a t1\" data-slot=\"r1\" data-fit=\"360\">편집은</div><div class=\"a t2\" data-slot=\"r2\" data-fit=\"360\">끝</div><div class=\"a pl\"></div></div>\n<div class=\"done\" id=\"dn\" data-slot=\"dn\" data-fit=\"960\">릴스가 돌아왔어요</div>\n<svg class=\"cur\" id=\"cur\" viewBox=\"0 0 64 90\"><path d=\"M6 4 L6 66 L22 52 L34 82 L46 77 L34 48 L56 48 Z\"/></svg>\n</div>",
  "defaults": {
    "hd": "말 {한마디}면 돼요",
    "msg": "오늘의 표현 알려 줘",
    "i1": "컷편집",
    "i2": "자막",
    "i3": "효과 · 효과음",
    "r1": "편집은",
    "r2": "끝",
    "dn": "릴스가 돌아왔어요"
  },
  "overrides": {
    "msg": "오늘의 표현 알려 줘",
    "i1": "표현 찾기",
    "i2": "뜻 살펴보기",
    "i3": "예문 보기",
    "r1": "오늘의 표현",
    "r2": "Take it easy",
    "dn": "오늘의 영어 한 문장이에요"
  },
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M; const MSG=M.txt("msg","오늘의 표현 알려 줘"); const lis=$$(".li");
    const ink=document.createElement("canvas").getContext("2d");
    ink.font="600 50px Pretendard";
    $("#tx").style.fontSize=Math.min(50,50*605/Math.max(1,ink.measureText(MSG).width))+"px";
    M.render=t=>{
      const a=out5(prog(t,.1,.5)), away=inout(prog(t,4.55,.4));
      $("#hd").style.opacity=a*(1-away); $("#hd").style.transform=`translateY(${(1-a)*40}px)`;
      const c=back(prog(t,.3,.55)), grow=inout(prog(t,2.35,.45));
      $("#card").style.height=lerp(208,640,grow)+"px"; $("#card").style.transform=`translateY(${(1-c)*160-away*140}px) scale(${lerp(.92,1,c)*(1-away*.12)})`; $("#card").style.opacity=clamp(prog(t,.3,.2))*(1-away);
      const n=Math.floor(clamp((t-.95)/1.0)*MSG.length); $("#tx").textContent=MSG.slice(0,n); $("#car").style.opacity=t<1.95?1:(t<2.3&&Math.floor(t*4)%2===0?1:0);
      // 커서가 보내기 단추로 가서 누른다
      const mv=inout(prog(t,1.75,.5)), press=clamp(1-Math.abs(t-2.32)/.09), gone=prog(t,2.5,.3);
      $("#cur").style.left=lerp(760,878,mv)+"px"; $("#cur").style.top=lerp(1250,756,mv)+"px"; $("#cur").style.opacity=clamp(prog(t,1.7,.15))*(1-gone); $("#cur").style.transform=`scale(${1-.16*press})`;
      $("#btn").style.transform=`scale(${1-.14*press})`;
      // 할 일 세 줄이 차례로 체크되고 진행 막대가 찬다
      $("#list").style.opacity=grow;
      lis.forEach((li,i)=>{const on=prog(t,3.0+i*.42,.12), k=back(prog(t,3.0+i*.42,.3)), ic=li.querySelector("i"); ic.style.setProperty("--c",clamp(on)); ic.style.background=on>0?"#D1FE17":"#EEF0F3"; ic.style.transform=`scale(${on>0?lerp(.6,1,k):1})`;});
      $("#pb").style.width=(100*inout(prog(t,2.7,1.7)))+"%";
      // 결과: 휴대폰 화면이 톡 튀어나온다
      const p=spring(prog(t,4.7,.9)); $("#ph").style.transform=`translateY(${(1-out(prog(t,4.7,.5)))*260}px) scale(${lerp(.7,1,p)}) rotate(${lerp(-7,0,out(prog(t,4.7,.7)))}deg)`; $("#ph").style.opacity=clamp(prog(t,4.7,.15));
      const d=out5(prog(t,5.3,.4)); $("#dn").style.opacity=d; $("#dn").style.transform=`translateY(${(1-d)*30}px)`;
    };
  }, "m02")
}
