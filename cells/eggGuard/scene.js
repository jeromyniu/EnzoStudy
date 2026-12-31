// The artwork is independent of the page clock. All coordinates are local CSS pixels.
const eggGuardScene = (() => {
  const path = 'cells/eggGuard/assets/';
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const list = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
  const sprite = name => `<image id="art-${name}" href="${path}${name}.webp" width="1" height="1" preserveAspectRatio="none"/>`;

  function mount(background, svg) {
    const page = svg.closest('.egg-page');
    const stage = svg.parentElement;
    background.setAttribute('preserveAspectRatio','none');
    background.innerHTML = `<image href="${path}sunrise.webp" width="1000" height="410" preserveAspectRatio="none"/>`;
    svg.innerHTML = `
      <defs>
        <!-- Joint masks use the 1254px source coordinates. Overlap at hips and tail root. -->
        <image id="egRescueSheet" href="${path}rescue.webp" width="1254" height="1254"/>
        <image id="egPlumage" href="${path}runner.webp" width="1254" height="1254"/>
        <clipPath id="egTorso"><path d="M0 0H740V561L804 664 747 731 699 847 640 890 561 869 524 916 0 916Z"/></clipPath>
        <clipPath id="egShin"><path d="M286 913H451L471 855 552 873 545 984 550 1004H286Z"/></clipPath>
        <clipPath id="egFootMask"><rect x="286" y="1000" width="280" height="120"/></clipPath>
        <clipPath id="egTail"><path d="M710 0H1254V720H803L736 660Z"/></clipPath>
        <linearGradient id="egCrystal" x2="0" y2="1"><stop stop-color="var(--egg-art-light)"/><stop offset=".4" stop-color="var(--egg-art-beam-mid)"/><stop offset="1" stop-color="var(--egg-art-ice-glow-lo)"/></linearGradient>
        <radialGradient id="egFoot"><stop stop-color="var(--egg-ui-wood-dark)" stop-opacity=".72"/><stop offset="1" stop-color="var(--egg-ui-wood-dark)" stop-opacity="0"/></radialGradient>
        <radialGradient id="egFlash"><stop stop-color="var(--egg-art-light)"/><stop offset=".22" stop-color="var(--egg-art-beam-hi)" stop-opacity=".96"/><stop offset="1" stop-color="var(--egg-art-ice-glow-lo)" stop-opacity="0"/></radialGradient>
        <clipPath id="egGround"><rect id="egCut" width="1" height="1"/></clipPath>
        <linearGradient id="egGreen" x2="0" y2="1">
          <stop stop-color="var(--egg-art-leaf-lit)"/><stop offset=".45" stop-color="var(--egg-art-leaf)"/>
          <stop offset="1" stop-color="var(--egg-art-leaf-line)"/>
        </linearGradient>
        <g id="egFrond">
          <path d="M0 0Q-33 -26 0 -66Q28 -30 0 0" fill="url(#egGreen)" stroke="var(--egg-art-leaf-deep)"/>
          <path d="M0 -5Q-7 -31 0 -56Q-3 -30 0 -5" fill="var(--egg-art-leaf-right-shine)"/>
        </g>
        <path id="egDizzy" d="M0 -12L4 -4 12 -3 6 3 8 11 0 7 -8 11 -6 3 -12 -3 -4 -4Z" fill="var(--egg-ui-gold)" stroke="var(--egg-art-light)" stroke-width="1.5"/>
        <path id="egTrack" fill="var(--egg-art-footprint)" d="M10 4Q12 0 6 -2L-6 -8Q-12 -10 -5 -3L-15 -3Q-20 -2 -6 1L-13 4Q-15 7 -3 5Q5 9 10 4"/>
        <g id="egFrost" stroke="var(--egg-art-light)" stroke-width="1.6" fill="none" stroke-linecap="round">
          ${list(6,i=>`<path transform="rotate(${60*i})" d="M0 0V-10 M-3 -7L0 -4 3 -7"/>`)}</g>
      </defs>
      <g id="trail">${list(7,()=>'<use href="#egTrack"/>')}</g>
      ${['tri','nest','ovi'].map(id=>`<ellipse id="shade-${id}" fill="url(#egFoot)"/>`).join('')}
      ${sprite('guardian')}
      <g clip-path="url(#egGround)"><g id="egActor">
      ${sprite('runner')}
      <g id="egWalk">
        <g id="egFar">
          <g><use href="#egPlumage" clip-path="url(#egShin)"/></g>
          <use href="#egPlumage" clip-path="url(#egFootMask)"/>
        </g>
        <g id="egNear" style="filter:brightness(.8)">
          <g><use href="#egPlumage" clip-path="url(#egShin)"/></g>
          <use href="#egPlumage" clip-path="url(#egFootMask)"/>
        </g>
        <g id="egBody">
          <g id="egFan"><use href="#egPlumage" clip-path="url(#egTail)"/></g>
          <use href="#egPlumage" clip-path="url(#egTorso)"/>
        </g>
        <g id="egDust" fill="var(--egg-ui-cream-deep)">
          <circle r="13"/><circle cx="31" cy="-11" r="8"/><circle cx="52" cy="2" r="5"/>
        </g>
      </g>
      ${sprite('hit')}</g></g>
      <g id="egChange">
        <g id="egStars"><use href="#egDizzy"/><use href="#egDizzy"/></g>
        <g id="egBush">${list(13,i=>`<use href="#egFrond" transform="translate(${(i%7-3)*12} 0) rotate(${(i%7-3)*19}) scale(${i<7?1.14:.76})"/>`)}</g>
        <g id="egScatter">${list(6,()=>'<use href="#egFrond"/>')}</g>
      </g>
      ${sprite('nest')}
      ${[['empty',0,764,622,390],['hold',0,0,619,617],['turn',621,0,633,617],['egg',730,715,414,494]]
        .map(([name,x,y,w,h])=>`<g id="eg-${name}"><svg width="1" height="1" overflow="hidden" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none"><use href="#egRescueSheet"/></svg></g>`).join('')}
      ${sprite('carry')}
      <circle id="egHorn" fill="url(#egFlash)"/>
      <g id="barrier" stroke="var(--egg-art-beam-core-lo)" fill="var(--egg-art-beam-mid)" fill-opacity=".42" stroke-width="3">
        <path d="M0 -50L44 -33Q46 24 0 53Q-46 24 -44 -33Z"/><use href="#egFrost" transform="scale(2.5)"/>
      </g>
      <g id="power">
        <circle id="source" fill="url(#egFlash)"/>
        <g id="rays" fill="none" stroke-linecap="round">
          ${['lo','mid','core-lo','hi','core-lo','hi','core-lo'].map(c=>`<path stroke="var(--egg-art-beam-${c})"/>`).join('')}
        </g>
        <g id="snow">${list(9,()=>'<use href="#egFrost"/>')}</g>
        <g id="impact"><circle r="66" fill="url(#egFlash)"/>
          ${list(18,i=>`<path transform="rotate(${i*20})" d="M-3 0L0 -${20+(i*23)%40}L4 0" fill="var(--egg-art-light)" opacity=".85"/>`)}
          <circle r="9" fill="var(--egg-art-light)"/>
        </g>
        <g id="shards">${list(10,i=>`<path transform="translate(${i*9-42} 0) rotate(${i*7-35})" d="M-7 0L0 -${16+i*17%28}L7 0Z" fill="url(#egCrystal)" stroke="var(--egg-art-beam-core-lo)" stroke-width="2"/>`)}</g>
      </g>`;
    const find = id => svg.querySelector('#'+id);
    const [tri, run, hit, nest] = ['guardian','runner','hit','nest'].map(n=>find('art-'+n));
    const [power, rays, snow, source, impact, shards, barrier] =
      ['power','rays','snow','source','impact','shards','barrier'].map(find);
    const attr = (el, key, value) => {
      if (el.getAttribute(key) !== String(value)) el.setAttribute(key, value);
    };
    const move = (el,x,y,w,h=w) => attr(el,'transform',`translate(${x} ${y}) scale(${w} ${h})`);
    const visible = (el,on) => attr(el,'display',on?'inline':'none');
    let W,H,portrait,foot,T,N,O,X,Y,start,end,view,state,now,head,lastP=0,hitP=0,hitStamp;
    function resize() {
      W=stage.clientWidth; H=stage.clientHeight;
      if (!W || !H) return;
      portrait=page.clientHeight>page.clientWidth || W<600;
      attr(svg,'viewBox',`0 0 ${W} ${H}`);
      // Portrait crops the sides of the painting, preserving the height of the path.
      const bw=Math.max(W,H*2.05);
      background.style.width=bw+'px';
      background.style.left=(W-bw)/2+'px';
      foot=H*.79;
      attr(find('egCut'),'width',W);
      attr(find('egCut'),'height',foot+H*.012);
      T=Math.min(W*(portrait ? .34:.274),H*.72);
      O=Math.min(W*(portrait ? .244:.184),H*.44);
      N=Math.min(W*(portrait ? .19:.144),H*.34);
      X=W*(portrait ? .27:.242); Y=foot+N*.143;
      start=W*(portrait ? .865:.901); end=W*(portrait ? .445:.35);
      Array.from(find('trail').children).forEach((item,i)=>{
        move(item,start+(end-start)*(i+.5)/7,foot+(i%2?2:-2),W/1020);
      });
      paint();
    }
    function shade(name,x,y,width) {
      const el=find('shade-'+name);
      attr(el,'cx',x);attr(el,'cy',y);attr(el,'rx',width*.52);attr(el,'ry',width*.064);
    }
    function shoot(x,y,u,v,t,style,star,enemy) {
      const ice=style===2, spread=style===1;
      const scale=Math.min(W/1050,H/380)*(star?1.28:1);
      const k=scale*(style>=3?1.45:1);
      const reach=clamp((t-80)/100,0,1);
      const alpha=clamp((600-t)/185,0,1);
      attr(power,'opacity',alpha);
      attr(source,'cx',x);attr(source,'cy',y);attr(source,'r',scale*(26+Math.min(t/4,24)));
      visible(rays,reach>0);
      visible(impact,t>=180);visible(shards,ice && t>=180);visible(snow,ice && t>=160);
      if (!reach) return;
      const gap=Math.hypot(u-x,v-y);
      const amp=Math.min(gap*.09,16*k);
      const widths=[30,15,5,3.4,2.2,1.6,1.2];
      Array.from(rays.children).forEach((line,i)=>{
        const a=spread?clamp((t-95-i%3*85)/135,0,1):reach;
        const b=spread?clamp((t-150-i%3*85)/135,0,1):0;
        let d='';
        for(let j=0;j<=32;j++){
          const f=b+(a-b)*j/32;
          const off=amp*Math.sin(Math.PI*f)*(spread?(i%3-1):Math.sin(f*13+i*2-t*.012)*(i<3 ? .2:1));
          d+=(j?'L':'M')+(x+(u-x)*f)+' '+(y+(v-y)*f+off);
        }
        attr(line,'d',d);attr(line,'stroke-width',spread?(i<3?8:3)*k:widths[i]*k);
        attr(line,'opacity',i===0 ? .54 : .97);
      });
      if(ice) Array.from(snow.children).forEach((flake,i)=>{
        const f=(i+.5)/9;
        move(flake,x+(u-x)*f,y+(v-y)*f+(i%2?1:-1)*amp*(1.05+.5*Math.sin(t*.014+i)),scale*(.5+.22*(i%3)));
      });
      move(impact,u,v,k*(.68+.14*Math.sin(t*.045)));
      move(shards,enemy-O*.15,foot,O/220);
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const [walk,far,near,body,fan,dust] = ['egWalk','egFar','egNear','egBody','egFan','egDust'].map(find);
    // Six short steps per trail segment. Distance drives the entire pose, so
    // pauses and half speed need no independent timer or animation callbacks.
    function tiptoe(x,p) {
      move(walk,x,foot-1100*O/1254,O/1254);
      const steps=p*6, u=steps%1, angle=u*2*Math.PI;
      const stride=Math.min(130,(start-end)*1254/(42*O));
      const rise=10*(1-Math.cos(angle));
      attr(body,'transform',`translate(0 ${-rise}) rotate(${-.8*Math.cos(angle)} 526 778)`);
      attr(fan,'transform',`rotate(${2.6*Math.sin(angle-.5)} 760 613)`);
      // On the ground the foot travels back exactly as the body advances.
      // On the return stroke lift the toes first, then reach and settle.
      function leg(el,offset,hip,ankle,ground,size,hipY) {
        const phase=(steps+offset)%2;
        const swing=Math.max(0,phase-1);
        const lift=38*Math.sin(Math.PI*swing)**2;
        const reach=phase<=1 ? phase-.5 : .5-swing*swing*(3-2*swing);

        const dx=ankle+reach*stride-hip;
        const tilt=-6*Math.sin(2*Math.PI*swing);
        // Keep toes rigid. Only the shin flexes from the ankle (y=1000)
        // to the feather line (y=860), regardless of lift or hip height.
        const scale=((ground-lift-hipY+rise)/size-100)/140;
        attr(el,'transform',`translate(${hip+dx} ${ground-lift}) rotate(${tilt}) scale(${size}) translate(-495 -1100)`);
        attr(el.firstElementChild,'transform',`translate(0 1000) matrix(1 0 ${dx/(140*size)} ${scale} 0 0) translate(0 -1000)`);
      }
      // The planted-foot centres must stay farther apart than one stride.
      // Keep the far shin behind the near one even at maximum extension.
      // The darker screen-right foot is closer to the viewer. Keep its contact
      // point lower and its silhouette wider throughout the stride.
      const nearX=681, farX=477, nearGround=1112, farGround=1070;
      leg(far,0,493,farX,farGround,1,846);
      leg(near,1,642,nearX,nearGround,1.03,811);
      const fade=Math.min(1,u/.32);
      attr(dust,'opacity',steps>=1 && p<7 ? .72*(1-fade):0);
      const close=steps%2>=1;
      move(dust,(close?nearX:farX)+stride*(u-.5)+48+fade*36,(close?nearGround:farGround)-6-fade*36,.65+fade*.8);
    }
    const [actor,change,stars,bush,scatter,shadow] =
      ['egActor','egChange','egStars','egBush','egScatter','shade-ovi'].map(find);
    const ease = (t,a,b) => {
      const f=clamp((t-a)/(b-a),0,1);
      return f*f*(3-2*f);
    };
    // Only presentation lingers on the old wave. The incoming dinosaur
    // already walks on the battle clock, including any reading protection.
    const retreatEnd=1250, peekStart=1850, peekEnd=2280, stepOut=2580, swapEnd=3150;
    function swap(t,x,tx,ty) {
      const exit=t<retreatEnd, hop=ease(t,590,1150), sink=ease(t,810,1160);
      const peek=ease(t,peekStart,peekEnd), enter=ease(t,stepOut,swapEnd);
      const lift=Math.sin(Math.PI*hop);
      const dx=exit ? .48*hop : .11*(1-enter);
      const sit=ease(t,205,450)*(1-ease(t,590,745));
      const dy=exit ? 1.06*sink-.19*lift : .98-.81*peek-.17*ease(t,stepOut,stepOut+240);
      const turn=exit ? 12*sit-9*hop : -6*(1-enter);
      attr(actor,'transform',`translate(${x+dx*O} ${foot+dy*O}) rotate(${turn}) scale(1 ${1-.13*sit}) translate(${-x} ${-foot})`);
      attr(shadow,'opacity',exit?1-hop:enter);
      const nod=Math.sin(Math.PI*ease(t,560,1400));
      attr(tri,'transform',`translate(${tx} ${ty}) rotate(${-6*nod} ${T*.36} ${T*.57}) scale(${T} ${T*2/3})`);
      visible(stars,t>270 && t<735);
      const spin=(t-270)/108;
      Array.from(stars.children).forEach((star,i)=>{
        const a=spin+i*Math.PI;
        move(star,x+O*(dx+.18*Math.cos(a)),foot-O*(.92-.12*sit+.05*Math.sin(a)),O/170);
      });
      const rustle=Math.sin((t-retreatEnd)*.014)*(1-peek);
      const growth=exit ? ease(t,560,900)*(1-ease(t,1060,retreatEnd)) :
        ease(t,retreatEnd,1570)*(1-enter);
      move(bush,exit?x+.42*O:start+.14*O,foot+O*.023,O/202*growth, O/232*growth);
      if(!exit) attr(bush,'transform',bush.getAttribute('transform')+` rotate(${rustle*9})`);
      const f=clamp((t-930)/770,0,1);
      visible(scatter,f>0 && f<1);
      attr(scatter,'opacity',1-f*f);
      Array.from(scatter.children).forEach((leaf,i)=>{
        const px=hitP/7*(end-start)+start+O*(.4+(i-2.5)*f*.23);
        const py=foot-O*(.17+(.24+i%3*.12)*4*f*(1-f));
        attr(leaf,'transform',`translate(${px} ${py}) rotate(${i*65+f*320}) scale(${O/790})`);
      });
    }
    const [empty,hold,turn,egg,carry,horn] =
      ['eg-empty','eg-hold','eg-turn','eg-egg','art-carry','egHorn'].map(find);
    let heldEgg;
    // The empty nest stays put until the flying egg lands. The last three
    // seconds follow remaining danger time (including challenge half speed).
    function paintEgg(t) {
      const danger=view?.phase==='playing' && view.dangerMs!=null;
      const lost=view?.phase==='lost';
      const rescue=state?.rescueMs!=null && t<610 && !reduced.matches;
      const holding=danger || (rescue && t<180);
      const remaining=danger ? view.dangerMs : state?.rescueMs;
      const turned=remaining<=3000;
      const size=O*.91;
      const cx=end+O*.036;
      const lean=reduced.matches ? 0 : Math.sin((remaining||0)*.004)*2.4;
      const pivot=reduced.matches ? 1 : .45+.55*ease(Math.abs(remaining-3000),0,160);
      heldEgg={x:cx+(turned?.16:-.19)*size,y:foot-size*(turned?.28:.41)};
      visible(nest,!lost && !holding && !rescue);
      visible(empty,lost || holding || rescue);
      move(empty,X-N*.435,Y-N*.35,N*.87,N*.544);
      visible(hold,holding && !turned);
      visible(turn,holding && turned);
      visible(carry,lost && state.escape<1);
      visible(egg,rescue && !holding);
      visible(horn,danger);
      if(holding) {
        attr(turned?turn:hold,'transform',`translate(${cx} ${foot}) rotate(${lean}) scale(${size*pivot} ${size}) translate(-.5 -.98)`);
        shade('ovi',cx,foot,size*.85);
        if(danger) {
          attr(horn,'cx',Math.max(W*.005,X-T*.89)+T*.956);
          attr(horn,'cy',foot-T*.433);
          attr(horn,'r',T*(reduced.matches?.1:.1+.025*Math.sin(now*.009)));
        }
      } else if(rescue) {
        const f=(t-180)/430, k=ease(f,0,1);
        const w=size*.215+(N*.32-size*.215)*k;
        const x=heldEgg.x+(X-heldEgg.x)*k;
        const y=heldEgg.y+(Y-N*.32-heldEgg.y)*k-4*f*(1-f)*O*.54;
        move(egg,x-w/2,y-w*.6,w,w*1.2);
      }
      if(lost) {
        const u=state.escape;
        const x=cx+(W+O*.6-cx)*u;
        const hop=Math.abs(Math.sin(5*Math.PI*u))*.075*O;
        move(carry,x+O*.5,foot-O*.9-hop,-O,O);
        shade('ovi',x,foot,O*.8);
      }
      return holding || lost;
    }
    function paint() {
      if (!W || !H) return;
      const ready=!view, t=state?.hitAt==null?Infinity:now-state.hitAt;
      const swapping=!!state?.swap && !reduced.matches && t<swapEnd;
      const outgoing=state?.swap && (reduced.matches ? t<400 : t<retreatEnd);
      const firing=t>=0 && t<600 && !(state?.swap && reduced.matches);
      // 头盾只改变画面。用对局时钟从巢边退到实时位置，落地后直接接回步态。
      const shieldAge=state?.shieldAt==null?Infinity:now-state.shieldAt;
      const pushed=!reduced.matches && shieldAge>=0 && shieldAge<620;
      const u=pushed ? shieldAge/620 : 1;
      const struck=pushed || ((firing || outgoing) && t>=180);
      // Freeze the previous wave or pre-knockback target while the shot lands.
      const target=(firing||outgoing)?hitP:(view?.p||0);
      const p=target+(7-target)*(1-u)**2;
      const enemy=start+(end-start)*p/7;
      const walking=!ready && !struck && !reduced.matches;
      const tx=Math.max(W*.005,X-T*.89)+(firing ? .014*T:0);
      const ty=foot-T*.596;
      const lift=pushed ? .11*4*u*(1-u) : struck ? .073 : 0;
      const ex=enemy-O*.5, ey=foot-O*(.88+lift);
      move(tri,tx,ty,T,T*2/3);
      move(run,ex,ey,O);move(hit,ex,ey,O);
      visible(walk,walking);
      if(walking) tiptoe(ex,p);
      visible(run,!walking && !struck);visible(hit,struck);
      move(nest,X-N/2,Y-N*.56,N,N*2/3);

      shade('tri',tx+T*.47,foot,T*.84);
      shade('ovi',enemy-O*.087,foot,O*.76);
      shade('nest',X,Y,N*.93);
      const occupied=paintEgg(t);
      head=occupied ? {x:end+O*.036,y:foot-O*.89}
        : {x:enemy-O*.12,y:ey+O*(struck ? .025:.135)};
      visible(actor,!occupied && !state?.wonDuringSwap);
      visible(shadow,!state?.wonDuringSwap && state?.escape!==1);
      visible(change,swapping);
      if(swapping) swap(t,enemy,tx,ty);
      else {
        actor.removeAttribute('transform');
        attr(shadow,'opacity',1);
      }
      visible(barrier,shieldAge>=0 && shieldAge<520);
      move(barrier,X+N*.4,foot-T*.22,T/220);
      visible(power,firing);
      if(firing) shoot(tx+T*.956,ty+T*.163,ex+O*.27,ey+O*.527,t,view.combo || 1,state.hitStar,enemy);
    }
    function update(next,time,fx) {
      if(fx.hitAt!==hitStamp){hitP=lastP;hitStamp=fx.hitAt;}
      view=next;state=fx;now=time;lastP=next.p;paint();
      if(!fx.swap) return null;
      const t=time-fx.hitAt;
      if(reduced.matches) return t<400 ? {hp:0,opacity:1} : null;
      if(t>=swapEnd) return null;
      return {peeking:t>=peekStart,hp:t<180?fx.previousHp:0,opacity:1-ease(t,400,690)};
    }
    function reset(){view=state=hitStamp=null;lastP=hitP=0;resize();}
    new ResizeObserver(resize).observe(stage);
    reset();
    return {update,reset,resize,anchors:()=>({W,H,portrait,compact:W<700,egg:heldEgg,enemySize:O,
      nest:{x:X,y:Y},enemyHead:head||{x:0,y:0}})};
  }
  return {mount};
})();
