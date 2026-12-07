// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<div class=\"blob\" id=\"bl1\" style=\"left:-180px;top:1260px;width:560px;height:560px\"></div><div class=\"blob\" id=\"bl2\" style=\"left:760px;top:60px;width:440px;height:440px\"></div>\n<div class=\"lab\">CALENDAR · 69</div>\n<div class=\"cal\" id=\"cal\">\n <div class=\"a mon\" id=\"mon\" data-slot=\"mon\" data-fit=\"560\">11월</div><div class=\"a nav\" style=\"right:158px\"></div><div class=\"a nav r\" style=\"right:56px\"></div>\n <div class=\"a\" id=\"grid\" style=\"left:47px;top:0\"></div>\n <svg class=\"a\" id=\"ring\" viewBox=\"-100 -100 200 200\"><path id=\"rp\" fill=\"none\" stroke=\"#FF3B30\" stroke-width=\"11\" stroke-linecap=\"round\" stroke-linejoin=\"round\" pathLength=\"1\" stroke-dasharray=\"1 1\"/>\n  <g id=\"tk\" stroke=\"#FF3B30\" stroke-width=\"9\" stroke-linecap=\"round\"><line/><line/><line/></g>\n  <g id=\"pen\"><polygon points=\"0,0 -10,-28 10,-28\" fill=\"#FF3B30\"/><rect x=\"-14\" y=\"-52\" width=\"28\" height=\"26\" fill=\"#E9EEF8\"/><rect x=\"-14\" y=\"-196\" width=\"28\" height=\"146\" rx=\"8\" fill=\"#14213D\"/><rect x=\"-14\" y=\"-92\" width=\"28\" height=\"14\" fill=\"#FFD84A\"/></g></svg>\n</div>\n<div class=\"ev\" id=\"ev\"><div class=\"a dblk\" id=\"dblk\"><div class=\"a m\" data-slot=\"mon\" data-fit=\"200\">11월</div><div class=\"a d\" id=\"dnum\">21</div></div>\n <div class=\"a when\" id=\"when\" data-slot=\"when\" data-fit=\"550\">토요일 오후 2시</div><div class=\"a ttl\" id=\"ttl\" data-slot=\"ttl\" data-fit=\"550\">신메뉴 시식회</div><div class=\"a plc\" id=\"plc\"><span data-slot=\"plc\" data-fit=\"510\">1층 창가 자리</span></div></div>\n<div class=\"al\" id=\"al\"><svg viewBox=\"0 0 52 52\" id=\"bell\"><path d=\"M26 6c-9 0-15 7-15 16v9l-5 8h40l-5-8v-9c0-9-6-16-15-16z\" fill=\"#14213D\"/><circle cx=\"26\" cy=\"45\" r=\"5\" fill=\"#14213D\"/></svg><span data-slot=\"al\" data-fit=\"560\">하루 전에 알림</span></div>\n</div>",
  "defaults": {
    "mon": "11월",
    "day": "21",
    "when": "토요일 오후 2시",
    "ttl": "신메뉴 시식회",
    "plc": "1층 창가 자리",
    "al": "하루 전에 알림"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    let D=parseInt(M.txt("day","21"),10); if(!(D>=1&&D<=31)) D=21;
    const LAST=Math.max(30,D), CW=118, RH=112, GT=270, WK=["일","월","화","수","목","금","토"], grid=$("#grid");
    WK.forEach((w,i)=>{const d=document.createElement("div"); d.className="a wk"; d.style.left=(i*CW)+"px"; d.textContent=w; if(i===0) d.style.color="#E58A8A"; grid.appendChild(d);});
    const cells=[]; for(let n=1;n<=LAST;n++){const c=(n-1)%7, r=Math.floor((n-1)/7), d=document.createElement("div"); d.className="a dt"; d.style.left=(c*CW)+"px"; d.style.top=(GT+r*RH)+"px"; d.textContent=n;
      if(c===0) d.style.color="#E06A6A"; if(c===6) d.style.color="#5B7FD6"; if([5,12,26].includes(n)&&n!==D){const u=document.createElement("u"); d.appendChild(u);} grid.appendChild(d); cells.push({d,c,r});}
    $("#dnum").textContent=D;
    // 손으로 그린 듯한 동그라미: 한 바퀴 조금 넘게 도는 울퉁불퉁한 선
    const N=90, pts=[]; for(let i=0;i<=N;i++){const u=i/N, a=(-215+405*u)*Math.PI/180, r=50+9*u+3*Math.sin(a*2+1); pts.push([r*Math.cos(a)*1.08, r*Math.sin(a)*.93]);}
    $("#rp").setAttribute("d","M"+pts.map(p=>p[0].toFixed(1)+" "+p[1].toFixed(1)).join("L"));
    const tc=cells[D-1], RX=47+tc.c*CW+CW/2, RY=GT+tc.r*RH+RH/2; $("#ring").style.left=(RX-100)+"px"; $("#ring").style.top=(RY-100)+"px";
    const tks=$$("#tk line"), TA=[-68,-42,-16]; tks.forEach((l,i)=>{const a=TA[i]*Math.PI/180; l.dataset.a=a;});
    M.render=t=>{

      $("#bl1").style.transform=`translate(${Math.sin(t*.7)*24}px,${Math.cos(t*.6)*18}px)`; $("#bl2").style.transform=`translate(${Math.cos(t*.5)*20}px,${Math.sin(t*.8)*22}px)`;
      // 달력이 올라오고 날짜가 줄줄이 찍힌다
      const c=back(prog(t,.1,.6)); $("#cal").style.transform=`translateY(${(1-c)*220}px) scale(${lerp(.94,1,c)})`; $("#cal").style.opacity=clamp(prog(t,.1,.2));
      const m=out5(prog(t,.3,.5)); $("#mon").style.opacity=m; $("#mon").style.transform=`translateX(${(1-m)*-40}px)`;
      const bump=Math.sin(clamp((t-2.1)/.45)*Math.PI);
      cells.forEach((o,i)=>{const k=out5(prog(t,.45+o.r*.11+o.c*.03,.35)); o.d.style.opacity=k; const me=(i===D-1);
        o.d.style.transform=`translateY(${(1-k)*26}px) scale(${me?1+.22*bump:1})`; if(me) o.d.style.fontWeight=t>2.1?900:800;});
      // 펜이 와서 동그라미를 친다
      const k=inout(prog(t,1.5,.8)), idx=Math.min(N,Math.round(k*N)), P=pts[idx];
      $("#rp").style.strokeDashoffset=1-k; $("#rp").style.opacity=k>0?1:0;
      const come=out(prog(t,1.2,.3)), go=inout(prog(t,2.32,.35));
      $("#pen").setAttribute("transform",`translate(${P[0]+(1-come)*170+go*150},${P[1]-(1-come)*150-go*190}) rotate(${28+go*10})`); $("#pen").style.opacity=clamp(prog(t,1.2,.15))*(1-go);
      tks.forEach((l,i)=>{const a=+l.dataset.a, q=out(prog(t,2.3+i*.06,.22)), r0=80, r1=lerp(80,108,q); l.setAttribute("x1",Math.cos(a)*r0); l.setAttribute("y1",Math.sin(a)*r0); l.setAttribute("x2",Math.cos(a)*r1); l.setAttribute("y2",Math.sin(a)*r1); l.style.opacity=q>0?1:0;});
      $("#ring").style.transform=`rotate(${Math.sin(t*1.6)*1.6}deg) scale(${1+.05*bump})`;
      // 그날의 일정 카드
      const e=back(prog(t,2.6,.6)); $("#ev").style.transform=`translateY(${(1-e)*300}px) scale(${lerp(.94,1,e)})`; $("#ev").style.opacity=clamp(prog(t,2.6,.18));
      const db=spring(prog(t,2.85,.8)); $("#dblk").style.transform=`scale(${lerp(.5,1,db)}) rotate(${lerp(-10,0,out(prog(t,2.85,.5)))}deg)`; $("#dblk").style.opacity=clamp(prog(t,2.85,.1));
      [["#when",3.05],["#ttl",3.2],["#plc",3.4]].forEach(([s,st])=>{const q=out5(prog(t,st,.45)); $(s).style.opacity=q; $(s).style.transform=`translateX(${(1-q)*50}px)`;});
      // 알림 딱지가 톡 붙고 종이 흔들린다
      const a=spring(prog(t,4.0,.8)); $("#al").style.transform=`translateY(${Math.sin(t*2.2)*4}px) rotate(${lerp(8,-4,out(prog(t,4.0,.5)))}deg) scale(${lerp(0,1,a)})`; $("#al").style.opacity=clamp(prog(t,4.0,.08));
      const rg=clamp(1-prog(t,4.2,1.5)); $("#bell").style.transformOrigin="26px 8px"; $("#bell").style.transform=`rotate(${Math.sin((t-4.2)*26)*20*rg*(t>4.2?1:0)+Math.sin(t*3)*4}deg)`;
    };
  }, "m69")
}
