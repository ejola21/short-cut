// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"dotbg\" id=\"dots\"></div>\n<div class=\"lab\">UPLOAD · 72</div>\n<div id=\"zone\"><svg viewBox=\"0 0 860 600\"><rect id=\"zr\" x=\"3\" y=\"3\" width=\"854\" height=\"594\" rx=\"58\" fill=\"rgba(255,255,255,.5)\" stroke=\"#12B76A\" stroke-width=\"7\" stroke-dasharray=\"30 22\" stroke-linecap=\"round\"/><rect id=\"zs\" x=\"3\" y=\"3\" width=\"854\" height=\"594\" rx=\"58\" fill=\"none\" stroke=\"#12B76A\" stroke-width=\"7\"/></svg>\n <div class=\"a upi\" id=\"upi\"><svg viewBox=\"0 0 80 80\"><path d=\"M40 68V16M18 36L40 14L62 36\" fill=\"none\" stroke=\"#CFF5E1\" stroke-width=\"11\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div>\n <div class=\"a hint c\" id=\"hint\"><span data-slot=\"hd\" data-fit=\"740\">여기에 놓아 주세요</span></div></div>\n<div id=\"chs\" style=\"left:0;top:0\"></div>\n<div id=\"fc\"><div class=\"a ico\"><svg viewBox=\"0 0 160 208\"><path d=\"M16 0H112L160 48V192a16 16 0 0 1-16 16H16a16 16 0 0 1-16-16V16A16 16 0 0 1 16 0z\" fill=\"#12B76A\"/><path d=\"M112 0L160 48H126a14 14 0 0 1-14-14z\" fill=\"#0A8F51\"/><rect x=\"26\" y=\"70\" width=\"86\" height=\"12\" rx=\"6\" fill=\"#fff\" opacity=\".55\"/><rect x=\"26\" y=\"96\" width=\"60\" height=\"12\" rx=\"6\" fill=\"#fff\" opacity=\".55\"/></svg><div class=\"a ext\"><span data-slot=\"ext\" data-fit=\"136\">영상</span></div></div>\n <div class=\"a fn\"><span data-slot=\"fn\" data-fit=\"470\">주말 나들이.mp4</span></div><div class=\"a sz\"><span data-slot=\"sz\" data-fit=\"470\">128MB · 방금 고름</span></div><div class=\"a bdg\" id=\"bdg\"></div></div>\n<div class=\"pc c\" id=\"pc\"><span id=\"pn\">0</span><small>%</small></div>\n<div class=\"dn c\" id=\"dn\"><span data-slot=\"dn\" data-fit=\"900\">올리기 <em>끝</em></span></div>\n<div class=\"bar\" id=\"bar\"><b id=\"pb\"><i id=\"stp\"></i></b></div>\n<div class=\"stt c\" id=\"s1\"><span data-slot=\"ing\" data-fit=\"700\">올리는 중</span><span id=\"dd\"></span></div>\n<div class=\"stt c\" id=\"s2\"><span data-slot=\"sub\" data-fit=\"900\">이제 보여 줄 수 있어요</span></div>\n<div id=\"cfs\" style=\"left:0;top:0\"></div>\n</div>",
  "defaults": {
    "hd": "여기에 놓아 주세요",
    "ext": "영상",
    "fn": "주말 나들이.mp4",
    "sz": "128MB · 방금 고름",
    "ing": "올리는 중",
    "dn": "올리기 {끝}",
    "sub": "이제 보여 줄 수 있어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const CHV=[0,1,2].map(i=>{const d=document.createElement("div"); d.className="a chv"; d.style.top=(448-i*34)+"px"; d.innerHTML='<svg viewBox="0 0 90 44"><path d="M8 38L45 8L82 38" fill="none" stroke="#12B76A" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>'; $("#chs").appendChild(d); return d;});
    const COL=["#12B76A","#FFD84A","#fff","#0C3B2E"], CF=[...Array(16)].map((_,i)=>{const b=document.createElement("div"); b.className="a cf"; b.style.background=COL[i%4]; $("#cfs").appendChild(b); return {b,a:(i/16*360+8)*Math.PI/180,d:i%2?1:.7};});
    const T0=1.7, TD=2.4, TE=T0+TD;
    const pr=t=>{const u=prog(t,T0,TD); return u<.45?lerp(0,.58,inout(u/.45)):u<.6?lerp(.58,.63,(u-.45)/.15):lerp(.63,1,inout((u-.6)/.4));};
    M.render=t=>{

      $("#dots").style.backgroundPosition=`0px ${-t*26}px`;
      // 빈 칸(점선이 흐른다) → 파일 카드가 툭 떨어진다
      const z=back(prog(t,.1,.55)), land=Math.sin(clamp((t-1.22)/.35)*Math.PI), fin=prog(t,TE,.3);
      $("#zone").style.transform=`scale(${lerp(.9,1,z)*(1+.025*land)})`; $("#zone").style.opacity=clamp(prog(t,.1,.2));
      $("#zr").style.strokeDashoffset=-t*70; $("#zr").style.strokeOpacity=1-fin; $("#zs").style.opacity=fin;
      const hg=prog(t,1.0,.25); $("#upi").style.opacity=1-hg; $("#upi").style.transform=`translateY(${Math.sin(t*5)*12}px) scale(${back(prog(t,.3,.45))})`; $("#hint").style.opacity=out(prog(t,.4,.35))*(1-hg);
      const d=out(prog(t,.8,.5)), sp=spring(prog(t,.8,.95));
      $("#fc").style.opacity=clamp(prog(t,.8,.1)); $("#fc").style.transform=`translateY(${(1-d)*-760+Math.sin(t*1.7)*5}px) rotate(${lerp(-14,0,sp)}deg) scale(${lerp(1.12,1,sp)})`;
      // 퍼센트 숫자와 막대가 찬다
      const p=pr(t), a=out5(prog(t,1.5,.4)), sw=prog(t,TE+.05,.3), doing=t>T0&&t<TE;
      $("#pn").textContent=Math.round(p*100);
      $("#pc").style.opacity=a*(1-sw); $("#pc").style.transform=`translateY(${(1-a)*40}px) scale(${1+.3*sw})`;
      const dn=spring(prog(t,TE+.2,.8)); $("#dn").style.opacity=clamp(prog(t,TE+.2,.1)); $("#dn").style.transform=`scale(${lerp(.5,1,dn)*(1+.012*Math.sin(t*3))})`;
      const b=out5(prog(t,1.55,.4)); $("#bar").style.opacity=b; $("#bar").style.transform=`scaleX(${lerp(.7,1,b)})`;
      $("#pb").style.width=Math.max(p>0?60:0,860*p)+"px"; $("#stp").style.transform=`translateX(${(t*90)%104}px)`;
      CHV.forEach((c,i)=>{const w=.5+.5*Math.sin(t*9-i*1.2); c.style.opacity=doing?(.2+.8*w)*clamp(prog(t,T0,.2))*(1-prog(t,TE-.2,.2)):0;});
      const s1=out(prog(t,1.6,.3))*(1-prog(t,TE,.2)); $("#s1").style.opacity=s1; $("#dd").textContent=".".repeat(1+Math.floor(t*3)%3);
      const s2=out5(prog(t,TE+.55,.4)); $("#s2").style.opacity=s2; $("#s2").style.transform=`translateY(${(1-s2)*24}px)`;
      // 끝: 체크가 붙고 색 점이 터진다
      const bd=spring(prog(t,TE+.1,.8)); $("#bdg").style.transform=`scale(${lerp(0,1,bd)*(1+.05*Math.sin(t*4))}) rotate(${lerp(-40,0,out(prog(t,TE+.1,.4)))}deg)`; $("#bdg").style.opacity=clamp(prog(t,TE+.1,.06));
      CF.forEach((o,i)=>{const k=out5(prog(t,TE+.2,.85)), r=(160+k*400)*o.d; o.b.style.left=(540+Math.cos(o.a)*r*1.2)+"px"; o.b.style.top=(1134+Math.sin(o.a)*r*.62+k*k*60)+"px"; o.b.style.transform=`scale(${(1-k)*1.6})`; o.b.style.opacity=k>0&&k<1?1:0;});
    };
  }, "m72")
}
