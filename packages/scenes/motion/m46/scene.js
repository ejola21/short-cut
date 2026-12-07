// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"floor\"></div>\n<div class=\"tt\" id=\"tt\" data-slot=\"tt\" data-fit=\"940\">자주 받는 <em>질문</em></div>\n<div id=\"sc\"><div class=\"a sh\" id=\"sh1\" style=\"left:150px;width:260px\"></div><div class=\"a sh\" id=\"sh2\" style=\"left:620px;width:340px\"></div>\n<div class=\"a\" id=\"stool\"></div>\n<div class=\"a\" id=\"c1\"><div class=\"a arm\" id=\"a1l\" style=\"left:-22px\"></div><div class=\"a arm\" id=\"a1r\" style=\"left:218px\"></div><div class=\"a stem\"></div><div class=\"a leaf\" id=\"leaf\"></div><div class=\"a body\"></div><div class=\"a belly\"></div>\n <div class=\"a eye\" style=\"left:62px\"></div><div class=\"a eye\" style=\"left:136px\"></div><div class=\"a mo\" id=\"m1\"></div></div>\n<div class=\"a\" id=\"c2\"><div class=\"a leg\" style=\"left:70px\"></div><div class=\"a leg\" style=\"left:190px\"></div><div class=\"a arm\" id=\"a2l\" style=\"left:-22px\"></div><div class=\"a arm\" id=\"a2r\" style=\"left:288px\"></div>\n <div class=\"a hair\" style=\"left:132px;transform:rotate(-18deg)\"></div><div class=\"a hair\" style=\"left:156px;transform:rotate(16deg)\"></div><div class=\"a body\"></div>\n <div class=\"a gl\" style=\"left:38px\"><div class=\"a pu\"></div></div><div class=\"a gl\" style=\"left:166px\"><div class=\"a pu\"></div></div><div class=\"a br\"></div><div class=\"a mo\" id=\"m2\"></div></div>\n<div class=\"a dot\" style=\"left:560px\"></div><div class=\"a dot\" style=\"left:602px\"></div><div class=\"a dot\" style=\"left:644px\"></div>\n<div class=\"a ex\"></div><div class=\"a ex\"></div><div class=\"a ex\"></div></div>\n<div class=\"bub\" id=\"b1\"><span id=\"t1\"></span></div><div class=\"bub\" id=\"b2\"><span id=\"t2\"></span></div>\n</div>",
  "defaults": {
    "tt": "자주 받는 {질문}",
    "q": "매일 올려야 해요?",
    "a": "{주 3번}이면 충분해요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 타이핑되는 글자: {강조} 를 살려서 n 글자까지만 그린다
    const parse=s=>{const g=[]; String(s).replace(/\|/g," ").replace(/\{([^}]*)\}|([^{]+)/g,(m,a,b)=>{g.push(a!=null?[a,1]:[b,0]);}); return g;};
    const typed=(g,n)=>{let h=""; for(const [s,e] of g){ if(n<=0) break; const p=M.esc(s.slice(0,n)); n-=s.length; h+=e?`<em>${p}</em>`:p; } return h;};
    const len=g=>g.reduce((a,[s])=>a+s.length,0);
    const Q=parse(M.txt("q","매일 올려야 해요?")), A=parse(M.txt("a","{주 3번}이면 충분해요")), QN=len(Q), AN=len(A);
    [["#t1",Q,QN],["#t2",A,AN]].forEach(([s,g,n])=>{const el=$(s); el.innerHTML=typed(g,n); let fs=66,k=0; while(el.offsetWidth>780&&k++<60){fs*=.95; el.style.fontSize=fs+"px";} el.innerHTML="";});
    const e1=$$("#c1 .eye"), p2=$$("#c2 .pu"), dots=$$(".dot"), exs=$$(".ex");
    M.render=t=>{
      const a=out5(prog(t,.1,.5)); $("#tt").style.opacity=a; $("#tt").style.transform=`translateY(${(1-a)*40}px)`;
      // 말하는 구간: 1(질문) 1.0~2.2 · 2(답) 3.1~4.3
      const w1=clamp(prog(t,1.0,.15))*(1-clamp(prog(t,2.15,.15))), w2=clamp(prog(t,3.1,.15))*(1-clamp(prog(t,4.3,.15)));
      const joy=Math.sin(clamp(prog(t,4.5,.45))*Math.PI), glad=clamp(prog(t,4.5,.2)), nod=Math.sin(clamp(prog(t,2.3,.6))*Math.PI*2)*clamp(prog(t,2.3,.1));
      // 왼쪽 친구
      const in1=spring(prog(t,.2,.9)), br1=Math.sin(t*2.8)*.012;
      $("#c1").style.transform=`translate(${(1-out(prog(t,.2,.45)))*-520}px,${-joy*62}px) rotate(${6*w1+Math.sin(t*15)*4*w1+Math.sin(t*1.7)*1.2}deg) scale(${lerp(1.1,1,in1)-br1},${lerp(.86,1,in1)+br1+joy*.05})`;
      $("#sh1").style.transform=`translateX(${(1-out(prog(t,.2,.45)))*-520}px) scale(${1-joy*.3})`;
      $("#m1").style.transform=`scale(${lerp(.55,1,Math.max(w1,glad))},${Math.max(.25+.75*(.5+.5*Math.sin(t*24))*w1, glad)})`;
      const blink1=clamp(1-Math.abs(t-2.75)/.08), bl2=clamp(1-Math.abs(t-5.6)/.08);
      e1.forEach(e=>e.style.transform=`translate(${7*clamp(prog(t,.8,.3))}px,${-4*w2}px) scaleY(${1-Math.max(blink1,bl2)*.9})`);
      $("#a1r").style.transform=`rotate(${-12-w1*(70+Math.sin(t*12)*22)-glad*(140+Math.sin(t*14)*16)}deg)`; $("#a1l").style.transform=`rotate(${10+glad*(140+Math.sin(t*14)*16)}deg)`;
      $("#leaf").style.transform=`rotate(${Math.sin(t*3.4)*8+w1*14-joy*30}deg)`;
      // 오른쪽 친구
      const in2=spring(prog(t,.4,.9)), br2=Math.sin(t*2.8+2)*.012;
      $("#c2").style.transform=`translateX(${(1-out(prog(t,.4,.45)))*520}px) rotate(${-5*w2+Math.sin(t*15+1)*4*w2+nod*-4}deg) scale(${lerp(1.1,1,in2)+br2},${lerp(.86,1,in2)-br2})`;
      $("#stool").style.transform=`translateX(${(1-out5(prog(t,.3,.45)))*520}px)`; $("#sh2").style.transform=`translateX(${(1-out5(prog(t,.3,.45)))*520}px)`;
      $("#m2").style.transform=`scale(${lerp(.55,1,w2)},${Math.max(.25+.75*(.5+.5*Math.sin(t*24+1))*w2, clamp(prog(t,4.4,.2))*.6)})`;
      const think=clamp(prog(t,2.3,.15))*(1-clamp(prog(t,3.0,.15)));
      p2.forEach(p=>p.style.transform=`translate(${-9*clamp(prog(t,.9,.3))*(1-think)+think*4}px,${-10*think}px)`);
      $("#a2l").style.transform=`rotate(${12+think*118+w2*(60+Math.sin(t*12)*24)}deg)`; $("#a2r").style.transform=`rotate(${-10-w2*20}deg)`;
      dots.forEach((d,i)=>{const k=back(prog(t,2.35+i*.14,.25)); d.style.transform=`scale(${k*think}) translateY(${Math.sin(t*10-i*1.1)*10}px)`; d.style.opacity=think;});
      // 말풍선: 질문은 남고, 답이 아래에 붙는다
      const b1=back(prog(t,.95,.4)); $("#b1").style.transform=`scale(${b1}) rotate(${lerp(-9,-2,b1)+Math.sin(t*2)*.5}deg)`; $("#b1").style.opacity=clamp(prog(t,.95,.08));
      $("#t1").innerHTML=typed(Q,Math.floor(clamp((t-1.1)/1.0)*QN+.001));
      const b2=spring(prog(t,3.05,.7)); $("#b2").style.transform=`scale(${b2}) rotate(${lerp(9,2,out(prog(t,3.05,.5)))+Math.sin(t*2+1)*.5}deg)`; $("#b2").style.opacity=clamp(prog(t,3.05,.08));
      $("#t2").innerHTML=typed(A,Math.floor(clamp((t-3.25)/1.0)*AN+.001));
      // 답을 듣고 폴짝
      exs.forEach((e,i)=>{const k=out5(prog(t,4.5,.5)); e.style.transform=`rotate(${-40+i*40}deg) translateY(${-50-k*90}px) scaleY(${1-k})`; e.style.opacity=k>0&&k<1?1:0;});
    };
  }, "m46")
}
