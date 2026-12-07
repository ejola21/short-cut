// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"marks\"></div>\n<div class=\"tag\">Q &amp; A · 17</div>\n<div id=\"shd\"></div>\n<div id=\"cw\"><div class=\"a\" id=\"card\">\n <div class=\"a f\" id=\"fq\"><div class=\"a big\" id=\"qb\">Q</div><div class=\"a ring\" id=\"rg\"></div><div class=\"a tx\" id=\"qt\"><span data-slot=\"q\" data-fit=\"720\">영상 첫 3초에<br>뭘 넣을까요?</span></div><div class=\"a dots\"><i></i><i></i><i></i></div><div class=\"a hint\" id=\"hn\"><span data-slot=\"hint\" data-fit=\"720\">답은 뒤에 있어요</span></div></div>\n <div class=\"a f\" id=\"fa\"><div class=\"a big\" id=\"ab\">A</div><div class=\"a ok\" id=\"ok\"></div><div class=\"a tx\" id=\"at\"><span data-slot=\"a\" data-fit=\"720\"><em>결론</em>부터<br>말하세요</span></div><div class=\"a ln\" id=\"ln\"></div><div class=\"a sub\" id=\"sb\"><span data-slot=\"sub\" data-fit=\"720\">이유는 뒤에 풀어도 늦지 않아요</span></div></div>\n</div></div>\n</div>",
  "defaults": {
    "q": "영상 첫 3초에|뭘 넣을까요?",
    "hint": "답은 뒤에 있어요",
    "a": "{결론}부터|말하세요",
    "sub": "이유는 뒤에 풀어도 늦지 않아요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const MK=[[690,170,250,14],[-40,560,300,-18],[880,1470,280,12],[120,1500,230,-15],[500,1540,170,8],[960,760,220,20]].map(([x,y,s,r])=>{const d=document.createElement("div"); d.className="a mk"; M.set(d,{left:x+"px",top:y+"px",fontSize:s+"px"}); $("#marks").appendChild(d); return {d,r};});
    const DOT=$$(".dots i"), card=$("#card"), FLIP=2.75;
    const fitH=()=>$$(".tx span").forEach(s=>{let fs=parseFloat(getComputedStyle(s).fontSize), n=0; while(s.offsetHeight>440&&n++<40){fs*=.95; s.style.fontSize=fs+"px";}});   // 줄이 많으면 높이에 맞게 더 줄인다
    fitH();
    M.render=t=>{ M.time=t;
      // 카드가 아래에서 올라와 자리 잡고, 뒤집히기 전에 좌우로 까딱거린다
      const inn=out5(prog(t,.1,.6)), sp=spring(prog(t,.1,.9)), wob=Math.sin((t-1.5)*5.2)*7*clamp(prog(t,1.5,.3))*(1-clamp(prog(t,FLIP-.2,.2)));
      const fk=inout(prog(t,FLIP,.6)), lift=Math.sin(fk*Math.PI), land=Math.sin(clamp((t-FLIP-.58)/.3)*Math.PI), fy=Math.sin(t*1.6)*8;
      card.style.transform=`translateY(${(1-inn)*1100+fy-lift*40}px) rotateZ(${lerp(-10,-2,inn)+fk*4+Math.sin(t*1.1)*.5}deg) rotateY(${180*fk+wob}deg) scale(${lerp(.8,1,sp)*(1+.07*lift-.035*land)})`;
      $("#shd").style.transform=`scaleX(${(.15+.85*Math.abs(Math.cos(fk*Math.PI)))*(1-.12*lift)})`; $("#shd").style.opacity=inn*(1-.4*lift);
      // 질문 면
      const qb=back(prog(t,.55,.45)); $("#qb").style.transform=`scale(${qb}) rotate(${lerp(-20,0,out(prog(t,.55,.5)))}deg)`; $("#qb").style.transformOrigin="20% 80%";
      const qt=out5(prog(t,.8,.5)); $("#qt").style.opacity=qt; $("#qt").style.transform=`translateY(${(1-qt)*50}px)`;
      const hn=out(prog(t,1.3,.4)); $("#hn").style.opacity=hn*(.6+.25*Math.sin(t*6)); $("#rg").style.transform=`rotate(${t*40}deg) scale(${back(prog(t,.7,.5))})`;
      DOT.forEach((d,i)=>{d.style.opacity=hn; d.style.transform=`translateY(${-16*Math.max(0,Math.sin(t*7-i*.9))}px)`;});
      // 답 면
      const ab=back(prog(t,FLIP+.5,.45)); $("#ab").style.transform=`scale(${ab}) rotate(${lerp(20,0,out(prog(t,FLIP+.5,.5)))}deg)`; $("#ab").style.transformOrigin="20% 80%";
      const at=out5(prog(t,FLIP+.68,.5)); $("#at").style.opacity=at; $("#at").style.transform=`translateY(${(1-at)*50}px) scale(${1+.03*Math.sin(clamp((t-FLIP-1.15)/.35)*Math.PI)})`; $("#at").style.transformOrigin="0 50%";
      const ok=spring(prog(t,FLIP+.95,.7)); $("#ok").style.transform=`scale(${ok*(1+.05*Math.sin(t*4))}) rotate(${lerp(-40,0,out(prog(t,FLIP+.95,.5)))}deg)`;
      $("#ln").style.transform=`scaleX(${out5(prog(t,FLIP+1.3,.45))})`; $("#ln").style.transformOrigin="0 50%";
      const sb=out5(prog(t,FLIP+1.4,.45)); $("#sb").style.opacity=sb*.78; $("#sb").style.transform=`translateY(${(1-sb)*30}px)`;
      // 바탕의 물음표가 뒤집히는 순간 느낌표로 바뀐다
      const sw=t>=FLIP+.3, pop=Math.sin(clamp((t-FLIP-.3)/.4)*Math.PI);
      MK.forEach((m,i)=>{m.d.textContent=sw?"!":"?"; m.d.style.color=sw?"#FF3F86":"#2E0F3A"; m.d.style.opacity=(sw?.3:.14)*clamp(prog(t,.2+i*.08,.4));
        m.d.style.transform=`translateY(${Math.sin(t*1.2+i*1.7)*16}px) rotate(${m.r+Math.sin(t*.9+i)*6}deg) scale(${1+.35*pop})`;});
    };
    // 글꼴이 늦게 불려 와도 글자 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['900 40px "Pretendard"','600 40px "Pretendard"','700 40px "Galmuri11"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); fitH(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m17")
}
