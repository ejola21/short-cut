// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"lab\" id=\"lab\">ORDER · 24</div>\n<div class=\"wrap\" id=\"wrap\"><div class=\"a rc\" id=\"rc\">\n <div class=\"a h\" data-slot=\"hd\" data-fit=\"520\">주문 요약</div><div class=\"a no\">No. 024</div>\n <div class=\"a ln\" style=\"top:190px\"></div>\n <div class=\"a rw\" style=\"top:232px\"><span class=\"l\" id=\"a1\"></span><span class=\"r\" id=\"p1\"></span></div>\n <div class=\"a rw\" style=\"top:342px\"><span class=\"l\" id=\"a2\"></span><span class=\"r\" id=\"p2\"></span></div>\n <div class=\"a ln\" style=\"top:476px\"></div>\n <div class=\"a tl\"><span class=\"l\" id=\"a3\"></span><span class=\"r\" id=\"p3\"></span></div>\n <div class=\"a bc\"></div></div></div>\n<div class=\"slot\" id=\"slot\"></div>\n<div class=\"btn\" id=\"btn\"><span id=\"bt\" data-slot=\"btn\" data-fit=\"720\">결제하기</span></div>\n<div class=\"tap\" id=\"tap\"></div>\n<svg class=\"orb\" id=\"orb\" viewBox=\"0 0 580 580\"><circle cx=\"290\" cy=\"290\" r=\"280\"/></svg>\n<div id=\"rays\"></div>\n<div class=\"cir\" id=\"cir\"><svg viewBox=\"0 0 440 440\"><path id=\"liq\" fill=\"#17130A\"/><path id=\"chk\" d=\"M132 228 L196 292 L312 164\" fill=\"none\" stroke=\"#FFD21F\" stroke-width=\"40\" stroke-linecap=\"round\" stroke-linejoin=\"round\" pathLength=\"1\" stroke-dasharray=\"1\"/></svg></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"940\">주문 완료</div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\">곧 준비해 드릴게요</div>\n<div class=\"chip\" id=\"chip\"><b id=\"cb\"></b></div>\n</div>",
  "defaults": {
    "hd": "주문 요약",
    "it1": "아메리카노 2잔|9,000원",
    "it2": "크루아상 1개|4,500원",
    "tot": "합계|13,500원",
    "btn": "결제하기",
    "last": "주문 완료",
    "sub": "곧 준비해 드릴게요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const sp=(k,d)=>{const v=M.txt(k,d), i=v.indexOf("|"); return i<0?[v,""]:[v.slice(0,i),v.slice(i+1)];};            // "이름|값" 을 왼쪽·오른쪽으로 나눈다
    const I1=sp("it1","아메리카노 2잔|9,000원"), I2=sp("it2","크루아상 1개|4,500원"), TT=sp("tot","합계|13,500원"); if(!TT[1]) TT.reverse();   // 합계 줄에 | 가 없으면 값으로 본다
    const fit=(el,max,fs0)=>{el.style.fontSize=fs0+"px"; const r=document.createRange(); r.selectNodeContents(el); let fs=fs0,n=0; while(r.getBoundingClientRect().width>max&&n++<70){fs*=.95; el.style.fontSize=fs+"px";}};
    const layout=()=>{[["a1",I1[0],430,52],["p1",I1[1],280,52],["a2",I2[0],430,52],["p2",I2[1],280,52],["a3",TT[0],230,52],["p3",TT[1],480,96],["cb",TT[1]||TT[0],760,52]].forEach(([id,v,w,fs])=>{const e=$("#"+id); e.textContent=v; fit(e,w,fs);});};
    layout();
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); layout(); s.classList.remove("nofx");};
    M.wait(Promise.all(["900","800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가")).concat(document.fonts.load("700 10px Galmuri11","1"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    const rays=[...Array(12)].map(()=>{const d=document.createElement("div"); d.className="a ray"; $("#rays").appendChild(d); return d;});
    const CY=730;                                                                 // 원의 가운데 높이
    M.render=t=>{ M.time=t;
      $("#lab").style.opacity=.6*prog(t,.05,.3);
      // 주문 카드가 틈에서 영수증처럼 내려온다 → 단추를 누르면 다시 들어간다
      const sl=out5(prog(t,.1,.4)), so=inout(prog(t,2.45,.3)); $("#slot").style.transform=`scaleX(${sl*(1-so)})`; $("#slot").style.opacity=1-so;
      const pr=inout(prog(t,.15,.85)), ret=inout(prog(t,2.0,.5)); $("#rc").style.transform=`translateY(${-860*(1-pr)-860*ret+6*Math.sin(t*9)*(pr>0&&pr<1?1:0)}px)`;
      $("#p3").style.transform=`scale(${1+.16*Math.sin(clamp((t-1.2)/.4)*Math.PI)})`;
      // 단추: 올라옴 → 눌림 → 동그랗게 줄어 원 자리로
      const bi=back(prog(t,.95,.5)), press=clamp(1-Math.abs(t-1.92)/.11), mo=inout(prog(t,2.05,.45)), w=lerp(860,170,mo), cy=lerp(1235,CY,mo);
      M.set($("#btn"),{left:(540-w/2)+"px",width:w+"px",top:(cy-85)+"px",opacity:clamp(prog(t,.95,.15))*(1-prog(t,2.5,.12))});
      $("#btn").style.transform=`translateY(${(1-bi)*200}px) scale(${1-.07*press+.02*Math.sin(t*4)*(t>1.3&&t<1.8?1:0)})`;
      $("#bt").style.opacity=1-prog(t,2.0,.15);
      const tp=prog(t,1.6,.34); $("#tap").style.transform=`scale(${lerp(1.5,.55,out(tp))})`; $("#tap").style.opacity=tp>0&&t<2.0?Math.min(1,tp*3)*(1-prog(t,1.94,.06)):0;
      // 원이 차오르고 체크 표시
      const ce=back(prog(t,2.45,.4)), fill=inout(prog(t,2.7,.85)), pop=Math.sin(clamp((t-3.55)/.4)*Math.PI);
      $("#cir").style.top=(CY-220)+"px"; $("#cir").style.transform=`translateY(${7*Math.sin(t*1.8)*clamp(prog(t,4,.5))}px) scale(${lerp(.39,1,ce)*(1+.1*pop)})`; $("#cir").style.opacity=clamp(prog(t,2.45,.08));
      const lv=lerp(460,-30,fill), amp=18*Math.sin(fill*Math.PI); let d=`M0 440 L0 ${lv}`; for(let x=0;x<=440;x+=22) d+=` L${x} ${(lv+amp*Math.sin(x/70+t*9)).toFixed(1)}`; $("#liq").setAttribute("d",d+" L440 440 Z");
      $("#chk").style.strokeDashoffset=1-inout(prog(t,3.55,.32));
      const bk=out5(prog(t,3.6,.7)); rays.forEach((r,i)=>{const a=i/12*Math.PI*2, rad=lerp(200,360,bk); r.style.transform=`translate(${Math.cos(a)*rad}px,${Math.sin(a)*rad}px) rotate(${a*180/Math.PI+90}deg) scaleY(${Math.sin(bk*Math.PI)*1.2})`; r.style.opacity=bk>0&&bk<1?1:0;});
      $("#orb").style.top=(CY-290)+"px"; $("#orb").style.transform=`rotate(${t*14}deg) scale(${lerp(.7,1,out5(prog(t,2.6,.5)))})`; $("#orb").style.opacity=.5*prog(t,2.6,.3);
      // 주문 완료
      const l=back(prog(t,3.85,.5)); $("#last").style.transform=`translateY(${(1-l)*80}px) scale(${lerp(.8,1,l)})`; $("#last").style.opacity=clamp(prog(t,3.85,.12));
      const s=out5(prog(t,4.2,.45)); $("#sub").style.opacity=.75*s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
      const c=spring(prog(t,2.75,.7)), dn=inout(prog(t,3.8,.5)); $("#chip").style.transform=`translateY(${(1-dn)*-392}px) scale(${c*(1+.1*Math.sin(clamp((t-4.3)/.3)*Math.PI))}) rotate(${lerp(-6,0,out(prog(t,2.75,.5)))}deg)`; $("#chip").style.opacity=clamp(prog(t,2.75,.08));
    };
  }, "m24")
}
