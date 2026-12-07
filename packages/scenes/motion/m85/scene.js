// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"tag\" id=\"tag\">OPENING · 85</div>\n<svg id=\"rings\" viewBox=\"0 0 1080 1920\"><circle id=\"r1\" cx=\"540\" cy=\"810\" r=\"352\" fill=\"none\" stroke=\"#F6EBD9\" stroke-width=\"5\" stroke-dasharray=\"3 30\" stroke-linecap=\"round\"/><circle id=\"r2\" cx=\"540\" cy=\"810\" r=\"300\" fill=\"none\" stroke=\"#FF7A59\" stroke-width=\"10\"/></svg>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"900\">어서 오세요</div>\n<div id=\"mk\"><div class=\"a\" id=\"hl\"></div><div class=\"a\" id=\"hr\"></div><div class=\"a\" id=\"ci\"><i></i></div></div>\n<div class=\"sp\" style=\"left:236px;top:560px\"></div><div class=\"sp\" style=\"left:842px;top:640px\"></div><div class=\"sp\" style=\"left:270px;top:1050px\"></div><div class=\"sp\" style=\"left:806px;top:1100px\"></div>\n<div class=\"name\" id=\"name\" data-slot=\"name\" data-fit=\"940\">우리 가게</div>\n<div class=\"ul\" id=\"ul\"></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\"><em>오늘도</em> 문 열었어요</div>\n</div>",
  "defaults": {
    "top": "어서 오세요",
    "name": "우리 가게",
    "sub": "{오늘도} 문 열었어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 이름을 한 글자씩 쪼갠다. 바깥 칸은 가만히 두고(폭 재기용) 안쪽 글자만 움직인다
    const nameEl=$("#name"), CH=[...nameEl.textContent].map(ch=>{const o=document.createElement("span"), i=document.createElement("span"); o.style.cssText="display:inline-block;white-space:pre"; i.style.display="inline-block"; i.textContent=ch; o.appendChild(i); return [o,i];});
    nameEl.textContent=""; CH.forEach(c=>nameEl.appendChild(c[0])); const LET=CH.map(c=>c[1]).filter(s=>s.textContent.trim()), SP=$$(".sp");
    const bounce=x=>{x=clamp(x); const n=7.5625,d=2.75; if(x<1/d)return n*x*x; if(x<2/d){x-=1.5/d; return n*x*x+.75;} if(x<2.5/d){x-=2.25/d; return n*x*x+.9375;} x-=2.625/d; return n*x*x+.984375;};
    const rock=(t,t0)=>t>t0?6*Math.exp(-5*(t-t0))*Math.sin(15*(t-t0)):0;
    M.render=t=>{ M.time=t;
      $("#tag").style.opacity=.45*prog(t,.1,.4);
      const a=out5(prog(t,.15,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*-30}px)`;  // 반원 둘이 양쪽에서 굴러온다(한 바퀴), 도착하면 살짝 흔들리다 멈춘다
      const k1=out(prog(t,.25,1.0)), k2=out(prog(t,.55,1.0));
      $("#hl").style.transform=`translateX(${(1-k1)*-1319}px) rotate(${(1-k1)*-360+rock(t,1.2)}deg)`;
      $("#hr").style.transform=`translateX(${(1-k2)*1319}px) rotate(${(1-k2)*360-rock(t,1.5)}deg)`;
      // 원이 위에서 떨어져 통통 튀며 빈자리에 들어간다. 나중에 한 번 폴짝
      const k3=bounce(prog(t,1.3,.75)), hop=Math.sin(clamp(prog(t,4.35,.5))*Math.PI), turn=inout(prog(t,4.35,.5));
      $("#ci").style.transform=`translateY(${(1-k3)*-760-hop*70+(t>2.1?Math.sin(t*2.4)*4:0)}px) rotate(${(1-prog(t,1.3,.75))*300+turn*360}deg)`; $("#ci").style.opacity=t<1.3?0:1;
      // 맞물리는 순간: 표식이 한 번 불룩, 둥근 띠가 퍼진다
      const pop=Math.sin(clamp(prog(t,1.98,.36))*Math.PI), pop2=Math.sin(clamp(prog(t,4.78,.3))*Math.PI);
      $("#mk").style.transform=`translateY(${Math.sin(t*1.5)*6}px) scale(${1+pop*.07+pop2*.03})`;
      const rg=out(prog(t,2.0,.7)); $("#r2").setAttribute("r",lerp(250,470,rg)); $("#r2").style.opacity=(t>2?1:0)*(1-rg); $("#r2").setAttribute("stroke-width",lerp(14,2,rg));
      const r1=out(prog(t,2.05,.6)); $("#r1").style.opacity=.38*r1; $("#r1").style.transformOrigin="540px 810px"; $("#r1").style.transform=`rotate(${t*9}deg) scale(${lerp(.8,1,r1)})`;
      SP.forEach((s,i)=>{const on=out(prog(t,2.1+i*.12,.3)), tw=.55+.45*Math.sin(t*3.2+i*1.9); s.style.transform=`rotate(45deg) scale(${on*tw})`; s.style.opacity=on*(.5+.5*tw);});
      // 이름이 한 글자씩 뜬다
      LET.forEach((s,i)=>{const t0=2.2+i*.09, k=back(prog(t,t0,.42)); s.style.opacity=clamp(prog(t,t0,.14)); s.style.transform=`translateY(${(1-k)*90+(t>3.4?Math.sin(t*2+i*.7)*4:0)}px) rotate(${(1-k)*-10}deg)`;});
      const tu=2.3+LET.length*.09; $("#ul").style.width=(170*out5(prog(t,tu,.45)))+"px"; $("#ul").style.left=(540-85*out5(prog(t,tu,.45)))+"px";
      const s=out5(prog(t,tu+.2,.5)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
    };
  })
}
