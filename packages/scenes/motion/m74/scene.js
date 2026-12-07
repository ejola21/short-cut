// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"lab\">ALARM · 74</div>\n<div class=\"hd c\" id=\"hd\"><span data-slot=\"hd\" data-fit=\"960\"><em>일어날</em> 시간이에요</span></div>\n<svg class=\"vib\" id=\"vl\" style=\"left:30px\" viewBox=\"0 0 150 400\"><path d=\"M120 60Q70 200 120 340\" fill=\"none\" stroke=\"#1B1440\" stroke-width=\"14\" stroke-linecap=\"round\"/><path d=\"M66 20Q-6 200 66 380\" fill=\"none\" stroke=\"#FF5A1F\" stroke-width=\"14\" stroke-linecap=\"round\"/></svg>\n<svg class=\"vib\" id=\"vr\" style=\"left:900px\" viewBox=\"0 0 150 400\"><path d=\"M30 60Q80 200 30 340\" fill=\"none\" stroke=\"#1B1440\" stroke-width=\"14\" stroke-linecap=\"round\"/><path d=\"M84 20Q156 200 84 380\" fill=\"none\" stroke=\"#FF5A1F\" stroke-width=\"14\" stroke-linecap=\"round\"/></svg>\n<div class=\"ph\" id=\"ph\"><div class=\"a night\"></div><div class=\"a dawn\" id=\"dawn\"></div><div class=\"a\" id=\"stars\" style=\"inset:0\"></div><div class=\"a sun\" id=\"sun\"></div><div class=\"a notch\"></div>\n <svg class=\"a bell\" id=\"bell\" viewBox=\"0 0 140 140\"><g id=\"arcs\" fill=\"none\" stroke=\"#FFD08A\" stroke-width=\"9\" stroke-linecap=\"round\"><path d=\"M20 34Q4 62 16 92\"/><path d=\"M120 34Q136 62 124 92\"/><path d=\"M-4 22Q-26 62 -8 104\"/><path d=\"M144 22Q166 62 148 104\"/></g>\n  <g id=\"bg2\"><path d=\"M70 14c-24 0-40 18-40 42v24l-13 22h106l-13-22V56c0-24-16-42-40-42z\" fill=\"#fff\"/><circle cx=\"70\" cy=\"116\" r=\"13\" fill=\"#fff\"/><circle cx=\"70\" cy=\"12\" r=\"8\" fill=\"#fff\"/></g></svg>\n <div class=\"a ampm c\" id=\"ampm\"><span data-slot=\"ampm\" data-fit=\"560\">오전</span></div>\n <div class=\"a clk c\" id=\"clk\"><span data-slot=\"clk\" data-fit=\"610\">6:30</span></div>\n <div class=\"a nmw c\" id=\"nmw\"><span class=\"nm\"><span data-slot=\"nm\" data-fit=\"500\">아침 산책 가기</span></span></div>\n <div class=\"a trk\" id=\"trk\"><div class=\"a fill\" id=\"fill\"></div><div class=\"a tx\" id=\"tx\"><span data-slot=\"sl\" data-fit=\"370\">밀어서 끄기</span></div></div>\n <div class=\"a knob\" id=\"knob\"><svg viewBox=\"0 0 64 64\"><path d=\"M14 14L32 32L14 50M34 14L52 32L34 50\" fill=\"none\" stroke=\"#FF5A1F\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div>\n <div class=\"a offp c\" id=\"offp\"><b><i></i><span data-slot=\"off\" data-fit=\"400\">알람 껐어요</span></b></div>\n <div class=\"a dim\" id=\"dim\"></div><div class=\"a fin\" id=\"fin\"></div></div>\n</div>",
  "defaults": {
    "hd": "{일어날} 시간이에요",
    "ampm": "오전",
    "clk": "6:30",
    "nm": "아침 산책 가기",
    "sl": "밀어서 끄기",
    "off": "알람 껐어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const rnd=M.rand(74), ST=[...Array(18)].map(()=>{const b=document.createElement("div"); b.className="a star"; b.style.left=(30+rnd()*616)+"px"; b.style.top=(90+rnd()*820)+"px"; $("#stars").appendChild(b); return {b,ph:rnd()*6.28,s:.6+rnd()*1.2};});
    const R0=.7;                                             // 알람이 울리기 시작하는 때
    M.render=t=>{

      const h=out5(prog(t,.1,.5)); $("#hd").style.opacity=h; $("#hd").style.transform=`translateY(${(1-h)*-36}px)`;
      // 밀어서 끄기: 손가락이 손잡이를 잡고 옆으로 민다
      const sl=inout(prog(t,3.35,.75)), sx=424*sl, off=prog(t,4.12,.25);
      // 울림: 0.75초마다 부르르 (밀수록 잦아든다)
      const phs=((t-R0)%.75+.75)%.75, e=(t>R0&&phs<.52)?Math.sin(phs/.52*Math.PI):0, amp=(1-sl)*e;
      const p=spring(prog(t,.15,.9));
      $("#ph").style.opacity=clamp(prog(t,.15,.15)); $("#ph").style.transform=`translate(${Math.sin(t*78)*15*amp}px,${(1-out(prog(t,.15,.5)))*320}px) rotate(${Math.sin(t*63+1)*2.6*amp}deg) scale(${lerp(.88,1,p)})`;
      [["#vl",-1],["#vr",1]].forEach(([s,dir])=>{$(s).style.opacity=clamp(amp*1.4); $(s).style.transform=`translateX(${dir*(8+amp*22+Math.sin(t*40)*6)}px) scale(${.9+amp*.15})`;});
      $("#dim").style.opacity=.82*(1-clamp(prog(t,R0-.05,.12)));
      // 화면: 밤 → 끄고 나면 해가 뜬다
      const dw=inout(prog(t,4.15,1.3)); $("#dawn").style.opacity=dw; $("#sun").style.top=lerp(1210,930,dw)+Math.sin(t*1.5)*6+"px"; $("#sun").style.transform=`scale(${1+.03*Math.sin(t*2.2)})`;
      ST.forEach(o=>{o.b.style.opacity=(.3+.6*(.5+.5*Math.sin(t*3+o.ph)))*(1-dw); o.b.style.transform=`scale(${o.s})`;});
      $("#bg2").setAttribute("transform",`rotate(${Math.sin(t*30)*22*amp} 70 14)`); $("#arcs").style.opacity=clamp(amp*1.5); $("#bell").style.transform=`scale(${back(prog(t,R0,.35))*(1+.1*amp)})`; $("#bell").style.opacity=lerp(1,.55,dw);
      const a=out5(prog(t,R0,.4)); $("#ampm").style.opacity=.9*a;
      $("#clk").style.opacity=a; $("#clk").style.transform=`scale(${lerp(.86,1,a)*(1+.04*amp)})`;
      const n=back(prog(t,R0+.2,.45)); $("#nmw").style.opacity=clamp(prog(t,R0+.2,.12)); $("#nmw").style.transform=`scale(${lerp(.7,1,n)})`;
      const tr=out5(prog(t,R0+.35,.45)); $("#trk").style.opacity=tr*(1-off); $("#trk").style.transform=`translateY(${(1-tr)*60}px) scaleX(${1-.25*off})`;
      $("#fill").style.width=(136+sx)+"px"; $("#fill").style.opacity=sl>0?1:0; $("#tx").style.opacity=clamp(1-sl*1.8)*(.78+.22*Math.sin(t*4.5));
      const grab=clamp(1-Math.abs(t-3.3)/.12);
      $("#knob").style.opacity=tr*(1-off); $("#knob").style.transform=`translate(${sx+(sl===0?Math.max(0,Math.sin(t*4.5))*10*clamp(prog(t,1.6,.3)):0)}px,${(1-tr)*60}px) scale(${1-.08*grab+.3*off})`;
      const mv=inout(prog(t,2.75,.5)), gone=prog(t,4.15,.25); $("#fin").style.left=lerp(520,126+sx,mv)+"px"; $("#fin").style.top=lerp(1290,1078,mv)+"px"; $("#fin").style.opacity=clamp(prog(t,2.75,.15))*(1-gone)*.95; $("#fin").style.transform=`scale(${t<3.25?1.15:.9})`;
      const o=spring(prog(t,4.28,.8)); $("#offp").style.opacity=clamp(prog(t,4.28,.08)); $("#offp").style.transform=`translateY(${Math.sin(t*2)*4}px) scale(${lerp(.4,1,o)})`;
    };
  }, "m74")
}
