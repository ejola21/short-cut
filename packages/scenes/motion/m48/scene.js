// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"lit\"></div>\n<div class=\"q\" id=\"q\"><span id=\"qt\"></span></div>\n<div class=\"qm\" style=\"left:250px;top:900px\">?</div><div class=\"qm\" style=\"left:835px;top:860px\">?</div><div class=\"qm\" style=\"left:700px;top:660px\">?</div>\n<div id=\"glow\"></div><div id=\"rays\"></div>\n<svg id=\"bulb\" viewBox=\"0 0 220 310\"><path class=\"gl\" d=\"M110 14 C52 14 14 56 14 108 C14 146 34 170 56 192 C66 202 70 212 70 226 L150 226 C150 212 154 202 164 192 C186 170 206 146 206 108 C206 56 168 14 110 14Z\"/><path class=\"ln\" d=\"M84 150 L98 118 L110 150 L122 118 L136 150\"/><path class=\"ln\" d=\"M96 152 L96 222 M124 152 L124 222\"/><rect class=\"bs\" x=\"68\" y=\"226\" width=\"84\" height=\"56\" rx=\"10\"/><path class=\"ln\" d=\"M70 254 L150 254\"/><path class=\"bs\" d=\"M88 282 L132 282 L124 302 L96 302Z\"/><path class=\"hi\" d=\"M48 96 C52 70 68 52 90 44\"/></svg>\n<div class=\"sh\" id=\"sh\"></div>\n<div id=\"ch\"><div class=\"a foot\" id=\"ft\" style=\"left:76px\"></div><div class=\"a foot\" style=\"left:228px\"></div><div class=\"a arm\" id=\"al\" style=\"left:4px\"></div><div class=\"a body\"></div>\n <div class=\"a brow\" id=\"bl\" style=\"left:104px\"></div><div class=\"a brow\" id=\"br\" style=\"left:232px\"></div>\n <div class=\"a eye\" style=\"left:98px\"><div class=\"a pu\"></div><div class=\"a lid\"></div></div><div class=\"a eye\" style=\"left:224px\"><div class=\"a pu\"></div><div class=\"a lid\"></div></div>\n <div class=\"a mo\" id=\"mo\"></div><div class=\"a arm\" id=\"ar\" style=\"left:350px\"></div></div>\n<div class=\"aha\" id=\"aha\" data-slot=\"aha\" data-fit=\"900\">아하!</div>\n<div class=\"sol\" id=\"sol\"><span data-slot=\"sol\" data-fit=\"800\">받은 질문부터 답하면 되네</span></div>\n<div class=\"tw\" style=\"left:150px;top:640px\"></div><div class=\"tw\" style=\"left:930px;top:700px\"></div><div class=\"tw\" style=\"left:880px;top:1180px\"></div><div class=\"tw\" style=\"left:190px;top:1130px\"></div>\n</div>",
  "defaults": {
    "q": "뭘 올려야 하지…",
    "aha": "아하!",
    "sol": "{받은 질문}부터 답하면 되네"
  },
  "overrides": {},
  "seconds": 6.2
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    if(M.P.sol==null||String(M.P.sol).trim()==="") $("#sol span").innerHTML=M.fmt("{받은 질문}부터 답하면 되네");
    const Q=M.txt("q","뭘 올려야 하지…").replace(/\|/g," "); {const el=$("#qt"); el.textContent=Q; let fs=84,k=0; while(el.offsetWidth>940&&k++<60){fs*=.95; $("#q").style.fontSize=fs+"px";} el.textContent="";}
    const rays=[...Array(10)].map(()=>{const r=document.createElement("div"); r.className="a ray"; $("#rays").appendChild(r); return r;});
    const qms=$$(".qm"), eyes=$$("#ch .eye"), pus=$$("#ch .pu"), lids=$$("#ch .lid"), tws=$$(".tw"), T=2.7;   // T = 전구가 켜지는 순간
    M.render=t=>{
      const on=clamp(prog(t,T,.15)), th=1-on;                                    // on: 깨달은 뒤 · th: 고민 중
      // 불이 켜지며 어두운 방이 주황으로 번진다
      $("#lit").style.clipPath=`circle(${inout(prog(t,T+.02,.55))*2300}px at 540px 760px)`;
      // 고민: 혼잣말이 쳐지고 물음표가 하나씩 뜬다
      $("#qt").textContent=Q.slice(0,Math.floor(clamp((t-.55)/.9)*Q.length+.001)); $("#q").style.opacity=clamp(prog(t,.5,.1))*(1-clamp(prog(t,T-.25,.2))); $("#q").style.transform=`translateY(${-60*out(prog(t,T-.25,.25))}px)`;
      qms.forEach((q,i)=>{const k=back(prog(t,.9+i*.5,.35)), go=out5(prog(t,T-.2,.3)); q.style.transform=`translateY(${Math.sin(t*2.6+i*2)*16-go*120}px) rotate(${[-16,14,6][i]+Math.sin(t*2+i)*7}deg) scale(${k*(1-go)})`; q.style.opacity=clamp(prog(t,.9+i*.5,.08))*(1-go);});
      // 캐릭터: 턱을 괴고 갸웃갸웃 → 움찔 → 폴짝
      const inn=spring(prog(t,.15,.9)), crouch=Math.sin(clamp(prog(t,T-.25,.3))*Math.PI)*.12, hop=Math.sin(clamp(prog(t,T+.05,.5))*Math.PI), bob=Math.abs(Math.sin((t-T-.6)*4.2))*18*clamp(prog(t,T+.6,.2)), sway=Math.sin(t*1.9)*4.5*th*clamp(prog(t,.6,.4));
      $("#ch").style.transform=`translateY(${(1-out(prog(t,.15,.45)))*760-hop*130-bob}px) rotate(${sway}deg) scale(${lerp(1.12,1,inn)+crouch*.6-hop*.04},${lerp(.84,1,inn)-crouch+hop*.07})`;
      $("#sh").style.transform=`scale(${clamp(prog(t,.2,.4))*(1-hop*.3-bob*.004)})`;
      $("#ft").style.transform=`rotate(${-Math.max(0,Math.sin(t*9))*16*th*clamp(prog(t,.9,.3))}deg)`;
      const lookX=Math.sin(t*1.9+.6)*10, blink=clamp(1-Math.abs(t-5.05)/.08);
      eyes.forEach(e=>e.style.transform=`scale(${lerp(1,1.34,back(prog(t,T,.3)))},${lerp(1,1.34,back(prog(t,T,.3)))*(1-blink*.85)})`);
      pus.forEach(p=>p.style.transform=`translate(${lerp(lookX,6,on)}px,${lerp(-8,6,on)}px) scale(${lerp(1,1.25,on)})`);
      lids.forEach(l=>l.style.transform=`scaleY(${.42*th})`);
      $("#bl").style.transform=`translateY(${-34*on}px) rotate(${lerp(-14,-6,on)}deg)`; $("#br").style.transform=`translateY(${lerp(-14,-34,on)}px) rotate(${lerp(-10,6,on)}deg)`;
      $("#mo").style.transform=`translateX(${12*th}px) scale(${lerp(.7,1.25,back(prog(t,T,.3)))},${lerp(.2,1.1,on)+Math.sin(t*5)*.05*on}) rotate(${-8*th}deg)`;
      const wave=Math.sin(t*12)*12*clamp(prog(t,T+.3,.2)), up=back(prog(t,T,.35));
      $("#ar").style.transform=`rotate(${lerp(98+Math.sin(t*9)*4*clamp(prog(t,.8,.3)),205,up)+wave}deg)`; $("#al").style.transform=`rotate(${lerp(12,-205,up)-wave}deg)`;
      // 전구가 반짝
      const b=spring(prog(t,T,.7)), pul=.5+.5*Math.sin(t*5);
      $("#bulb").style.transform=`translateY(${-hop*60}px) scale(${b}) rotate(${Math.sin(t*3)*3*on}deg)`; $("#bulb").style.opacity=clamp(prog(t,T,.06));
      $("#glow").style.opacity=on*(.7+.3*pul); $("#glow").style.transform=`translateY(${-hop*60}px) scale(${lerp(.3,1,out5(prog(t,T,.4)))*(1+pul*.08)})`;
      rays.forEach((r,i)=>{const k=out5(prog(t,T+.05,.4)), d=lerp(90,182,k)+pul*14*(i%2?1:-1); r.style.transform=`translateY(${-hop*60}px) rotate(${i*36+t*14}deg) translateY(${-d}px) scaleY(${lerp(.2,1,k)*(i%2?.7:1)})`; r.style.opacity=on;});
      // 아하! 와 해결 한 줄
      const z=out5(prog(t,T+.22,.35)), sk=Math.sin(clamp(prog(t,T+.5,.4))*Math.PI*3)*(1-clamp(prog(t,T+.5,.4)))*10;
      $("#aha").style.transform=`translateX(${sk}px) scale(${lerp(2.3,1,z)+Math.sin(clamp(prog(t,4.9,.4))*Math.PI)*.04}) rotate(${lerp(-10,-4,z)}deg)`; $("#aha").style.opacity=clamp(prog(t,T+.22,.1));
      const s=back(prog(t,3.75,.45)); $("#sol").style.transform=`translateY(${(1-s)*90}px) scale(${lerp(.85,1,s)})`; $("#sol").style.opacity=clamp(prog(t,3.75,.12));
      tws.forEach((w,i)=>{const k=back(prog(t,T+.3+i*.15,.4)); w.style.transform=`scale(${k*(.75+.35*Math.sin(t*4+i*1.7))}) rotate(${t*60+i*25}deg)`; w.style.opacity=clamp(prog(t,T+.3+i*.15,.1));});
    };
  }, "m48")
}
