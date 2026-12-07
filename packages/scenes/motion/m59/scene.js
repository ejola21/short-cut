// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div class=\"k\">HISTORY · 59</div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"950\">갈라졌다가 <em>다시 하나로</em></div>\n<svg id=\"g\" viewBox=\"0 0 1080 1920\"><path id=\"tr\" d=\"M130 480 V1390\" stroke=\"#2F5BFF\"/><path id=\"br\" d=\"M130 662 C130 762 300 744 300 844 V1208 C300 1308 130 1290 130 1390\" stroke=\"#FF8A1F\"/></svg>\n<div class=\"pl\" id=\"p1\"></div><div class=\"pl\" id=\"p2\" style=\"background:#FFD9B0;height:12px;margin-top:-6px\"></div>\n<div class=\"hdot\" id=\"h1\" style=\"background:#2F5BFF\"></div><div class=\"hdot\" id=\"h2\" style=\"background:#FF8A1F\"></div>\n<div class=\"rg\" id=\"rg1\"></div><div class=\"rg\" id=\"rg2\" style=\"border-color:#FF8A1F\"></div>\n<div id=\"nds\"></div>\n<div class=\"lb\" style=\"top:425px\"><i></i><b data-slot=\"n1\" data-fit=\"590\">처음 시작</b><u></u></div>\n<div class=\"lb\" style=\"top:607px\"><i></i><b data-slot=\"n2\" data-fit=\"590\">뼈대 완성</b><u></u></div>\n<div class=\"lb o\" style=\"top:789px\"><i></i><b data-slot=\"n3\" data-fit=\"590\">새 아이디어 시도</b><u></u></div>\n<div class=\"lb\" style=\"top:971px\"><i></i><b data-slot=\"n4\" data-fit=\"590\">급한 오타 고치기</b><u></u></div>\n<div class=\"lb o\" style=\"top:1153px\"><i></i><b data-slot=\"n5\" data-fit=\"590\">다듬어서 완성</b><u></u></div>\n<div class=\"lb m\" style=\"top:1335px\"><i></i><b data-slot=\"n6\" data-fit=\"590\">하나로 합치기</b><u></u></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"950\">따로 하고 <em>같이</em> 끝내요</div>\n</div>",
  "defaults": {
    "hd": "갈라졌다가 {다시 하나로}",
    "n1": "처음 시작",
    "n2": "뼈대 완성",
    "n3": "새 아이디어 시도",
    "n4": "급한 오타 고치기",
    "n5": "다듬어서 완성",
    "n6": "하나로 합치기",
    "last": "따로 하고 {같이} 끝내요"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    M.defer();
    Promise.all(['900 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
    // 점 여섯 개: 세로 자리, 가로 자리(줄기 130 / 가지 300), 나타나는 때
    const RY=[480,662,844,1026,1208,1390], NX=[130,130,300,130,300,130], NT=[.4,.9,1.6,2.3,3.0,3.7], rnd=M.rand(59), lbs=$$(".lb");
    const nds=RY.map((y,i)=>{const d=document.createElement("div"); d.className="a nd"+(i===5?" m":NX[i]===300?" o":""); d.style.left=NX[i]+"px"; d.style.top=y+"px"; $("#nds").appendChild(d); return d;});
    lbs.forEach((l,i)=>{let h=""; for(let j=0;j<6;j++) h+="0123456789abcdef"[Math.floor(rnd()*16)]; l.children[2].textContent="#"+h+" · "+(i+1)+"번째";});
    const tr=$("#tr"), br=$("#br"), LT=910, LB=br.getTotalLength(), L1=(LB-364)/2;   // 가지 길이: 굽은 길 + 곧은 길 364 + 굽은 길
    tr.style.strokeDasharray=LT; br.style.strokeDasharray=LB;
    const TM=3.7;   // 다시 합쳐지는 때
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#hd").style.opacity=a; $("#hd").style.transform=`translateY(${(1-a)*-40}px)`;
      $("#bg").style.transform=`translateY(${-(t*7)%45}px)`;
      // 줄기는 아래로 곧게 자라고, 가지는 둘째 점에서 갈라져 나갔다가 여섯째 점에서 돌아온다
      const ty=t<.9?lerp(480,662,prog(t,.4,.5)):t<2.3?lerp(662,1026,prog(t,.9,1.4)):lerp(1026,1390,prog(t,2.3,1.4)), td=ty-480;
      const bd=t<1.6?L1*inout(prog(t,1.0,.6)):t<3.0?L1+364*prog(t,1.6,1.4):L1+364+L1*inout(prog(t,3.0,.7));
      tr.style.strokeDashoffset=LT-td; tr.style.opacity=t>=.4?1:0; br.style.strokeDashoffset=LB-bd; br.style.opacity=t>=1.0?1:0;
      const hp=br.getPointAtLength(bd), g1=t>=.4&&t<TM, g2=t>=1.0&&t<TM;
      $("#h1").style.left="130px"; $("#h1").style.top=ty+"px"; $("#h1").style.opacity=g1?.35+.2*Math.sin(t*14):0; $("#h1").style.transform=`scale(${1.1+.25*Math.sin(t*14)})`;
      $("#h2").style.left=hp.x+"px"; $("#h2").style.top=hp.y+"px"; $("#h2").style.opacity=g2?.35+.2*Math.sin(t*14+1):0; $("#h2").style.transform=`scale(${1.1+.25*Math.sin(t*14+1)})`;
      // 그려진 선 위로 작은 빛이 계속 흘러간다
      const q1=((t*.42)%1)*LT, q2=((t*.42+.5)%1)*LB, pp=br.getPointAtLength(q2);
      $("#p1").style.left="130px"; $("#p1").style.top=(480+q1)+"px"; $("#p1").style.opacity=q1<td-20?.9:0;
      $("#p2").style.left=pp.x+"px"; $("#p2").style.top=pp.y+"px"; $("#p2").style.opacity=q2<bd-20?.9:0;
      // 점이 톡 튀어나오고 옆에 설명이 들어온다
      nds.forEach((d,i)=>{const k=prog(t,NT[i],.5), s=i===5?spring(prog(t,NT[i],.8)):back(k), wv=Math.sin(clamp((t-TM-.15-(5-i)*.07)/.4)*Math.PI);
        d.style.transform=`scale(${k>0?s*(1+.04*Math.sin(t*3+i)+(i<5?wv*.25:0)):0})`;
        const l=lbs[i], e=out5(prog(t,NT[i]+.06,.45)); l.style.opacity=e; l.style.transform=`translateX(${(1-e)*70}px)`; l.children[2].style.opacity=clamp(prog(t,NT[i]+.3,.3));});
      // 합쳐지는 순간 고리 두 개가 퍼진다
      [["#rg1",0],["#rg2",.14]].forEach(([id,dl])=>{const k=prog(t,TM+dl,.7); $(id).style.opacity=k>0&&k<1?(1-k):0; $(id).style.transform=`scale(${.6+out(k)*2.6})`;});
      const e=out5(prog(t,4.4,.45)); $("#last").style.opacity=e; $("#last").style.transform=`translateY(${(1-e)*36}px)`;
    };
  }, "m59")
}
