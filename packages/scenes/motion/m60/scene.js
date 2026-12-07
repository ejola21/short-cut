// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"top\"></div><div id=\"bot\"></div><div class=\"k\">LIVE PREVIEW · 60</div>\n<div id=\"ed\"><div class=\"a tab\"><i id=\"dot\"></i><span data-slot=\"file\" data-fit=\"420\">소개 카드</span></div><div class=\"a up\" data-slot=\"up\" data-fit=\"360\">쓰는 곳</div><div class=\"a pane\" id=\"pane\"></div></div>\n<div id=\"card\"><div class=\"a\" id=\"imgp\"></div><div class=\"a\" id=\"img\"><div class=\"a\" id=\"sun\"></div><div class=\"a hill\" id=\"hl1\"></div><div class=\"a hill\" id=\"hl2\"></div></div>\n <div class=\"a sk\" id=\"tp\"></div><div class=\"a sk\" id=\"dp\"></div><div class=\"a sk\" id=\"bp\"></div>\n <div class=\"a\" id=\"tt\"></div><div class=\"a\" id=\"dd\"></div><div class=\"a\" id=\"bb\"></div><div class=\"a\" id=\"hl\"></div></div>\n<div id=\"div\"></div><div id=\"pill\"><span data-slot=\"dn\" data-fit=\"250\">바로 보임</span><i id=\"arw\"></i></div>\n</div>",
  "defaults": {
    "file": "소개 카드",
    "up": "쓰는 곳",
    "dn": "바로 보임",
    "keys": "사진|제목|설명|단추",
    "pic": "따뜻한 노을빛",
    "ttl": "오늘의 추천 메뉴",
    "desc": "갓 구운 빵, 아침 8시부터",
    "btn": "예약하기"
  },
  "overrides": {},
  "seconds": 6.5
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$,spring}=M;
    const mw=(txt,font,ls)=>{const m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:pre"; m.style.font=font; if(ls) m.style.letterSpacing=ls; m.textContent=txt; $("#stage").appendChild(m); const w=m.offsetWidth; m.remove(); return w;};
    const refit=()=>$$("[data-fit]").forEach(el=>{el.style.fontSize=""; const cs=getComputedStyle(el), m=document.createElement("span"); m.style.cssText="position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap"; m.style.font=cs.font; m.style.letterSpacing=cs.letterSpacing; m.innerHTML=el.innerHTML; $("#stage").appendChild(m); const w=m.offsetWidth, max=+el.dataset.fit; if(w>max) el.style.fontSize=(parseFloat(cs.fontSize)*max/w*.99)+"px"; m.remove();});
    // 편집 창의 네 줄: 앞머리 이름 + 쳐지는 글자. 줄마다 치기 시작하는 때와 걸리는 시간
    const KD=["사진","제목","설명","단추"], KEYS=M.txt("keys",KD.join("|")).split("|").map(s=>s.trim()).filter(Boolean); while(KEYS.length<4) KEYS.push(KD[KEYS.length]);
    const VAL=[M.txt("pic","따뜻한 노을빛"),M.txt("ttl","오늘의 추천 메뉴"),M.txt("desc","갓 구운 빵, 아침 8시부터"),M.txt("btn","예약하기")];
    const TS=[.6,1.65,2.85,4.25], TD=[.8,.95,1.15,.65], TE=TS.map((s,i)=>s+TD[i]);
    const L=VAL.map((v,i)=>{const key=[...KEYS[i]], val=[...v], d=document.createElement("div"); d.className="a row"; d.style.top=(30+i*126)+"px"; d.innerHTML=`<div class="a num">${i+1}</div><div class="a code"></div>`; $("#pane").appendChild(d);
      return {key,val,n:key.length+2+val.length,row:d,num:d.children[0],code:d.children[1]};});
    const BOX=[[22,22,856,254],[24,278,852,94],[24,372,852,74],[24,456,440,132]], tt=$("#tt"), dd=$("#dd"), bb=$("#bb"), card=$("#card"), hl=$("#hl");
    const layout=()=>{L.forEach(l=>{l.code.style.fontSize=Math.min(46,46*800/Math.max(1,mw(l.key.join("")+": "+l.val.join(""),'700 46px "Galmuri11"')))+"px";});
      tt.style.fontSize=Math.min(66,66*816/Math.max(1,mw(VAL[1],'900 66px "Pretendard"',"-2.64px")))+"px"; dd.style.fontSize=Math.min(42,42*816/Math.max(1,mw(VAL[2],'600 42px "Pretendard"')))+"px";
      bb.style.fontSize=Math.min(46,46*680/Math.max(1,mw(VAL[3],'900 46px "Pretendard"')))+"px"; BOX[3][2]=Math.min(852,Math.max(200,mw(VAL[3],'900 46px "Pretendard"')*parseFloat(bb.style.fontSize)/46+96+32));};
    M.defer();
    Promise.all(['900 20px "Pretendard"','800 20px "Pretendard"','600 20px "Pretendard"','700 20px "Galmuri11"'].map(f=>document.fonts.load(f,"가A1"))).catch(()=>{}).then(()=>{refit(); layout(); M.finish(); M.render(M.time||0);});
    M.render=t=>{ M.time=t;
      const e=out5(prog(t,.1,.55)); $("#ed").style.transform=`translateY(${(1-e)*-110}px)`; $("#ed").style.opacity=e;
      const fin=t>=TE[3]?Math.exp(-(t-TE[3])*6):0, c=spring(prog(t,.25,.85));
      card.style.transform=`translateY(${(1-out5(prog(t,.25,.5)))*220+Math.sin(t*1.8)*6}px) scale(${lerp(.9,1,c)*(1+fin*.035)})`; card.style.opacity=clamp(prog(t,.25,.15));
      const pp=back(prog(t,.4,.45)); $("#pill").style.transform=`scale(${prog(t,.4,.45)>0?pp:0})`;
      // 위: 한 줄씩 쳐진다
      let act=-1, typing=false; const VN=[], VF=[];
      L.forEach((l,i)=>{const k=prog(t,TS[i],TD[i]), n=Math.floor(k*l.n+.001), kn=Math.min(n,l.key.length), cn=clamp(n-l.key.length,0,2), vn=Math.max(0,n-l.key.length-2);
        if(t>=TS[i]) act=i; if(k>0&&k<1) typing=true; VN.push(vn); VF.push(l.val.length?vn/l.val.length:(k>=1?1:0));
        l.html=`<span class="ky">${M.esc(l.key.slice(0,kn).join(""))}</span><span class="cl">${": ".slice(0,cn)}</span>${M.esc(l.val.slice(0,vn).join(""))}`; l.num.style.color=t>=TS[i]?"#CFC9F5":"#5E5890";});
      L.forEach((l,i)=>{const on=i===act||(act<0&&i===0); l.code.innerHTML=l.html+(on&&(typing||Math.floor(t*3)%2===0)?'<span class="car"></span>':""); l.row.style.background=i===act?"rgba(255,255,255,.07)":"transparent";});
      $("#dot").style.background=t>=TE[3]+.15?"#5BE39A":"#FF8FB1"; $("#dot").style.transform=`scale(${typing?1+.25*Math.sin(t*16):1+fin*.6})`;
      $("#arw").style.transform=`translateY(${typing?5+5*Math.sin(t*16):0}px) rotate(45deg)`;
      // 아래: 쳐지는 만큼 카드 조각이 생긴다 (그림 → 제목 → 설명 → 단추)
      const pop=i=>t>=TE[i]?Math.exp(-(t-TE[i])*7):0;
      $("#img").style.clipPath=`inset(0 ${(1-VF[0])*100}% 0 0 round 26px)`; $("#img").style.transform=`scale(${1+pop(0)*.03})`; $("#imgp").style.opacity=VF[0]>=1?0:1;
      const sn=back(prog(t,TE[0]-.05,.45)); $("#sun").style.transform=`translateY(${Math.sin(t*2)*6}px) scale(${prog(t,TE[0]-.05,.45)>0?sn:0})`;
      const hk=out5(prog(t,TE[0]-.25,.5)); $("#hl1").style.transform=`translateY(${(1-hk)*130}px)`; $("#hl2").style.transform=`translateY(${(1-out5(prog(t,TE[0]-.15,.5)))*130}px)`;
      tt.textContent=L[1].val.slice(0,VN[1]).join(""); tt.style.transform=`scale(${1+pop(1)*.04})`; $("#tp").style.opacity=VN[1]>0?0:1;
      dd.textContent=L[2].val.slice(0,VN[2]).join(""); dd.style.transform=`scale(${1+pop(2)*.04})`; $("#dp").style.opacity=VN[2]>0?0:1;
      const q=((t-TE[3])*.85)%1; bb.textContent=L[3].val.slice(0,VN[3]).join(""); bb.style.opacity=VN[3]>0?1:0; bb.style.transform=`scale(${1+pop(3)*.08})`; $("#bp").style.opacity=VN[3]>0?0:1;
      bb.style.boxShadow=t>=TE[3]?`0 0 0 ${q*26}px rgba(28,25,48,${(1-q)*.22})`:"none";
      // 지금 만들어지는 조각에 점선 테두리
      const ai=Math.max(0,act), hk2=act>=0?prog(t,TS[ai],TD[ai]):0, bx=BOX[ai];
      hl.style.left=bx[0]+"px"; hl.style.top=bx[1]+"px"; hl.style.width=bx[2]+"px"; hl.style.height=bx[3]+"px"; hl.style.opacity=hk2>0&&hk2<1?.55+.45*Math.sin(t*12):clamp(1-(t-TE[ai])/.25)*(act>=0?1:0);
    };
  }, "m60")
}
