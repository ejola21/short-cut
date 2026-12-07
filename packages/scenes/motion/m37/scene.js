// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<svg id=\"sv\" viewBox=\"0 0 1080 1920\">\n <g id=\"g2\"><path id=\"p2\" fill=\"none\" stroke-width=\"5\"/></g><g id=\"g1\"><path id=\"p1\" fill=\"none\" stroke-width=\"7\"/></g>\n <g id=\"bits\"></g>\n <g id=\"gs\"><path id=\"ps\" fill=\"#0C0A1A\" opacity=\".55\"/></g><g id=\"gm\"><path id=\"pm\" stroke-linejoin=\"round\" stroke-width=\"10\"/></g>\n <g transform=\"translate(440,1590)\"><circle id=\"i0\" r=\"24\" stroke-width=\"6\"/></g>\n <g transform=\"translate(540,1590)\"><rect id=\"i1\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" stroke-width=\"6\"/></g>\n <g transform=\"translate(640,1590)\"><path id=\"i2\" d=\"M0 -27 L27 21 L-27 21Z\" stroke-width=\"6\" stroke-linejoin=\"round\"/></g>\n</svg>\n<div class=\"k\">SHAPES · 37</div><div class=\"k2\" id=\"cnt\">01 / 03</div>\n<div class=\"row\"><b data-slot=\"w1\" data-fit=\"900\">기획</b><b data-slot=\"w2\" data-fit=\"900\">촬영</b><b data-slot=\"w3\" data-fit=\"900\">편집</b></div>\n<div class=\"bar\" id=\"bar\"></div>\n<div class=\"sub\" id=\"sub\" data-slot=\"sub\" data-fit=\"940\"><em>세 단계</em>면 충분해요</div>\n</div>",
  "defaults": {
    "w1": "기획",
    "w2": "촬영",
    "w3": "편집",
    "sub": "{세 단계}면 충분해요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const COL=[[255,111,97],[255,200,61],[46,217,176]], DEG=Math.PI/180, SEG=Math.PI*2/3, T1=1.9, T2=3.75, MD=.65, IN=[.4,T1+.12,T2+.12];
    // 각도마다 중심에서 테두리까지의 거리: 원 / 네모 / 세모(꼭짓점이 위)
    const rS=a=>278/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))), rT=a=>{const u=((a+Math.PI/2)%SEG+SEG)%SEG; return 200/Math.cos(u-SEG/2);};
    const TB=[...Array(360)].map((_,i)=>{const a=i*DEG; return [Math.cos(a),Math.sin(a),315,rS(a),rT(a)];});
    const shape=(tt,sc)=>{const k1=back(prog(tt,T1,MD)), k2=back(prog(tt,T2,MD)); let d="";
      for(let i=0;i<360;i++){const p=TB[i], r=lerp(lerp(p[2],p[3],k1),p[4],k2)*sc; d+=(i?"L":"M")+(p[0]*r).toFixed(1)+" "+(p[1]*r).toFixed(1);} return d+"Z";};
    const rot=tt=>90*inout(prog(tt,T1,MD))+150*inout(prog(tt,T2,MD))+2.5*Math.sin(tt*1.3);
    const cy=tt=>720+55*inout(prog(tt,T2,MD));
    const colAt=tt=>{const a=clamp(prog(tt,T1,.4)), b=clamp(prog(tt,T2,.4)); return "rgb("+COL[0].map((v,i)=>Math.round(lerp(lerp(v,COL[1][i],a),COL[2][i],b))).join(",")+")";};
    const rgb=c=>"rgb("+c.join(",")+")";
    $("#bits").innerHTML="<circle/>".repeat(24); const bits=$$("#bits circle").map((c,n)=>{const m=n<12?0:1; c.setAttribute("fill",rgb(COL[m+1])); return {c,m,i:n%12};});
    const W=$$(".row b"), IC=[$("#i0"),$("#i1"),$("#i2")];
    M.render=t=>{
      // 큰 도형: 원 → 네모 → 세모. 바뀔 때 돌면서 살짝 부풀고, 색도 같이 넘어간다
      const s=back(prog(t,.15,.55))*(1+.08*Math.sin(Math.PI*prog(t,T1,MD))+.08*Math.sin(Math.PI*prog(t,T2,MD))+.012*Math.sin(t*2.4)), c=colAt(t);
      $("#pm").setAttribute("d",shape(t,1)); $("#pm").setAttribute("fill",c); $("#pm").setAttribute("stroke",c);
      $("#gm").setAttribute("transform",`translate(540,${cy(t)}) rotate(${rot(t)}) scale(${s})`);
      $("#ps").setAttribute("d",shape(t,1)); $("#gs").setAttribute("transform",`translate(564,${cy(t)+30}) rotate(${rot(t)}) scale(${s})`); $("#gs").setAttribute("opacity",clamp(prog(t,.2,.3)));
      // 뒤따라오는 테두리 두 겹(조금 늦게 바뀐다)
      [["#p1","#g1",.13,1.17,.5],["#p2","#g2",.26,1.36,.24]].forEach(([p,g,lag,sc,op],n)=>{const tt=t-lag, a=out5(prog(t,.35+n*.15,.6));
        $(p).setAttribute("d",shape(tt,sc*(1+.015*Math.sin(t*2+n)))); $(p).setAttribute("stroke",colAt(tt)); $(g).setAttribute("opacity",op*a);
        $(g).setAttribute("transform",`translate(540,${cy(tt)}) rotate(${rot(tt)}) scale(${lerp(.6,1,a)})`);});
      // 바뀌는 순간 튀어 나가는 작은 점
      bits.forEach(o=>{const k=out5(prog(t,(o.m?T2:T1)+.18,.75)), a=o.i/12*Math.PI*2+o.m*.26, r=340+k*250;
        o.c.setAttribute("cx",540+Math.cos(a)*r); o.c.setAttribute("cy",cy(t)+Math.sin(a)*r); o.c.setAttribute("r",k>0&&k<1?(1-k)*17:0);});
      // 단어가 틀 안에서 아래에서 올라오고 위로 빠진다
      W.forEach((w,i)=>{const a=out5(prog(t,IN[i],.5)), o=i<2?inout(prog(t,IN[i+1]-.12,.35)):0; w.style.transform=`translateY(${(1-a)*105-o*105}%)`;});
      const bw=230*clamp(out5(prog(t,.6,.5))-.75*Math.sin(Math.PI*prog(t,T1,MD))-.75*Math.sin(Math.PI*prog(t,T2,MD))); $("#bar").style.width=bw+"px"; $("#bar").style.left=(540-bw/2)+"px"; $("#bar").style.background=c;
      const step=t<IN[1]?0:t<IN[2]?1:2; $("#cnt").textContent="0"+(step+1)+" / 03";
      IC.forEach((el,i)=>{const on=i===step, pop=1+.4*Math.sin(Math.PI*prog(t,IN[i],.4)); el.setAttribute("fill",on?rgb(COL[i]):i<step?"#5C5688":"none"); el.setAttribute("stroke",on?rgb(COL[i]):"#5C5688"); el.setAttribute("transform",`scale(${pop})`); el.setAttribute("opacity",prog(t,.5+i*.1,.3));});
      const f=out5(prog(t,4.5,.5)); $("#sub").style.opacity=f; $("#sub").style.transform=`translateY(${(1-f)*30}px)`;
    };
  }, "m37")
}
