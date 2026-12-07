// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"deco\"></div><div class=\"k\">NOW SPINNING · 53</div>\n<div id=\"deck\"><div class=\"a plat\"></div><div class=\"a ring\" id=\"ring\"></div>\n <div class=\"a\" id=\"rec\"><div class=\"a spin\" id=\"spin\"><div class=\"a mark\"></div><div class=\"a label\" id=\"label\"><div class=\"a lt\" data-slot=\"lab\" data-fit=\"170\">A면</div><div class=\"a lb\"></div><div class=\"a hole\"></div></div></div><div class=\"a sheen\" id=\"sheen\"></div></div>\n <div class=\"a rpm\">33</div><div class=\"a led\" id=\"led\"></div><div class=\"a base\"></div>\n <div class=\"a\" id=\"arm\"><div class=\"a cw\"></div><div class=\"a rod\"></div><div class=\"a head\"><i></i></div></div><div class=\"a cap\"></div></div>\n<div id=\"lyrics\"><div id=\"hdw\"><div class=\"a eq\"><i style=\"left:0\"></i><i style=\"left:20px\"></i><i style=\"left:40px\"></i><i style=\"left:60px\"></i></div><div class=\"a hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"800\">지금 재생 중</div></div>\n<div class=\"ln\" style=\"top:1212px\"><div class=\"a md\"><i></i></div><div class=\"a tx\" data-slot=\"l1\" data-fit=\"840\">바늘을 올리면</div></div>\n<div class=\"ln\" style=\"top:1352px\"><div class=\"a md\"><i></i></div><div class=\"a tx\" data-slot=\"l2\" data-fit=\"840\">이야기가</div></div>\n<div class=\"ln\" style=\"top:1492px\"><div class=\"a md\"><i></i></div><div class=\"a tx\" data-slot=\"l3\" data-fit=\"840\"><em>시작돼요</em></div></div></div>\n</div>",
  "defaults": {
    "hd": "지금 재생 중",
    "l1": "바늘을 올리면",
    "l2": "이야기가",
    "l3": "{시작돼요}",
    "lab": "A면"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 글꼴이 다 온 뒤에 넘치는 글자를 한 번 더 맞춘다(움직임 값과 상관없이 폭을 잰다)
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    M.defer();
    Promise.all(['900 20px "Pretendard"','600 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
    const deck=$("#deck"), rec=$("#rec"), spin=$("#spin"), arm=$("#arm"), ring=$("#ring"), eqs=$$(".eq i"), lns=$$(".ln");
    const W=200, TD=1.7, BT=.4, LT=[2.2,3.0,3.8], EV=[TD].concat(LT);   // 판 속도(도/초), 바늘이 닿는 때, 박자, 글줄이 뜨는 때
    M.render=t=>{ M.time=t;
      // 턴테이블이 올라오고 판이 내려앉는다
      const d=spring(prog(t,.05,.9)); deck.style.transform=`translateY(${(1-out5(prog(t,.05,.6)))*260}px) scale(${lerp(.92,1,d)})`; deck.style.opacity=clamp(prog(t,.05,.2));
      const rk=out5(prog(t,.3,.5)); rec.style.transform=`translateY(${(1-rk)*-110}px) scale(${lerp(1.12,1,rk)})`; rec.style.opacity=clamp(prog(t,.3,.15));
      // 판이 천천히 돌기 시작해 일정한 빠르기로 돈다
      const tau=Math.max(0,t-.7), ang=tau<.8?W*tau*tau/1.6:W*(tau-.4); spin.style.transform=`rotate(${ang}deg)`; $("#sheen").style.transform=`rotate(${Math.sin(t*1.3)*5}deg)`;
      // 박자(바늘이 닿은 뒤 0.4초마다)
      const bt=(t-TD)/BT, ph=bt-Math.floor(bt), hit=t>=TD?Math.exp(-ph*5):0;
      // 바늘: 들려서 판 위로 옮겨 간 뒤 내려앉고, 안쪽으로 아주 천천히 흘러간다
      const sw=inout(prog(t,.95,.6)), lift=inout(prog(t,.85,.2))*(1-inout(prog(t,1.52,.18))), th=lerp(-6,23,sw)+clamp((t-TD)/4.3)*4+(t>TD?Math.sin(t*7)*.3:0);
      arm.style.transform=`rotate(${th}deg) scale(${1+lift*.04})`; arm.style.filter=`drop-shadow(${8+lift*18}px ${12+lift*24}px ${6+lift*10}px rgba(0,0,0,.5))`;
      $("#label").style.transform=`scale(${1+hit*.04})`;
      $("#led").style.background=t>=TD?"#E4472B":"#4C3B2E"; $("#led").style.boxShadow=t>=TD?`0 0 ${10+hit*16}px #E4472B`:"none";
      // 바늘이 닿을 때와 글줄이 뜰 때마다 판 둘레로 고리가 퍼진다
      let rs=0, ro=0; EV.forEach(e=>{const k=prog(t,e,.55); if(t>=e&&k<1){rs=out(k); ro=1-k;}}); ring.style.transform=`scale(${1+rs*.085})`; ring.style.opacity=ro*.9;
      $("#deco").style.transform=`scale(${1+hit*.02}) rotate(${t*6}deg)`;
      // 작은 윗줄과 춤추는 막대
      const h=out5(prog(t,1.75,.4)); $("#hdw").style.opacity=h; $("#hdw").style.transform=`translateX(${(1-h)*-40}px)`;
      eqs.forEach((b,i)=>{const v=.22+.34*(.5+.5*Math.sin(t*9+i*1.9))+hit*(.3+.14*((i*7)%3)); b.style.transform=`scaleY(${clamp(v)})`;});
      // 글줄 세 개: 작은 판이 톡 튀어나오고 글자가 왼쪽부터 열린다
      lns.forEach((ln,i)=>{const md=ln.children[0], tx=ln.children[1], p=back(prog(t,LT[i],.4)), k=out5(prog(t,LT[i]+.08,.55));
        md.style.transform=`scale(${prog(t,LT[i],.4)>0?p:0}) rotate(${t*W}deg)`;
        tx.style.clipPath=`inset(-10% ${(1-k)*100}% -10% 0)`; tx.style.transform=`translateX(${(1-k)*-36}px)`; tx.style.opacity=clamp(prog(t,LT[i]+.08,.1));});
    };
  }, "m53")
}
