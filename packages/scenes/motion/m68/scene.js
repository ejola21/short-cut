// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"cl\" id=\"c1\" style=\"top:250px;width:300px\"></div><div class=\"cl\" id=\"c2\" style=\"top:1600px;width:240px\"></div>\n<div class=\"k\">THIS OR THAT · 68</div>\n<div id=\"all\">\n<div class=\"a top\" id=\"top\"><span data-slot=\"top\" data-fit=\"920\">새 메뉴, 지금 내놓을까?</span></div>\n<div id=\"fx\"></div>\n<div class=\"a end\" id=\"end\"><span data-slot=\"win\" data-fit=\"900\">한다!</span></div>\n<div class=\"a gd\" id=\"gd\"></div><div class=\"a pv\" id=\"pv\"></div>\n<div class=\"a\" id=\"pk\"><div class=\"a bx\" id=\"bb\"><span data-slot=\"b\" data-fit=\"248\">말까</span><div class=\"a qm\" id=\"qb\">?</div></div><div class=\"a bx\" id=\"ba\"><span data-slot=\"a\" data-fit=\"248\">할까</span><div class=\"a qm\" id=\"qa\">?</div></div></div>\n<div class=\"a hg\" id=\"hg\"></div>\n<div class=\"a sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"900\">해 보고 고치면 돼요</span></div>\n</div>\n</div>",
  "defaults": {
    "top": "새 메뉴, 지금 내놓을까?",
    "a": "할까",
    "b": "말까",
    "win": "한다!",
    "sub": "해 보고 고치면 돼요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const W0=1.25, W1=3.75, HIT=4.01, ST=4.2;
    const puffs=[...Array(6)].map((_,i)=>{const d=document.createElement("div"); d.className="a pf"; $("#fx").appendChild(d); return d;});
    const rays=[...Array(10)].map((_,i)=>{const d=document.createElement("div"); d.className="a ry"; d.style.background="#FF4B3A"; $("#fx").appendChild(d); return d;});
    const SP=[[150,470,.9],[940,430,.7],[960,830,.6],[110,840,.55]];
    const stars=SP.map((s,i)=>{const d=document.createElement("div"); d.className="a star"; d.style.background=i%2?"#fff":"#FF4B3A"; d.style.left=s[0]+"px"; d.style.top=s[1]+"px"; $("#fx").appendChild(d); return d;});
    const theta=t=>{ if(t<W0) return -7*out(prog(t,.72,.16))*(1-inout(prog(t,1.02,.23)));
      if(t<W1) return -lerp(7,11,(t-W0)/(W1-W0))*Math.sin((t-W0)/1.25*2*Math.PI);
      const u=t-HIT; if(u<0){const s=prog(t,W1,HIT-W1); return -18*s*s;} return -18+3.4*Math.exp(-7*u)*Math.abs(Math.sin(u*13)); };
    M.render=t=>{ M.time=t;
      const th=theta(t), u=t-HIT;
      // 고민 한 줄 → 나중에 결론에 자리를 내준다
      const a=out5(prog(t,.1,.5)), gone=inout(prog(t,3.55,.35)); $("#top").style.opacity=a*(1-gone); $("#top").style.transform=`translateY(${(1-a)*40-gone*60}px) scale(${1-gone*.1})`;
      // 시소가 놓이고 두 낱말이 차례로 올라탄다
      const g=out5(prog(t,.15,.5)); $("#gd").style.transform=`scaleX(${g})`;
      const pv=back(prog(t,.2,.4)); $("#pv").style.transformOrigin="50% 100%"; $("#pv").style.transform=`scale(${pv})`; $("#hg").style.transform=`scale(${back(prog(t,.4,.3))})`;
      $("#pk").style.transform=`rotate(${th}deg) scaleX(${out5(prog(t,.3,.35))})`; $("#pk").style.opacity=clamp(prog(t,.3,.05));
      const pa=prog(t,.47,.25), sa=Math.sin(clamp((t-.72)/.25)*Math.PI), won=clamp(prog(t,HIT,.15)), wp=Math.sin(clamp((t-HIT)/.4)*Math.PI), hop=Math.max(0,Math.sin((t-5)*Math.PI*1.5))**4*clamp(prog(t,5,.2));
      $("#ba").style.opacity=clamp(pa*4); $("#ba").style.transform=`translateY(${-(1-pa*pa)*300-hop*16}px) scale(${1+.1*sa+.06*wp},${1-.14*sa-.1*wp})`;
      $("#ba").style.background=won>.5?"#FF4B3A":"#10241C"; $("#ba").style.color=won>.5?"#fff":"#BDF0D6";
      const pb=prog(t,.77,.25), sb=Math.sin(clamp((t-1.02)/.25)*Math.PI), v=clamp(u/.95);
      $("#bb").style.opacity=clamp(pb*4)*clamp(1-(v-.6)/.3); $("#bb").style.transform=`translate(${v*760}px,${-(1-pb*pb)*300-v*1150+v*v*1250}px) rotate(${v*300}deg) scale(${1+.1*sb},${1-.14*sb})`;
      // 기우는 동안 낮은 쪽에 물음표
      const wq=t>=W0&&t<W1+.1?1:0; $("#qa").style.opacity=wq*clamp(-th/5); $("#qa").style.transform=`rotate(${-th}deg) translateY(${Math.sin(t*6)*8}px) scale(${.7+.3*clamp(-th/8)})`;
      $("#qb").style.opacity=wq*clamp(th/5); $("#qb").style.transform=`rotate(${-th}deg) translateY(${Math.sin(t*6)*8}px) scale(${.7+.3*clamp(th/8)})`;
      // 쿵: 바닥에 닿으며 먼지, 화면이 흔들린다
      const sh=(u>=0?clamp(1-u/.3):0)+(t>=ST+.24?clamp(1-(t-ST-.24)/.22)*.7:0);
      $("#all").style.transform=`translate(${Math.sin(t*92)*sh*14}px,${Math.cos(t*77)*sh*20}px)`;
      puffs.forEach((p,i)=>{const k=prog(t,HIT,.7), dir=i-2.5; p.style.left=(118+dir*out(k)*70)+"px"; p.style.top=(1348-out(k)*(40+Math.abs(dir)*26))+"px"; p.style.transform=`scale(${lerp(.4,1.7,out(k))})`; p.style.opacity=k>0&&k<1?(1-k)*.9:0;});
      // 결론 낱말이 크게
      const s=prog(t,ST,.26), beat=Math.max(0,Math.sin((t-5)*Math.PI*1.5))**4*clamp(prog(t,5,.2));
      $("#end").style.opacity=clamp(prog(t,ST,.08)); $("#end").style.transform=`scale(${lerp(2.8,1,s*s)*(1+.03*beat)}) rotate(${lerp(-8,-3,out(s))}deg)`; $("#end").style.filter=s<1?`blur(${(1-s)*16}px)`:"";
      rays.forEach((r,i)=>{const k=prog(t,ST+.24,.5), ang=i/10*Math.PI*2+.3, rx=430+out5(k)*110, ry=200+out5(k)*90; r.style.left=(540+Math.cos(ang)*rx)+"px"; r.style.top=(630+Math.sin(ang)*ry)+"px";
        r.style.transform=`rotate(${Math.atan2(Math.sin(ang)*ry,Math.cos(ang)*rx)*180/Math.PI+90}deg) scaleY(${Math.sin(clamp(k)*Math.PI)})`; r.style.opacity=k>0&&k<1?1:0;});
      stars.forEach((d,i)=>{const on=back(prog(t,ST+.4+i*.1,.4)); d.style.transform=`scale(${on*SP[i][2]*(1+.3*Math.sin(t*4+i*1.9))}) rotate(${t*26+i*30}deg)`; d.style.opacity=clamp(prog(t,ST+.4+i*.1,.1));});
      const d=out5(prog(t,ST+.7,.5)); $("#sub").style.opacity=d; $("#sub").style.transform=`translateY(${(1-d)*30}px)`;
      $("#c1").style.left=(120+t*16)+"px"; $("#c2").style.left=(760-t*12)+"px";
    };
  }, "m68")
}
