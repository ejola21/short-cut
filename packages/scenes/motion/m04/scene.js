// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k\" id=\"k\">HOW IT WORKS</div><div class=\"h\" id=\"h\" data-slot=\"h\" data-fit=\"960\">딱 세 단계</div>\n<svg><path class=\"wire\" id=\"w1\" d=\"M540 730 L540 750\"/><path class=\"wire\" id=\"w2\" d=\"M540 990 L540 1010\"/><path class=\"flow\" id=\"f1\" d=\"M540 730 L540 750\"/><path class=\"flow\" id=\"f2\" d=\"M540 990 L540 1010\"/></svg>\n<div class=\"node\" id=\"n1\" style=\"top:510px\"><div class=\"a no\">1</div><div class=\"a t\" data-slot=\"n1\" data-fit=\"420\">찍고</div><div class=\"a s\" data-slot=\"s1\">말하는 영상 하나</div></div>\n<div class=\"node mid\" id=\"n2\" style=\"top:770px\"><div class=\"a no\">2</div><div class=\"a t\" data-slot=\"n2\" data-fit=\"420\">맡기고</div><div class=\"a s\" data-slot=\"s2\">편집은 알아서 척척</div></div>\n<div class=\"node\" id=\"n3\" style=\"top:1030px\"><div class=\"a no\">3</div><div class=\"a t\" data-slot=\"n3\" data-fit=\"420\">올리고</div><div class=\"a s\" data-slot=\"s3\">인스타에 그대로</div></div>\n<div class=\"chipx\" id=\"c1\" data-slot=\"c1\" data-fit=\"110\">컷편집</div><div class=\"chipx\" id=\"c2\" data-slot=\"c2\" data-fit=\"110\">자막</div><div class=\"chipx\" id=\"c3\" data-slot=\"c3\" data-fit=\"110\">효과</div>\n<div class=\"dot\" id=\"d1\"></div><div class=\"dot\" id=\"d2\"></div>\n<div class=\"end\" id=\"end\" data-slot=\"last\" data-fit=\"980\">찍고, <em>맡기고</em>, 올리고.</div>\n</div>",
  "defaults": {
    "h": "딱 세 단계",
    "n1": "찍고",
    "s1": "말하는 영상 하나",
    "n2": "맡기고",
    "s2": "편집은 알아서 척척",
    "n3": "올리고",
    "s3": "인스타에 그대로",
    "c1": "컷편집",
    "c2": "자막",
    "c3": "효과",
    "last": "찍고, {맡기고}, 올리고."
  },
  "overrides": {
    "n1": "듣고",
    "s1": "영어 한 문장을 들어요",
    "n2": "따라 하고",
    "s2": "소리 내어 따라 해요",
    "n3": "써 보고",
    "s3": "일상 대화에서 써 봐요",
    "c1": "듣기",
    "c2": "따라 하기",
    "c3": "말하기"
  },
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const nodes=["#n1","#n2","#n3"].map(s=>$(s)), chips=[["#c1",120,790,-9],["#c2",40,900,6],["#c3",810,850,8]];
    [$("#f1"),$("#f2")].forEach(p=>{p.style.strokeDasharray=100;});
    M.render=t=>{
      [["#k",.1],["#h",.2]].forEach(([s,t0])=>{const a=out5(prog(t,t0,.45)); $(s).style.opacity=a; $(s).style.transform=`translateY(${(1-a)*30}px)`;});
      // 상자 셋이 위에서부터 톡톡 떨어져 앉는다
      nodes.forEach((n,i)=>{const t0=.6+i*.75, k=spring(prog(t,t0,.8)); n.style.transform=`translateY(${(1-out(prog(t,t0,.35)))*-55}px) scale(${lerp(.8,1,k)})`; n.style.opacity=clamp(prog(t,t0,.12));});
      // 상자 사이 선이 그어지고, 주황 흐름이 타고 내려간다
      [["#w1","#f1","#d1",1.05,730],["#w2","#f2","#d2",1.8,990]].forEach(([w,f,d,t0,y0])=>{
        $(w).style.opacity=clamp(prog(t,t0,.2)); const k=inout(prog(t,t0+.15,.45)); $(f).style.strokeDashoffset=100*(1-k); $(f).style.opacity=k>0&&k<1?1:(k>=1?1:0);
        const loop=((t-t0-.6)%1.1)/1.1, on=t>t0+.6; $(d).style.left="540px"; $(d).style.top=(y0+20*inout(clamp(loop*1.6)))+"px"; $(d).style.opacity=on?clamp(1-Math.abs(loop-.3)*2.2):0;});
      // 가운데 상자에서 일 세 가지가 튀어나와 둘레에 붙는다
      chips.forEach(([s,x,y,r],i)=>{const k=back(prog(t,2.9+i*.22,.45)), e=$(s); e.style.left=x+"px"; e.style.top=y+(1-k)*30+"px"; e.style.transform=`rotate(${r*k+2*Math.sin(t*2+i)}deg) scale(${k})`; e.style.opacity=clamp(prog(t,2.9+i*.22,.1));});
      $("#n2").style.filter=`brightness(${1+.18*Math.sin(clamp((t-2.8)/.5)*Math.PI)})`;
      const a=out5(prog(t,4.4,.5)); $("#end").style.opacity=a; $("#end").style.transform=`translateY(${(1-a)*40}px)`;
    };
  }, "m04")
}
