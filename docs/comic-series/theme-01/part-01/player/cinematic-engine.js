
if(location.hash==='#diagnostic')document.addEventListener('DOMContentLoaded',()=>document.body.classList.add('diagnostic'))
;

window.V05_EDITION='full';
window.V06_ENDING={"first":{"start":503120,"in":503350,"out":504380,"end":504670},"second":{"start":504670,"in":504930,"out":506060,"end":506390},"identity":{"start":506390,"in":506890,"out":508040,"end":508980},"black":{"start":508400,"end":508980}};
window.V05_CROPS={};window.V05_REFRAMES={"SH003":{"defect":{"x1":0.471,"x2":0.544,"y1":0.55,"y2":0.656},"selected":"F02","candidates":{"base":null,"F01":{"scale":[1.94,1.94],"center":[0.468,0.468],"top":[0.006,0.006],"treatment":"Reaction-focused fixed crop"},"F02":{"scale":[1.96,1.96],"center":[0.46,0.487],"top":[0.008,0.008],"treatment":"Controlled pan toward the face"},"F03":{"scale":[1.95,2.025],"center":[0.486,0.486],"top":[0.008,0.014],"treatment":"Motivated micro push"}}},"SH010":{"defect":{"x1":0.493,"x2":0.561,"y1":0.558,"y2":0.742},"selected":"H01","candidates":{"base":null,"H01":{"scale":[1.93,1.93],"center":[0.525,0.525],"top":[0.024,0.024],"treatment":"Stable facial reaction crop"},"H02":{"scale":[1.95,1.95],"center":[0.493,0.523],"top":[0.025,0.025],"treatment":"Restrained pan while holding the upper-body composition"},"H03":{"scale":[1.95,2.035],"center":[0.523,0.523],"top":[0.025,0.033],"treatment":"Motivated moving portrait crop"}}}};window.V05_MARKERS=[["Opening",0],["Box penetration · SH003",25200],["Twisted hand · SH010",87120],["Storm dialogue",270960],["Borsche dialogue",280850],["Rajini and Parattai",125800],["Blackout",181850],["Headlamp",184950],["Music recovery window",192000],["Phone vibration",234920],["Notification content",291200],["SH056 thought",495700],["Provisional ink",502800],["Identity opens",504350],["Identity closes",506550],["Part 02 Coming Soon",507850]];
window.V05_CRITICAL={"lamp":184950,"ring":234920,"notification":290375,"ink":502100,"hold":503480,"brand":504100,"brandHold":505390,"close":506320,"part":507360,"end":509100};window.V05_DIALOGUE=window.BTV_WEB.dialogue;
window.V05_BUSES={stop(){},active(){return false;}};

;


window.NARRATIVE=window.BTV_WEB.narrative;

;


(() => {
  // One duration per approved slot, indexed in narrative order. Milliseconds.
  const durations=[
    8250,8500,8100,8000,8300,9000,9000,9000,8300,9000,
    9000,8850,9000,9000,9000,9000,9000,8500,8500,9000,
    9000,8500,8500,8800,9000,9000,9000,9000,8900,9000,
    9000,8300,9000,8750,9000,9000,9000,9000,9000,8900,
    8500,8750,9000,9000,9000,9000,9000,9000,9000,9000,
    9000,8900,9000,9000,9000,9000,
  ];
  // These exact substrings mark meaningful changes of beat within a source line.
  const beatStarts={
    'SH003-01':['எடுத்து பாக்கலாம்'],
    'SH006-01':['ஓ NO,'],
    'SH007-01':['Software update'],
    'SH010-01':['Decoration பண்ண'],
    'SH014-02':['1977,'],
    'SH020-01':['போச்சு.'],
    'SH038-01':['அதுக்கு chance'],
    'SH043-02':["Don't worry"],
    'SH054-01':['வர மாட்டாங்களா'],
  };
  function beats(entry) {
    const text=entry.literal;
    const boundaries=(beatStarts[entry.id]||[]).map(word=>{
      const at=text.indexOf(word);
      if(at<1)throw new Error('Missing performance split in '+entry.id);
      return at;
    });
    return [0,...boundaries].map((start,i)=>text.slice(start,boundaries[i]??text.length));
  }
  const api={durations,beats};
  if(typeof module==='object')module.exports=api;else window.NarrativeEdit=api;
})();


;


(() => {
  const {durations,beats}=typeof module==='object'?require('./edit-plan.js'):window.NarrativeEdit;
  const words=text=>text.match(/[^\s]+\s*|\s+/gu)||[];
  const graphemes=new Intl.Segmenter('ta',{granularity:'grapheme'});

  const visualTransitions={
    TR01:['Motion-matched cut',105],TR02:['Directional image movement',160],TR03:['Depth-sensitive overlap',190],
    TR04:['Camera push-through',180],TR05:['Perspective-sensitive overlap',175],TR06:['Foreground edge reveal',175],
    TR07:['Restrained dissolve',250],TR08:['Dynamic panel reveal',285],TR09:['Selective page turn',340],
    TR10:['Reaction cut',0],TR11:['Lighting continuity',210],TR12:['Manga handover',0]
  };
  function revealWords(item, direction, rate) {
    const text=item.tokens.join('');
    const punchText=direction?.punch||'';
    const punchStart=punchText?text.indexOf(punchText):-1;
    const punchEnd=punchStart+punchText.length;
    const rhythm=/hesitation|uncertainty|grief|processing/.test(direction?.emotion)?1.23
      :/surprise|shock|impatience|notification/.test(direction?.emotion)?.86:1;
    const pace=(item.speaker==='Borsche'?38:34)*rhythm/rate;
    const pauses=[];
    let point=0,offset=245, punchAt=null;
    const animated=item.tokens.map((text,n)=>{
      const steps=[];
      let inPunch=false;
      const clusters=[...graphemes.segment(text)];
      clusters.forEach(({segment,index},letter)=>{
        const position=point+index;
        if(punchStart>=0&&position>=punchStart&&position<punchEnd){
          if(punchAt===null){
            pauses.push({kind:'punchline',start:Math.round(offset),end:Math.round(offset+325)});
            offset+=325;punchAt=Math.round(offset);
          }
          inPunch=true;
        }else if(punchAt!==null&&position>=punchEnd)offset=Math.max(offset,punchAt+95);
        const on=inPunch&&position<punchEnd?punchAt:Math.round(offset);
        steps.push({end:index+segment.length,on});
        if(!(inPunch&&position<punchEnd)){
          offset+=/^\s+$/u.test(segment)?13:pace*(1+((n+letter)%4)*.045);
        }
      });
      point+=text.length;
      const stop=text.trimEnd().match(/[.!?…,:;]+$/u)?.[0];
      if(stop&&n<item.tokens.length-1){
        const dwell=/[.!?…]/u.test(stop)?(stop.length>1?235:155):80;
        pauses.push({kind:'punctuation',start:Math.round(offset),end:Math.round(offset+dwell)});
        offset+=dwell;
      }
      return {text,on:steps[0]?.on??0,steps,punch:inPunch};
    });
    return {animated,pauses,punchAt,reveal:Math.round(offset)+100};
  }
  function build(input,mode='readable',settings={}) {
    let cursor=7000;
    const shots=input.map((s,i)=>{
      const edit=settings.shots?.[s.id]||{};
      const expression=edit.expression==='none'?null:edit.expression?
        {...(s.expression||{x:(s.placement[0]+s.placement[2]*.7)/100,y:Math.min(.84,s.placement[1]/100+.31),
          w:.12,rotation:0,duration:1.75,entry:s.entries[0].id}),asset:edit.expression}:s.expression;
      const referenceTail=i===input.length-1?0:visualTransitions[edit.transition||s.cinematic.transition][1];
      const transition=edit.transition||s.cinematic.transition;
      const nominal=durations[i], observe=Math.round(edit.onset??(i===0?1100:s.id==='SH021'?880:780));
      const last=i===input.length-1;
      const parts=s.entries.flatMap(entry=>entry.mode==='action'?[]:beats(entry).map((beat,index)=>({
        tokens:words(beat),
        entryId:entry.id,line:entry.line,speaker:entry.speaker,mode:entry.mode,index,
        count:words(beat).filter(t=>t.trim()).length,
        graphemes:[...graphemes.segment(beat)].length
      })));
      if(s.notice)parts.push({entryId:s.notice.source,line:null,speaker:'BTV Admin',mode:'notice',index:0,tokens:words(s.notice.text),
        count:words(s.notice.text).length,graphemes:[...graphemes.segment(s.notice.text)].length});
      if(s.verse)parts.push({entryId:s.verse.source,line:s.verse.line,speaker:'',mode:'reference',index:0,tokens:[s.verse.text],count:2,graphemes:s.verse.text.length});
      let local=observe;
      const unscaled=parts.map((item,j)=>{
        const previous=parts[j-1], change=j>0&&item.speaker!==previous.speaker;
        if(j)local+=change?170:125;
        if(s.id==='SH021'&&j===1)local=Math.max(local,4850);
        const start=local;
        const rate=Math.max(.55,Math.min(2.1,edit.revealRate||1));
        const punctuation=item.tokens.reduce((count,t)=>count+Number(/[.!?…,:;]\s*$/u.test(t)),0);
        const motion=revealWords(item,s.direction,rate);
        const hold=Math.round(edit.hold??Math.max(item.mode==='notice'?2600:1080,item.count*265+220+(last?480:0)));
        const exit=j===parts.length-1?535:375;
        const glitch=!['SH020','SH021'].includes(s.id)&&item.speaker==='Borsche'&&s.direction?.glitch&&j===parts.findIndex(p=>p.speaker==='Borsche')
          ?{start:Math.round(start+Math.min(510,motion.reveal*.46)),duration:s.direction.glitch}:null;
        const {reveal}=motion;
        local+=reveal+hold+exit;
        return {...item,...motion,start,punctuation,hold,exit,change,glitch,end:local};
      });
      const grace=last?850:390;
      const required=local+grace+referenceTail;
      const duration=edit.duration??nominal;
      const ratio=required>duration?Math.min(1,(duration-referenceTail-Math.min(160,grace))/Math.max(1,local)):1;
      const scale=t=>Math.round(t*ratio);
      const extraHold=Math.round(Math.min(1750,Math.max(0,(duration-required)*.74)));
      const blocks=unscaled.map(({start,animated,end,pauses,punchAt,glitch,...item},j)=>({
        ...item,id:s.id+'-D'+String(j+1).padStart(2,'0'),anchor:s.direction.anchors[item.speaker]??null,
        preferred:s.eventPlacements?.[j]??(item.mode==='notice'?[74,7,20]:s.placement),
        expression:expression?.entry===item.entryId&&!unscaled.slice(0,j).some(p=>p.entryId===item.entryId)?expression.asset:null,
        start:cursor+scale(start),end:cursor+scale(end)+(j===parts.length-1?extraHold:0),
        reveal:scale(item.reveal),hold:scale(item.hold)+(j===parts.length-1?extraHold:0),exit:scale(item.exit),
        pauses:pauses.map(p=>({...p,start:cursor+scale(start+p.start),end:cursor+scale(start+p.end)})),
        punchAt:punchAt===null?null:cursor+scale(start+punchAt),
        glitch:glitch?{start:cursor+scale(glitch.start),end:cursor+scale(glitch.start+glitch.duration)}:null,
        words:animated.map(w=>({...w,on:cursor+scale(start+w.on),
          steps:w.steps.map(g=>({...g,on:cursor+scale(start+g.on)}))}))}));
      const start=cursor,end=cursor+duration;
      cursor=end;
      const requested=Math.round(edit.transitionMs??visualTransitions[transition][1]);
      const tail=i===input.length-1?0:Math.max(0,Math.min(requested,end-(blocks.at(-1)?.end??start)));
      const transitionAt=end-tail;
      const matched=expression&&blocks.find(block=>block.entryId===expression.entry);
      const comicAt=expression?Math.max(start,Math.min((matched?.start??start)+120,transitionAt-1250)):null;
      const expressionCue=expression?{entry:expression.entry,start:comicAt,
        end:Math.min(matched?.end??transitionAt,transitionAt,comicAt+Math.round(expression.duration*1000))}:null;
      const effects=s.id==='SH020'?[{type:'electrical',start:start+3150,dips:[3350,4020,4740].map(at=>start+at),failure:blocks.at(-1).start-140,end}]:
        s.id==='SH021'?[{type:'headlamp',start:start+3650,settled:start+4340,end,sourceShot:'SH022',thanks:blocks[1].start}]:
        s.id==='SH027'?[{type:'phone',start:start+820,end:start+1720,soundEnd:start+1460}]:[];
      return {...s,start,end,duration,nominal,required,ratio,observe,blocks,
        expression,expressionCue,effects,edit,trans:{type:transition,start:transitionAt,end,duration:tail,requested,referenceTail,easing:'smoothstep / cut'}};
    });
    const a=Math.round(settings.closingArt??4000), b=Math.round(settings.closingIdentity??3000);
    return {mode,opening:{start:0,end:7000},shots,closing:{start:cursor,identity:cursor+a,end:cursor+a+b,artMs:a,identityMs:b},
      duration:cursor+a+b,storyDuration:cursor-7000};
  }
  const api={build,durations,transitions:visualTransitions};
  if(typeof module==='object')module.exports=api;else window.NarrativeTimeline=api;
})();


