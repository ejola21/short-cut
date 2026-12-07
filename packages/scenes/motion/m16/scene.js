// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"rays\"></div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"920\">이번 달 인기 메뉴 TOP 3</div><div class=\"hb\" id=\"hb\"></div>\n<div id=\"nw\">\n <div class=\"a num\"><b>3</b><span data-slot=\"unit\">위</span></div>\n <div class=\"a num\"><b>2</b><span data-slot=\"unit\">위</span></div>\n <div class=\"a num one\"><b>1</b><span data-slot=\"unit\">위</span></div>\n</div>\n<div id=\"tw\"><div class=\"a ti\"><span data-slot=\"r3\" data-fit=\"920\">아메리카노</span></div><div class=\"a ti\"><span data-slot=\"r2\" data-fit=\"920\">바닐라 라떼</span></div><div class=\"a ti\"><span data-slot=\"r1\" data-fit=\"920\">딸기 케이크</span></div></div>\n<div class=\"ub\" id=\"ub\"></div>\n<div class=\"mini\" id=\"m2\" style=\"top:1352px\"><b>2<span data-slot=\"unit\">위</span></b><span data-slot=\"r2\" data-fit=\"590\">바닐라 라떼</span></div>\n<div class=\"mini\" id=\"m3\" style=\"top:1456px\"><b>3<span data-slot=\"unit\">위</span></b><span data-slot=\"r3\" data-fit=\"590\">아메리카노</span></div>\n<svg id=\"crown\" viewBox=\"0 0 230 160\"><polygon points=\"18,146 6,44 66,90 115,12 164,90 224,44 212,146\" fill=\"#F6F1E4\" stroke=\"#15151A\" stroke-width=\"10\" stroke-linejoin=\"round\"/><circle cx=\"6\" cy=\"40\" r=\"15\" fill=\"#FFC42E\" stroke=\"#15151A\" stroke-width=\"8\"/><circle cx=\"115\" cy=\"12\" r=\"15\" fill=\"#FFC42E\" stroke=\"#15151A\" stroke-width=\"8\"/><circle cx=\"224\" cy=\"40\" r=\"15\" fill=\"#FFC42E\" stroke=\"#15151A\" stroke-width=\"8\"/></svg>\n</div>",
  "defaults": {
    "hd": "이번 달 인기 메뉴 TOP 3",
    "r3": "아메리카노",
    "r2": "바닐라 라떼",
    "r1": "딸기 케이크",
    "unit": "위"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const NUM=$$(".num"), TI=$$(".ti"), T=[.25,1.75,3.15];                  // 3위·2위·1위가 올라오는 시각
    M.render=t=>{ M.time=t;
      const h=out5(prog(t,.05,.45)); $("#hd").style.opacity=h; $("#hd").style.transform=`translateY(${(1-h)*-30}px)`; $("#hb").style.transform=`scaleX(${out5(prog(t,.3,.5))})`;
      // 큰 숫자는 아래에서 밀고 올라오고(앞 숫자를 위로 밀어냄), 제목은 옆에서 미끄러져 들어온다
      let p=-1, q=-1; T.forEach(s=>{p+=back(prog(t,s,.5)); q+=out5(prog(t,s+.14,.5));});
      NUM.forEach((n,i)=>{const d=i-p, land=Math.sin(clamp((t-T[i]-.42)/.3)*Math.PI);
        n.style.transform=`translateY(${d*780}px) scale(${1+.05*land+.008*Math.sin(t*2.4)}) rotate(${Math.sin(t*1.3+i)*.8}deg)`; n.style.opacity=clamp(1.6-Math.abs(d)*1.6);});
      TI.forEach((e,i)=>{const d=i-q; e.style.transform=`translateX(${d*1000}px)`; e.style.opacity=clamp(1.5-Math.abs(d)*1.5);});
      // 1위: 뒤에서 빛살이 돌고 왕관이 톡 얹힌다
      const g=out(prog(t,3.45,.7)); $("#rays").style.opacity=g; $("#rays").style.transform=`rotate(${t*9}deg) scale(${lerp(.6,1,g)})`;
      const c=spring(prog(t,3.62,.8)); $("#crown").style.transform=`translateY(${(1-out5(prog(t,3.62,.35)))*-200}px) scale(${lerp(.3,1,c)}) rotate(${-9+Math.sin(t*2.2)*2.5}deg)`; $("#crown").style.opacity=clamp(prog(t,3.62,.1));
      const u=out5(prog(t,3.95,.5))*(300+14*Math.sin(t*4)); $("#ub").style.width=u+"px"; $("#ub").style.left=(540-u/2)+"px";
      // 아래에 2위·3위가 작게 다시 정리된다
      [["#m2",4.35],["#m3",4.55]].forEach(([id,s])=>{const k=out5(prog(t,s,.45)); $(id).style.opacity=k; $(id).style.transform=`translateY(${(1-k)*34}px)`;});
    };
    // 글꼴이 늦게 불려 와도 글자 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['900 40px "Pretendard"','800 40px "Pretendard"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m16")
}
