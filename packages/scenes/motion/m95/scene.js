// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\">\n<div id=\"night\"><div class=\"a\" id=\"moon\"></div><div id=\"stars\"></div><div class=\"a gr\"></div>\n <div class=\"a c top\" id=\"top\"><span data-slot=\"top\" data-fit=\"900\">조금만 더 있다가…</span></div>\n <div class=\"a zz\">z</div><div class=\"a zz\">z</div><div class=\"a zz\">z</div></div>\n<div id=\"day\"><div class=\"a\" id=\"sun\"></div><div id=\"rays\"></div><div class=\"a gr\"></div></div>\n<div class=\"c t1\" id=\"t1\"><span data-slot=\"t1\" data-fit=\"915\"><em>시작</em>할 시간!</span></div>\n<div class=\"c sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"900\">미뤄 둔 일, 지금 꺼내요</span></div>\n<div id=\"fsh\"></div>\n<div id=\"frog\">\n <div class=\"a arm\" id=\"al\" style=\"left:6px;transform-origin:50% 16%\"></div><div class=\"a arm\" id=\"ar\" style=\"left:418px;transform-origin:50% 16%\"></div>\n <div class=\"a bump\" style=\"left:62px\"></div><div class=\"a bump\" style=\"left:288px\"></div>\n <div class=\"a fbody\"><i></i></div>\n <div class=\"a bumpf\" style=\"left:84px\"></div><div class=\"a bumpf\" style=\"left:310px\"></div>\n <div class=\"a white\" style=\"left:87px\"><div class=\"a pup\"></div></div><div class=\"a white\" style=\"left:313px\"><div class=\"a pup\"></div></div>\n <svg class=\"a lid\" style=\"left:82px\" viewBox=\"0 0 110 110\"><path d=\"M16 56 Q55 92 94 56\"/></svg><svg class=\"a lid\" style=\"left:308px\" viewBox=\"0 0 110 110\"><path d=\"M16 56 Q55 92 94 56\"/></svg>\n <div class=\"a chk\" style=\"left:76px\"></div><div class=\"a chk\" style=\"left:360px\"></div>\n <div class=\"a nose\" style=\"left:226px\"></div><div class=\"a nose\" style=\"left:262px\"></div>\n <svg class=\"a mouth\" viewBox=\"0 0 140 90\"><path id=\"m1\" d=\"M52 30 Q70 40 88 30\" fill=\"none\"/><ellipse id=\"m2\" cx=\"70\" cy=\"42\" rx=\"26\" ry=\"32\" fill=\"#17203A\"/><path id=\"m3\" d=\"M14 16 Q70 96 126 16 Z\" fill=\"#FF6B5E\"/></svg>\n <div class=\"a\" id=\"bub\"></div>\n <div class=\"a foot\" style=\"left:52px\"></div><div class=\"a foot\" style=\"left:308px\"></div>\n</div>\n<svg id=\"ex\" viewBox=\"0 0 340 170\"><path d=\"M60 150 L24 60\"/><path d=\"M170 140 L170 20\"/><path d=\"M280 150 L316 60\"/></svg>\n<svg id=\"rg\" viewBox=\"0 0 560 420\"><path d=\"M92 150 L20 110\"/><path d=\"M80 230 L6 230\"/><path d=\"M110 78 L60 24\"/><path d=\"M468 150 L540 110\"/><path d=\"M480 230 L554 230\"/><path d=\"M450 78 L500 24\"/></svg>\n<svg id=\"clock\" viewBox=\"0 0 340 400\"><g stroke=\"#17203A\" stroke-width=\"12\" stroke-linejoin=\"round\" stroke-linecap=\"round\">\n <path d=\"M96 340 L66 392\" fill=\"none\" stroke-width=\"26\"/><path d=\"M244 340 L274 392\" fill=\"none\" stroke-width=\"26\"/>\n <g id=\"bl\"><path d=\"M22 96 A70 70 0 0 1 150 44 Z\" fill=\"#FFCB3D\"/></g><g id=\"br\"><path d=\"M318 96 A70 70 0 0 0 190 44 Z\" fill=\"#FFCB3D\"/></g>\n <g id=\"hm\"><path d=\"M170 78 L170 30\" fill=\"none\"/><rect x=\"140\" y=\"8\" width=\"60\" height=\"28\" rx=\"12\" fill=\"#17203A\"/></g>\n <circle cx=\"170\" cy=\"216\" r=\"140\" fill=\"#FF5A1F\"/><circle cx=\"170\" cy=\"216\" r=\"102\" fill=\"#FFF7DC\"/>\n <path d=\"M170 130 V146 M170 286 V302 M84 216 H100 M240 216 H256\" fill=\"none\" stroke-width=\"10\"/>\n <path id=\"hh\" d=\"M170 216 L122 252\" fill=\"none\" stroke-width=\"16\"/><path id=\"mh\" d=\"M170 216 L170 138\" fill=\"none\" stroke-width=\"12\"/>\n <circle cx=\"170\" cy=\"216\" r=\"10\" fill=\"#17203A\"/></g></svg>\n<div id=\"fl\"></div>\n</div>",
  "defaults": {
    "top": "조금만 더 있다가…",
    "t1": "{시작}할 시간!",
    "sub": "미뤄 둔 일, 지금 꺼내요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const rnd=M.rand(95), stars=[...Array(16)].map((_,i)=>{const e=document.createElement("div"); e.className="a star"; e.style.left=(60+rnd()*960)+"px"; e.style.top=(150+rnd()*760)+"px"; const s=.5+rnd()*1.1; $("#stars").appendChild(e); return {e,s,p:rnd()*6};});
    const rays=[...Array(7)].map((_,i)=>{const e=document.createElement("div"); e.className="a ray"; $("#rays").appendChild(e); return e;});
    const zz=$$(".zz"), pups=$$(".pup"), whites=$$(".white"), lids=$$(".lid"), BUR=[[2.0,1.3],[3.7,.7],[4.9,1.0]];
    M.render=t=>{
      const R=2.0, wake=clamp(prog(t,R+.04,.08)), sleep=1-wake;
      // 밤: 별·달·혼잣말·쿨쿨
      stars.forEach(o=>{o.e.style.transform=`scale(${o.s*(.7+.3*Math.sin(t*3+o.p))})`;});
      const a=out5(prog(t,.3,.5)); $("#top").style.opacity=clamp(prog(t,.3,.3))*sleep; $("#top").style.transform=`translateY(${(1-a)*30+Math.sin(t*1.6)*6}px)`;
      zz.forEach((z,i)=>{const ph=(t*.55+i/3)%1; z.style.transform=`translate(${330+ph*170+Math.sin(ph*9)*18}px,${930-ph*300}px) scale(${.5+ph*.8}) rotate(${-12+ph*20}deg)`; z.style.opacity=Math.sin(ph*Math.PI)*sleep*clamp(prog(t,.2,.3));});
      // 아침으로 바뀐다
      $("#day").style.clipPath=`circle(${inout(prog(t,R,.5))*2100}px at 840px 1296px)`;
      const fz=t-R; $("#fl").style.opacity=fz<0?0:clamp(.8-fz*5);
      const sr=out5(prog(t,R+.25,.9)); $("#sun").style.transform=`translateY(${(1-sr)*420}px)`;
      rays.forEach((r,i)=>{const an=-78+i*26, k=back(prog(t,R+.6+i*.05,.4)); r.style.transform=`translateY(${(1-sr)*420}px) rotate(${an}deg) translateY(${-520-80-Math.sin(t*3+i)*14}px) scaleY(${k*(.85+.15*Math.sin(t*3+i))})`;});
      // 자명종: 똑딱이다 울린다
      const amp=BUR.reduce((m,[s,d])=>Math.max(m,Math.pow(Math.sin(prog(t,s,d)*Math.PI),.5)),0), sh=Math.sin(t*58)*amp;
      const tick=Math.floor(t*2)/2, tk=Math.sin(prog(t,tick,.12)*Math.PI)*sleep, cj=Math.sin(prog(t,R,.3)*Math.PI)*-70;
      $("#clock").style.transform=`translate(${sh*9}px,${cj-Math.abs(sh)*10}px) rotate(${sh*8+tk*1.5}deg) scale(${1+tk*.02})`;
      $("#mh").setAttribute("transform",`rotate(${t<R?lerp(-24,0,clamp(tick/1.5)):0} 170 216)`);
      $("#hm").setAttribute("transform",`rotate(${Math.sin(t*58)*22*amp} 170 78)`);
      $("#bl").setAttribute("transform",`translate(${-amp*4*Math.abs(sh)},${-Math.abs(sh)*6})`); $("#br").setAttribute("transform",`translate(${amp*4*Math.abs(sh)},${-Math.abs(sh)*6})`);
      $("#rg").style.opacity=amp>0?.35+.65*Math.abs(Math.sin(t*20)):0; $("#rg").style.transform=`scale(${.92+.1*Math.abs(Math.sin(t*20))})`;
      // 개구리: 꾸벅꾸벅 → 번쩍
      const ph=(t*.85)%1, droop=(ph<.78?inout(ph/.78):1-out((ph-.78)/.22))*sleep;
      const jp=prog(t,R+.05,.78), jy=-300*4*jp*(1-jp), ld=t-(R+.83), sq=ld>0?Math.exp(-ld*7)*Math.cos(ld*20)*.14:0, pre=Math.sin(prog(t,R,.1)*Math.PI)*.1;
      const idle=clamp(prog(t,3.1,.3)), bob=Math.abs(Math.sin(t*4.2))*-26*idle;
      $("#frog").style.transform=`translateY(${jy+bob+droop*10}px) rotate(${droop*7+Math.sin(jp*Math.PI)*-6}deg) scale(${1+sq+pre-Math.sin(jp*Math.PI)*.05},${1-sq-pre+Math.sin(jp*Math.PI)*.08})`;
      $("#fsh").style.transform=`scale(${1+jy/700+bob/300})`;
      const shock=wake*(1-clamp(prog(t,R+.95,.15)));
      lids.forEach(l=>l.style.opacity=sleep); whites.forEach(w=>{w.style.opacity=wake; w.style.transform=`scale(${1+shock*.12})`;});
      const bl=Math.sin(prog(t,4.4,.16)*Math.PI);
      pups.forEach(p=>p.style.transform=`translate(${lerp(8,shock?0:10,wake)}px,${shock*2}px) scale(${lerp(1,.5,shock)},${lerp(1,.5,shock)*(1-bl*.9)})`);
      $("#m1").style.opacity=sleep; $("#m2").style.opacity=shock>0?1:0; $("#m3").style.opacity=wake&&!shock?1:0;
      const bp=(t*.85)%1; $("#bub").style.transform=`scale(${sleep*(.25+.75*inout(bp<.78?bp/.78:1-(bp-.78)/.22))})`; $("#bub").style.opacity=sleep;
      const au=wake*(shock?1:.5+.5*Math.abs(Math.sin(t*4.2))); $("#al").style.transform=`rotate(${lerp(-8,150,au)}deg)`; $("#ar").style.transform=`rotate(${lerp(8,-150,au)}deg)`;
      $("#ex").style.opacity=shock*(1-clamp(prog(t,R+.3,.1))); $("#ex").style.transform=`translateY(${jy}px) scale(${.8+.25*out(prog(t,R+.05,.3))})`;
      // 문구
      const T=$("#t1"); if(t<R+.35){T.style.opacity=0; T.style.transform="none";} else {const b=back(prog(t,R+.35,.45)), pu=Math.sin(prog(t,4.9,.4)*Math.PI)*.05; T.style.opacity=clamp(prog(t,R+.35,.1)); T.style.transform=`scale(${lerp(.3,1,b)+pu+amp*Math.abs(sh)*.012}) rotate(${lerp(8,-2,out(prog(t,R+.35,.5)))}deg)`;}
      const c=out5(prog(t,R+.95,.45)); $("#sub").style.opacity=clamp(prog(t,R+.95,.2)); $("#sub").style.transform=`translateY(${(1-c)*40}px)`;
    };
  }, "m95")
}
