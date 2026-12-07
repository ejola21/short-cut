// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"tws\" style=\"inset:0\"></div>\n<div class=\"lab\">COUPON · 71</div>\n<div class=\"hd c\" id=\"hd\"><span data-slot=\"hd\" data-fit=\"940\"><em>오늘만</em> 드려요</span></div>\n<div id=\"cp\">\n <div class=\"a face\" id=\"f\"><div class=\"a t1\"><span data-slot=\"t1\" data-fit=\"540\">처음 오신 분께</span></div><div class=\"a big\" id=\"big\"><span data-slot=\"big\" data-fit=\"540\">30%</span></div><div class=\"a t2\"><span data-slot=\"t2\" data-fit=\"540\">할인 쿠폰</span></div>\n  <div class=\"a perf\"></div><div class=\"a seal\" id=\"seal\"><svg viewBox=\"0 0 100 100\"><polygon points=\"50,6 61,36 93,38 68,58 77,90 50,72 23,90 32,58 7,38 39,36\" fill=\"#FFE14D\" stroke=\"#FFE14D\" stroke-width=\"6\" stroke-linejoin=\"round\"/></svg></div><div class=\"a cpn\">COUPON</div><div class=\"a bars\"></div>\n  <div class=\"a nt\" style=\"left:640px;top:0\"></div><div class=\"a nt\" style=\"left:640px;top:580px\"></div></div>\n <div class=\"a face\" id=\"bk\"><div class=\"a ct c\"><span data-slot=\"ct\" data-fit=\"700\">쿠폰 코드</span></div><div class=\"a box\"><span class=\"code\" id=\"code\" data-slot=\"code\" data-fit=\"680\">WELCOME30</span></div><div class=\"a exp c\" id=\"exp\"><span data-slot=\"exp\" data-fit=\"740\">이번 주 일요일까지</span></div>\n  <div class=\"a shine\" id=\"shine\"></div><div class=\"a nt\" style=\"left:260px;top:0\"></div><div class=\"a nt\" style=\"left:260px;top:580px\"></div></div>\n</div>\n<div class=\"rip\" id=\"rip\"></div>\n<div class=\"btn\" id=\"b1\"><span data-slot=\"btn\" data-fit=\"500\">쿠폰 받기</span></div><div class=\"btn\" id=\"b2\"><i></i><span data-slot=\"done\" data-fit=\"420\">받았어요</span></div>\n<div id=\"sks\" style=\"left:0;top:0\"></div><div class=\"fin\" id=\"fin\"></div>\n</div>",
  "defaults": {
    "hd": "{오늘만} 드려요",
    "t1": "처음 오신 분께",
    "big": "30%",
    "t2": "할인 쿠폰",
    "btn": "쿠폰 받기",
    "done": "받았어요",
    "ct": "쿠폰 코드",
    "code": "WELCOME30",
    "exp": "이번 주 일요일까지"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const TW=[[110,600],[985,560],[150,1400],[960,1420],[230,1590],[860,1580],[930,270]].map((p,i)=>{const b=document.createElement("div"); b.className="a tw"; b.style.left=p[0]+"px"; b.style.top=p[1]+"px"; $("#tws").appendChild(b); return b;});
    const CH=(()=>{const el=$("#code"); M.split(el); return [...el.children].filter(child=>child.nodeName==="SPAN");})();
    const SK=[...Array(14)].map((_,i)=>{const b=document.createElement("div"); b.className="a sk"; b.style.background=i%3?"#FFE14D":"#fff"; $("#sks").appendChild(b); return {b,a:(i/14*360+12)*Math.PI/180,d:i%2?1:.72};});
    M.render=t=>{

      TW.forEach((b,i)=>{b.style.transform=`rotate(${t*30+i*40}deg) scale(${.55+.45*Math.abs(Math.sin(t*1.8+i*1.3))})`; b.style.opacity=.35+.5*Math.abs(Math.sin(t*1.8+i*1.3));});
      const h=out5(prog(t,.1,.5)); $("#hd").style.opacity=h; $("#hd").style.transform=`translateY(${(1-h)*-40}px)`;
      // 쿠폰이 줄에 매달린 듯 흔들리며 내려온다
      const d=out5(prog(t,.3,.75)), sw=t>.3?9*Math.exp(-3.4*(t-.3))*Math.cos(7.5*(t-.3)):0, fp=prog(t,2.7,.75), fl=inout(fp), ang=180*fl, hop=Math.sin(fp*Math.PI);
      const idle=clamp(prog(t,3.5,.6));
      $("#cp").style.transformOrigin="50% -260px"; $("#cp").style.transform=`translateY(${(1-d)*-1350-hop*46+Math.sin(t*1.9)*7*idle}px) rotate(${sw+Math.sin(t*1.3)*.9*idle}deg) scale(${1+.07*hop})`;
      $("#f").style.transform=`perspective(1900px) rotateY(${ang}deg)`; $("#f").style.opacity=ang<90?1:0;
      $("#bk").style.transform=`perspective(1900px) rotateY(${ang-180}deg)`; $("#bk").style.opacity=ang>=90?1:0;
      $("#big").style.transformOrigin="20% 60%"; $("#big").style.transform=`scale(${1+.09*Math.sin(clamp((t-1.15)/.4)*Math.PI)})`;
      $("#seal").style.transform=`rotate(${t*40}deg)`;
      // 받기 단추 → 손가락이 와서 누른다
      const b=back(prog(t,1.35,.45)), press=clamp(1-Math.abs(t-2.45)/.1), sw2=spring(prog(t,2.5,.7)), on=t>=2.5;
      $("#b1").style.transform=`scale(${b*(1-.1*press)})`; $("#b1").style.opacity=on?0:clamp(prog(t,1.35,.1));
      $("#b2").style.transform=`scale(${lerp(.86,1,sw2)})`; $("#b2").style.opacity=on?1:0;
      const mv=inout(prog(t,1.85,.5)), gone=prog(t,2.6,.25); $("#fin").style.left=lerp(860,560,mv)+"px"; $("#fin").style.top=lerp(1660,1407,mv)+"px"; $("#fin").style.opacity=clamp(prog(t,1.85,.15))*(1-gone)*.95; $("#fin").style.transform=`scale(${1-.22*press})`;
      const rp=out(prog(t,2.47,.55)); $("#rip").style.transform=`scale(${1+rp*.22},${1+rp*.8})`; $("#rip").style.opacity=rp>0&&rp<1?(1-rp)*.9:0;
      // 뒤집히면 코드가 한 자씩 찍힌다
      CH.forEach((c,i)=>{const q=back(prog(t,3.4+i*.075,.28)); c.style.opacity=clamp(prog(t,3.4+i*.075,.06)); c.style.transform=`translateY(${(1-q)*34}px) scale(${lerp(.4,1,q)})`;});
      const e=out5(prog(t,4.25,.4)); $("#exp").style.opacity=e; $("#exp").style.transform=`translateY(${(1-e)*20}px)`;
      const s1=prog(t,3.25,.6), s2=prog(t,5.05,.7), sp=s1>0&&s1<1?s1:s2; $("#shine").style.transform=`translateX(${lerp(-320,1060,sp)}px) skewX(-18deg)`; $("#shine").style.opacity=sp>0&&sp<1?1:0;
      SK.forEach((o,i)=>{const k=out5(prog(t,3.0,.8)), r=(230+k*430)*o.d; o.b.style.left=(540+Math.cos(o.a)*r*1.15)+"px"; o.b.style.top=(940+Math.sin(o.a)*r*.8)+"px"; o.b.style.transform=`rotate(${k*120+i*20}deg) scale(${(1-k)*1.7})`; o.b.style.opacity=k>0&&k<1?1:0;});
    };
  }, "m71")
}
