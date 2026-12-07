// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\">\n<div id=\"Y\"><div class=\"a fs\" id=\"yf\"></div><div class=\"a k\" style=\"color:#111;opacity:.6\">STRIPES · 38</div>\n <div class=\"a pre\" id=\"pre\" data-slot=\"pre\" data-fit=\"900\">잠깐만요</div><div class=\"a pu\" id=\"pu\"></div></div>\n<div class=\"ly\" id=\"s0\" style=\"background:#111\"></div><div class=\"ly\" id=\"s1\" style=\"background:#fff\"></div><div class=\"ly\" id=\"s2\" style=\"background:#FFD60A\"></div><div class=\"ly\" id=\"s3\" style=\"background:#111\"></div>\n<div id=\"B\"><div class=\"a fs\" id=\"bf\"></div><div class=\"a k\" style=\"color:#fff;opacity:.7\">STRIPES · 38</div>\n <div class=\"a ly\" id=\"c1\" style=\"background:#FFD60A\"></div><div class=\"a ly\" id=\"c2\" style=\"background:#fff\"></div><div class=\"a ly\" id=\"c3\" style=\"background:#FFD60A\"></div><div class=\"a ly\" id=\"c4\" style=\"background:#fff\"></div>\n <div class=\"a big\" id=\"bw\" style=\"color:#fff\" data-slot=\"big\" data-fit=\"920\">주목</div>\n <div class=\"a ly\" id=\"yc\"><div class=\"a big\" id=\"by\" style=\"color:#FFD60A\" data-slot=\"big\" data-fit=\"920\">주목</div></div>\n <div class=\"a tape\" id=\"tp\"><i id=\"ti\"></i></div>\n <div class=\"a sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\">이것만 <em>알고</em> 가세요</div>\n <div class=\"a ly\" id=\"e1\" style=\"background:#FFD60A\"></div><div class=\"a ly\" id=\"e2\" style=\"background:#111\"></div>\n</div>\n</div>",
  "defaults": {
    "pre": "잠깐만요",
    "big": "주목",
    "sub": "이것만 {알고} 가세요"
  },
  "overrides": {},
  "seconds": 5.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    // 사선: 왼쪽 아래 → 오른쪽 위로 쓸고 간다. n = 쓸고 가는 방향, g = 줄무늬가 누운 방향
    const NX=.8192, NY=-.5736, GX=.5736, GY=.8192, PX=120/NX;
    const pt=(d,s)=>`${(540+NX*d+GX*s).toFixed(1)}px ${(960+NY*d+GY*s).toFixed(1)}px`;
    const band=(d0,d1)=>`polygon(${pt(d1,2600)},${pt(d1,-2600)},${pt(d0,-2600)},${pt(d0,2600)})`, half=d=>band(d-4200,d);
    const S=[0,1,2,3].map(i=>$("#s"+i));
    M.render=t=>{
      // 노란 화면: 한마디가 톡 뜨고 밑줄이 그어진다
      $("#yf").style.transform=`translateX(${-(t*45%PX)}px)`; $("#bf").style.transform=`translateX(${-(t*30%PX)}px)`;
      const p=back(prog(t,.12,.45)); $("#pre").style.transform=`scale(${lerp(.5,1,p)*(1+.02*Math.sin(t*5))}) rotate(${lerp(-5,0,out(prog(t,.12,.45)))}deg)`; $("#pre").style.opacity=clamp(prog(t,.12,.1));
      const u=420*out5(prog(t,.45,.45)); $("#pu").style.width=u+"px"; $("#pu").style.left=(540-u/2)+"px";
      // 굵은 줄무늬가 차례로 쓸고 지나가고(검정·흰색·노랑·검정) 마지막에 파란 바탕이 따라온다
      S.forEach((el,i)=>{el.style.clipPath=half(lerp(-1090,1090,inout(prog(t,1.0+i*.11,.85))));});
      $("#B").style.clipPath=half(lerp(-1090,1090,inout(prog(t,1.44,.85))));
      // 큰 단어: 파란 바탕과 함께 드러나며 확 줄어들어 자리 잡는다
      const z=out5(prog(t,1.6,.7)), idle=1+.012*Math.sin(t*2.6), hit=1+.07*Math.sin(Math.PI*prog(t,3.45,.4)), tr=`scale(${lerp(1.35,1,z)*idle*hit}) rotate(${lerp(-4,0,z)}deg)`;
      $("#bw").style.transform=tr; $("#by").style.transform=tr;
      // 가는 줄무늬가 한 번 더 지나가면 단어가 노랗게 바뀐다
      const e=lerp(-1250,1250,inout(prog(t,3.1,.8))); $("#e1").style.clipPath=band(e-100,e); $("#e2").style.clipPath=band(e-200,e-100); $("#yc").style.clipPath=half(e-200);
      // 모서리에 남는 줄무늬
      const co=lerp(330,0,out5(prog(t,2.3,.7)))+7*Math.sin(t*1.7);
      $("#c1").style.clipPath=band(800+co,880+co); $("#c2").style.clipPath=band(925+co,1090+co); $("#c3").style.clipPath=band(-880-co,-800-co); $("#c4").style.clipPath=band(-1090-co,-925-co);
      // 띠와 아래 한 줄
      const w=440*out5(prog(t,3.75,.5)); $("#tp").style.width=w+"px"; $("#tp").style.left=(540-w/2)+"px"; $("#ti").style.transform=`translateX(${-(t*60%(60/NX))}px)`;
      const s=out5(prog(t,2.5,.5)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*40}px)`;
    };
  }, "m38")
}