;


(() => {
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const lerp=(a,b,v)=>a+(b-a)*v;
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const ramp=(p,a,b)=>smooth((p-a)/(b-a));
  const easeOut=x=>1-Math.pow(1-clamp(x),3);
  const full='inset(0)';
  const profiles={
    'STM-E01':{name:'Shock',angle:46,draw:[0,.16],hold:[.08,.60],fade:.995,scale:[.79,1.04,1],drift:[.021,-.012],fast:true},
    'STM-E02':{name:'Curiosity',angle:44,draw:[.08,.48],hold:[.04,.72],fade:1,scale:[.87,1.01,1],drift:[.011,-.012]},
    'STM-E03':{name:'Confusion',angle:45,draw:[.03,.28],hold:[.035,.67],fade:1,scale:[.92,1,1],drift:[.006,-.004],
      parts:[['polygon(0 0,100% 0,100% 34%,57% 56%,57% 84%,0 84%)',0,.28],
        ['polygon(100% 34%,100% 84%,57% 84%,57% 56%)',.23,.50],['inset(84% 0 0 0)',.42,.55]]},
    'STM-E04':{name:'Anger',angle:51,draw:[0,.14],hold:[.05,.49],fade:.90,scale:[.84,1.045,1],drift:[.023,-.008],fast:true},
    'STM-E05':{name:'Hesitation',angle:92,draw:[.06,.32],hold:[.07,.66],fade:1,scale:[.95,1,1],drift:[.005,-.003],
      parts:[['inset(0 0 50% 0)',.04,.25],['inset(50% 0 0 0)',.37,.53]]},
    'STM-E06':{name:'Realization',angle:48,draw:[.03,.33],hold:[.08,.63],fade:1,scale:[.73,1.025,1],drift:[.016,-.017]},
    'STM-E07':{name:'Determination',angle:55,draw:[.04,.29],hold:[.08,.77],fade:1,scale:[.88,1,1],drift:[.020,-.008],fast:true},
    'STM-E08':{name:'Sadness',angle:177,draw:[.04,.48],hold:[.14,.63],fade:1,scale:[.95,1,1],drift:[.001,.021]},
    'STM-E09':{name:'Wonder',angle:45,draw:[.03,.47],hold:[.10,.70],fade:1,scale:[.76,1.01,1],drift:[.013,-.018]}
  };
  function make(host,asset){
    host.replaceChildren();
    const pose=document.createElement('div');pose.className='expression-pose';
    const definition=profiles[asset.id];
    const parts=(definition.parts||[[full,...definition.draw]]).map(([clip,start,end])=>{
      const cut=document.createElement('div');cut.className='ink-part';cut.style.clipPath=clip;
      const ink=new Image();ink.alt='';ink.src=asset.src;cut.append(ink);pose.append(cut);
      return {ink,start,end};
    });
    host.append(pose);
    return (placement,p,motion=true)=>{
      const active=p>=0&&p<1;
      host.hidden=!active;
      if(!active)return;
      const [scale0,peak,scale1]=definition.scale;
      const rise=definition.fast?easeOut(p/.20):ramp(p,0,.32);
      const settle=ramp(p,.28,.59);
      const scale=motion?lerp(lerp(scale0,peak,rise),scale1,settle):1;
      const travel=motion?rise-1:0;
      pose.style.left=(placement.x+definition.drift[0]*travel)*100+'%';
      pose.style.top=(placement.y+definition.drift[1]*travel)*100+'%';
      pose.style.width=placement.w*100+'%';
      pose.style.aspectRatio=asset.width+'/'+asset.height;
      pose.style.transform='translate(-50%, -50%) rotate('+placement.rotation+'deg) scale('+scale+')';
      pose.style.opacity=ramp(p,0,definition.hold[0])*(1-ramp(p,definition.hold[1],definition.fade));
      for(const {ink,start,end} of parts){
        const raw=definition.fast?easeOut((p-start)/(end-start)):ramp(p,start,end);
        if(!motion){ink.style.maskImage='none';ink.style.opacity=p>=start?1:0;continue;}
        const a=-.14+1.27*raw,b=a+.115;
        const dissipation=definition.name==='Sadness'?0.045*ramp(p,.65,.93):0.025*ramp(p,.70,.98);
        ink.style.opacity=p>=start?1-dissipation:0;
        ink.style.maskImage=raw===1?'none':'linear-gradient('+definition.angle+'deg, #000 '+a*100+'%, transparent '+b*100+'%)';
      }
    };
  }
  window.BTVExpressionMotion={profiles,make};
})();


;


