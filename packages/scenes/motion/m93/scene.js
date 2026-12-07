// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"dots\"></div><div id=\"halo\"></div><div id=\"ring\"></div>\n<div id=\"floor\"></div><div id=\"sh\"></div>\n<div class=\"c top\" id=\"top\"><span data-slot=\"top\" data-fit=\"900\">기다리던 소식</span></div>\n<div class=\"c t1\" id=\"t1\"><span data-slot=\"t1\" data-fit=\"920\">도착<em>했어요</em>!</span></div>\n<div class=\"c sub\" id=\"sub\"><span id=\"subt\" data-slot=\"sub\" data-fit=\"900\">이번 주 신상품이 왔어요</span></div><div id=\"ul\"></div>\n<div class=\"puff\" id=\"p1\" style=\"left:210px\"></div><div class=\"puff\" id=\"p2\" style=\"left:750px\"></div>\n<svg class=\"shk\" id=\"k1\" style=\"left:170px\" viewBox=\"0 0 70 150\"><path d=\"M50 14 Q14 44 44 76 Q66 108 26 138\"/></svg><svg class=\"shk\" id=\"k2\" style=\"left:840px\" viewBox=\"0 0 70 150\"><path d=\"M20 14 Q56 44 26 76 Q4 108 44 138\"/></svg>\n<div id=\"wrap\">\n <div class=\"a\" id=\"ch\"><div class=\"a wing\" id=\"wl\" style=\"left:-38px;transform-origin:70% 14%\"></div><div class=\"a wing\" id=\"wr\" style=\"left:276px;transform-origin:30% 14%\"></div>\n  <div class=\"a tf\" style=\"transform:rotate(-34deg)\"></div><div class=\"a tf\" style=\"transform:rotate(34deg)\"></div><div class=\"a tf\" style=\"top:-64px\"></div>\n  <div class=\"a body\"></div><div class=\"a chk\" style=\"left:34px\"></div><div class=\"a chk\" style=\"left:238px\"></div>\n  <div class=\"a eye\" style=\"left:84px\"></div><div class=\"a eye\" style=\"left:204px\"></div>\n  <svg class=\"a beak\" id=\"bk\" viewBox=\"0 0 64 50\"><path d=\"M6 8 Q32 -2 58 8 Q46 44 32 44 Q18 44 6 8Z\"/></svg></div>\n <div class=\"a front\"><svg class=\"a up\" viewBox=\"0 0 130 110\"><path d=\"M32 100 V26 M10 48 L32 22 L54 48 M98 100 V26 M76 48 L98 22 L120 48\"/></svg>\n  <div class=\"a lab\"><i></i><b><span data-slot=\"tag\" data-fit=\"186\">오늘 도착</span></b></div></div>\n <div class=\"a flap\" id=\"fl\" style=\"left:-4px;transform-origin:23px 23px\"></div><div class=\"a flap\" id=\"fr\" style=\"left:258px;transform-origin:243px 23px\"></div>\n</div>\n<div id=\"cfs\"></div>\n</div>",
  "defaults": {
    "top": "기다리던 소식",
    "t1": "도착{했어요}!",
    "sub": "이번 주 신상품이 왔어요",
    "tag": "오늘 도착"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const rnd=M.rand(93), COL=["#FFE14D","#fff","#3A1030","#7CF0D0","#FFB81F"];
    const cfs=[...Array(18)].map((_,i)=>{const e=document.createElement("div"); e.className="cf"; e.style.background=COL[i%5]; $("#cfs").appendChild(e); return {e,vx:(rnd()-.5)*1300,vy:-1500-rnd()*900,r:rnd()*360,sp:(rnd()-.5)*900};});
    const eyes=$$(".eye");
    M.render=t=>{
      $("#dots").style.backgroundPosition=`${t*14}px ${t*-10}px`;
      // 1) 상자가 통 떨어진다
      const f=prog(t,.1,.5), fy=-1800*(1-f*f), ld=t-.6, sq=ld>0?Math.exp(-ld*7)*Math.cos(ld*21)*.17:0;
      // 2) 들썩들썩
      const h1=Math.sin(prog(t,1.0,.26)*Math.PI), h2=Math.sin(prog(t,1.36,.28)*Math.PI), hop=h1*44+h2*66;
      const kick=Math.sin(prog(t,1.7,.3)*Math.PI)*.07, idle=clamp(prog(t,2.4,.4));
      $("#wrap").style.transform=`translateY(${fy-hop}px) rotate(${h1*-5+h2*6+Math.sin(t*2.3)*.7*idle}deg) scale(${1+sq+kick},${1-sq-kick})`;
      $("#sh").style.transform=`scale(${lerp(.3,1,f)*(1-hop/260)})`; $("#sh").style.opacity=.3*f;
      [["#p1",-1],["#p2",1]].forEach(([s,d])=>{const k=out5(prog(t,.6,.5)); $(s).style.transform=`translate(${d*k*130}px,${-k*30}px) scale(${.4+k})`; $(s).style.opacity=t<.6?0:(1-k)*.9;});
      [["#k1",-1],["#k2",1]].forEach(([s,d])=>{const on=clamp(prog(t,.95,.1))*(1-clamp(prog(t,1.62,.1))); $(s).style.opacity=on; $(s).style.transform=`translate(${d*(h1+h2)*16}px,${-hop*.5}px) scaleY(${.8+.2*Math.sin(t*30)})`;});
      // 3) 뚜껑이 열리고 캐릭터가 튀어나온다
      const fo=back(prog(t,1.68,.36)), fw=Math.sin(t*3.2)*3*idle;
      $("#fl").style.transform=`rotate(${-fo*126-fw}deg)`; $("#fr").style.transform=`rotate(${fo*126+fw}deg)`;
      const up=spring(prog(t,1.78,.85)), bob=Math.sin(t*3)*9*idle;
      $("#ch").style.transform=`translateY(${-326*up+bob}px) scale(${lerp(1.08,1,up)},${lerp(.78,1,up)+Math.sin(prog(t,1.78,.3)*Math.PI)*.14})`;
      const w=back(prog(t,2.02,.4)), wv=Math.sin(t*7.5)*13*w;
      $("#wl").style.transform=`rotate(${w*132+wv}deg)`; $("#wr").style.transform=`rotate(${-w*132+wv}deg)`;
      const bl=Math.max(Math.sin(prog(t,3.5,.18)*Math.PI),Math.sin(prog(t,4.9,.18)*Math.PI)), wide=Math.sin(prog(t,1.9,.5)*Math.PI)*.16;
      eyes.forEach(e=>e.style.transform=`scale(${1+wide},${(1+wide)*(1-bl*.9)})`);
      $("#bk").style.transform=`scaleY(${1+.22*Math.abs(Math.sin(t*7.5))*clamp(prog(t,2.0,.2))})`;
      const hk=back(prog(t,1.82,.5)); $("#halo").style.transform=`scale(${hk})`;
      const rk=out5(prog(t,1.82,.8)); $("#ring").style.transform=`scale(${lerp(.4,1.5,rk)})`; $("#ring").style.opacity=t<1.82?0:1-rk;
      cfs.forEach(c=>{const u=t-1.78; if(u<0){c.e.style.opacity=0;c.e.style.transform="none";return;} const x=c.vx*u*(1-u*.22), y=c.vy*u+1700*u*u; c.e.style.opacity=clamp(1.5-u)*clamp(u*20); c.e.style.transform=`translate(${x}px,${y}px) rotate(${c.r+c.sp*u}deg)`;});
      // 4) 문구
      const a=out5(prog(t,.75,.45)); $("#top").style.opacity=clamp(prog(t,.75,.25)); $("#top").style.transform=`translateY(${(1-a)*30}px)`;
      const b=back(prog(t,2.15,.45)), pu=Math.sin(prog(t,4.3,.4)*Math.PI)*.05;
      $("#t1").style.opacity=clamp(prog(t,2.15,.1)); $("#t1").style.transform=t<2.15?"none":`scale(${lerp(.3,1,b)+pu}) rotate(${lerp(-12,-3,out(prog(t,2.15,.5)))}deg)`;   // 나오기 전에는 그대로 둔다(글자 폭을 잴 때 줄어든 채로 재지 않게)
      const c=out5(prog(t,2.8,.45)); $("#sub").style.opacity=clamp(prog(t,2.8,.2)); $("#sub").style.transform=`translateY(${(1-c)*40}px)`;
      const uw=$("#subt").getBoundingClientRect().width/($("#stage").getBoundingClientRect().width/1080)*out5(prog(t,3.2,.5)); $("#ul").style.width=uw+"px"; $("#ul").style.marginLeft=(-uw/2)+"px";
    };
  }, "m93")
}
