// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"bg\"></div>\n<canvas id=\"cb\" width=\"1080\" height=\"1920\"></canvas><div id=\"haze\"></div>\n<canvas id=\"cg\" width=\"1080\" height=\"1920\"></canvas>\n<div id=\"shade\"></div>\n<div class=\"top\" id=\"top\" data-slot=\"top\" data-fit=\"880\">비 오는 오후</div>\n<div class=\"ln\" id=\"ln\"></div>\n<div class=\"l1\" id=\"l1\" data-slot=\"l1\" data-fit=\"940\">잠시 쉬어가요</div>\n<div class=\"l2\" id=\"l2\" data-slot=\"l2\" data-fit=\"940\"><em>따뜻한 차 한 잔</em> 어떠세요</div>\n<svg id=\"steam\" viewBox=\"0 0 240 220\"><path id=\"s1\"/><path id=\"s2\"/><path id=\"s3\"/></svg>\n<div id=\"mug\"></div><div id=\"sill\"></div>\n<div class=\"fr\" style=\"left:0;top:0;width:30px;height:1920px\"></div><div class=\"fr\" style=\"right:0;top:0;width:30px;height:1920px\"></div><div class=\"fr\" style=\"left:0;top:0;width:1080px;height:64px\"></div>\n</div>",
  "defaults": {
    "top": "비 오는 오후",
    "l1": "잠시 쉬어가요",
    "l2": "{따뜻한 차 한 잔} 어떠세요"
  },
  "overrides": {},
  "seconds": 7
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M; const gb=$("#cb").getContext("2d"), gg=$("#cg").getContext("2d"), rnd=M.rand(90);
    // 처음 값만 만들어 둔다: 창밖 불빛, 빗줄기, 유리에 맺힌 작은 방울, 흘러내리는 큰 방울. 위치는 전부 seek 에서 t 로 계산한다
    const LIGHT=["255,185,94","255,138,76","154,208,208","255,226,170"], BOK=[], RAIN=[], BEAD=[], RUN=[];
    for(let i=0;i<18;i++) BOK.push({x:60+rnd()*960, y:260+rnd()*1280, r:70+rnd()*130, c:LIGHT[Math.floor(rnd()*LIGHT.length)], a:.13+rnd()*.19, ph:rnd()*6.28});
    for(let i=0;i<240;i++){const z=rnd(); RAIN.push({x:rnd()*1560, y:rnd()*2300, len:50+z*110, v:1500+z*1100, a:.07+z*.2, w:1.4+z*1.8});}
    for(let i=0;i<190;i++) BEAD.push({x:40+rnd()*1000, y:80+rnd()*1620, r:3+Math.pow(rnd(),2)*9, on:-1.5+rnd()*6.5});
    for(let i=0;i<16;i++){const slot=(i*7)%16; RUN.push({x:70+slot*62+rnd()*40, y0:-60+rnd()*760, r:13+rnd()*10, v:130+rnd()*210, s:-1.2+i*.42+rnd()*.3, f:2+rnd()*2.2, ph:rnd()*6.28});}
    const runX=(q,y)=>q.x+Math.sin(y*.011+q.ph)*11+Math.sin(y*.031+q.ph*2)*4;
    const runY=(q,t)=>{const age=t-q.s; return age<=0?null:q.y0+q.v*(age+.9*(Math.sin(age*q.f+q.ph)-Math.sin(q.ph))/q.f);};
    const drop=(x,y,rx,ry,al)=>{const gr=gg.createLinearGradient(0,y-ry,0,y+ry); gr.addColorStop(0,`rgba(12,22,25,${.55*al})`); gr.addColorStop(.55,`rgba(120,150,152,${.3*al})`); gr.addColorStop(1,`rgba(232,244,244,${.7*al})`);
      gg.fillStyle=gr; gg.beginPath(); gg.ellipse(x,y,rx,ry,0,0,6.2832); gg.fill(); gg.strokeStyle=`rgba(255,255,255,${.3*al})`; gg.lineWidth=1.5; gg.stroke();
      gg.fillStyle=`rgba(255,255,255,${.85*al})`; gg.beginPath(); gg.ellipse(x-rx*.32,y-ry*.38,rx*.2,ry*.16,-.5,0,6.2832); gg.fill();};
    M.render=t=>{ M.time=t;
      // 창밖: 번진 불빛과 비스듬한 빗줄기
      gb.clearRect(0,0,1080,1920);
      for(const b of BOK){const x=b.x+Math.sin(t*.35+b.ph)*10, a=b.a*(.8+.2*Math.sin(t*1.4+b.ph*3)), gr=gb.createRadialGradient(x,b.y,0,x,b.y,b.r); gr.addColorStop(0,`rgba(${b.c},${a})`); gr.addColorStop(.7,`rgba(${b.c},${a*.8})`); gr.addColorStop(1,`rgba(${b.c},0)`); gb.fillStyle=gr; gb.beginPath(); gb.arc(x,b.y,b.r,0,6.2832); gb.fill();}
      gb.lineCap="round"; gb.strokeStyle="#DCEBEC";
      for(const r of RAIN){const y=((r.y+t*r.v)%2300)-200, x=r.x-(y+200)*.22; gb.globalAlpha=r.a; gb.lineWidth=r.w; gb.beginPath(); gb.moveTo(x,y); gb.lineTo(x+r.len*.22,y-r.len); gb.stroke();}
      gb.globalAlpha=1;
      // 유리: 흘러내린 자국 → 작은 방울 → 큰 방울
      gg.clearRect(0,0,1080,1920); gg.lineCap="round"; const pos=RUN.map(q=>runY(q,t));
      RUN.forEach((q,i)=>{const y=pos[i]; if(y==null) return; const top=Math.max(q.y0,y-620);
        if(y-top>6){const gr=gg.createLinearGradient(0,top,0,y); gr.addColorStop(0,"rgba(226,240,242,0)"); gr.addColorStop(.5,"rgba(226,240,242,.07)"); gr.addColorStop(1,"rgba(226,240,242,.24)"); gg.strokeStyle=gr; gg.lineWidth=q.r*.62; gg.lineJoin="round"; gg.beginPath(); gg.moveTo(runX(q,top),top); for(let yy=top+10;yy<y;yy+=10) gg.lineTo(runX(q,yy),yy); gg.lineTo(runX(q,y),y); gg.stroke();}
        for(let n=Math.ceil(q.y0/74);n*74<y-30;n++){const yy=n*74+((n*37)%23); if(yy<q.y0) continue; drop(runX(q,yy)+((n*53)%9-4),yy,2.2+(n*29)%3,2.8+(n*29)%3,.7);}
      });
      for(const b of BEAD){ if(t<b.on) continue; let gone=false;
        for(let i=0;i<RUN.length;i++){const y=pos[i], q=RUN[i]; if(y!=null&&b.y>q.y0-10&&b.y<y+q.r&&Math.abs(b.x-runX(q,b.y))<q.r+b.r){gone=true; break;}}
        if(!gone){const k=out(clamp((t-b.on)/.35)); drop(b.x,b.y,b.r*k,b.r*1.08*k,.8*k);}}
      RUN.forEach((q,i)=>{const y=pos[i]; if(y==null||y>1760) return; const age=t-q.s, sp=1+.9*Math.cos(age*q.f+q.ph), st=1+.12*clamp(sp/1.9); drop(runX(q,y),y,q.r*.86/Math.sqrt(st),q.r*1.12*st,clamp(age/.3)*clamp((1760-y)/120));});
      // 글자: 왼쪽에서 오른쪽으로 닦이듯 드러난다
      const a=inout(prog(t,.4,.7)); $("#top").style.opacity=a; $("#top").style.transform=`translateY(${(1-a)*18}px)`;
      const lw=220*out5(prog(t,.9,.7)); M.set($("#ln"),{left:(540-lw/2)+"px",width:lw+"px"});
      const w=inout(prog(t,1.3,1.1)); $("#l1").style.clipPath=`inset(-20% ${(1-w)*100}% -20% 0)`; $("#l1").style.filter=w<1?`blur(${(1-w)*10}px)`:"none"; $("#l1").style.transform=`translateY(${Math.sin(t*.9)*3}px)`;
      const b2=inout(prog(t,2.5,.8)); $("#l2").style.opacity=b2; $("#l2").style.transform=`translateY(${(1-b2)*24}px)`;
      $("#shade").style.opacity=inout(prog(t,.6,1.2));
      // 창턱의 잔에서 김이 오른다
      [["#s1",70,0],["#s2",120,1.7],["#s3",170,3.1]].forEach(([id,x,ph])=>{const q=(t*.32+ph*.21)%1, y0=200-q*60, sw=Math.sin(t*1.6+ph)*16;
        $(id).setAttribute("d",`M${x} ${y0} C${x+22+sw*.4} ${y0-34},${x-22+sw} ${y0-66},${x+sw*.6} ${y0-100}`); $(id).style.opacity=.34*Math.sin(q*Math.PI);});
    };
  }, "m90")
}
