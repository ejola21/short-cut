// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"floor\"></div><div class=\"k\">CHARACTER · 08</div>\n<div class=\"sh\" id=\"sh\"></div>\n<div id=\"ch\"><div class=\"a ant\"></div><div class=\"a arm\" id=\"al\" style=\"left:-30px\"></div><div class=\"a arm\" id=\"ar\" style=\"left:386px\"></div><div class=\"a body\"></div>\n <div class=\"a eye\" style=\"left:110px\"><i></i><div class=\"a lid\"></div></div><div class=\"a eye\" style=\"left:228px\"><i></i><div class=\"a lid\"></div></div><div class=\"a mouth\" id=\"mo\"></div></div>\n<div class=\"bub\" id=\"b1\"><span id=\"t1\"></span></div><div class=\"bub\" id=\"b2\"><span id=\"t2\"></span></div>\n<div class=\"star\" id=\"s1\"></div><div class=\"star\" id=\"s2\"></div><div class=\"star\" id=\"s3\"></div>\n</div>",
  "defaults": {
    "q": "영어가 어려워요…",
    "a": "한 문장씩 해 봐요!"
  },
  "overrides": {
    "q": "영어가 어려워요…",
    "a": "한 문장씩 해 봐요!"
  },
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M; const Q=M.txt("q","영어가 어려워요…"), A=M.txt("a","한 문장씩 해 봐요!"), HI=(A.split(" ")[0]||A).length; const lids=$$(".lid"), pup=$$(".eye i");
    const ST=[["#s1",170,860],["#s2",900,820],["#s3",860,1180]];
    M.render=t=>{
      // 등장: 아래에서 통 튀어 올라와 앉는다. 숨 쉬듯 위아래로 살짝.
      const inn=spring(prog(t,.15,.9)), hop=Math.sin(clamp(prog(t,3.55,.5))*Math.PI), br=Math.sin(t*3.2)*.012;
      $("#ch").style.transform=`translateY(${(1-out(prog(t,.15,.45)))*700-hop*150}px) scale(${lerp(1.12,1,inn)+br},${lerp(.82,1,inn)-br+hop*.06})`;
      $("#sh").style.transform=`scale(${clamp(prog(t,.2,.4))*(1-hop*.35)})`;
      // 눈 깜빡임(1.4초, 4.9초) · 고민할 땐 눈동자가 아래로
      const blink=Math.max(clamp(1-Math.abs(t-1.4)/.09),clamp(1-Math.abs(t-4.9)/.09)); lids.forEach(l=>l.style.transform=`scaleY(${blink})`);
      const sad=clamp(prog(t,.9,.3))*(1-clamp(prog(t,3.4,.2))); pup.forEach(p=>p.style.transform=`translate(${-6*sad}px,${10*sad}px)`);
      const happy=clamp(prog(t,3.6,.25)); $("#mo").style.height=lerp(18,44,happy)+"px"; $("#mo").style.borderRadius=happy>.5?"0 0 44px 44px":"22px"; $("#mo").style.transform=`scaleX(${lerp(.6,1,happy)})`;
      // 팔: 고민할 땐 축 처지고, 답이 나오면 번쩍 들고 흔든다
      const up=back(prog(t,3.6,.4)), wave=Math.sin(t*14)*18*clamp(prog(t,3.9,.2)); $("#al").style.transform=`rotate(${lerp(8,150,up)+wave}deg)`; $("#ar").style.transform=`rotate(${lerp(-8,-150,up)-wave}deg)`;
      // 말풍선 1(고민) → 2(답)
      const b1=back(prog(t,.9,.4)), o1=prog(t,3.2,.25); $("#b1").style.transform=`scale(${b1*(1-o1*.3)}) rotate(${lerp(-8,-3,b1)}deg)`; $("#b1").style.opacity=clamp(prog(t,.9,.08))*(1-o1);
      $("#t1").textContent=Q.slice(0,Math.floor(clamp((t-1.1)/1.0)*Q.length));
      const b2=spring(prog(t,3.5,.7)); $("#b2").style.transform=`scale(${lerp(0,1,b2)}) rotate(${lerp(10,3,out(prog(t,3.5,.5)))}deg)`; $("#b2").style.opacity=clamp(prog(t,3.5,.08));
      const n=Math.floor(clamp((t-3.75)/.8)*A.length); $("#t2").innerHTML=`<em>${M.esc(A.slice(0,Math.min(n,HI)))}</em>${M.esc(A.slice(HI,Math.max(HI,n)))}`;
      ST.forEach(([s,x,y],i)=>{const k=back(prog(t,3.8+i*.14,.4)), e=$(s); e.style.left=x+"px"; e.style.top=y+"px"; e.style.transform=`scale(${k}) rotate(${t*90+i*30}deg)`; e.style.opacity=clamp(prog(t,3.8+i*.14,.1));});
    };
  }, "m08")
}
