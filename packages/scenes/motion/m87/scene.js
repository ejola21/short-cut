// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<svg id=\"sv\" viewBox=\"0 0 1080 1920\"></svg>\n<div class=\"tag\" id=\"tag\">STACK · 87</div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"520\">오늘로 벌써</div>\n<div class=\"num\" id=\"nsz\" data-slot=\"num\" data-fit=\"540\" style=\"visibility:hidden\">30일</div><div class=\"num\" id=\"num\"></div>\n<div class=\"line\" id=\"line\" data-slot=\"line\" data-fit=\"540\"><em>하루 한 칸</em>씩<br>쌓아 왔어요</div>\n</div>",
  "defaults": {
    "top": "오늘로 벌써",
    "num": "30일",
    "line": "{하루 한 칸}씩|쌓아 왔어요"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const NUM=$("#nsz").textContent, nm=NUM.match(/^([\d,]+)(.*)$/), TARGET=nm?parseInt(nm[1].replace(/,/g,""),10):0;
    // 비스듬히 본 상자: 윗면 마름모(가로 2w, 세로 w) + 왼쪽 면 + 오른쪽 면. 기둥은 오른쪽 위로 한 칸씩 물러나며 높아진다
    const w=150, h=165, OX=360, OY=1560, pts=a=>a.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");
    const P=(gx,gc)=>[OX+gx*w+gc*w, OY+gx*w/2-gc*w/2];
    const VIO=["#A08BFF","#7256F0","#4C30C2"], YEL=["#FFE56B","#FFC81F","#DBA000"], B=[]; let n=0;
    for(let i=0;i<4;i++)for(let z=0;z<=i;z++){B.push({i,z,n:n++,cx:OX+i*w,cy:OY-i*w/2-(z+1)*h,col:(i===3&&z===3)?YEL:VIO});}
    let html=`<polygon points="${pts([P(-.95,-.95),P(.95,-.95),[P(.95,-.95)[0],P(.95,-.95)[1]+30],[P(-.95,-.95)[0],P(-.95,-.95)[1]+30]])}" fill="#B9ABF2"/><polygon points="${pts([P(.95,-.95),P(.95,3.7),[P(.95,3.7)[0],P(.95,3.7)[1]+30],[P(.95,-.95)[0],P(.95,-.95)[1]+30]])}" fill="#A493EA"/><polygon points="${pts([P(-.95,-.95),P(.95,-.95),P(.95,3.7),P(-.95,3.7)])}" fill="#F6F2FF"/>`;
    [...B].sort((a,b)=>b.i-a.i||a.z-b.z).forEach(b=>{const {cx,cy,col}=b;
      html+=`<polygon id="s${b.n}" points="${pts([[cx-w,cy+h],[cx,cy+h-w/2],[cx+w,cy+h],[cx,cy+h+w/2]])}" fill="#1E1446"/>`;
      html+=`<g id="b${b.n}"><polygon points="${pts([[cx-w,cy],[cx,cy+w/2],[cx,cy+w/2+h],[cx-w,cy+h]])}" fill="${col[1]}" stroke="${col[1]}"/><polygon points="${pts([[cx,cy+w/2],[cx+w,cy],[cx+w,cy+h],[cx,cy+w/2+h]])}" fill="${col[2]}" stroke="${col[2]}"/><polygon points="${pts([[cx-w,cy],[cx,cy-w/2],[cx+w,cy],[cx,cy+w/2]])}" fill="${col[0]}" stroke="${col[0]}"/></g>`;});
    const summit=B[9], FX=summit.cx, FY=summit.cy;
    html+=`<g id="flag"><rect x="${FX-5}" y="${FY-170}" width="10" height="176" rx="5" fill="#1E1446"/><polygon id="fl" fill="#FF5C7A"/></g>`;
    html+=`<g id="st1"><path d="M0-34 L8-8 L34 0 L8 8 L0 34 L-8 8 L-34 0 L-8-8Z" fill="#fff"/></g><g id="st2"><path d="M0-24 L6-6 L24 0 L6 6 L0 24 L-6 6 L-24 0 L-6-6Z" fill="#FFC81F"/></g>`;
    $("#sv").innerHTML=html; B.forEach(b=>{b.g=$("#b"+b.n); b.s=$("#s"+b.n); b.t0=.35+b.n*.3; b.land=b.t0+.42;});
    M.render=t=>{ M.time=t;
      $("#tag").style.opacity=.45*prog(t,.1,.4);
      const a=out5(prog(t,.15,.5)); $("#top").style.opacity=a; $("#top").style.transform=`translateX(${(1-a)*-40}px)`;
      let landed=0, bump=0;
      for(const b of B){
        const k=prog(t,b.t0,.42), fall=(1-k*k)*-430, sq=Math.sin(clamp((t-b.land)/.24)*Math.PI)*.12, hop=Math.sin(clamp(prog(t,4.7+b.i*.13,.38))*Math.PI)*22;
        const by=b.cy+w/2+h;
        b.g.setAttribute("transform",`translate(0 ${(fall-hop).toFixed(1)}) translate(${b.cx} ${by}) scale(${1+sq*.5} ${1-sq}) translate(${-b.cx} ${-by})`);
        b.g.style.opacity=clamp(prog(t,b.t0,.1));
        b.s.style.opacity=(t<b.t0||k>=1)?0:.2*k*k; b.s.setAttribute("transform",`translate(${b.cx} ${b.cy+h}) scale(${lerp(.4,1,k)}) translate(${-b.cx} ${-(b.cy+h)})`);
        if(t>=b.land){landed++; bump=Math.max(bump,Math.sin(clamp((t-b.land)/.22)*Math.PI));}
      }
      const ne=$("#num"); ne.style.fontSize=getComputedStyle($("#nsz")).fontSize; ne.textContent=!nm?NUM:Math.round(TARGET*landed/10).toLocaleString("ko-KR")+nm[2];
      const na=out5(prog(t,.3,.5)), fin=Math.sin(clamp(prog(t,3.5,.4))*Math.PI); ne.style.opacity=na; ne.style.transform=`translateY(${(1-na)*40}px) scale(${1+bump*.035+fin*.06})`;
      // 꼭대기에 깃발이 꽂히고 펄럭인다
      const f=back(prog(t,3.55,.45)), hopT=Math.sin(clamp(prog(t,4.7+3*.13,.38))*Math.PI)*22, wv=Math.sin(t*5)*10, wv2=Math.sin(t*5+1.2)*7;
      $("#flag").setAttribute("transform",`translate(0 ${-hopT}) translate(${FX} ${FY}) scale(1 ${f}) translate(${-FX} ${-FY})`); $("#flag").style.opacity=t<3.55?0:1;
      $("#fl").setAttribute("points",pts([[FX+4,FY-168],[FX+52,FY-152+wv2],[FX+104,FY-134+wv],[FX+52,FY-116+wv2],[FX+4,FY-100]]));
      [["#st1",FX+150,FY-150,0],["#st2",FX-140,FY-70,1.7]].forEach(([id,x,y,ph])=>{const on=out(prog(t,3.8+ph*.1,.3)), tw=.55+.45*Math.sin(t*3.4+ph); $(id).setAttribute("transform",`translate(${x} ${y}) rotate(${t*30}) scale(${on*tw})`);});
      const l=out5(prog(t,3.9,.5)); $("#line").style.opacity=l; $("#line").style.transform=`translateY(${(1-l)*36}px)`;
    };
  }, "m87")
}
