// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"ohs\" style=\"left:0;top:0\"></div>\n<div class=\"lab\">REACTION · 76</div>\n<div class=\"ph\" id=\"ph\"><div class=\"a notch\"></div>\n <div class=\"a av\"></div><div class=\"a who\"><span data-slot=\"who\" data-fit=\"400\">오늘의 소식</span></div><div class=\"a dots\"></div>\n <div class=\"a img\" id=\"img\"><div class=\"a o1\" id=\"o1\"></div><div class=\"a o2\" id=\"o2\"></div><div class=\"a o3\" id=\"o3\"></div><div class=\"a cap\" id=\"cap\" data-slot=\"cap\" data-fit=\"570\">새 메뉴<br>나왔어요</div></div>\n <div class=\"a tap\" id=\"tap\"></div><div class=\"a bigh\" id=\"bigh\"><svg viewBox=\"0 0 100 100\"><path d=\"M50 88C20 66 6 50 6 32C6 18 17 8 30 8C39 8 46 13 50 20C54 13 61 8 70 8C83 8 94 18 94 32C94 50 80 66 50 88Z\" fill=\"#fff\"/></svg></div>\n <div class=\"a stats\"><div class=\"stat\"><svg viewBox=\"0 0 100 100\" id=\"hi\"><path id=\"hip\" d=\"M50 86C22 65 9 50 9 33C9 20 19 11 31 11C39 11 46 16 50 23C54 16 61 11 69 11C81 11 91 20 91 33C91 50 78 65 50 86Z\" fill=\"none\" stroke=\"#2A0A18\" stroke-width=\"8\" stroke-linejoin=\"round\"/></svg><div><div class=\"num\" id=\"nw1\"><span id=\"n1\" data-fit=\"230\">2,481</span></div><div class=\"nl\"><span data-slot=\"l1\" data-fit=\"230\">좋아요</span></div></div></div>\n  <div class=\"stat\"><svg viewBox=\"0 0 100 100\"><path d=\"M50 14C28 14 11 28 11 46c0 10 5 19 14 25l-4 17 18-10c4 1 7 1 11 1 22 0 39-14 39-33S72 14 50 14z\" fill=\"none\" stroke=\"#2A0A18\" stroke-width=\"8\" stroke-linejoin=\"round\"/></svg><div><div class=\"num\" id=\"nw2\"><span id=\"n2\" data-fit=\"150\">312</span></div><div class=\"nl\"><span data-slot=\"l2\" data-fit=\"150\">댓글</span></div></div></div></div>\n <div class=\"a cp\"><span data-slot=\"cp\" data-fit=\"590\">드디어 공개합니다</span></div><div class=\"a sk\" style=\"top:1030px;width:440px\"></div><div class=\"a sk\" style=\"top:1076px;width:300px\"></div>\n <div class=\"a\" id=\"hs\"></div></div>\n<div class=\"out c\" id=\"out\"><span data-slot=\"out\" data-fit=\"960\">반응이 <em>쏟아져요</em></span></div><div class=\"ul\" id=\"ul\"></div>\n</div>",
  "defaults": {
    "who": "오늘의 소식",
    "cap": "새 메뉴|나왔어요",
    "like": "2481",
    "l1": "좋아요",
    "cmt": "312",
    "l2": "댓글",
    "cp": "드디어 공개합니다",
    "out": "반응이 {쏟아져요}"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    const num=(k,d)=>{const v=parseInt(String(M.txt(k,d)).replace(/[^0-9]/g,""),10); return isFinite(v)?v:null;}, L=num("like","2481"), C=num("cmt","312"), fm=v=>Math.round(v).toLocaleString("ko-KR");
    M.$("#n1").textContent=L==null?M.txt("like","2481"):fm(L); M.$("#n2").textContent=C==null?M.txt("cmt","312"):fm(C);   // 글자 크기 맞춤은 마지막 숫자 기준으로
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const HP='<svg viewBox="0 0 100 100"><path d="M50 88C20 66 6 50 6 32C6 18 17 8 30 8C39 8 46 13 50 20C54 13 61 8 70 8C83 8 94 18 94 32C94 50 80 66 50 88Z" fill="FILL"/></svg>';
    const rnd=M.rand(76), HC=["#FF2E74","#FF5C93","#FF8FB3","#FF2E74","#FFB84D"];
    const HS=[...Array(32)].map((_,i)=>{const d=document.createElement("div"); d.className="a hh"; d.innerHTML=HP.replace("FILL",HC[i%HC.length]); $("#hs").appendChild(d);
      return {d,b:1.32+i*.135+rnd()*.06,x:70+rnd()*516,sz:.6+rnd()*.8,amp:24+rnd()*40,ph:rnd()*6.28,life:1.55+rnd()*.5,rot:(rnd()-.5)*40};});
    const OH=[...Array(10)].map((_,i)=>{const d=document.createElement("div"); d.className="a oh"; d.innerHTML=HP.replace("FILL","#fff"); $("#ohs").appendChild(d);
      return {d,b:1.7+i*.42+rnd()*.2,x:i%2?(60+rnd()*90):(930+rnd()*90),sz:.5+rnd()*.7,ph:rnd()*6.28,life:2.3+rnd()*.5};});
    M.render=t=>{

      const p=spring(prog(t,.15,.9)), cnt=prog(t,1.3,3.9), going=cnt>0&&cnt<1;
      $("#ph").style.opacity=clamp(prog(t,.15,.15)); $("#ph").style.transform=`translateY(${(1-out(prog(t,.15,.5)))*320}px) scale(${lerp(.88,1,p)}) rotate(${going?Math.sin(t*17)*.35:0}deg)`;
      $("#o1").style.transform=`translate(${Math.sin(t*.9)*14}px,${Math.cos(t*.8)*12}px)`; $("#o2").style.transform=`scale(${1+.05*Math.sin(t*1.3)})`; $("#o3").style.transform=`translateY(${Math.sin(t*1.6)*16}px)`;
      const c=out5(prog(t,.55,.5)); $("#cap").style.opacity=c; $("#cap").style.transform=`translateY(${(1-c)*40}px)`;
      // 톡톡 두 번 → 큰 하트
      const tp=Math.max(clamp(1-Math.abs(t-1.0)/.1),clamp(1-Math.abs(t-1.2)/.1)); $("#tap").style.opacity=tp; $("#tap").style.transform=`scale(${1.25-.4*tp})`;
      const hb=spring(prog(t,1.26,.7)), ho=prog(t,1.95,.35); $("#bigh").style.opacity=clamp(prog(t,1.26,.06))*(1-ho); $("#bigh").style.transform=`scale(${lerp(0,1,hb)*(1+.3*ho)}) rotate(${lerp(-18,0,out(prog(t,1.26,.4)))}deg)`;
      const on=t>=1.26; $("#hip").setAttribute("fill",on?"#FF2E74":"none"); $("#hip").setAttribute("stroke",on?"#FF2E74":"#2A0A18");
      $("#hi").style.transform=`scale(${1+.35*Math.sin(clamp((t-1.26)/.35)*Math.PI)+(going?.07*Math.abs(Math.sin(t*11)):0)})`;
      // 숫자가 빠르게 오른다
      const e=out(cnt), pulse=going?1+.045*Math.abs(Math.sin(t*19)):1+.1*Math.sin(clamp((t-5.2)/.4)*Math.PI);
      if(L!=null) $("#n1").textContent=fm(lerp(L*.04,L,e)); if(C!=null) $("#n2").textContent=fm(lerp(C*.04,C,out(prog(t,1.6,3.6))));
      $("#nw1").style.transformOrigin=$("#nw2").style.transformOrigin="0 60%"; $("#nw1").style.transform=`scale(${pulse})`; $("#nw2").style.transform=`scale(${going?1+.04*Math.abs(Math.sin(t*15+1)):pulse})`;
      // 하트가 아래에서 연달아 떠오른다
      HS.forEach(o=>{const k=(t-o.b)/o.life, live=k>0&&k<1, s=o.sz*lerp(.3,1,back(clamp(k*5)));
        o.d.style.opacity=live?clamp(k*12)*clamp((1-k)/.35):0; o.d.style.left=(o.x+Math.sin(k*5+o.ph)*o.amp)+"px"; o.d.style.top=(1230-out(clamp(k))*1010)+"px"; o.d.style.transform=`rotate(${Math.sin(k*6+o.ph)*14+o.rot*.3}deg) scale(${s})`;});
      OH.forEach(o=>{const k=(t-o.b)/o.life, live=k>0&&k<1; o.d.style.opacity=live?clamp(k*8)*clamp((1-k)/.4)*.6:0; o.d.style.left=(o.x+Math.sin(k*4+o.ph)*26)+"px"; o.d.style.top=(1560-clamp(k)*1150)+"px"; o.d.style.transform=`rotate(${Math.sin(k*5+o.ph)*16}deg) scale(${o.sz*lerp(.4,1,clamp(k*4))})`;});
      // 폰 밖 한 줄
      const a=back(prog(t,3.3,.5)); $("#out").style.opacity=clamp(prog(t,3.3,.12)); $("#out").style.transform=`translateY(${(1-a)*60}px) scale(${lerp(.9,1,a)})`;
      $("#ul").style.width=(out5(prog(t,3.75,.55))*420)+"px";
    };
  }, "m76")
}
