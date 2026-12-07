// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"glow\" id=\"glow\"></div>\n<div class=\"lab\" id=\"lab\">LOCK SCREEN · 26</div>\n<svg class=\"vib\" id=\"vl\" style=\"left:36px\" viewBox=\"0 0 90 300\"><path d=\"M70 40a160 160 0 0 0 0 220\"/><path d=\"M30 10a220 220 0 0 0 0 280\"/></svg>\n<svg class=\"vib\" id=\"vr\" style=\"left:954px\" viewBox=\"0 0 90 300\"><path d=\"M20 40a160 160 0 0 1 0 220\"/><path d=\"M60 10a220 220 0 0 1 0 280\"/></svg>\n<div class=\"ph\" id=\"ph\"><div class=\"a wall\"></div><div class=\"a sun\" id=\"sun\"></div>\n <div class=\"a hill\" style=\"left:-260px;top:1090px;width:760px;height:560px\"></div><div class=\"a hill\" style=\"left:300px;top:1150px;width:860px;height:520px;background:#1F0D33\"></div>\n <svg class=\"a lock\" id=\"lock\" viewBox=\"0 0 48 56\"><path d=\"M12 24V16a12 12 0 0 1 24 0V24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"6\"/><rect x=\"4\" y=\"24\" width=\"40\" height=\"30\" rx=\"8\" fill=\"#fff\"/></svg>\n <div class=\"a day\" id=\"day\" data-slot=\"day\" data-fit=\"660\">11월 14일 토요일</div>\n <div class=\"a clk\" id=\"clk\"></div>\n <div class=\"a nt\"><div class=\"a ni\" style=\"background:#FF8A3D\"><svg viewBox=\"0 0 100 100\"><rect x=\"22\" y=\"30\" width=\"56\" height=\"40\" rx=\"8\" fill=\"#fff\"/><path d=\"M24 34L50 54L76 34\" fill=\"none\" stroke=\"#FF8A3D\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div><div class=\"a na\" data-slot=\"a1\" data-fit=\"460\">문의</div><div class=\"a nb\" data-slot=\"b1\" data-fit=\"510\">오늘 예약 되나요?</div><i class=\"a nd\"></i></div>\n <div class=\"a nt\"><div class=\"a ni\" style=\"background:#E0486A\"><svg viewBox=\"0 0 100 100\"><path fill=\"#fff\" d=\"M50 76C30 61 22 51 22 40C22 31 29 25 37 25C43 25 47 28 50 33C53 28 57 25 63 25C71 25 78 31 78 40C78 51 70 61 50 76Z\"/></svg></div><div class=\"a na\" data-slot=\"a2\" data-fit=\"460\">좋아요</div><div class=\"a nb\" data-slot=\"b2\" data-fit=\"510\">밤사이 128개 늘었어요</div><i class=\"a nd\"></i></div>\n <div class=\"a nt\"><div class=\"a ni\" style=\"background:#FFD9A0\"><svg viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"40\" r=\"14\" fill=\"#3A1A4E\"/><path d=\"M24 80a26 26 0 0 1 52 0z\" fill=\"#3A1A4E\"/></svg></div><div class=\"a na\" data-slot=\"a3\" data-fit=\"460\">새 구독자</div><div class=\"a nb\" data-slot=\"b3\" data-fit=\"510\">오늘만 12명 늘었어요</div><i class=\"a nd\"></i></div>\n <div class=\"a hb\"></div><div class=\"a shine\" id=\"shine\"></div><div class=\"a off\" id=\"off\"></div></div>\n</div>",
  "defaults": {
    "clk": "8:30",
    "day": "11월 14일 토요일",
    "a1": "문의",
    "b1": "오늘 예약 되나요?",
    "a2": "좋아요",
    "b2": "밤사이 128개 늘었어요",
    "a3": "새 구독자",
    "b3": "오늘만 12명 늘었어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const CLK=M.txt("clk","8:30"), clk=$("#clk"), ci=CLK.indexOf(":");
    clk.innerHTML=ci<0?`<span>${M.esc(CLK)}</span>`:`<span>${M.esc(CLK.slice(0,ci))}</span><span id="col" style="position:relative;top:-.07em">:</span><span>${M.esc(CLK.slice(ci+1))}</span>`;
    const layout=()=>{clk.style.fontSize="260px"; const r=document.createRange(); r.selectNodeContents(clk); let fs=260,n=0; while(r.getBoundingClientRect().width>670&&n++<70){fs*=.95; clk.style.fontSize=fs+"px";}};   // 긴 시계 글자는 줄인다
    layout();
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); layout(); s.classList.remove("nofx");};
    M.wait(Promise.all(["900","800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가")).concat(document.fonts.load("700 10px Galmuri11","1"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    const cards=$$(".nt"), T=[1.15,2.25,3.35];                                    // 알림이 올라오는 시각
    M.render=t=>{ M.time=t;
      $("#lab").style.opacity=.5*prog(t,.05,.3);
      // 알림이 올 때마다 폰이 드르륵 떨린다
      let buzz=0, en=0; T.forEach(x=>{const d=t-x; if(d>0){buzz+=Math.exp(-7*d)*Math.sin(d*75); en+=Math.exp(-3.2*d);}});
      const p=out5(prog(t,.05,.6)); $("#ph").style.transform=`translate(${buzz*10}px,${(1-p)*160}px) rotate(${.7*Math.sin(t*.9)+buzz*.5}deg)`; $("#ph").style.opacity=clamp(prog(t,.05,.2));
      const wake=inout(prog(t,.45,.4)); $("#off").style.opacity=1-wake;
      $("#glow").style.opacity=wake*(.42+.5*clamp(en)+.06*Math.sin(t*2)); $("#glow").style.transform=`scale(${1+.06*clamp(en)})`;
      ["#vl","#vr"].forEach((s,i)=>{$(s).style.opacity=clamp(en*1.1-.12); $(s).style.transform=`translateX(${(i?1:-1)*(1-clamp(en))*26+buzz*8}px)`;});
      // 화면이 켜지면 시계와 날짜가 떠오르고, 해가 천천히 뜬다
      const c=out5(prog(t,.5,.6)); clk.style.transform=`translateY(${(1-c)*30}px) scale(${lerp(.9,1,c)})`; clk.style.opacity=c;
      const dd=out5(prog(t,.62,.5)); $("#day").style.opacity=.92*dd; $("#lock").style.opacity=dd; $("#lock").style.transform=`translateY(${-6*Math.sin(clamp((t-.7)/.4)*Math.PI)}px)`;
      const col=$("#col"); if(col) col.style.opacity=t<.9?1:.35+.65*(Math.sin(t*Math.PI*2)>0?1:0);
      $("#sun").style.transform=`translateY(${lerp(170,-40,t/6)}px) scale(${1+.02*Math.sin(t*2)})`;
      // 알림이 아래에서 올라와 맨 아래 자리에 앉고, 먼저 온 것은 위로 밀린다
      cards.forEach((el,i)=>{const k=spring(prog(t,T[i],.75)), o=clamp(prog(t,T[i],.1)); let push=0; for(let j=i+1;j<3;j++) push+=back(prog(t,T[j],.5));
        const wv=Math.sin(clamp((t-(4.5+(2-i)*.14))/.4)*Math.PI);
        el.style.transform=`translateY(${(1-k)*520-push*230}px) scale(${1-.025*push+.035*wv})`; el.style.opacity=o*(1-.1*push); el.style.borderColor=`rgba(255,255,255,${.26+.5*wv})`;
        el.querySelector(".nd").style.transform=`scale(${.8+.3*Math.sin(t*4.5-i)})`;});
      const sh=prog(t,4.55,.75); $("#shine").style.left=lerp(-420,900,sh)+"px"; $("#shine").style.opacity=sh>0&&sh<1?1:0;
    };
  }, "m26")
}
