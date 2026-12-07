// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"k\">BLOCKS · 40</div><div class=\"k2\" id=\"cnt\">0 / 9</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"940\">하나씩 쌓다 보면</div>\n<div class=\"gd\" id=\"gd\"></div>\n<div id=\"pn\"><div class=\"a\" id=\"blocks\" style=\"inset:0\"></div>\n <div class=\"a ring\" id=\"rg\"></div>\n <div class=\"a st\" id=\"l1\" style=\"top:702px\" data-slot=\"l1\" data-fit=\"780\">어느새</div><div class=\"a st\" id=\"l2\" style=\"top:948px\" data-slot=\"l2\" data-fit=\"780\">완성</div>\n <div class=\"a\" id=\"shc\"><div class=\"a\" id=\"sh\"></div></div></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\">오늘도 <em>한 칸</em> 올려요</div>\n</div>",
  "defaults": {
    "top": "하나씩 쌓다 보면",
    "l1": "어느새",
    "l2": "완성",
    "sub": "오늘도 {한 칸} 올려요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const U=220, X0=100, Y0=610, NAVY="#10214A", BLUE="#2B5BFF", RED="#FF5A3C", rnd=M.rand(40), FALL=.4;
    // [줄(0=위), 칸, 너비(칸 수), 색] — 아래 줄부터 떨어진다
    const DEF=[[2,0,2,NAVY],[2,3,1,NAVY],[2,2,1,BLUE],[1,3,1,BLUE],[1,0,1,RED],[1,1,2,NAVY],[0,0,1,NAVY],[0,2,2,NAVY],[0,1,1,BLUE]];
    const BL=DEF.map(([r,c,w,col],i)=>{const d=document.createElement("div"); d.className="a blk"; d.style.left=(X0+c*U+5)+"px"; d.style.top=(Y0+r*U+5)+"px"; d.style.width=(w*U-10)+"px"; d.style.background=col; $("#blocks").appendChild(d);
      const pf=[-1,1].map(s=>{const p=document.createElement("div"); p.className="a puf"; p.style.top=(Y0+r*U+U-8)+"px"; $("#blocks").appendChild(p); return {p,s,x:X0+c*U+w*U/2,hw:w*U/2};});
      return {d,pf,t0:.3+i*.27,rot:(rnd()-.5)*22,dx:(rnd()-.5)*60};});
    const HIT=[3.25+.2,3.72+.2];
    M.render=t=>{
      const a=out5(prog(t,.1,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*-30}px)`;
      const g=out5(prog(t,.1,.6)); $("#gd").style.transform=`scaleX(${g})`;
      // 블록: 위에서 빨라지며 떨어져 닿는 순간 살짝 눌렸다 펴진다
      let n=0;
      BL.forEach(o=>{const p=prog(t,o.t0,FALL), q=prog(t,o.t0+FALL,.24), sq=Math.sin(Math.PI*q); if(p>=1) n++;
        o.d.style.transform=`translate(${o.dx*(1-p)}px,${-(1-p*p)*1500}px) rotate(${o.rot*(1-p)}deg) scale(${1+.07*sq},${1-.13*sq})`; o.d.style.opacity=t>=o.t0?1:0;
        o.pf.forEach(f=>{const k=out(prog(t,o.t0+FALL,.5)); f.p.style.left=(f.x+f.s*(f.hw-20+k*60))+"px"; f.p.style.transform=`translateY(${-k*26}px) scale(${.3+k*.9})`; f.p.style.opacity=k>0&&k<1?(1-k)*.85:0;});});
      $("#cnt").textContent=n+" / 9";
      // 큰 글자가 쿵 찍히고 판이 흔들린다
      let shake=0; HIT.forEach(h=>{const age=t-h; if(age>0) shake+=18*Math.exp(-9*age)*Math.cos(38*age);}); $("#pn").style.transform=`translateY(${shake}px)`;
      [["#l1",3.25],["#l2",3.72]].forEach(([id,ts])=>{const z=out5(prog(t,ts,.22)); $(id).style.transform=`rotate(${lerp(-12,-4,z)}deg) scale(${lerp(2.7,1,z)})`; $(id).style.opacity=clamp(prog(t,ts,.07));});
      const rk=out5(prog(t,HIT[1],.55)); $("#rg").style.transform=`scale(${.5+rk*1.6})`; $("#rg").style.opacity=rk>0&&rk<1?(1-rk)*.8:0;
      const s=out5(prog(t,4.25,.5)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
      // 완성된 판 위로 빛이 한 번 지나간다
      $("#sh").style.transform=`translateX(${inout(prog(t,4.8,.8))*1500}px) skewX(-18deg)`; $("#shc").style.opacity=t>4.8&&t<5.6?1:0;
    };
  }, "m40")
}