(() => {
  'use strict';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = x => 1 - Math.pow(1 - clamp(x), 3);
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const node = (tag, cls, content) => {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (content != null) element.textContent = content;
    return element;
  };

  // Floating Cinematic Dialogue V02. A whole cue retains Tamil shaping.
  function makeCue(cue) {
    const element = node('div', 'cue ' + (cue.k || ''));
    Object.assign(element.style, { left: cue.x + '%', top: cue.y + '%', width: cue.w + '%' });
    if (cue.who) element.append(node('span', 'speaker', cue.who));
    element.append(node('span', 'words', cue.text));
    if (cue.extra) element.append(node('div', 'subline', cue.extra));
    return element;
  }

  function renderCue(element, cue, time, show) {
    const a = clamp((time - cue.a) / .45);
    const opacity = show ? ease(a) * clamp((cue.b - time) / .30) : 0;
    element.style.opacity = opacity;
    element.setAttribute('aria-hidden', String(opacity === 0));
    element.style.transform = reduced() ? 'none' : cue.k === 'impact'
      ? 'rotate(-4deg) scale(' + (.82 + .18 * ease(a)) + ') translateY(' + ((1 - a) * 7) + 'px)'
      : 'translate(' + ((1 - ease(a)) * 14) + 'px,' + ((1 - ease(a)) * 7) + 'px)';
  }

  function renderPulse(element, pulse, time) {
    const age = time - (pulse?.at ?? 0);
    const phase = Math.max(0, age) % 1;
    element.style.opacity = pulse && age >= 0 && age < 2 && !reduced() ? (1 - phase) * .75 : 0;
    if (!pulse) return;
    element.style.left = pulse.x + '%';
    element.style.top = pulse.y + '%';
    element.style.transform = 'scale(' + (.8 + phase * 1.3) + ')';
  }

  // V02 wipe retains the preceding frame under the incoming image.
  // V03 veil times are expressed against the episode clock for deterministic seeking.
  function transition(kind, age, layer, sweep, veil, previousReady) {
    const wipe = kind === 'sweep' && age < .52 && previousReady && !reduced();
    const p = clamp(age / .52);
    const edge = (1 - ease(p)) * 100;
    layer.style.clipPath = wipe
      ? 'polygon(' + edge + '% 0,100% 0,100% 100%,' + Math.max(0, edge - 19) + '% 100%)'
      : 'none';
    sweep.style.opacity = wipe ? Math.sin(Math.PI * p) * .88 : 0;
    sweep.style.translate = wipe ? (1 - 2 * p) * 100 + '% 0' : 'none';
    const blackout = kind === 'blackout' || kind === 'interrupt';
    const duration = kind === 'interrupt' ? .1 : .22;
    veil.style.opacity = blackout && !reduced() ? 1 - smooth(age / duration) : 0;
    return wipe;
  }

  function makeEnding(host, spec) {
    host.innerHTML = '<div class="ending-frame"><img class="painting"></div><div class="ending-shade"></div>' +
      spec.overlaySvg + '<div class="impactGlow"></div><div class="end-brand" aria-label="Beyond the Vote Comic Series">' +
      '<div class="end-words"><span>B<span class="suffix">eyond</span></span>' +
      '<span><span class="initial-t">T</span><span class="suffix">he</span></span>' +
      '<span>V<span class="suffix">ote</span></span></div><div class="series">COMIC SERIES</div></div>' +
      '<p class="artwork-note"></p><div class="end-black"></div>';
    const find = selector => host.querySelector(selector);
    const painting = find('.painting');
    const frame = find('.ending-frame');
    const shade = find('.ending-shade');
    const comic = find('.comicFX');
    const impact = find('#impact');
    const flecks = find('#flecks');
    const glow = find('.impactGlow');
    const brand = find('.end-brand');
    const words = find('.end-words');
    const suffixes = [...host.querySelectorAll('.suffix')];
    const initial = find('.initial-t');
    const series = find('.series');
    const black = find('.end-black');
    const note = find('.artwork-note');
    painting.alt = spec.artworkAlt;
    note.textContent = spec.artworkLabel || '';
    note.hidden = !note.textContent;
    return {
      painting,
      render(time, duration, ready) {
        host.hidden = time < spec.at;
        if (host.hidden) return;
        const age = time - spec.at;
        const remaining = duration - spec.at;
        const logoAge = time - (duration - 3);
        const z = smooth(age / remaining);
        const logo = smooth(logoAge / 1.12);
        const fade = smooth((time - (duration - .38)) / .38);
        const quiet = reduced();
        const art = ready ? smooth(age / .28) : 0;
        const alpha = smooth(age / .22) * (1 - .68 * smooth((age - .32) / 1.35));
        frame.style.opacity = art;
        painting.style.transform = 'scale(' + (quiet ? 1 : 1 + .18 * z) + ')';
        shade.style.opacity = art * .55 * smooth((age - 1.43) / .8);
        comic.style.opacity = art * alpha * (1 - .6 * smooth(logoAge / .8)) * (1 - fade);
        comic.style.transform = quiet ? 'none' : 'scale(' + (1.20 - .20 * smooth(age / .65) + .05 * z) + ')';
        impact.style.opacity = 1 - .82 * smooth((age - .16) / 1.25);
        flecks.style.transform = quiet ? 'none' : 'translate(' + Math.sin(age * 2) * .55 + 'px,' + -Math.min(age, 4) * .55 + 'px)';
        glow.style.opacity = quiet ? 0 : art * Math.sin(Math.PI * clamp(age / .48)) * .6;
        brand.style.opacity = smooth(logoAge / .26);
        words.style.fontSize = (7.2 - 2.8 * logo) + 'cqw';
        words.style.gap = logo * .7 + 'cqw';
        suffixes.forEach((el, i) => {
          el.style.maxWidth = [3.5, 1.5, 1.8][i] * logo + 'em';
          el.style.opacity = logo;
        });
        initial.textContent = logo > .6 ? 't' : 'T';
        series.style.opacity = smooth((logoAge - .90) / .42);
        note.style.opacity = art;
        black.style.opacity = fade;
      }
    };
  }

  function makeAudio(cues, asset, report) {
    const entries = cues.filter(cue => cue.asset).map(cue => ({...cue, media: null}));
    let active = false;
    function sync(time, playing, force = false) {
      for (const cue of entries) {
        if (!active || !playing || time < cue.at || time >= cue.end) {
          if (cue.media && !cue.media.paused) cue.media.pause();
          continue;
        }
        if (!cue.media) {
          cue.media = new Audio(asset(cue.asset));
          cue.media.volume = cue.gain ?? 1;
          cue.media.addEventListener('error', () => report('Unable to load audio cue ' + cue.id), {once:true});
        }
        const media = cue.media;
        const expected = time - cue.at + (cue.offset || 0);
        if (media.ended && !force) continue;
        if (force || Math.abs(media.currentTime - expected) > .20) media.currentTime = expected;
        if (media.paused && !cue.starting && !cue.blocked) {
          cue.starting = true;
          media.play().catch(error => {
            if (error.name === 'AbortError') return;
            cue.blocked = true;
            report('Audio playback unavailable for ' + cue.id + '. Toggle sound to retry.');
          }).finally(() => { cue.starting = false; });
        }
      }
    }
    return {
      available: entries.length > 0,
      get enabled() { return active; },
      toggle() {
        active = !active;
        for (const cue of entries) cue.blocked = false;
      },
      sync
    };
  }

  window.BTVCinematic = { clamp, makeCue, renderCue, renderPulse, transition, makeEnding, makeAudio };
})();


;


(() => {
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
  const smooth=x=>{const c=clamp(x);return c*c*(3-2*c);};
  const mix=(a,b,f)=>a+(b-a)*f;
  function safe(s,scale,point) {
    const offset=(axis)=>{
      const max=(scale-1)/2;
      let min=-max, high=max;
      for(const {box} of s.protectedRegions){
        const lowEdge=box[axis]-box[axis+2], highEdge=box[axis]+box[axis+2];
        if(lowEdge>.017)min=Math.max(min,.008-(.5+(lowEdge-.5)*scale));
        if(highEdge<.983)high=Math.min(high,.992-(.5+(highEdge-.5)*scale));
      }
      return min<=high?clamp((.5-point[axis])*(scale-1)*1.25,min,high):0;
    };
    return {scale,x:offset(0),y:offset(1)};
  }
  const cache=new WeakMap();
  const library={
    CM01:'Slow push-in',CM02:'Gradual pullback',CM03:'Horizontal track',CM04:'Vertical reveal',
    CM05:'Diagonal approach',CM06:'Speaker reframing',CM07:'Wide to close',CM08:'Close to environmental reveal',
    CM09:'Object push',CM10:'Reaction approach',CM11:'Independent typography depth drift over a 2D plate',
    CM12:'Perspective-sensitive composition on an undistorted plate',CM13:'Micro-dolly',CM14:'Motion-matched move',
    CM15:'Final close-up toward the closing handover'
  };
  function keyframes(s) {
    if(cache.has(s))return cache.get(s);
    const directed=s.cinematic.destination;
    const strength=s.edit.intensity??1;
    const startScale=clamp(1+(directed.scales[0]-1)*strength,1,1.135);
    const endScale=clamp(1+((s.edit.zoom??directed.scales[1])-1)*strength,1,1.135);
    const final=s.edit.focus||directed.point;
    const shape=directed.travel==='late'?1.25:directed.travel==='early'?.78:1;
    const begin=s.id==='SH022'?[.55,.43]:final.map(v=>mix(.5,v,startScale>endScale?.72:.27));
    const targets=[{at:s.start,point:begin}];
    for(const block of s.blocks){
      const anchor=block.anchor;
      const t=Math.min(s.end-300,block.start+Math.max(310,block.reveal*.83));
      const physical=anchor&&!anchor.offscreen&&block.mode!=='notice';
      const blend=physical?(anchor.reflection?.94:directed.objectLed?.30:.76):0;
      if(t>targets.at(-1).at+170){
        targets.push({at:Math.round(t),point:final.map((v,i)=>mix(v,i?anchor?.y??v:anchor?.x??v,blend))});
      }
    }
    targets.push({at:s.end,point:final});
    const result=targets.map((key,i)=>{
      const f=(key.at-s.start)/s.duration;
      const scale=mix(startScale,endScale,f*.24+Math.pow(f,shape)*.76);
      return {...key,start:targets[Math.max(0,i-1)].at,end:key.at,scale,pose:safe(s,scale,key.point)};
    });
    cache.set(s,result);
    return result;
  }
  function state(s,time,on=true) {
    const info=V05_REFRAMES[s.id], key=info&&(V05_CROPS[s.id]||info.selected), crop=info?.candidates[key];
    if(on&&crop){
      const u=smooth((time-s.start)/s.duration);
      const scale=mix(...crop.scale,u), center=mix(...crop.center,u), top=mix(...crop.top,u);
      return {scale,x:(.5-center)*scale,y:(.5-top-.5/scale)*scale};
    }
    let result={scale:1,x:0,y:0};
    if(!on)return result;
    const keys=keyframes(s);
    const next=keys.findIndex(k=>k.at>time);
    if(next<0)return keys.at(-1).pose;
    if(next===0)return keys[0].pose;
    const a=keys[next-1],b=keys[next],p=clamp((time-a.at)/(b.at-a.at));
    const f=mix(p,smooth(p),.72);
    for(const prop of ['scale','x','y'])result[prop]=mix(a.pose[prop],b.pose[prop],f);
    return result;
  }
  const transform=pose=>'translate('+pose.x*100+'%,'+pose.y*100+'%) scale('+pose.scale+')';
  const boxes=(s,pose)=>s.protectedRegions.map(({label,box:[x,y,w,h]})=>({label,
    x:((x-w-.5)*pose.scale+.5+pose.x)*100,y:((y-h-.5)*pose.scale+.5+pose.y)*100,w:w*pose.scale*200,h:h*pose.scale*200}));
  const api={state,keyframes,transform,boxes,clamp,smooth,library};
  if(typeof module==='object')module.exports=api;else window.NarrativeCamera=api;
})();


