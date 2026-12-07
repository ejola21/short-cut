// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<svg id=\"sv\" viewBox=\"0 0 1080 1920\"><g id=\"rings\" fill=\"none\"></g><g id=\"dots\"></g></svg>\n<div class=\"k\" id=\"k\">RIPPLE · 39</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"940\">이번 주에 나와요</div>\n<div class=\"disc\" id=\"disc\"><div class=\"a word\" id=\"word\" data-slot=\"word\" data-fit=\"430\">신상</div></div>\n<div class=\"lw\" id=\"lw\"><span class=\"pill\" data-slot=\"last\" data-fit=\"800\"><em>금요일</em> 오전 10시 공개</span></div>\n</div>",
  "defaults": {
    "top": "이번 주에 나와요",
    "word": "신상",
    "last": "{금요일} 오전 10시 공개"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const BEAT=.6, LIFE=3.5, CX=540, CY=850, rnd=M.rand(39), R=[];
    // 물결: 박자마다 하나씩 태어나 일정한 빠르기로 퍼진다(화면이 시작될 때 이미 퍼져 있도록 앞선 것도 만든다)
    $("#rings").innerHTML="<circle/>".repeat(17); $("#dots").innerHTML="<circle/>".repeat(17); const RC=$$("#rings circle"), DC=$$("#dots circle");
    for(let n=-6;n<=10;n++){const c=RC[n+6], d=DC[n+6], hot=((n%3)+3)%3===0; c.setAttribute("cx",CX); c.setAttribute("cy",CY);
      c.setAttribute("stroke",hot?"#FF7A45":"#0E9F6E"); d.setAttribute("fill",hot?"#FF7A45":"#0B3D2E"); R.push({c,d,t0:n*BEAT,a:rnd()*6.2832,sp:(rnd()-.5)*.9});}
    M.render=t=>{
      const show=clamp(prog(t,.05,.5));
      R.forEach(o=>{const age=t-o.t0, k=age/LIFE, on=age>0&&k<1, r=250+age*265, al=on?Math.pow(1-k,1.15)*show*(o.t0<0?clamp(prog(t,0,.6)):1):0;
        o.c.setAttribute("r",on?r:0); o.c.setAttribute("stroke-width",on?lerp(30,5,k):0); o.c.setAttribute("stroke-opacity",al*.85);
        const a=o.a+o.sp*age; o.d.setAttribute("cx",CX+Math.cos(a)*r); o.d.setAttribute("cy",CY+Math.sin(a)*r); o.d.setAttribute("r",on?lerp(15,6,k):0); o.d.setAttribute("opacity",al);});
      // 박자: 가운데 원과 단어가 톡 커졌다 돌아온다
      const age=t%BEAT, on=t>=BEAT-.01?1:0, f=on*Math.sin(Math.min(age/.07,1)*Math.PI/2)*Math.exp(-7*Math.max(0,age-.07));
      const d=spring(prog(t,.1,.8)); $("#disc").style.transform=`scale(${lerp(0,1,d)*(1+.05*f)})`;
      $("#word").style.transform=`scale(${1+.2*f})`;
      const a=out5(prog(t,.3,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*-30}px)`; $("#k").style.opacity=a*.9;
      const p=back(prog(t,4.2,.5)); $("#lw").style.transform=`scale(${lerp(.4,1,p)*(1+.03*f*clamp(prog(t,4.8,.1)))})`; $("#lw").style.opacity=clamp(prog(t,4.2,.12));
    };
  }, "m39")
}
