// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.
import { createMotion } from '../../_kit/motion.mjs'

const scene = {
  "markup": "<div id=\"stage\"><div id=\"grid\"></div>\n<div class=\"sq\"><i></i><i></i><i></i></div><div class=\"tag\"><span data-slot=\"tag\" data-fit=\"560\">새 메모</span></div><div class=\"cnt\" id=\"cnt\">00</div><div class=\"hr\"></div>\n<div id=\"sh\" style=\"inset:0\"><div class=\"a\" id=\"ty\"></div></div>\n<div class=\"sub\" id=\"sub\"><span data-slot=\"sub\" data-fit=\"880\">방법만 알면 금방이에요</span></div>\n<div id=\"key\"></div><div id=\"pxs\"></div>\n</div>",
  "defaults": {
    "pre": "영어는",
    "bad": "어렵다",
    "good": "쉽다",
    "sub": "방법만 알면 금방이에요",
    "tag": "새 메모"
  },
  "overrides": {
    "pre": "영어는"
  },
  "seconds": 6
}

export function create(root, ctx) {
  return createMotion(root, ctx, scene, (M, stage) => {
    M.slots(); const {prog,out,out5,back,inout,lerp,clamp,$,$$}=M;
    const PRE=M.txt("pre","영어는").replace(/\|/g,"\n"), BAD=M.txt("bad","어렵다"), GOOD=M.txt("good","쉽다"), CHO="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
    // 한글은 자판을 치듯 자음 → 자음+모음 → 받침 순서로 한 글자가 완성된다
    const steps=str=>{const o=[]; let done=""; for(const ch of str){const c=ch.charCodeAt(0)-0xAC00; if(ch.length===1&&c>=0&&c<11172){const a=Math.floor(c/588), b=Math.floor(c%588/28); o.push(done+CHO[a]); o.push(done+String.fromCharCode(0xAC00+a*588+b*28)); if(c%28) o.push(done+ch);} else o.push(done+ch); done+=ch;} return o;};
    const SP=steps(PRE), SB=steps(BAD), SG=steps(GOOD), BC=[...BAD], pick=(S,k)=>{const n=Math.floor(k*S.length+1e-6); return n>0?S[Math.min(n,S.length)-1]:"";}, html=s=>M.esc(s).replace(/\n/g,"<br>");
    const dP=clamp(SP.length*.075,.5,1), dB=clamp(SB.length*.075,.4,.7), dD=clamp(BC.length*.12,.3,.6), dG=clamp(SG.length*.085,.4,.7);
    const P0=.35, B0=1.5, FLAG=2.25, D0=2.85, G0=D0+dD+.2, POP=G0+dG+.06, ty=$("#ty"), R=M.rand(19);
    const PX=[...Array(12)].map((_,i)=>{const d=document.createElement("div"); d.className="a px"; $("#pxs").appendChild(d); return {d,a:i/12*Math.PI*2+R()*.4,r:170+R()*200};});
    let FS=200, GW=300, NL=1, TOP=620;
    function build(){                                                       // 가장 긴 줄이 화면에 들어가도록 글자 크기를 정하고, 고쳐 쓴 단어의 자리를 잰다
      ty.style.fontSize=""; let mw=1; [...PRE.split("\n"),BAD,GOOD].forEach(s=>{ty.innerHTML=`<span>${M.esc(s)}</span>`; mw=Math.max(mw,ty.firstChild.offsetWidth);});
      FS=Math.min(200,200*840/mw); ty.style.fontSize=FS+"px"; ty.innerHTML=`<span>${M.esc(GOOD)}</span>`; GW=ty.firstChild.offsetWidth; NL=PRE.split("\n").length; ty.innerHTML="";
      TOP=Math.max(420,870-FS*1.25*(NL+1)/2); ty.style.top=TOP+"px"; const bot=TOP+FS*1.25*(NL+1); $("#sub").style.top=(bot+70)+"px"; $("#key").style.top=(bot+80)+"px";
    }
    build();
    M.render=t=>{ M.time=t;
      // 앞말을 치고 → 단어를 쳤다가 → 빨간 물결 밑줄이 뜨면 지우고 → 새 단어로 고쳐 쓴다
      const pre=pick(SP,prog(t,P0,dP)); let l2="", cls="bad", busy=(t>=P0&&t<P0+dP)||(t>=B0&&t<B0+dB)||(t>=D0-.05&&t<D0+dD)||(t>=G0&&t<G0+dG);
      if(t<D0) l2=pick(SB,prog(t,B0,dB));
      else if(t<G0) l2=BC.slice(0,BC.length-Math.min(BC.length,Math.floor((t-D0)/(dD/BC.length))+1)).join("");
      else {l2=pick(SG,prog(t,G0,dG)); cls="good";}
      const flag=t>=FLAG&&t<G0, pop=Math.sin(clamp((t-POP)/.32)*Math.PI), ul=out5(prog(t,POP,.4));
      const st=cls==="good"?`transform:scale(${1+.12*pop});background-size:${ul*100}% .07em`:"";
      ty.innerHTML=html(pre)+(t>=B0-.15?"<br>":"")+`<span class="w ${cls}${flag?" on":""}" style="${st}">${M.esc(l2)}</span><span class="cur" style="opacity:${busy||Math.floor(t*2.5)%2===0?1:0}"></span>`;
      const u=t-FLAG, sx=u>=0?Math.sin(u*62)*18*Math.pow(1-clamp(u/.36),2):0; $("#sh").style.transform=`translateX(${sx}px)`;
      $("#cnt").textContent=String([...pre.replace(/\n/g,"")].length+[...l2].length).padStart(2,"0");
      // 지우기 단추가 나와서 글자 수만큼 눌린다
      const ka=back(prog(t,FLAG+.22,.35)), kz=clamp(prog(t,D0+dD+.12,.22)), ph=(t-D0)/(dD/BC.length), press=t>=D0&&t<D0+dD&&ph%1<.55?1:0;
      $("#key").style.transform=`translateY(${press*12}px) scale(${ka*(1-kz)})`; $("#key").style.boxShadow=`0 ${14-press*12}px 0 #EDEFF2`; $("#key").style.opacity=t>=FLAG+.22&&kz<1?1:0;
      // 다 고쳐 쓰면 네모 조각이 튀고 아래 줄이 나온다
      const cx=90+GW/2, cy=TOP+FS*1.25*(NL+.5), pk=out5(prog(t,POP,.7));
      PX.forEach(p=>{p.d.style.left=Math.round((cx+Math.cos(p.a)*(GW/2+p.r*pk))/11)*11+"px"; p.d.style.top=Math.round((cy+Math.sin(p.a)*(FS*.4+p.r*pk*.8))/11)*11+"px"; p.d.style.opacity=t>=POP?1-clamp(prog(t,POP+.3,.45)):0;});
      const b=out5(prog(t,POP+.38,.45)); $("#sub").style.opacity=b*.85; $("#sub").style.transform=`translateY(${(1-b)*30}px)`;
      $("#grid").style.transform=`translateY(${(t*14)%80}px)`;
    };
    // 글꼴이 늦게 불려 와도 글자 폭을 다시 재서 맞춘다
    M.defer(); Promise.all(['700 40px "Galmuri11"'].map(f=>document.fonts.load(f,"가"))).catch(()=>0).then(()=>{const st=$("#stage"), tr=st.style.transform; st.style.transform="none"; st.classList.add("m");
      $$("[data-fit]").forEach(e=>e.style.fontSize=""); M.slots(); build(); st.classList.remove("m"); st.style.transform=tr; M.finish(); M.render(M.time||0);});
  }, "m19")
}