;


(() => {
  const {clamp,smooth,boxes,state}=window.NarrativeCamera;
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
    Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  const projected=(s,b,p)=>{
    const a=b.anchor;
    if(!a)return null;
    return {x:(a.offscreen?a.x:(a.x-.5)*p.scale+.5+p.x)*100,
      y:(a.offscreen?a.y:(a.y-.5)*p.scale+.5+p.y)*100,offscreen:a.offscreen};
  };
  function create(host,stage) {
    let cue, block, shot, words=[], placement, layoutKey='', shown=0, origin;
    function reset(){
      cue?.remove();cue=null;block=null;shot=null;words=[];placement=null;layoutKey='';shown=0;origin=null;
    }
    function attach(s,b) {
      reset();shot=s;block=b;
      cue=document.createElement('div');
      const mind=['mind','thinking'].includes(b.mode);
      const role=b.speaker==='Borsche'?'mechanical':'organic';
      cue.className=['floating-dialogue',role,b.mode,mind?'interior':''].join(' ');
      cue.lang='ta';
      // Speaker information is semantic only. The visible layer is the verbatim dialogue.
      cue.setAttribute('role','group');
      cue.setAttribute('data-event',b.id);
      if(b.speaker)cue.setAttribute('aria-label',[b.speaker,mind?'thought':''].filter(Boolean).join(' · '));
      const character=b.speaker==='Storm'||b.speaker==='Borsche';
      if(character||b.mode==='notice'){
        const header=document.createElement('span');
        header.className='v05-speaker';
        if(b.mode==='notice'){
          header.classList.add('v06-message-header');
          header.innerHTML='<span class="v06-app" aria-hidden="true">BTV</span><span><strong>Beyond the Vote</strong><small>Message</small></span>';
        }else header.textContent=b.speaker.toUpperCase();
        if(b.anchor?.offscreen)cue.dataset.offscreen='true';
        if(b.anchor?.reflection)cue.dataset.reflected='true';
        cue.append(header);
      }
      for(const [index,word] of b.words.entries()){
        const outer=document.createElement('span'), glyphs=document.createElement('span');
        outer.className='floating-word';
        outer.setAttribute('aria-hidden','true');
        glyphs.className=word.punch?'glyphs intended-emphasis':'glyphs';
        const breakAt=word.text.search(/[\r\n]/u);
        glyphs.textContent=breakAt<0?word.text:word.text.slice(0,breakAt);
        glyphs.style.clipPath='inset(0 100% 0 0)';
        outer.append(glyphs);
        cue.append(outer);
        if(breakAt>=0)cue.append(document.createTextNode(word.text.slice(breakAt)));
        words.push({outer,glyphs,word,rank:index,count:-1,stops:[]});
      }
      cue.setAttribute('aria-description',V05_DIALOGUE[b.id]?.text||'');
      host.append(cue);
    }
    function measure(s,b,moving) {
      const width=stage.clientWidth,height=stage.clientHeight;
      if(!width||!height)return;
      const view=stage.getBoundingClientRect(), rotated=view.width<view.height;
      const authored=b.preferred;
      const [x,y,w]=b.id==='SH008-D02'?[70,56.7903858950958,25]:s.edit.typography?[...s.edit.typography,authored[2]]:authored;
      const poses=[b.start,b.start+b.reveal*.55,b.start+b.reveal,b.end].map(time=>state(s,time,moving));
      const areas=poses.flatMap(p=>boxes(s,p)).map(a=>({x:a.x-.7,y:a.y-1,w:a.w+1.4,h:a.h+2}));
      const target=projected(s,b,poses[1]);
      if(s.expression&&b.expression){
        const e=s.expression;
        areas.push({x:(e.x-e.w*.56)*100,y:(e.y-e.w*.72)*100,w:e.w*112,h:e.w*144});
      }
      cue.style.width='max-content';
      const natural=cue.offsetWidth/width*100;
      const sizes=[w,w+6,w-4,17,20,37,43,47].map(n=>Math.min(Math.max(10,n),natural+1,47));
      let best;
      for(const size of new Set(sizes)){
        cue.style.width=size+'%';
        const h=cue.offsetHeight/height*100;
        const xs=[x,5,95-size,22,45,target?target.x-size-7:x,target?target.x+8:x];
        const ys=[y,7,25,44,63,92-h,target?target.y-h-8:y,target?target.y+10:y];
        for(const tx of xs)for(const ty of ys){
          const rect={x:clamp(tx,4.5,95.5-size),y:clamp(ty,5.5,94-h),w:size,h};
          const collision=areas.reduce((sum,r)=>sum+overlap(rect,r),0);
          const distance=target?Math.hypot(target.x-clamp(target.x,rect.x,rect.x+size),(target.y-clamp(target.y,rect.y,rect.y+h))*.67):0;
          const preference=(Math.abs(rect.x-x)*.23+Math.abs(rect.y-y)*.125)*(s.edit.typography?6:1);
          const lineCost=b.id==='SH021-D02'?h*1.2:0;
          const association=b.anchor?.reflection?3.5:b.anchor?.offscreen?2.7:2.45;
          const rank=collision*8+distance*association+preference+Math.abs(w-size)*.05+Math.max(0,h-40)*7+lineCost;
          if(!best||rank<best.rank)best={...rect,collision,rank};
        }
      }
      if(!best)return;
      if(b.id==='SH008-D02'){
        cue.style.width=w+'%';
        best={x,y,w,h:cue.offsetHeight/height*100,reflection:true};
      }
      placement=best;
      Object.assign(cue.style,{left:best.x+'%',top:best.y+'%',width:best.w+'%'});
      const range=document.createRange();
      for(const item of words){
        const node=item.glyphs.firstChild;
        if(!node)continue;
        const bounds=item.glyphs.getBoundingClientRect();
        const full=rotated?bounds.height:bounds.width;
        range.setStart(node,0);
        let previous=0;
        item.stops=item.word.steps.map((g,i)=>{
          range.setEnd(node,Math.min(g.end,node.length));
          const measured=range.getBoundingClientRect(), length=rotated?measured.height:measured.width;
          previous=i===item.word.steps.length-1?100:Math.max(previous,clamp(full?length/full*100:0,0,100));
          return previous;
        });
        item.count=-1;
      }
    }
    function draw(s,b,time,moving,visible,{reduced=false}={}){
      if(!visible||!b){if(cue)reset();return;}
      if(b!==block||s!==shot)attach(s,b);
      const key=[stage.clientWidth,stage.clientHeight,moving].join('/');
      if(key!==layoutKey){measure(s,b,moving);layoutKey=key;}
      const p=state(s,time,moving), base=state(s,b.start,moving);
      origin=projected(s,b,p);
      const slow=b.mode==='mind'||b.mode==='thinking';
      const entrance=smooth((time-b.start)/(slow?345:235));
      const exit=clamp((time-b.end+b.exit)/Math.max(1,b.exit));
      const [dx,dy]=s.cinematic.letterFlow;
      // A restrained fraction of the virtual camera drift keeps the type close to its source.
      const originAtStart=projected(s,b,base);
      const follow=b.anchor?.reflection?1:.27;
      const x=clamp(((origin?.x??0)-(originAtStart?.x??0))*follow,-1.9,1.9)-dx*(1-entrance)*(slow?.54:1);
      const y=clamp(((origin?.y??0)-(originAtStart?.y??0))*follow,-1.9,1.9)*6/13-dy*(1-entrance)*(slow?.54:1);
      const performance=V05_DIALOGUE[b.id], typing=performance?.cursor===true;
      cue.style.transform=reduced?'none':`translate(${x}cqw,${y}cqw)`;
      cue.style.opacity=(typing?1:entrance)*(1-smooth(exit));
      const latest=b.words.findLastIndex(w=>w.steps[0].on<=time), next=performance?.words[latest+1];
      const cursor=typing&&time<=performance.finalWord+180;
      cue.dataset.hesitation=String(cursor&&next?.hesitation===true&&next.at-time>60);
      shown=0;
      for(const item of words){
        let visibleCount=0;
        for(const g of item.word.steps){if(g.on>time)break;visibleCount++;}
        shown+=visibleCount;
        const focus=cursor&&item.rank===Math.max(0,latest);
        item.outer.toggleAttribute('data-cursor',focus);
        if(focus&&latest>=0&&item.glyphs.firstChild&&(item.count!==visibleCount||item.outer.dataset.cursorState!=='word')){
          const range=document.createRange(), node=item.glyphs.firstChild;
          range.setStart(node,0);range.setEnd(node,node.length-node.textContent.match(/\s*$/u)[0].length);
          const bounds=range.getBoundingClientRect(), outer=item.outer.getBoundingClientRect();
          const rotated=stage.getBoundingClientRect().width<stage.getBoundingClientRect().height;
          item.outer.style.setProperty('--cursor-offset',Math.max(0,rotated?bounds.bottom-outer.top:bounds.right-outer.left)+'px');
          item.outer.dataset.cursorState='word';
        }else if(focus&&latest<0){
          item.outer.style.setProperty('--cursor-offset','0px');item.outer.dataset.cursorState='initial';
        }
        if(item.count!==visibleCount){
          const reveal=visibleCount?item.stops[visibleCount-1]??100:0;
          item.glyphs.style.clipPath=reveal===100?'none':`inset(-.19em ${100-reveal}% -.24em -.15em)`;
          item.count=visibleCount;
        }
        const drift=0;
        item.outer.style.transform=reduced||exit<=0?'none':`translate(${dx*drift*1.5}cqw,${(dy-.46)*drift*1.45}cqw)`;
        item.outer.style.opacity=exit>0?1-drift:1;
        item.glyphs.classList.toggle('landed',item.word.punch&&b.punchAt!==null&&time>=b.punchAt);
      }
    }
    return {draw,reset,debug:()=>({placement,score:placement?.collision||0,entry:block?.entryId,event:block?.id,shown,origin,kind:block?.mode,
      rect:cue?.getBoundingClientRect().toJSON()})};
  }
  window.NarrativeDialogue={create};
})();


