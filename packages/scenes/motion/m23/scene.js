// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"lab\" id=\"lab\">SETTINGS · 23</div><div class=\"cnt\" id=\"cnt\">0/3</div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"920\"><em>이것만</em> 켜 두세요</div>\n<div class=\"panel\" id=\"panel\">\n <div class=\"a row\" style=\"top:0\"><div class=\"a glow\"></div><div class=\"a gi\"><i style=\"border-radius:50%\"></i></div><div class=\"a nm\" data-slot=\"l1\" data-fit=\"460\">새 글 알림</div><div class=\"a sw\"><b></b></div></div>\n <div class=\"a row\" style=\"top:280px\"><div class=\"a glow\"></div><div class=\"a gi\"><i style=\"transform:rotate(45deg);border-radius:6px\"></i></div><div class=\"a nm\" data-slot=\"l2\" data-fit=\"460\">자동 저장</div><div class=\"a sw\"><b></b></div></div>\n <div class=\"a row\" style=\"top:560px\"><div class=\"a glow\"></div><div class=\"a gi\"><i style=\"border-radius:10px\"></i></div><div class=\"a nm\" data-slot=\"l3\" data-fit=\"460\">예약 올리기</div><div class=\"a sw\"><b></b></div></div>\n</div>\n<div class=\"rip\" id=\"r0\"></div><div class=\"rip\" id=\"r1\"></div><div class=\"rip\" id=\"r2\"></div>\n<div class=\"ck\" id=\"ck\"><svg viewBox=\"0 0 156 156\"><path id=\"ckp\" d=\"M44 80 L70 106 L114 54\" pathLength=\"1\" stroke-dasharray=\"1\"/></svg></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"740\">설정 끝</div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"900\">30초면 충분해요</div>\n<div class=\"fin\" id=\"fin\"></div>\n</div>",
  "defaults": {
    "hd": "{이것만} 켜 두세요",
    "l1": "새 글 알림",
    "l2": "자동 저장",
    "l3": "예약 올리기",
    "last": "설정 끝",
    "sub": "30초면 충분해요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const refit=()=>{const s=$("#stage"); s.classList.add("nofx"); M.slots(); s.classList.remove("nofx");};
    M.wait(Promise.all(["900","800","600"].map(w=>document.fonts.load(w+" 10px Pretendard","가")).concat(document.fonts.load("700 10px Galmuri11","1"))).then(()=>{refit(); M.render(M.time||0);},()=>{}));
    const mix=(a,b,k)=>`rgb(${a.map((v,i)=>Math.round(lerp(v,b[i],k))).join(",")})`;
    const rows=$$(".row"), T=[1.3,2.3,3.3], SX=858, SY=[580,860,1140];            // 누르는 시각, 스위치 자리
    const P=[[1010,1560,.45],[SX,SY[0],T[0]-.1],[SX,SY[0],T[0]+.12],[SX,SY[1],T[1]-.1],[SX,SY[1],T[1]+.12],[SX,SY[2],T[2]-.1],[SX,SY[2],T[2]+.14],[1040,1500,4.0]];   // 손가락 점이 지나는 길(x,y,시각)
    M.render=t=>{ M.time=t;
      $("#lab").style.opacity=.5*prog(t,.05,.3);
      const a=out5(prog(t,.1,.5)); $("#hd").style.opacity=clamp(prog(t,.1,.25)); $("#hd").style.transform=`translateX(${(1-a)*-70}px)`;
      const p=out5(prog(t,.25,.6)); $("#panel").style.transform=`translateY(${(1-p)*140}px)`; $("#panel").style.opacity=clamp(prog(t,.25,.2));
      // 스위치가 하나씩 켜진다
      let cnt=0;
      rows.forEach((r,i)=>{const on=clamp(prog(t,T[i],.16)), k=back(prog(t,T[i],.36)), fl=clamp(1-(t-T[i])/1.1)*(t>=T[i]?1:0), sw=r.querySelector(".sw"), kn=sw.firstChild, e=out(prog(t,.4+i*.12,.45));
        if(t>=T[i]) cnt++;
        r.style.opacity=e; r.querySelector(".nm").style.transform=`translateX(${(1-e)*40+10*Math.sin(clamp((t-T[i])/.35)*Math.PI)}px)`;
        sw.style.background=mix([58,61,71],[46,230,166],on); kn.style.transform=`translateX(${90*k}px) scale(${1+.12*Math.sin(clamp((t-T[i])/.3)*Math.PI)},${1-.1*Math.sin(clamp((t-T[i])/.3)*Math.PI)})`;
        sw.style.boxShadow=`0 0 ${on*(26+12*Math.sin(t*3-i))}px rgba(46,230,166,${.55*on})`;
        r.querySelector(".nm").style.color=mix([141,144,155],[242,242,238],on);
        r.querySelector(".glow").style.opacity=on*(.35+.65*fl);
        const g=r.querySelector(".gi"); g.style.background=mix([42,45,53],[46,230,166],on); g.firstChild.style.background=mix([107,111,123],[21,22,26],on); g.style.transform=`scale(${1+.25*Math.sin(clamp((t-T[i])/.4)*Math.PI)}) rotate(${on*90+(on>0?6*Math.sin(t*2-i):0)}deg)`;
        const rp=$("#r"+i), q=prog(t,T[i],.55); rp.style.left=SX+"px"; rp.style.top=SY[i]+"px"; rp.style.transform=`scale(${lerp(6,34,out(q))})`; rp.style.opacity=q>0&&q<1?(1-q)*.9:0; rp.style.borderWidth=lerp(1.2,.2,q)+"px";});
      $("#cnt").textContent=cnt+"/3"; $("#cnt").style.opacity=prog(t,.3,.3); $("#cnt").style.transform=`scale(${1+.35*Math.max(...T.map(x=>clamp(1-Math.abs(t-x-.12)/.14)))})`;
      // 손가락 점이 스위치를 차례로 누른다
      let i=0; while(i<P.length-2&&t>P[i+1][2]) i++; const A=P[i], B=P[i+1], u=inout(clamp((t-A[2])/(B[2]-A[2])));
      const press=Math.max(...T.map(x=>clamp(1-Math.abs(t-x)/.12))), bend=Math.sin(u*Math.PI)*(A[1]===B[1]?0:46);
      $("#fin").style.left=(lerp(A[0],B[0],u)+bend)+"px"; $("#fin").style.top=(lerp(A[1],B[1],u)+5*Math.sin(t*5))+"px";
      $("#fin").style.transform=`scale(${1-.24*press})`; $("#fin").style.opacity=clamp(prog(t,.5,.25))*(1-prog(t,3.6,.35));
      // 설정 끝
      const c=spring(prog(t,4.05,.8)); $("#ck").style.transform=`scale(${c}) rotate(${lerp(-40,0,out(prog(t,4.05,.5)))}deg)`; $("#ck").style.opacity=clamp(prog(t,4.05,.08));
      $("#ckp").style.strokeDashoffset=1-inout(prog(t,4.3,.35));
      const l=out5(prog(t,4.2,.5)); $("#last").style.opacity=clamp(prog(t,4.2,.15)); $("#last").style.transform=`translateX(${(1-l)*90}px) skewX(${(1-l)*-10}deg)`;
      const s=out5(prog(t,4.6,.45)); $("#sub").style.opacity=s; $("#sub").style.transform=`translateY(${(1-s)*30}px)`;
    };
  }, "m23")
}
