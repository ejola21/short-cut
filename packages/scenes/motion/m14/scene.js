// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"paper\"></div><div id=\"mg\"></div>\n<div id=\"sheet\">\n <div class=\"a tag\" id=\"tag\"><span data-slot=\"tag\" data-fit=\"700\">오늘의 문장</span></div>\n <div class=\"a qm\" id=\"qm\">“</div>\n <div class=\"a\" id=\"q\"></div>\n <div class=\"a by\" id=\"by\"><span data-slot=\"by\" data-fit=\"760\">저장해 두고 다시 보기</span></div>\n <svg class=\"a\" id=\"sc\" viewBox=\"0 0 440 44\"><path id=\"scp\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M4 24 C 50 4, 86 40, 140 22 S 236 6, 290 24 S 380 36, 436 12\"/></svg>\n <svg class=\"a\" id=\"pen\"><g id=\"pg\"><rect x=\"-40\" y=\"-480\" width=\"80\" height=\"366\" rx=\"22\" fill=\"#1B2540\"/><rect x=\"-40\" y=\"-336\" width=\"80\" height=\"72\" fill=\"#FFE92E\"/><rect x=\"-28\" y=\"-118\" width=\"56\" height=\"64\" rx=\"8\" fill=\"#31406E\"/><polygon points=\"-20,-56 20,-56 17,-12 -15,0\" fill=\"#FFE92E\" stroke=\"#1B2540\" stroke-width=\"4\" stroke-linejoin=\"round\"/></g></svg>\n</div>\n</div>",
  "defaults": {
    "quote": "잘하는 사람보다|{꾸준한 사람}이|결국 이겨요",
    "by": "저장해 두고 다시 보기",
    "tag": "오늘의 문장"
  },
  "overrides": {},
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const RAW=M.txt("quote","잘하는 사람보다|{꾸준한 사람}이|결국 이겨요"), q=$("#q"); let LN=[], ST=[], PTS=[], END=3;
    const A=j=>2.0+j*.95;                                                   // j번째 긋기가 시작하는 시각
    function build(){                                                       // 문장을 줄로 나누고, 형광펜 자국과 펜이 지나갈 길을 잰다
      q.style.fontSize=""; const lines=RAW.split("|").map(s=>s.trim()).filter(Boolean).slice(0,4);
      q.innerHTML=lines.map(s=>`<div class="ln"><span>${M.fmt(s).replace(/[{}]/g,"")}</span></div>`).join("");
      if(!q.querySelector("em")){const sp=q.lastElementChild.firstChild; sp.innerHTML="<em>"+sp.innerHTML+"</em>";}
      LN=$$(".ln",q); let fs=124,n=0; while(Math.max(...LN.map(l=>l.offsetWidth))>850&&n++<60){fs*=.95; q.style.fontSize=fs+"px";}
      const ems=$$("em",q).slice(0,3), jobs=ems.length===1?[[ems[0],0],[ems[0],1]]:ems.map(e=>[e,0]);
      ST=jobs.map(([e,pass])=>{const L=e.closest(".ln"), h=e.offsetHeight, b=document.createElement("div"); b.className="hl";
        const x=e.offsetLeft-14, w=e.offsetWidth+28, y=e.offsetTop+h*(pass?.27:.2), bh=h*.6;
        M.set(b,{left:x+"px",top:y+"px",width:w+"px",height:bh+"px",transform:`rotate(${pass?.5:-.7}deg)`}); L.appendChild(b);
        return {b,x0:q.offsetLeft+L.offsetLeft+x+10,x1:q.offsetLeft+L.offsetLeft+x+w-6,y:q.offsetTop+L.offsetTop+y+bh*.5};});
      PTS=[{t:1.5,x:1270,y:1790}]; ST.forEach((s,j)=>{PTS.push({t:A(j),x:s.x0,y:s.y}); PTS.push({t:A(j)+.7,x:s.x1,y:s.y,draw:1});});
      END=A(ST.length-1)+.7; PTS.push({t:END+.12,x:PTS[PTS.length-1].x,y:PTS[PTS.length-1].y,draw:1}); PTS.push({t:END+.75,x:1290,y:1560});
    }
    build();
    M.render=t=>{ M.time=t;
      const g=out5(prog(t,.1,.45)); $("#tag").style.opacity=g; $("#tag").style.transform=`translateX(${(1-g)*-40}px)`;
      const qk=back(prog(t,.2,.5)); $("#qm").style.transform=`scale(${qk}) rotate(${lerp(-24,0,out(prog(t,.2,.55)))+Math.sin(t*1.7)*1.5}deg)`; $("#qm").style.opacity=clamp(prog(t,.2,.1));
      // 문장이 한 줄씩 떠오른다
      LN.forEach((l,i)=>{const k=out5(prog(t,.5+i*.3,.55)); l.style.opacity=k; l.style.transform=`translateY(${(1-k)*46}px)`; l.style.filter=k<1?`blur(${(1-k)*8}px)`:"none";});
      // 형광펜이 들어와 핵심 구절을 긋는다(구절이 하나면 두 번 덧칠)
      ST.forEach((s,j)=>{const k=inout(prog(t,A(j),.7)); s.b.style.clipPath=`inset(-8px ${(1-k)*100}% -8px 0)`; s.b.style.opacity=.92+.08*Math.sin(t*3+j);});
      let n=0; while(n<PTS.length-2&&t>=PTS[n+1].t) n++;
      const p0=PTS[n], p1=PTS[n+1], e=inout(clamp((t-p0.t)/(p1.t-p0.t))), lift=p1.draw?0:Math.sin(e*Math.PI)*48;
      $("#pen").style.transform=`translate(${lerp(p0.x,p1.x,e)}px,${lerp(p0.y,p1.y,e)-lift}px)`; $("#pg").setAttribute("transform",`rotate(${36+Math.sin(t*5)*1.5+lift*.1})`);
      $("#pen").style.opacity=t<1.5||t>END+.75?0:1;
      // 아래 작은 줄과 꼬불꼬불 밑줄
      const b=out5(prog(t,END+.15,.45)); $("#by").style.opacity=b*.8; $("#by").style.transform=`translateY(${(1-b)*30}px)`;
      $("#scp").setAttribute("stroke-dashoffset",1-inout(prog(t,END+.45,.5))); $("#sc").style.opacity=t>END+.45?1:0;
      $("#sheet").style.transform=`scale(${1+.03*t/6}) rotate(${Math.sin(t*.9)*.25}deg)`;              // 종이가 아주 천천히 다가온다
    };
    // 글꼴(명조는 파일이 커서 늦게 온다)이 다 온 뒤에 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['900 40px "Noto Serif KR"','600 40px "Pretendard"','700 40px "Galmuri11"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); build(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m14")
}