;


(() => {
  const {smooth,transform}=window.NarrativeCamera;
  function render(type,progress,future,previous,fold,image,outPose,inPose,direction=1){
    const p=smooth(progress);
    future.style.opacity=1;
    future.style.clipPath='none';
    future.style.transform=transform(inPose);
    fold.hidden=type!=='TR09';
    previous.style.visibility=type==='TR09'?'hidden':'visible';
    if(type==='TR08'||type==='TR06'){
      const slope=type==='TR08'?18:8;
      const a=(1-p)*(100+slope)-slope,b=a+slope;
      future.style.clipPath=direction>0?`polygon(${a}% 0,100% 0,100% 100%,${b}% 100%)`
        :`polygon(0 0,${100-a}% 0,${100-b}% 100%,0 100%)`;
      if(type==='TR06')future.style.opacity=Math.min(1,p*2.7);
    }else if(type==='TR09'){
      const context=fold.getContext('2d'), w=fold.width,h=fold.height, columns=32;
      context.clearRect(0,0,w,h);
      const width=image.naturalWidth/outPose.scale,height=image.naturalHeight/outPose.scale;
      const left=image.naturalWidth/2-(.5+outPose.x)*width,top=image.naturalHeight/2-(.5+outPose.y)*height;
      const front=1-p;
      for(let i=0;i<columns;i++){
        const u=i/columns, step=Math.min(1,Math.max(0,(p+u-.45)*1.6));
        const x=(u*front-step*p*.18)*w, next=((u+1/columns)*front-step*p*.18)*w;
        const h2=h*(1-.33*step*p), y=(h-h2)*.52-step*p*h*.10;
        context.drawImage(image,left+i*width/columns,top,width/columns,height,
          x,y,Math.max(1,next-x+1),h2);
        context.fillStyle='rgba(24,14,8,'+(step*p*.56)+')';
        context.fillRect(x,y,Math.max(1,next-x+1),h2);
      }
    }else if(type==='TR01'||type==='TR10')future.style.opacity=p<.48?0:1;
    else if(type==='TR11')future.style.opacity=Math.pow(p,1.65);
    else if(type==='TR07'||type==='TR12')future.style.opacity=p;
    else {
      const shift=type==='TR02'?.028:type==='TR05'?.014:.009;
      const depth=type==='TR04'?.040:type==='TR03'?.024:.013;
      const drift=(1-p)*shift*direction;
      future.style.opacity=Math.pow(p,type==='TR03'?1.25:.95);
      future.style.transform=transform({...inPose,x:inPose.x+drift,scale:inPose.scale+depth*(1-p)});
      previous.style.transform=transform({...outPose,x:outPose.x-shift*p*.25*direction,scale:outPose.scale+.014*p});
    }
  }
  window.NarrativeTransitions={render};
})();


;


