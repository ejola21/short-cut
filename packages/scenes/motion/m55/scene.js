// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div><div id=\"glow\"></div><div class=\"k\">WAVEFORM · 55</div>\n<div class=\"hd\" id=\"hd\" data-slot=\"hd\" data-fit=\"950\">딱 <em>이 구간</em>만 기억해요</div>\n<div id=\"player\"><div id=\"rg\"></div><div id=\"wv\"></div><div id=\"ph\"></div>\n<div id=\"tag\"><span data-slot=\"tag\" data-fit=\"540\">여기가 포인트</span></div>\n<div class=\"tm\" style=\"left:60px\" id=\"t0\">0:00</div><div class=\"tm pt\" style=\"left:562px\" id=\"ta\"></div><div class=\"tm pt\" style=\"right:247px\" id=\"tb\"></div><div class=\"tm\" style=\"right:60px\" id=\"t1\"></div>\n<div id=\"row\"><b id=\"now\">0:00</b><span id=\"tot\"></span></div><div id=\"br\"></div><div id=\"btn\"><i style=\"left:45px\"></i><i style=\"left:85px\"></i></div>\n<div class=\"last\" id=\"last\" data-slot=\"last\" data-fit=\"950\">여기서부터 <em>귀에 꽂혀요</em></div></div>\n</div>",
  "defaults": {
    "hd": "딱 {이 구간}만 기억해요",
    "tag": "여기가 포인트",
    "sec": "30",
    "last": "여기서부터 {귀에 꽂혀요}"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    M.defer();
    Promise.all(['900 20px "Pretendard"','600 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); M.finish(); M.render(M.time||0);});
    // 파형 막대 64개: 높이는 씨앗으로 정해 둔다. 34~50번 막대가 강조 구간
    const N=64, PW=15, I0=34, I1=50, rnd=M.rand(55), A=[], bars=[], wv=$("#wv");
    for(let i=0;i<N;i++){const env=.3+.7*Math.pow(Math.abs(Math.sin(i*.21+.9)),1.3), inR=i>=I0&&i<=I1; A.push(clamp((inR?.5:.13)+env*.5*(.4+.6*rnd()),.1,1));
      const d=document.createElement("div"); d.className="a b"; d.style.left=(i*PW+3)+"px"; wv.appendChild(d); bars.push(d);}
    const TOT=clamp(parseFloat(M.txt("sec","30"))||30,5,5999), mmss=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
    $("#ta").textContent=mmss(TOT*I0/N); $("#tb").textContent=mmss(TOT*(I1+1)/N); $("#t1").textContent=mmss(TOT); $("#tot").textContent="/ "+mmss(TOT);
    const PA=I0/N, PB=(I1+1)/N, TA=2.6, TB=4.4, BT=.3;   // 재생선이 구간에 들어가는 때와 나오는 때, 박자
    M.render=t=>{ M.time=t;
      const a=out5(prog(t,.1,.5)); $("#hd").style.opacity=a; $("#hd").style.transform=`translateY(${(1-a)*-40}px)`;
      // 재생선: 앞부분은 빠르게 지나가고, 강조 구간은 천천히, 끝은 다시 빠르게
      const P=t<TA?lerp(0,PA,prog(t,.7,TA-.7)):t<TB?lerp(PA,PB,prog(t,TA,TB-TA)):lerp(PB,1,inout(prog(t,TB,.6))), pi=P*N, inReg=t>=TA&&t<TB;
      const bt=(t-TA)/BT, hit=t>=TA?Math.exp(-(bt-Math.floor(bt))*5)*(inReg?1:.45):0, rg=out5(prog(t,1.3,.45));
      $("#ph").style.left=(57+960*P)+"px"; $("#ph").style.opacity=clamp(prog(t,.55,.15))*(1-.45*prog(t,5.0,.4));
      bars.forEach((d,i)=>{const g=out5(prog(t,.15+i*.009,.45)), played=i+.5<=pi, inR=i>=I0&&i<=I1, near=P>0&&P<1?Math.exp(-Math.pow((i+.5-pi)/1.8,2)):0;
        let h=A[i]*(1+.05*Math.sin(t*7+i*1.3))*g; if(inR&&played) h*=1+.2*hit*(.6+.4*Math.sin(i*2.3)**2); h=clamp(h+near*.12*g,0,1.08);
        const H=Math.max(9,h*480); d.style.height=H+"px"; d.style.top=(260-H/2)+"px"; d.style.background=played?(inR?"#2EE6FF":"#F4F4F7"):(inR&&rg>.5?"#1F6D7A":"#3A3A45");});
      // 강조 구간 틀이 먼저 서고, 재생선이 들어오면 이름표가 튀어 오른다
      $("#rg").style.opacity=rg; $("#rg").style.transform=`scaleY(${lerp(.55,1,rg)})`; $("#rg").style.background=`rgba(46,230,255,${.06+.1*hit+(t>=TA?.04:0)})`;
      $("#glow").style.opacity=(t>=TA?.16:0)*clamp(prog(t,TA,.3))+hit*.1;
      $("#ta").style.opacity=$("#tb").style.opacity=rg; $("#t0").style.opacity=$("#t1").style.opacity=clamp(prog(t,.5,.3));
      const sp=spring(prog(t,TA+.12,.8)); $("#tag").style.opacity=clamp(prog(t,TA+.12,.08)); $("#tag").style.transform=`translate(-50%,${Math.sin(t*3)*5}px) scale(${lerp(.3,1,sp)*(1+hit*.035)}) rotate(${lerp(-8,0,out(prog(t,TA+.12,.5)))}deg)`;
      // 아래: 지금 시각, 단추
      const r=out5(prog(t,.45,.5)); $("#row").style.opacity=r; $("#row").style.transform=`translateX(${(1-r)*-50}px)`; $("#now").textContent=mmss(TOT*P); $("#now").style.color=inReg?"#2EE6FF":"#F4F4F7";
      const b=back(prog(t,.6,.45)), q=(t*1.25)%1; $("#btn").style.transform=`scale(${(prog(t,.6,.45)>0?b:0)*(1+hit*.06)})`; $("#br").style.transform=`scale(${1+q*.5})`; $("#br").style.opacity=t>.9?(1-q)*.5:0;
      const e=out5(prog(t,4.95,.45)); $("#last").style.opacity=e; $("#last").style.transform=`translateY(${(1-e)*36}px)`;
    };
  }, "m55")
}
