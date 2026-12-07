// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"gr\" id=\"gr\"></div>\n<div id=\"all\"><div class=\"a k\">PRICE DROP · 62</div>\n<div class=\"a top\" id=\"top\" data-slot=\"top\" data-fit=\"760\">주말 특가</div>\n<div class=\"a item\" id=\"item\" data-slot=\"item\" data-fit=\"920\">수제 딸기 케이크</div>\n<div class=\"a was\" id=\"was\" data-slot=\"was\" data-fit=\"900\">39,000원</div><div class=\"a cut\" id=\"cut\"></div>\n<div class=\"a now\" id=\"now\" data-fit=\"940\"><span data-slot=\"now\">27,300</span><span class=\"u\" data-slot=\"unit\">원</span></div>\n<div class=\"a ln\" id=\"ln\"></div><div class=\"a sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"510\">토 · 일 이틀 동안만</div>\n<div id=\"rays\"></div>\n<div class=\"a stk\" id=\"stk\"><svg class=\"a\" id=\"sc\" viewBox=\"-190 -190 380 380\"><path id=\"scp\"/></svg><div class=\"a p1\" data-slot=\"pct\" data-fit=\"290\">30%</div><div class=\"a p2\" data-slot=\"off\" data-fit=\"240\">할인</div></div>\n</div><div class=\"fl\" id=\"fl\"></div>\n</div>",
  "defaults": {
    "top": "주말 특가",
    "item": "수제 딸기 케이크",
    "was": "39,000원",
    "now": "27,300",
    "unit": "원",
    "pct": "30%",
    "off": "할인",
    "sub": "토 · 일 이틀 동안만"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    // 딱지 가장자리(물결 모양)
    {let d=""; const N=18; for(let i=0;i<N*2;i++){const a=i/(N*2)*Math.PI*2, r=i%2?168:188; d+=(i?"L":"M")+(Math.cos(a)*r).toFixed(1)+" "+(Math.sin(a)*r).toFixed(1);} $("#scp").setAttribute("d",d+"Z");}
    const rays=[...Array(12)].map((_,i)=>{const r=document.createElement("div"); r.className="a ray"; $("#rays").appendChild(r); return r;});
    let L=null, FR=false; M.defer();
    const layout=()=>{const w=$("#was"), n=$("#now"), r=document.createRange(); r.selectNodeContents(w); const ww=r.getBoundingClientRect().width; r.selectNodeContents(n); const nw=r.getBoundingClientRect().width;
      return {ww, wy:w.offsetTop+w.offsetHeight*.52, nw, nx:72+nw/2, ny:n.offsetTop+n.offsetHeight/2, nh:n.offsetHeight};};
    const HIT=2.46, HIT2=3.34;
    M.render=t=>{ M.time=t; if(!FR) return;
      if(!L){ ["#all","#was","#now","#top","#item"].forEach(s=>$(s).style.transform=""); L=layout(); }
      const a=back(prog(t,.1,.45)); $("#top").style.transform=`scale(${a})`; $("#top").style.opacity=clamp(prog(t,.1,.1));
      const b=out5(prog(t,.3,.5)); $("#item").style.opacity=b; $("#item").style.transform=`translateX(${(1-b)*-70}px)`;
      // 정가가 들어오고 → 줄이 그어진다
      const c=out5(prog(t,.55,.5)), cut=inout(prog(t,1.5,.36)), dim=out(prog(t,1.6,.5));
      $("#was").style.opacity=c*lerp(1,.5,dim); $("#was").style.transform=`translateX(${(1-c)*-90}px) scale(${lerp(1,.86,dim)})`;
      const cs=lerp(1,.86,dim); $("#cut").style.width=(L.ww+48)*cs+"px"; $("#cut").style.top=(L.wy-7+ (1-cs)*10)+"px"; $("#cut").style.transform=`rotate(-4deg) scaleX(${cut})`; $("#cut").style.opacity=cut>0?1:0;
      // 할인가가 크게 쿵
      const s=prog(t,2.2,.26), pulse=Math.sin(clamp((t-HIT)/.35)*Math.PI), beat=Math.max(0,Math.sin((t-4.2)*Math.PI*1.4))*clamp(prog(t,4.2,.3));
      $("#now").style.opacity=clamp(prog(t,2.2,.08)); $("#now").style.transform=`scale(${lerp(3.2,1,s*s)*(1+.05*pulse+.012*beat)}) rotate(${lerp(-7,0,out(s))}deg)`; $("#now").style.filter=`blur(${(1-clamp(s))*18}px)`;
      $("#now").style.backgroundPosition=`${lerp(130,-30,((t-2.6)%2.4)/1.1)}% 0`;
      const sh=clamp(1-(t-HIT)/.3)*(t>=HIT?1:0)+clamp(1-(t-HIT2)/.2)*(t>=HIT2?.35:0);
      $("#all").style.transform=`translate(${Math.sin(t*95)*sh*16}px,${Math.cos(t*80)*sh*20}px)`;
      $("#fl").style.opacity=t>=HIT?clamp(1-(t-HIT)/.25)*.45:0;
      rays.forEach((r,i)=>{const u=prog(t,HIT,.5), ang=i/12*Math.PI*2+.2, rx=L.nw/2+60+out5(u)*130, ry=L.nh/2+20+out5(u)*110;
        r.style.left=(L.nx+Math.cos(ang)*rx)+"px"; r.style.top=(L.ny+Math.sin(ang)*ry)+"px"; r.style.transform=`rotate(${Math.atan2(Math.sin(ang)*ry,Math.cos(ang)*rx)*180/Math.PI+90}deg) scaleY(${Math.sin(clamp(u)*Math.PI)})`; r.style.opacity=u>0&&u<1?1:0;});
      // 퍼센트 딱지가 톡
      const k=spring(prog(t,3.2,.8)), ko=clamp(prog(t,3.2,.08));
      $("#stk").style.opacity=ko; $("#stk").style.transform=`translate(${(1-out5(prog(t,3.2,.25)))*90}px,${(1-out5(prog(t,3.2,.25)))*-120}px) scale(${lerp(.2,1,k)}) rotate(${lerp(-28,11,out(prog(t,3.2,.5)))+Math.sin(t*2.2)*2.2}deg)`;
      $("#sc").style.transform=`rotate(${t*14}deg)`;
      const d=out5(prog(t,3.85,.5)); $("#ln").style.width=(510*d)+"px"; $("#sub").style.opacity=d; $("#sub").style.transform=`translateY(${(1-d)*30}px)`;
      $("#gr").style.backgroundPosition=`${t*-18}px ${t*18}px`;
    };
    Promise.all(["600","800","900"].map(w=>document.fonts.load(w+" 40px Pretendard","가A1").catch(()=>0))).then(()=>document.fonts.ready).then(()=>{ FR=true; M.finish(); M.render(M.time||0); });
  }, "m62")
}
