// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"blob1\"></div><div id=\"blob2\"></div>\n<div class=\"c top\" id=\"top\"><span data-slot=\"top\" data-fit=\"940\">값만 바꾸면 <em>바로</em> 달라져요</span></div>\n<div id=\"ed\"><div class=\"a eh\"><i style=\"left:34px\"></i><i style=\"left:74px\"></i><i style=\"left:114px\"></i></div>\n <div class=\"a\" id=\"code\">\n  <div class=\"ln\"><span class=\"no\">1</span><span class=\"lw\"><span class=\"ob\" id=\"ob\"></span> {</span></div>\n  <div class=\"ln\" id=\"L2\"><div class=\"hl\"></div><span class=\"no\">2</span><span class=\"lw\"><span class=\"ky\" id=\"k1\"></span>: <i class=\"sw\" id=\"sw\"></i><span class=\"st\">\"<span class=\"vv\" id=\"v1\"></span><i class=\"cur\" id=\"cu1\"></i>\"</span>;</span></div>\n  <div class=\"ln\" id=\"L3\"><div class=\"hl\"></div><span class=\"no\">3</span><span class=\"lw\"><span class=\"ky\" id=\"k2\"></span>: <span class=\"st\">\"<span class=\"vv\" id=\"v2\"></span><i class=\"cur\" id=\"cu2\"></i>\"</span>;</span></div>\n  <div class=\"ln\"><span class=\"no\">4</span><span class=\"lw\">}</span></div>\n </div></div>\n<div id=\"wire\"></div><div id=\"dot\"></div>\n<div id=\"pv\"><div class=\"a chip\"><span data-slot=\"pv\" data-fit=\"300\">미리보기</span></div><div class=\"a\" id=\"ring\"></div>\n <div class=\"a bw\"><div id=\"btn\"><div class=\"a fill\" id=\"f1\"></div><div class=\"a fill\" id=\"f2\"></div><span id=\"bl\"></span><div class=\"a sel\"><i style=\"left:0;top:0\"></i><i style=\"left:100%;top:0\"></i><i style=\"left:0;top:100%\"></i><i style=\"left:100%;top:100%\"></i></div></div></div></div>\n<div class=\"c last\" id=\"last\"><span data-slot=\"last\" data-fit=\"900\">고친 만큼 바로 보여요</span></div>\n</div>",
  "defaults": {
    "top": "값만 바꾸면 {바로} 달라져요",
    "obj": "단추",
    "k1": "색",
    "c1": "회색",
    "c2": "빨강",
    "k2": "글자",
    "b1": "단추",
    "b2": "지금 신청",
    "pv": "미리보기",
    "last": "고친 만큼 바로 보여요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const T={obj:M.txt("obj","단추"),k1:M.txt("k1","색"),c1:M.txt("c1","회색"),c2:M.txt("c2","빨강"),k2:M.txt("k2","글자"),b1:M.txt("b1","단추"),b2:M.txt("b2","지금 신청")};
    /* 색 이름 → 실제 색. 모르는 이름이면 처음 것은 회색, 고친 것은 빨강으로 보여 준다(#RRGGBB 도 받음) */
    const CM={"빨강":"#FF4B3A","빨간":"#FF4B3A","주황":"#FF8A1F","노랑":"#FFC93C","노란":"#FFC93C","초록":"#1FB36B","연두":"#8BD94A","파랑":"#2F6BFF","파란":"#2F6BFF","하늘":"#3DB8FF","남색":"#243B8F","보라":"#8B4DFF","분홍":"#FF5FA2","검정":"#1A1A22","검은":"#1A1A22","까만":"#1A1A22","회색":"#9AA0AE","흰색":"#F4F2FA","하얀":"#F4F2FA","민트":"#2CCFB0","갈색":"#9A5B34","red":"#FF4B3A","orange":"#FF8A1F","yellow":"#FFC93C","green":"#1FB36B","blue":"#2F6BFF","purple":"#8B4DFF","pink":"#FF5FA2","black":"#1A1A22","gray":"#9AA0AE","white":"#F4F2FA"};
    const col=(s,d)=>{s=s.trim().toLowerCase(); if(/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(s)) return s; return CM[s]||CM[s.replace(/색$/,"")]||d;};
    const lum=h=>{h=h.replace("#",""); if(h.length===3) h=[...h].map(c=>c+c).join(""); const n=parseInt(h,16); return (.299*(n>>16&255)+.587*(n>>8&255)+.114*(n&255))/255;};
    const CA=col(T.c1,"#9AA0AE"), CB=col(T.c2,"#FF4B3A"), ink=c=>lum(c)>.68?"#171228":"#fff";
    $("#ob").textContent=T.obj; $("#k1").textContent=T.k1; $("#k2").textContent=T.k2;
    const v1=$("#v1"), v2=$("#v2"), bl=$("#bl"), code=$("#code");
    /* 글자 폭은 글꼴이 다 온 뒤에 잰다: 가장 긴 경우에도 창과 단추 안에 들어오게 글자 크기를 한 번 정해 둔다 */
    const layout=()=>{code.style.fontSize="64px"; let mw=1;
      [[T.c1,T.b1],[T.c2,T.b2]].forEach(([a,b])=>{v1.textContent=a; v2.textContent=b; $$(".lw").forEach(e=>mw=Math.max(mw,e.offsetWidth));});
      code.style.fontSize=Math.min(64,64*780/mw)+"px";
      bl.style.fontSize="88px"; mw=1; [T.b1,T.b2].forEach(s=>{bl.textContent=s; mw=Math.max(mw,bl.offsetWidth);}); bl.style.fontSize=Math.min(88,88*600/mw)+"px";};
    /* 고쳐 쓰기: s 에 값이 통째로 선택되고, 첫 글자를 치는 순간 옛 값이 사라지며 새 값이 한 글자씩 들어온다 */
    const mk=(s,a,b)=>{const B=[...b], tt=clamp(.7/B.length,.07,.2), typ=s+.45; return {s,a,B,tt,typ,done:typ+B.length*tt};};
    const E1=mk(1.3,T.c1,T.c2), E2=mk(3.0,T.b1,T.b2), W=E1.done+.24;
    const cur=(e,t)=>{if(t<e.typ) return {str:e.a,k:0,sel:clamp(prog(t,e.s,.3))}; const k=Math.min(e.B.length,Math.floor((t-e.typ)/e.tt)+1); return {str:e.B.slice(0,k).join(""),k,sel:0};};
    const EV=[E1.done,...E2.B.map((_,i)=>E2.typ+i*E2.tt)];
    M.render=t=>{
      $("#blob1").style.transform=`translate(${Math.sin(t*.7)*30}px,${Math.cos(t*.6)*24}px)`; $("#blob2").style.transform=`translate(${Math.cos(t*.5)*-30}px,${Math.sin(t*.8)*24}px)`;
      const a=out5(prog(t,.1,.5)); $("#top").style.opacity=clamp(prog(t,.1,.25)); $("#top").style.transform=`translateY(${(1-a)*-40}px)`;
      const ek=back(prog(t,.2,.55)); $("#ed").style.transform=`translateY(${(1-ek)*-140}px)`; $("#ed").style.opacity=clamp(prog(t,.2,.15));
      $$(".ln").forEach((l,i)=>{const k=out(prog(t,.45+i*.09,.3)); l.style.opacity=k; l.style.transform=`translateX(${(1-k)*-30}px)`;});
      // 위쪽 코드: 값 두 개를 차례로 고쳐 쓴다
      const c1=cur(E1,t), c2=cur(E2,t), blink=Math.sin(t*13)>-.2?1:0;
      v1.textContent=c1.str; v2.textContent=c2.str;
      v1.style.background=c1.sel?`rgba(127,219,255,${.6*c1.sel})`:"none"; v2.style.background=c2.sel?`rgba(127,219,255,${.6*c2.sel})`:"none";
      const on1=t>=E1.s-.2&&t<E1.done+.55, on2=t>=E2.s-.2;
      $("#L2 .hl").style.opacity=on1?clamp(prog(t,E1.s-.2,.15)):0; $("#L3 .hl").style.opacity=on2?clamp(prog(t,E2.s-.2,.15)):0;
      $("#cu1").style.opacity=on1?(t>=E1.typ&&t<E1.done?1:blink):0; $("#cu2").style.opacity=on2?(t>=E2.typ&&t<E2.done?1:blink):0;
      const wp=out(prog(t,W,.42)), now=wp>.5?CB:CA;
      $("#sw").style.background=t>=E1.done?CB:CA; $("#sw").style.transform=`scale(${1+Math.sin(prog(t,E1.done,.3)*Math.PI)*.35})`;
      // 바뀐 값이 아래로 전해진다
      const le=EV.reduce((m,e)=>e<=t?e:m,-9), dp=prog(t,le,.22); $("#wire").style.backgroundPosition=`0 ${t*40}px`; $("#wire").style.opacity=.7*clamp(prog(t,.7,.3));
      $("#dot").style.opacity=dp>0&&dp<1?1:0; $("#dot").style.transform=`translateY(${dp*74}px) scale(${1+Math.sin(dp*Math.PI)*.4})`;
      // 아래 미리보기: 단추 색과 글자가 그때마다 바뀐다
      const pk=back(prog(t,.4,.55)); $("#pv").style.transform=`translateY(${(1-pk)*160}px)`; $("#pv").style.opacity=clamp(prog(t,.4,.15));
      bl.textContent=c2.str; bl.style.color=ink(now);
      $("#f1").style.background=CA; $("#f2").style.background=CB; $("#f2").style.clipPath=`circle(${wp*560}px at 50% 50%)`;
      const lk=c2.k>0?E2.typ+(c2.k-1)*E2.tt:-9, bump=Math.sin(prog(t,W,.45)*Math.PI)*.13+(lk>0?Math.exp(-(t-lk)*12)*.07:0)+Math.sin(prog(t,E2.done+.3,.4)*Math.PI)*.08;
      $("#btn").style.transform=`scale(${back(prog(t,.75,.45))*(1+bump)})`;
      $(".sel").style.opacity=.9*clamp(prog(t,1.0,.3))*(1-clamp(prog(t,E2.done+.9,.4)));
      const rk=out5(prog(t,W,.7)); $("#ring").style.borderColor=CB; $("#ring").style.transform=`scale(${lerp(.6,2.6,rk)},${lerp(.5,1.5,rk)})`; $("#ring").style.opacity=t<W?0:(1-rk)*.8;
      const c=out5(prog(t,E2.done+.35,.45)); $("#last").style.opacity=clamp(prog(t,E2.done+.35,.2)); $("#last").style.transform=`translateY(${(1-c)*36}px)`;
    };
    M.defer();
    Promise.all(['900 20px "Pretendard"','800 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{layout(); M.finish(); M.render(M.time||0);});
    layout();
  }, "m100")
}