(() => {
  'use strict';
  const data=window.NARRATIVE, $=id=>document.getElementById(id);
  const {build,transitions}=window.NarrativeTimeline;
  const media=$('candidate-c'), diagnostic=['diagnostic','comparison','director','audition'].includes(V05_EDITION)||location.hash==='#diagnostic';
  const useOpus=media.canPlayType('audio/ogg; codecs="opus"');
  media.src=BTV_WEB.asset(useOpus?"audio/episode.opus":"audio/episode.mp3");
  let playAttempt=0, starting=false, wakeLock=null, resumeOnSeek=false;
  const status=message=>{$('transport-status').textContent=message;};
  const soundMode='mix';
  const audioClock=()=>Math.round(media.currentTime*1000);

  const camera=window.NarrativeCamera, {clamp,smooth}=camera;
  const dialogue=window.NarrativeDialogue.create($('dialogue'),$('stage'));
  const mobile=matchMedia('(any-pointer: coarse)');
  const review={shots:{},closingArt:4000,closingIdentity:3000,comments:'',reduced:false};
  const cache=new Map();
  const metric={decodeMs:[],intervals:[],maxDecoded:0,maxBytes:0,misses:0,paintWork:[]};
  let calibrating=false,reelIndex=-1;
  let plan, t=0, endPoint, playing=false, ready=false, fontsReady=false, mode='entry', key='', expressionDraw;
  let raf, origin, priorFrame, renderEpoch=0, renderedSlot=-1, panelTimer, mountIndex=0, music, phone, failed=false;
  const profile=()=>$('profile').value, speed=()=>+$('rate').value;
  const rebuild=()=>{
    plan=build(data.shots,profile(),review);
    for(const s of plan.shots)for(const b of s.blocks){
      const e=V05_DIALOGUE[b.id];
      if(!e)continue;
      b.words=e.words.map(w=>({text:w.text,punch:false,steps:[{on:w.at,end:w.text.length}]}));
      b.reveal=e.heading+e.reveal;b.exit=e.fade;b.hold=e.hold;b.punchAt=null;b.glitch=null;
    }
    $('seek').max=plan.duration;key='';
  };
  const stamp=ms=>{
    const arr=[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(v=>String(v).padStart(2,'0'));
    return arr.join(':')+'.'+String(Math.floor(ms)%1000).padStart(3,'0');
  };
  function acquire(i,retry=false){
    if(i<0||i>=data.plates.length)return null;
    if(cache.has(i))return cache.get(i);
    const image=new Image(), start=performance.now();
    const item={image,ready:false};
    cache.set(i,item);
    image.crossOrigin='anonymous';
    const url=new URL(BTV_WEB.asset(data.plates[i]));
    if(retry)url.searchParams.set('retry',String(Date.now()));
    item.url=url.href;
    image.src=item.url;
    item.decode=image.decode().then(()=>{
      item.ready=true;metric.decodeMs.push(performance.now()-start);
      if(ready&&!playing)render();
    }).catch(()=>{
      item.error=true;
      if(!ready&&i===0){failed=true;$('prepare-status').textContent='The first 2K image could not load. Refresh to retry.';}
    });
    return item;
  }
  function prepare(index){
    const keep=new Set([index-1,index,index+1,index+2,0]);
    if(calibrating&&data.calibration[reelIndex+1]!==undefined)keep.add(data.calibration[reelIndex+1]);
    for(const i of keep)acquire(i);
    for(const i of cache.keys())if(!keep.has(i))cache.delete(i);
    metric.maxDecoded=Math.max(metric.maxDecoded,cache.size);
    metric.maxBytes=Math.max(metric.maxBytes,[...cache.values()].filter(x=>x.ready)
      .reduce((n,e)=>n+e.image.naturalWidth*e.image.naturalHeight*4,0));
  }
  function mountPlate(id,image){
    const layer=$(id);
    if(layer===image)return image;
    // Keep the decoded image when a transition promotes it to the main layer.
    if(image.isConnected){
      const placeholder=document.createElement('img');
      placeholder.id=image.id;
      placeholder.alt='';
      placeholder.hidden=true;
      image.replaceWith(placeholder);
    }
    image.id=id;
    image.alt='';
    image.hidden=layer.hidden;
    image.removeAttribute('style');
    layer.replaceWith(image);
    return image;
  }
  function findShot(){
    return t<7000?-1:plan.shots.findLastIndex(s=>t>=s.start);
  }
  function selectIndex(index){
    const info=plan.shots[index];
    if(!info)return;
    mountIndex=index;
    $('batch').value=info.batch;
    $('shot').value=index;
    $('comments').value=review.shots[info.id]?.comment||'';
    $('analysis').textContent=info.analysis;
    $('raw').textContent=info.entries.map(e=>e.rawLines.join('\n')).join('\n\n');
    $('rendered').textContent=info.blocks.map(b=>(b.speaker?b.speaker+' · ':'')+b.words.map(w=>w.text).join('')).join('\n\n');
    $('fit').textContent=(info.duration/1000).toFixed(3)+' s · '+info.blocks.length+' dialogue events · '+
      (info.duration<info.required?'director review · estimated '+(info.required/1000).toFixed(3)+' s':'fits estimated reading hold');
    shotFields();
    if(!$('compare-frame').hidden)syncCompare();
  }
  function showProtection(s,pose,enabled,anchors){
    const layer=$('protection');
    layer.hidden=!enabled&&!anchors;
    if(layer.hidden)return;
    const regions=enabled?camera.boxes(s,pose):[];
    const marks=anchors?Object.entries(s.direction.anchors).map(([speaker,a])=>({label:speaker+(a.offscreen?' · off screen':''),
      x:(a.offscreen?a.x:(a.x-.5)*pose.scale+.5+pose.x)*100,y:(a.offscreen?a.y:(a.y-.5)*pose.scale+.5+pose.y)*100})): [];
    const items=[...regions,...marks];
    while(layer.children.length<items.length)layer.append(document.createElement('div'));
    for(const [i,e] of [...layer.children].entries()){
      const box=items[i];
      e.hidden=!box;
      if(!box)continue;
      const isRegion=i<regions.length;
      e.className=isRegion?'protected-box':'anchor-pin';
      e.dataset.label=box.label;
      e.textContent=isRegion?box.label:'';
      Object.assign(e.style,{left:box.x+'%',top:box.y+'%',width:isRegion?box.w+'%':'',height:isRegion?box.h+'%':''});
    }
  }
  function showPath(s,pose,shown){
    $('motion-path').hidden=!shown;
    if(!shown)return;
    const screen=key=>[50-key.x*100,50-key.y*100];
    const coords=camera.keyframes(s).map(k=>screen(k.pose).join(',')).join(' ');
    $('motion-curve').setAttribute('points',coords);
    const [x,y]=screen(pose);
    $('motion-position').setAttribute('cx',x);
    $('motion-position').setAttribute('cy',y);
  }
  function showEnding(){
    const c=V05_CRITICAL, blend=(a,b)=>smooth((t-a)/(b-a));
    $('ending').hidden=false;
    const plate=$('plate'), ink=$('v05-ink');
    if(ink.src!==plate.src)ink.src=plate.src;
    ink.style.transform=plate.style.transform+' scale('+(1+.024*blend(c.hold,c.end))+')';
    ink.style.opacity=blend(c.ink,c.hold)*.95;
    $('v05-paper').style.opacity=blend(c.ink+180,c.hold)*.19;
    $('ending-shade').style.opacity=.12+.55*blend(c.hold,c.end);
    $('closing-note').hidden=true;
    const e=V06_ENDING, part=$('v05-part'), copy=$('ending').querySelector('.ending-copy');
    const first=t>=e.first.start&&t<e.first.end, second=t>=e.second.start&&t<e.second.end;
    part.hidden=!(first||second);
    if(first||second){
      const phase=first?e.first:e.second;
      part.textContent=first?'Part 01 Ends':'Part 02 Coming Soon';
      part.style.opacity=blend(phase.start,phase.in)*(1-blend(phase.out,phase.end));
      part.style.transform='translate(-50%,-50%)';
    }
    copy.hidden=t<e.identity.start||t>=e.identity.end;
    copy.style.opacity=copy.hidden?0:blend(e.identity.start,e.identity.in)*(1-blend(e.identity.out,e.identity.end));
    copy.querySelector('.eyebrow').hidden=true;
    const open=blend(e.identity.start,e.identity.in);
    $('wordmark').style.fontSize=(5.1-.95*open)+'cqw';
    $('letter-t').textContent=open>.46?'t':'T';
    for(const tail of $('wordmark').querySelectorAll('.brand-tail')){
      tail.style.maxWidth=(3.9*open)+'em';tail.style.opacity=open;
    }
    copy.querySelector('.values').hidden=true;
    $('v06-black').style.opacity=blend(e.black.start,e.black.end);
  }
  function render(){
    if(!ready)return;
    BTV_WEB.sample?.();
    const index=findShot(), isOpening=t<7000&&mode!=='entry', closing=t>=plan.closing.start;
    if(mode!=='entry'&&requiredPlate(t)!==null){
      // Keep the last complete composition together while a seek loads its new plate.
      prepare(index);
      $('publication-buffer').hidden=false;
      return;
    }
    if(!imageHold)$('publication-buffer').hidden=true;
    $('opening').hidden=!isOpening;
    $('ending').hidden=!closing;$('incoming').hidden=true;$('fold').hidden=true;
    const nt=t-V05_CRITICAL.ring;
    const popup=$('v05-phone-banner');
    popup.hidden=nt<0||nt>=1700;
    if(!popup.hidden){
      popup.style.opacity=Math.min(1,nt/190,(1700-nt)/300);
      popup.style.transform='translateY('+Math.max(0,14-nt*.074)+'px)';
    }
    $('room-light').hidden=true;$('phone-pulse').hidden=true;
    $('plate').style.visibility='visible';
    const opening=$('opening').contentWindow.BTVOpening;
    if(isOpening){
      const inner=$('opening').contentDocument;
      const surface=inner?.getElementById('book');
      const width=Math.min(2340,Math.round($('stage').clientWidth*devicePixelRatio));
      if(surface&&width>=480&&surface.width!==width){surface.width=width;surface.height=Math.round(width*6/13);}
      opening?.exportFrame(t/1000);
    }
    const s=plan.shots[index];
    const comparison=mode==='director'?$('comparison').value:'E';
    const showCamera=['C','D','E'].includes(comparison)&&$('camera').checked&&!review.reduced;
    if(s&&!isOpening&&mode!=='entry'){
      if(key!==s.id){
        key=s.id;prepare(index);if(mode==='director')selectIndex(index);
        expressionDraw=s.expression?window.BTVExpressionMotion.make($('expression'),data.assets[s.expression.asset]):null;
      }
      const current=acquire(index), next=acquire(index+1);
      if(current.ready){
        mountPlate('plate',current.image).alt=s.id+' · '+s.analysis;
        const ink=$('v05-ink');
        if(index===plan.shots.length-1&&ink.src!==current.image.src)ink.src=current.image.src;
      }
      else if(playing)metric.misses++;
      const pose=camera.state(s,closing?s.end:t,showCamera);
      $('plate').style.transform=camera.transform(pose);
      const reelCut=calibrating&&data.calibration[reelIndex+1]!==index+1;
      const lamp=s.effects.find(e=>e.type==='headlamp'&&t>=e.start);
      if(lamp&&comparison==='E'&&next?.ready){
        const incoming=mountPlate('incoming',next.image);
        incoming.hidden=false;
        incoming.style.opacity=smooth((t-lamp.start)/(lamp.settled-lamp.start));
        incoming.style.clipPath='none';
        incoming.style.transform=camera.transform(pose);
      }else if(!reelCut&&['D','E'].includes(comparison)&&!review.reduced&&s.trans.duration>0&&t>=s.trans.start&&!closing&&next?.ready&&current.ready){
        const incoming=mountPlate('incoming',next.image);
        incoming.hidden=false;
        const nextPose=camera.state(plan.shots[index+1],s.end,showCamera);
        window.NarrativeTransitions.render((s.id==='SH002'||s.id==='SH003'||s.id==='SH009'||s.id==='SH010')?'TR11':s.trans.type,(t-s.trans.start)/s.trans.duration,incoming,$('plate'),$('fold'),current.image,pose,nextPose,
          Math.sign(s.cinematic.bias[0])||1);
      }
      const active=!closing&&s.blocks.find(b=>t>=b.start&&t<b.end);
      dialogue.draw(s,active,t,showCamera,comparison!=='A',{reduced:review.reduced});
      if(expressionDraw&&comparison==='E'&&$('comic').checked&&!closing&&t>=s.expressionCue.start&&t<s.expressionCue.end){
        const cue=s.expressionCue;
        expressionDraw(s.expression,(t-cue.start)/Math.max(1,cue.end-cue.start),!review.reduced);
      }else $('expression').hidden=true;
      showProtection(s,pose,mode==='director'&&$('protected').checked&&!closing,mode==='director'&&$('anchors').checked&&!closing);
      showPath(s,pose,mode==='director'&&$('show-path').checked&&!closing);
      if(comparison==='E'&&!closing)effects(s);
      if(closing)showEnding();
    }else{
      dialogue.reset();$('expression').hidden=true;$('protection').hidden=true;
      $('motion-path').hidden=true;
      $('plate').style.transform='';
    }
    $('time').value=stamp(t)+' / '+stamp(plan.duration)+(s&&!closing?' · '+s.id:closing?' · Closing':' · Opening');
    $('seek').value=t;
    if(!resumeOnSeek)$('cinema-seek').value=t;
    $('cinema-time').textContent=stamp(t);
    $('play').textContent=$('cinema-play').textContent=playing?'Pause':'Play';
    syncAudio(s,closing);
  }
  function effects(s){
    const active=s.effects.find(e=>t>=e.start&&t<e.end);
    if(active?.type==='electrical'){
      const flicker=review.reduced?0:Math.max(0,...active.dips.map((at,i)=>
        [0.15,0.25,0.34][i]*Math.max(0,1-Math.abs(t-at)/150)));
      const failure=smooth((t-active.failure)/440);
      $('room-light').hidden=false;
      $('room-light').style.opacity=Math.min(.97,.04+flicker+.91*failure);
    }
    if(active?.type==='phone'){
      $('phone-pulse').hidden=false;
      $('phone-pulse').style.opacity=Math.sin(Math.PI*(t-active.start)/(active.end-active.start))*.77;
    }
    if(s.blocks.some(b=>b.mode==='mind'&&t>=b.start&&t<b.end)){
      $('room-light').hidden=false;$('room-light').style.opacity=.06;
    }
  }
  function syncAudio(){}
  function setTime(value){
    t=Math.round(clamp(value,0,plan.duration));
    origin=performance.now()-t/speed();render();
  }
  let imageHold=null;
  function requiredPlate(value){
    if(value<7000)return null;
    const index=plan.shots.findLastIndex(shot=>value>=shot.start);
    const shot=plan.shots[index];
    if(!shot)return null;
    if(!acquire(index).ready)return index;
    const comparison=mode==='director'?$('comparison').value:'E';
    const lamp=comparison==='E'&&shot.effects.some(effect=>effect.type==='headlamp'&&value>=effect.start);
    const reelCut=calibrating&&data.calibration[reelIndex+1]!==index+1;
    const transition=!reelCut&&['D','E'].includes(comparison)&&!review.reduced&&value<plan.closing.start&&shot.trans.duration>0&&value>=shot.trans.start;
    if((lamp||transition)&&index+1<plan.shots.length&&!acquire(index+1).ready)return index+1;
    return null;
  }
  function stopImageHold(){
    if(!imageHold)return;
    clearTimeout(imageHold.timer);
    BTV_WEB.buffer?.(false,t,performance.now()-imageHold.since);
    imageHold=null;
    $('publication-buffer').hidden=true;
  }
  function holdPlayback(index){
    const hold={since:performance.now(),lastAttempt:0,timer:null};
    imageHold=hold;
    media.pause();
    media.currentTime=t/1000;
    $('publication-buffer').hidden=false;
    BTV_WEB.buffer?.(true,t);
    const poll=async()=>{
      if(imageHold!==hold)return;
      const now=performance.now();
      if(now-hold.since>=15000){
        pause();
        status('The next 2K image is unavailable. Check your connection and choose Play to retry.');
        BTV_WEB.assetError?.(t);
        return;
      }
      const item=acquire(index);
      if(!item.ready){
        if(item.error&&now-hold.lastAttempt>=700){
          hold.lastAttempt=now;
          cache.delete(index);
          acquire(index,true);
        }
        hold.timer=setTimeout(poll,160);
        return;
      }
      try{
        await media.play();
        if(imageHold!==hold)return;
        stopImageHold();
        raf=requestAnimationFrame(frame);
      }catch{
        if(imageHold!==hold)return;
        pause();
        status('Playback is paused. Choose Play to continue.');
      }
    };
    hold.timer=setTimeout(poll,160);
  }

  function frame(now){
    if(!playing)return;
    let value=Math.min(endPoint,audioClock());
    if(calibrating){
      const present=plan.shots[data.calibration[reelIndex]], next=data.calibration[reelIndex+1];
      if(value>=(present?.end??7000)&&next!==undefined){
        const wanted=plan.shots[next].start;
        if(acquire(next).ready){
          reelIndex++;value=wanted;origin=now-value/speed();
        }else{
          value=(present?.end??7000)-1;origin=now-value/speed();
        }
      }
    }
    const required=requiredPlate(value);
    if(required!==null){holdPlayback(required);return;}
    const slot=Math.floor((now-renderEpoch)*+$('fps').value/1000);
    if(!priorFrame||slot>renderedSlot||value>=endPoint){
      const before=performance.now();
      if(priorFrame)metric.intervals.push(now-priorFrame);
      priorFrame=now;
      renderedSlot=slot;
      t=value;render();
      metric.paintWork.push(performance.now()-before);
    }
    if(t>=endPoint)pause();else raf=requestAnimationFrame(frame);
  }
  function pause(){
    const wasHolding=Boolean(imageHold);
    stopImageHold();
    playAttempt++;starting=false;
    if(playing&&!wasHolding)t=clamp(audioClock(),t,endPoint);
    playing=false;cancelAnimationFrame(raf);media.pause();V05_BUSES.stop();
    if(wakeLock&&!wakeLock.released)void wakeLock.release().catch(()=>{});
    wakeLock=null;render();wake();
  }
  function play(limit=plan.duration){
    if(!ready||playing||starting||document.hidden)return;
    if(t>=limit)setTime(0);
    const attempt=++playAttempt;
    starting=true;endPoint=limit;
    if(Math.abs(media.currentTime-t/1000)>.001)media.currentTime=t/1000;
    const started=media.play().then(()=>true);
    started.then(success=>{
      if(!success)return;
      if(attempt!==playAttempt)return;
      starting=false;if(document.hidden){media.pause();return;}
      playing=true;priorFrame=0;renderEpoch=performance.now();renderedSlot=-1;
      metric.intervals=[];metric.paintWork=[];metric.misses=0;
      status('');render();wake();raf=requestAnimationFrame(frame);
      if(navigator.wakeLock)void navigator.wakeLock.request('screen').then(lock=>{
        if(!playing||attempt!==playAttempt){void lock.release().catch(()=>{});return;}
        wakeLock=lock;
      }).catch(()=>{});
    }).catch(error=>{
      if(attempt!==playAttempt)return;
      starting=false;status('Audio could not start. Choose Play to retry.');console.error(error);
    });
  }
  function go(start,limit){
    pause();setTime(start);play(limit);
  }
  function episode(){
    calibrating=Boolean(data.calibration);
    reelIndex=-1;
    go(0,calibrating?plan.shots[data.calibration.at(-1)].end-1:undefined);
  }
  function wake(){
    clearTimeout(panelTimer);$('dock').classList.remove('sleep');
    if(mode==='cinema'&&playing)panelTimer=setTimeout(()=>$('dock').classList.add('sleep'),1800);
  }
  function audience(){
    mode='cinema';$('review').hidden=true;$('entry').hidden=true;$('dock').hidden=false;
    $('cinema').classList.remove('fallback','turn');pause();
  }
  function director(){
    if(!ready)return;
    mode='director';$('review').hidden=false;$('entry').hidden=true;$('dock').hidden=true;
    $('cinema').classList.remove('fallback','turn');
    if(document.fullscreenElement===$('cinema'))document.exitFullscreen().catch(()=>{});
    pause();selectIndex(Math.max(0,findShot()));
  }
  function cinema(start){
    if(!ready)return;
    mode='cinema';$('review').hidden=true;$('entry').hidden=true;$('dock').hidden=false;
    $('cinema').classList.toggle('turn',mobile.matches);
    if(!document.fullscreenElement)$('cinema').classList.add('fallback');
    (async()=>{
      try{
        await $('cinema').requestFullscreen({navigationUI:'hide'});
        $('cinema').classList.remove('fallback');
        if(mobile.matches)await screen.orientation?.lock?.('landscape').catch(()=>{});
      }catch{if(mode==='cinema')$('cinema').classList.add('fallback');}
    })();
    if(start)episode();else render();
    if(playing)$('dock').classList.add('sleep');
  }
  function control(parent,label,id,value,min,max,step,callback){
    const holder=document.createElement('label');holder.textContent=label;
    const field=document.createElement('input');Object.assign(field,{id,type:'number',min,max,step,value});
    field.onchange=()=>{if(Number.isFinite(field.valueAsNumber))callback(clamp(+field.value,min,max));};
    holder.append(field);parent.append(holder);
  }
  function modify(change){
    const old=plan.shots[mountIndex], local=Math.max(0,t-old.start);
    const edit=review.shots[old.id]||={};change(edit);
    pause();rebuild();
    const revised=plan.shots[mountIndex];
    setTime(revised.start+Math.min(local,revised.duration-1));
  }
  function shotFields(){
    const s=plan.shots[mountIndex], e=review.shots[s.id]||{}, panel=$('shot-fields');
    panel.replaceChildren();
    control(panel,'Shot duration (ms)','shot-duration',e.duration??s.duration,3000,40000,50,v=>modify(x=>x.duration=v));
    control(panel,'Reveal speed','reveal-rate',e.revealRate??1,.55,2.1,.05,v=>modify(x=>x.revealRate=v));
    control(panel,'Onset (ms)','onset',e.onset??s.observe,180,3000,10,v=>modify(x=>x.onset=v));
    control(panel,'Completed hold (ms)','hold',e.hold??s.blocks[0]?.hold??1100,450,6000,10,v=>modify(x=>x.hold=v));
    control(panel,'Zoom','zoom',e.zoom??s.cinematic.finalScale,1,1.135,.005,v=>modify(x=>x.zoom=v));
    control(panel,'Movement intensity','motion-intensity',e.intensity??1,.35,1.35,.05,v=>modify(x=>x.intensity=v));
    control(panel,'Type placement X (%)','type-x',e.typography?.[0]??s.placement[0],4,86,.5,
      v=>modify(x=>x.typography=[v,e.typography?.[1]??s.placement[1]]));
    control(panel,'Type placement Y (%)','type-y',e.typography?.[1]??s.placement[1],4,84,.5,
      v=>modify(x=>x.typography=[e.typography?.[0]??s.placement[0],v]));
    control(panel,'Focal point X (%)','focus-x',(e.focus||s.frame.focus)[0]*100,0,100,.5,
      v=>modify(x=>x.focus=[v/100,(e.focus||s.frame.focus)[1]]));
    control(panel,'Focal point Y (%)','focus-y',(e.focus||s.frame.focus)[1]*100,0,100,.5,
      v=>modify(x=>x.focus=[(e.focus||s.frame.focus)[0],v/100]));
    const label=document.createElement('label');label.textContent='Outgoing transition';
    const transition=document.createElement('select');
    transition.replaceChildren(...Object.entries(transitions).map(([k,val])=>new Option(val[0],k)));
    transition.value=s.trans.type;
    transition.onchange=()=>modify(x=>{x.transition=transition.value;x.transitionMs=transitions[x.transition][1];});
    label.append(transition);panel.append(label);
    control(panel,'Transition duration (ms)','transition-ms',s.trans.duration,0,850,10,v=>modify(x=>x.transitionMs=v));
    control(panel,'Glitch intensity','glitch',e.glitch??1,0,2,.05,v=>modify(x=>x.glitch=v));
    const expressionLabel=document.createElement('label');expressionLabel.textContent='Expression';
    const expression=document.createElement('select');
    expression.id='expression-choice';
    expression.append(new Option('Directed expression',''),new Option('Hide expression','none'));
    for(const art of Object.values(data.assets))expression.append(new Option(art.emotion,art.id));
    expression.value=e.expression||'';
    expression.onchange=()=>modify(x=>x.expression=expression.value);
    expressionLabel.append(expression);panel.append(expressionLabel);
  }
  function moveTo(index){calibrating=false;pause();setTime(plan.shots[clamp(index,0,55)].start);}
  const goShot=()=>{calibrating=false;const s=plan.shots[+$('shot').value];go(s.start,s.end-1);};
  const goBatch=()=>{
    calibrating=false;
    const scenes=plan.shots.filter(s=>s.batch===+$('batch').value);
    go(scenes[0].start,scenes.at(-1).end-1);
  };
  $('begin').onclick=()=>cinema(true);
  $('director').onclick=diagnostic?director:()=>{audience();play();};
  $('cinema-exit').onclick=()=>{
    if(document.fullscreenElement)void document.exitFullscreen();
    else audience();
  };
  $('cinema-full').onclick=()=>{if(!document.fullscreenElement)cinema(false);};
  $('cinema-play').onclick=()=>playing||starting?pause():play();
  $('cinema-seek').oninput=e=>{
    if(!resumeOnSeek&&(playing||starting)){resumeOnSeek=true;pause();}
    setTime(+e.target.value);
  };
  $('cinema-seek').onchange=()=>{
    const resume=resumeOnSeek;resumeOnSeek=false;
    if(resume)play();else render();
  };
  $('cinema-seek').max=509100;
  media.addEventListener('ended',()=>{if(playing){const end=endPoint;pause();setTime(end);}});
  media.addEventListener('error',()=>{status('The Candidate C audio could not be opened.');pause();});
  addEventListener('pagehide',()=>{if(playing||starting)pause();});

  $('fullscreen').onclick=()=>cinema(false);
  $('complete').onclick=$('cinema-replay').onclick=episode;
  $('play').onclick=()=>playing||starting?pause():play();
  $('play-shot').onclick=goShot;$('play-batch').onclick=goBatch;
  $('preview-transition').onclick=()=>{
    calibrating=false;
    const s=plan.shots[+$('shot').value];
    go(Math.max(s.start,s.end-1050),Math.min(plan.duration,s.end+1100));
  };
  function syncCompare(){
    $('compare-frame').contentWindow?.postMessage({type:'BTV_V04_COMPARE',shot:plan.shots[mountIndex].id},'*');
  }
  $('compare-frame').onload=syncCompare;
  window.addEventListener('message',event=>{
    const frame=$('compare-frame');
    if(event.source===frame.contentWindow&&event.data?.type==='BTV_V03_READY'&&/^SH\d{3}$/.test(event.data.shot))
      frame.dataset.shot=event.data.shot;
  });
  $('compare-v02').onclick=()=>{
    const frame=$('compare-frame');
    frame.hidden=!frame.hidden;
    if(frame.hidden){frame.removeAttribute('src');delete frame.dataset.shot;}
    else{frame.src='V03_REFERENCE/BTV_V03_COMPARISON.html';frame.scrollIntoView({block:'nearest'});}
    $('compare-v02').textContent=frame.hidden?'Compare shot with V03':'Close V03 comparison';
  };
  $('prior').onclick=()=>moveTo(findShot()-1);$('next').onclick=()=>moveTo(findShot()+1);
  $('preview-end').onclick=()=>{pause();setTime(plan.closing.start);};
  for(const [id,delta] of [['back-frame',-1],['forward-frame',1]])$(id).onclick=()=>{pause();setTime(t+delta*1000/+$('fps').value);};
  $('seek').oninput=e=>{calibrating=false;const v=+e.target.value;pause();setTime(v);};
  $('batch').onchange=()=>moveTo(plan.shots.findIndex(s=>s.batch===+$('batch').value));
  $('shot').onchange=()=>moveTo(+$('shot').value);
  $('profile').onchange=()=>{
    const index=findShot();pause();rebuild();setTime(index<0?t:plan.shots[index].start);
  };
  for(const id of ['comparison','camera','comic','protected','anchors','show-path','effects'])$(id).onchange=render;
  $('reduced').onchange=()=>{review.reduced=$('reduced').checked;render();};
  $('rate').onchange=()=>{origin=performance.now()-t/speed();};
  $('fps').onchange=()=>{renderEpoch=performance.now();renderedSlot=-1;};
  $('music').onchange=()=>{
    $('credit').textContent=data.tracks.find(x=>x.id===$('music').value)?.credit||'';
    render();
  };
  $('comments').oninput=()=>{(review.shots[plan.shots[mountIndex].id]||={}).comment=$('comments').value;};
  $('export').onclick=()=>{
    const link=document.createElement('a');
    const snapshot={version:'V06.1',reference:'V05',profile:profile(),comparison:$('comparison').value,music:$('music').value,...review};
    link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));
    link.download='BTV_NARRATIVE_DIRECTOR_REVIEW_V06_1.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);
  };
  for(const [id,label] of [['closingArt','Handover (ms)'],['closingIdentity','BTV identity (ms)']])
    control($('ending-fields'),label,id,review[id],1000,12000,50,value=>{
      pause();review[id]=value;rebuild();setTime(Math.min(t,plan.duration));
    });
  for(const track of data.tracks.filter(x=>x.id!=='LAB_PHONE'))$('music').append(new Option(track.title,track.id));
  $('shot').replaceChildren(...data.shots.map((s,i)=>new Option(s.id,i)));
  $('batch').replaceChildren(...Array.from({length:7},(_,i)=>new Option('Batch '+String(i+1).padStart(2,'0'),i+1)));
  $('cinema').addEventListener('pointermove',e=>{if(e.pointerType==='mouse')wake();});
  $('cinema').addEventListener('pointerdown',wake);
  document.addEventListener('fullscreenchange',()=>{
    if(mode==='cinema'&&!document.fullscreenElement&&!$('cinema').classList.contains('fallback'))audience();
    if(!document.fullscreenElement)screen.orientation?.unlock?.();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(playing||starting)){pause();status('Paused while the player was in the background.');}});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&mode==='cinema'&&!document.fullscreenElement)audience();
    if(e.code==='Space'&&ready&&mode!=='entry'&&!e.target.closest('button, input, textarea, select')){
      e.preventDefault();playing?pause():play();
    }
  });
  rebuild();prepare(0);
  acquire(0).decode.then(()=>{if(acquire(0).ready)mountPlate('plate',acquire(0).image);});
  $('opening').src='./opening.html';
  Promise.all([document.fonts.load('600 20px BTVTamil','தமிழ்'),document.fonts.load('20px BTVDisplay')])
    .then(()=>{fontsReady=true;}).catch(()=>{failed=true;});
  const boot=performance.now();
  const waiting=setInterval(()=>{
    const state=$('opening').contentWindow.BTVOpening?.snapshot();
    if(state?.failure||failed){
      clearInterval(waiting);$('prepare-status').textContent=state?.failure||'The approved opening could not load.';return;
    }
    if(state?.ready&&acquire(0).ready&&fontsReady){
      clearInterval(waiting);
      ready=true;metric.ready=performance.now()-boot;
      $('begin').textContent=data.calibration?'Play calibration':'Play episode';$('begin').disabled=$('director').disabled=false;
      selectIndex(0);render();
    }
  },40);
  window.BTVNarrative={
    snapshot:()=>({ready,mode,t,playing,shot:plan.shots[findShot()]?.id,profile:profile(),duration:plan.duration,
      opening:$('opening').contentWindow.BTVOpening?.snapshot()?.time,dialogue:dialogue.debug(),metric,review}),
    seek:v=>{pause();if(mode==='entry')audience();setTime(v);},
    ...(diagnostic?{play,pause,audience,prepare:async i=>{
      const indices=[i-1,i,i+1,i+2].filter(n=>n>=0&&n<plan.shots.length);
      const pending=indices.map(n=>acquire(n).decode);
      await Promise.all(pending);
      if(indices.length&&!indices.every(n=>acquire(n).ready))throw Error('Plate unavailable');
      return true;
    },media:()=>({clock:audioClock(),paused:soundMode==='buses'?!V05_BUSES.active():media.paused,duration:media.duration,readyState:media.readyState,soundMode,
      wakeLock:Boolean(wakeLock&&!wakeLock.released)})}:{}),
    plan:()=>plan,
  };
})();


;
