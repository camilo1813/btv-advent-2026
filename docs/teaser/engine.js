import * as analytics from './analytics.js';
import {releaseDate} from './release.js';
import {accentWords} from './colour-score.js';
import {motionState,wordCue,cameraProgress} from './motion-score.js';

const {duration,cues,shots,cards,years,assets}=TIMELINE;
const $=selector=>document.querySelector(selector);
const stage=$('#stage'),music=$('#music'),typography=$('#typography'),words=$('#words');
const musicCredit=$('#musicCredit');
const controls=$('#controls'),seek=$('#seek'),play=$('#play'),error=$('#error');
const pointer=$('#motionPointer'),engagement=$('#engagement'),engagementButtons=[...engagement.children];
const archiveYear=$('#archiveYear'),archiveCount=$('#archiveCount');
let currentMotion=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
for(const cue of cues)for(const l of cue.lines)if(l.text==='@release.display')l.text=releaseDate.display;
const clamp=(p,a=0,b=1)=>Math.min(b,Math.max(a,p));
const ease=p=>1-(1-clamp(p))**3;
const phase=(now,start,len)=>clamp((now-start)/len);
const smoothstep=p=>p*p*(3-2*p);
const rounded=n=>Math.round(n*1000)/1000;
const meters=/[?&]diagnostic(?:[=&]|$)/.test(location.search);
const trace={frames:[],loads:[],longTasks:[],events:[],maxReadyBytes:0,platform:{userAgent:navigator.userAgent,dpr:devicePixelRatio,deviceMemoryGB:navigator.deviceMemory??null,longTaskObserver:globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')??false}};
const startedAt=performance.now();
const cueAt=t=>cues.findIndex(cue=>t>=cue.start&&t<cue.end);
const shotAt=t=>shots.findIndex(shot=>t>=shot.a&&t<shot.b);
const acts=[0,19.845,45.556,68.714,97.329,116.5];
analytics.initAnalytics(cues,acts,duration,music);
const fade=.22;
let active=false,ended=false,pendingSeek=null,request=0,wasDrawn=-1,lastTick=0;
let scene=-1,visualTime=0,photoEvent='',specialEvent='',letterEvent='',visibleNarration=[];
let captureTime=null,epoch=0,hideTimer=0,lastControl=-1,renderCount=0;
let mediaChanged=true;

function record(list,item,limit=3200){
  if(!meters)return;
  if(list.length===limit)list.splice(0,Math.floor(limit/4));
  list.push(item);
}
function css(el,prop,value){
  if(el.style[prop]!==value)el.style[prop]=value;
}
function content(el,value){
  if(el.textContent!==value)el.textContent=value;
}
function show(el,visible){
  if(el.hidden===visible)el.hidden=!visible;
}
function detach(el){
  if(el.firstChild)el.replaceChildren();
}
function errorText(value){
  content(error,value);
  show(error,Boolean(value));
}

/* Only retained, successfully decoded images can be attached to visual layers. */
class MediaCache {
  constructor(){
    this.ready=new Map();
    this.working=new Map();
    this.failed=new Map();
    this.queue=new Map();
    this.pins=new Set();
    this.readyBytes=0;
    this.limit=26*1024*1024;
    this.parallel=3;
  }
  update(wanted,pins){
    this.pins=new Set(pins);
    this.queue=new Map(wanted.filter(([asset])=>!this.ready.has(asset)&&!this.working.has(asset)&&!(this.failed.get(asset)>performance.now())));
    this.trim();
    this.pump();
  }
  trim(){
    for(const [asset,data] of this.ready){
      if(this.readyBytes<=this.limit)break;
      if(this.pins.has(asset))continue;
      this.ready.delete(asset);
      this.readyBytes-=data.bytes;
    }
  }
  pump(){
    while(this.working.size<this.parallel && this.queue.size){
      const [asset]=this.queue.keys();
      this.queue.delete(asset);
      const promise=this.load(asset);
      this.working.set(asset,promise);
    }
  }
  async load(asset){
    const start=performance.now();
    const img=new Image();
    img.alt='';
    img.decoding='async';
    const [w,h]=assets[asset];
    img.width=w;img.height=h;
    let success=false;
    try{
      const ready=new Promise((resolve,reject)=>{
        img.onload=resolve;
        img.onerror=reject;
      });
      img.src=assetURL(asset);
      await ready;
      if(typeof img.decode==='function')await img.decode();
      const entry={img,bytes:w*h*4};
      this.ready.set(asset,entry);
      this.readyBytes+=entry.bytes;
      this.trim();
      trace.maxReadyBytes=Math.max(trace.maxReadyBytes,this.readyBytes);
      success=true;
    }catch{
      this.failed.set(asset,performance.now()+4000);
      analytics.emit('image_decode_failure',{ media_type:'photo' });
    }finally{
      this.working.delete(asset);
      record(trace.loads,{asset,ok:success,ms:rounded(performance.now()-start)});
      this.pump();
      mediaChanged=true;
      schedule();
    }
  }
  get(asset){
    const entry=this.ready.get(asset);
    if(!entry)return null;
    this.ready.delete(asset);
    this.ready.set(asset,entry);
    return entry.img;
  }
}
const media=new MediaCache();

const photoSlots=[...document.querySelectorAll('.plate')].map((el,i)=>({el,i,shot:-1}));
let front=null,back=null,lastPhotoEpoch=-1;
function release(slot){
  if(!slot)return;
  css(slot.el,'opacity','0');
  detach(slot.el);
  slot.shot=-1;
}
function clearPhotos(){
  photoSlots.forEach(release);
  front=null;back=null;
}
function paintPhoto(slot,t,op){
  if(!slot)return;
  const shot=shots[slot.shot];
  const p=cameraProgress(shot,t);
  const scale=reduce.matches?1:shot.s0+(shot.s1-shot.s0)*p;
  css(slot.el.firstChild,'transform',scale===1?'none':`scale(${rounded(scale)})`);
  css(slot.el,'opacity',String(rounded(op)));
}
function photos(t){
  if(lastPhotoEpoch!==epoch){
    clearPhotos();
    lastPhotoEpoch=epoch;
  }
  const wanted=shotAt(t);
  const target=shots[wanted];
  const photo=target&&media.get(target.asset);
  const previous=front&&shots[front.shot];
  // Change framing without moving a re-used decoded image to the other surface.
  if(photo&&wanted!==front?.shot&&target.asset===previous?.asset){
    front.shot=wanted;
    configurePhoto(front.el,photo,target);
  }else if(photo&&wanted!==front?.shot){
    if(back)release(back);
    back=front;
    front=photoSlots.find(slot=>slot!==back);
    front.shot=wanted;
    configurePhoto(front.el,photo,target);
    css(front.el,'zIndex','2');
    if(back)css(back.el,'zIndex','1');
    if(back&&t-shots[back.shot].b>fade){
      release(back);back=null;
    }
  }
  if(front?.shot===wanted&&target){
    const p=reduce.matches||!back?1:ease((t-target.a)/fade);
    paintPhoto(front,t,p);
    if(back){
      if(p===1){release(back);back=null;}
      else paintPhoto(back,t,1);
    }
    if(stage.dataset.photo!==target.mode)stage.dataset.photo=target.mode;
    photoEvent=p===1?'ready':'dissolve';
  }else{
    if(back){release(back);back=null;}
    if(front){
      const expiredAt=shots[front.shot].b;
      const p=reduce.matches?1:phase(t,expiredAt,fade);
      if(p===1){release(front);front=null;}
      else paintPhoto(front,t,target?1:1-ease(p));
    }
    if(!front&&stage.dataset.photo!=='plain')stage.dataset.photo='plain';
    photoEvent=target?'awaiting decode':'typography only';
  }
}
function configurePhoto(el,img,shot){
  if(el.className!=='plate')el.className='plate';
  css(img,'objectPosition',`${shot.x}% ${shot.y}%`);
  css(img,'transformOrigin',`${shot.ox??shot.x}% ${shot.oy??shot.y}%`);
  if(el.firstChild!==img)el.replaceChildren(img);
}
function priorities(t){
  const mode=specialMode(t);
  const ranked=[],pins=new Set();
  function add(asset,priority,keep=false){
    if(!asset)return;
    ranked.push([asset,priority]);
    if(keep)pins.add(asset);
  }
  const current=shots[shotAt(t)];
  add(current?.asset,0,true);
  if(front)add(shots[front.shot].asset,0,true);
  if(back)add(shots[back.shot].asset,0,true);
  if(mode==='archive'){
    const x=archiveIndex(t),center=Math.round(x);
    cards.years.forEach((asset,i)=>add(asset,.1+Math.abs(center-i)/10,true));
  }else if(t>=37.85&&t<41.516)cards.years.forEach((asset,i)=>add(asset,2+i/20,true));
  
  if(mode==='offers'||(t>=46.6&&t<49.328))cards.offerings.forEach(asset=>add(asset,1,true));
  shots.forEach(shot=>{if(shot.a>t&&shot.a-t<2.45)add(shot.asset,1.1+(shot.a-t),true);});
  ranked.sort((a,b)=>a[1]-b[1]);
  const unique=[...new Map(ranked.map(([asset,r])=>[asset,r])).entries()];
  media.update(unique,pins);
}

const specialPanels={calendar:$('#calendar'),archive:$('#archive'),offers:$('#offertory'),services:$('#services')};
const specialMode=t=>t>=30.551&&t<33.983?'calendar':t>=38.862&&t<41.516?'services':t>=41.516&&t<44.96?'archive':t>=49.328&&t<52.91?'offers':'';
function cardNodes(parent,count){
  return Array.from({length:count},()=>{
    const node=document.createElement('div');node.className='photo-card';parent.append(node);return node;
  });
}

const archiveSlots=cardNodes($('.archive-cards'),5);
const offerSlots=cardNodes($('#offertory'),4);
const digits=Array.from({length:4},()=>{
  const el=document.createElement('div');
  el.className='digit';
  el.innerHTML='<div class="half top"><span></span></div><div class="half bottom"><span></span></div><div class="half top flap"><span></span></div><div class="half bottom flap"><span></span></div>';
  $('#year').append(el);
  return [...el.children];
});
const yearWeights=Array.from({length:36},(_,k)=>.58+1.18*(Math.abs((k-17.5)/17.5))**2.1);
const yearTotal=yearWeights.reduce((a,b)=>a+b);
const yearTimes=[30.551];
yearWeights.forEach(w=>yearTimes.push(yearTimes.at(-1)+(32.930-30.551)*w/yearTotal));
yearTimes[36]=32.930;
function flip(t){
  const k=yearTimes.findLastIndex(x=>t>=x);
  const locked=k===36;
  const old=String(1990+k),next=String(1990+Math.min(k+1,36));
  const p=locked?1:phase(t,yearTimes[k],yearTimes[k+1]-yearTimes[k]);
  $('#year').dataset.year=old;
  digits.forEach(([top,bottom,frontFlap,backFlap],i)=>{
    const changed=old[i]!==next[i]&&!reduce.matches&&!locked;
    const assembly=reduce.matches?1:ease((t-30.551-i*.055)/.22);
    css(top.parentElement,'opacity',String(rounded(.15+.85*assembly)));
    content(top.firstChild,changed?next[i]:old[i]);
    content(bottom.firstChild,old[i]);
    content(frontFlap.firstChild,old[i]);content(backFlap.firstChild,next[i]);
    show(frontFlap,changed&&p<.5);show(backFlap,changed&&p>=.5);
    if(changed){
      css(frontFlap,'transform',`rotateX(${rounded(-180*p)}deg)`);
      css(backFlap,'transform',`rotateX(${rounded(180*(1-p))}deg)`);
    }
  });
  css($('#year'),'opacity',String(rounded(clamp((33.983-t)/.20))));
}
function setCard(slot,asset,opacity,transform,z){
  const img=opacity>.001&&media.get(asset);
  if(!img){
    css(slot,'opacity','0');
    detach(slot);
    return;
  }
  if(slot.firstChild!==img)slot.replaceChildren(img);
  css(img,'transform','none');
  css(slot,'opacity',String(rounded(opacity)));
  css(slot,'transform',transform);
  css(slot,'zIndex',String(z));
}
function archiveIndex(t){
  return t<42.563?clamp((t-41.516)/1.047):1+phase(t,42.563,1.437)*15;
}
function special(t){
  const mode=specialMode(t);
  if(mode!==specialEvent){
    for(const [id,panel] of Object.entries(specialPanels))show(panel,id===mode);
    [...archiveSlots,...offerSlots].forEach(detach);
    specialEvent=mode;
  }
  if(mode==='calendar'){
    flip(t);

  }else if(mode==='archive'){
    const x=reduce.matches?Math.round(archiveIndex(t)):archiveIndex(t);
    const enter=reduce.matches?1:ease((t-41.516)/.34);
    const recede=reduce.matches?1:1-ease((t-44.25)/.71);
    const visible=years.map((_,i)=>i).filter(i=>Math.abs(i-x)<2.45);
    // Reuse slots by identity so that adjacent archive cards never swap DOM positions.
    const remaining=[...visible];
    const allocation=archiveSlots.map(slot=>{
      const i=remaining.findIndex(v=>String(v)===slot.dataset.index);
      return i<0?null:remaining.splice(i,1)[0];
    });
    archiveSlots.forEach((slot,i)=>{
      const index=allocation[i]??remaining.shift();
      slot.dataset.index=index??'';
      if(index===undefined){
        detach(slot);
        css(slot,'opacity','0');
        return;
      }
      const delta=index-x,dist=Math.abs(delta);
      const z=Math.max(.48,1-dist*.13)*(.65+.35*recede);
      const transform=`translate3d(${rounded(delta*28)}%,${rounded(dist*3+(1-recede)*25)}%,${rounded(-dist*48)}px) rotateY(${reduce.matches?0:rounded(clamp(-delta*10,-27,27))}deg) rotateZ(${reduce.matches?0:rounded(clamp(delta*4,-10,10))}deg) scale(${rounded(z)})`;
      setCard(slot,cards.years[index],clamp(2.45-dist)*enter*recede,transform,5000-Math.round(dist*1000));
    });
    const position=Math.round(x);
    content(archiveYear,String(years[position]));
    content(archiveCount,String(position+1).padStart(2,'0')+' / '+String(years.length));
    css($('#yearMark'),'opacity',String(rounded(enter*recede)));
  }else if(mode==='offers'){
    const x=reduce.matches?Math.round(phase(t,49.328,2.85)*3):phase(t,49.328,2.85)*3;
    offerSlots.forEach((slot,i)=>{
      const delta=i-x,dist=Math.abs(delta);
      setCard(slot,cards.offerings[i],clamp(1.7-dist*.52)*ease((t-49.328)/.25),`translate3d(${rounded(delta*14)}%,${rounded(delta*20)}%,${rounded(-dist*70)}px) rotateZ(${reduce.matches?0:rounded(delta*7)}deg) scale(${rounded(Math.max(.62,1-dist*.13))})`,80-Math.round(dist*10));
    });
  }else if(mode==='services'){
    const p=phase(t,38.862,2.654);
    const q=reduce.matches?Number(p>=.51):ease((t-39.99)/.54);
    const [a,b]=$('#services').children;
    css(a,'transform',reduce.matches?'none':`perspective(650px) rotateX(${rounded(-q*30)}deg) translateY(${rounded(-q*8)}cqw) scale(${rounded(1-.24*q)})`);
    css(b,'transform',reduce.matches?'none':`perspective(650px) rotateX(${rounded((1-q)*32)}deg) translateY(${rounded(-q*8)}cqw) scale(${rounded(.76+.24*q)})`);
    a.classList.toggle('time-selected',q<.5);
    b.classList.toggle('time-selected',q>=.5);
  }
}
const slots=Array.from({length:7},()=>{
  const node=document.createElement('div');
  words.append(node);
  return {node,tokens:[],text:null,role:null,brand:null,accentScene:-1,accents:[]};
});
const setLine=(slot,role,text)=>{
  if(slot.role===role&&slot.text===text)return;
  slot.role=role;slot.text=text;slot.tokens=[];slot.brand=null;slot.accentScene=-1;
  slot.node.className='line '+role;
  slot.node.replaceChildren();
  if(role.includes('tamil'))slot.node.lang='ta';
  else slot.node.removeAttribute('lang');
  if(role==='brand'||role==='closingBrand'){
    slot.brand=text.split(' ').map(part=>{
      const span=document.createElement('span');span.className='brand-part';
      const lead=document.createElement('b');lead.textContent=part[0];
      const rest=document.createElement('span');rest.className='brand-tail';rest.textContent=part.slice(1);
      span.append(lead,rest);slot.node.append(span,' ');
      return rest;
    });
  }else if(role.includes('tamil')){
    content(slot.node,text);
  }else{
    text.split(/(\s+)/).forEach(part=>{
      if(!part.trim()){slot.node.append(part);return;}
      const word=document.createElement('span');
      const key=/^(COURAGE|BEYOND|STORM|BORSCHE)$/i.test(part.replace(/[^A-Za-z]/g,''));
      word.className=key?'word semantic':'word';word.textContent=part;
      slot.tokens.push(word);slot.node.append(word);
    });
  }
};
const line=(role,text,at,family='glide',opts={})=>({role,text,at,family,...opts});
function authored(source,opts={}){
  return line(source.role,source.text,source.at,'glide',opts);
}
const churchFade=[9.72,13.14];
const reducedChurchFade=[9.72,11.22];
function typographyPlan(index,t){
  const cue=cues[index],s=cue.lines;
  if(index===0)return ['logo',s.map((l,i)=>authored(l,{family:i===3?'focus':'strike'}))];
  if(index===1||index===2){
    const identity=cues[1].lines;
    const intro=cues[2].lines[0];
    const fade=reduce.matches?reducedChurchFade:churchFade;
    return ['openingIdentity',[
      line('brand',identity[0].text,identity[0].at,'still',{morph:true,reserve:true}),
      line('churchName',identity[1].text,identity[1].at,'still',{reserve:true,fade,until:fade[1]}),
      line('churchPlace',identity[2].text,identity[2].at,'still',{reserve:true,fade,until:fade[1]}),
      line('presents',intro.text,intro.at,'present',{reserve:true}),
    ]];
  }
  if(index===3)return ['',s.map((l,i)=>authored(l,{family:i===0?'depth':'strike'}))];
  if(index===4)return ['ritual',s.map((l,i)=>authored(l,{family:i===0?'focus':'depth'}))];
  if(index===5){
    return ['ritual',s.map((l,i)=>authored(l,{family:['flight','reverse','strike','depth','flight','focus'][i],until:s[i+1]?.at}))];
  }
  if(index===6)return ['calendarText',s.map((l,i)=>authored(l,{until:i<2?31.478:undefined,family:i===3?'challenge':'focus',role:i===3?'hero challenge':l.role}))];
  if(index===7||index===8)return ['comparison',s.map((l,i)=>authored(l,{family:i%2?'reverse':'flight'}))];
  if(index===9)return ['serviceText',[]];
  if(index===10)return ['archiveText',s.map((l,i)=>authored(l,{until:i===0?42.563:undefined,family:'focus'}))];
  if(index===11)return ['prime',[authored(s[0],{family:'confrontation'})]];
  if(index===12){
    if(t<52.91)return ['offeringType',[
      line('hero offeringAnchor','GENEROUS',49.328,'depth'),
      line('small offeringConnector','in',49.49,'focus'),
      line('hero offeringAnchor','OFFERINGS',49.62,'challenge')
    ]];
    return ['moralQuestion',s.slice(1).map((l,i)=>authored(l,{until:i===0?54.865:undefined,family:'challenge',role:'question challenge'}))];
  }
  if(index===13){
    if(t<59.954)return ['weights',[authored(s[0],{family:'challenge',role:'question challenge'}),authored(s[2],{family:'still'})]];
    return ['weights',[
      line('quote','JUSTICE',59.954,'strike',{mutedAt:60.324}),
      line('quote','MERCY',60.324,'reverse',{mutedAt:60.694}),
      line('quote','FAITHFULNESS',60.694,'depth'),
      authored(s[2],{family:'still'}),
    ]];
  }
  if(index===14){
    if(t>=65.950)return ['featureType curtainType',[
      line('lead','Discover what happens',65.950,'focus'),
      line('mainWord','BEHIND THE SCENES',65.950,'depth'),
    ]];
    if(t>=62.947)return ['featureType',[
      line('lead','Look',62.947,'flight',{until:64.12,reserve:true}),
      line('mainWord','BEYOND',62.947,'strike'),
      line('endWords',t<64.12?'the celebrations':'the appearances',t<64.12?62.947:64.12,'reverse'),
    ]];
    return ['adventInterlude',[authored(s[0],{family:'depth',role:'hero'})]];
  }
  if(index===20){
    if(t<s[1].at)return ['graceType',[
      line('hero salvation','SALVATION',s[0].at,'depth'),
      line('hero grace','through GRACE',87.51,'focus'),
      line('hero negation','NOT',87.86,'challenge'),
      line('display burden','inherited burdens',88.10,'still'),
      authored(s[2],{family:'still'})
    ]];
    return ['freedomType',[
      authored(s[1],{family:'focus',role:'display freedom'}),
      authored(s[2],{family:'still'})
    ]];
  }
  if(index>=15&&index<=21){
    const layout=index===21?'courage':index===15?'churchIntro':'historical';
    return [layout,s.map((l,i)=>authored(l,{family:l.role==='small'?'still':index===21&&i===1?'challenge':i===0?'focus':'depth'}))];
  }
  if(index===22||index===23){
    const borsche=index===23;
    const name=s.find(l=>l.role==='name');
    const descriptor=s.slice(borsche?1:2);
    const release=descriptor[1].at-.30;
    const current=t>=descriptor[1].at?descriptor[1]:descriptor[0];
    const list=[line('name',name.text,name.at,borsche?'depth':'strike',{recede:release,until:descriptor[1].at+.09,reserve:true})];
    if(!borsche)list.push(line('intro',s[0].text,s[0].at,'focus',{until:descriptor[0].at,reserve:true}));
    list.push(line('descriptor'+(current===descriptor[1]?' replacement':''),current.text,current.at,current===descriptor[1]?'flight':'glide',{reserve:true}));
    return ['nameScene'+(borsche?' borsche':''),list];
  }
  if(index===24){
    return ['characters',[
      authored(s[0],{family:'flight',until:s[1].at}),
      authored(s[1],{family:'focus',until:s[2].at+.78}),
      authored(s[2],{family:'strike'}),
    ]];
  }
  if(index===25)return ['characters',s.map(l=>authored(l,{family:'focus'}))];
  if(index>=26&&index<=28)return ['manifesto',s.map(l=>authored(l,{
    family:l.role==='hero'?(index===26?'impactThink':index===27?'impactQuestion':'impactParticipate'):'focus',
    role:l.role+(index===28?' long':''),
  }))];
  if(index>=29){
    return [index===31?'finale':index===30?'characters finale concluding':'characters finale',s.map((l,i)=>authored(l,{
      role:index===31&&i===3?'closingBrand':l.role,
      family:index===31&&i===3?'still':i%2?'depth':'focus',
      morph:index===31&&i===3,
    }))];
  }
  return ['',s.map(l=>authored(l))];
}
function letterTransform(family,p,i){
  const d=1-ease(p);
  if(d<=.001||family==='still')return 'none';
  if(family==='impactThink')return `perspective(940px) translateZ(${rounded(110*d)}px) scale(${rounded(1-.065*d)})`;
  if(family==='impactQuestion')return `perspective(880px) translateY(${rounded(.22*d)}em) rotateY(${rounded(-32*d)}deg) translateZ(${rounded(-83*d)}px)`;
  if(family==='impactParticipate')return `perspective(1000px) translateY(${rounded(-.14*d)}em) translateZ(${rounded(66*d)}px)`;
  if(family==='present')return `translateY(${rounded(46*(1-smoothstep(p**1.5)))}cqw)`;
  if(family==='confrontation')return `perspective(1000px) translateZ(${rounded(-160*d)}px) translateY(${rounded(.20*d)}em)`;
  if(family==='challenge')return `perspective(1000px) translateZ(${rounded(86*d)}px) translateY(${rounded(.12*d)}em) scale(${rounded(.93+.07*(1-d))})`;
  if(family==='strike')return `translateY(${rounded(-.07*d)}em) scale(${rounded(1+.11*d)}) rotate(${rounded(-5*d)}deg)`;
  if(family==='depth')return `perspective(760px) translate3d(0,${rounded(.21*d)}em,${rounded(-105*d)}px) rotateX(${rounded(30*d)}deg)`;
  if(family==='flight'||family==='reverse'){
    const side=family==='reverse'?1:-1;
    return `perspective(760px) translate3d(${rounded(side*.64*d)}em,${rounded(.33*d)}em,${rounded(-42*d)}px) rotateY(${rounded(side*29*d)}deg) rotateZ(${rounded(side*(i%2?7:4)*d)}deg)`;
  }
  if(family==='focus')return `scale(${rounded(1-.09*d)}) translateY(${rounded(.08*d)}em)`;
  return `translateY(${rounded(.34*d)}em) rotate(${rounded(4*d)}deg)`;
}
function paintTypography(index,t){
  const [layout,list]=typographyPlan(index,t);
  if(typography.className!==layout)typography.className=layout;
  visibleNarration=index===9?cues[9].lines.map(l=>l.text):[];
  letterEvent='reading';
  if(index===21)letterEvent='protected courage hold';
  if(index===11)letterEvent='protected confrontation hold';
  for(let i=0;i<slots.length;i++){
    const slot=slots[i],item=list[i];
    if(!item){
      show(slot.node,false);
      continue;
    }
    setLine(slot,item.role,item.text);
    const visible=t>=item.at&&(item.until===undefined||t<item.until);
    show(slot.node,visible||Boolean(item.reserve));
    if(!visible){
      css(slot.node,'opacity','0');css(slot.node,'visibility','hidden');
      continue;
    }
    css(slot.node,'visibility','visible');
    visibleNarration.push(item.text);
    let opacity=item.fade?1-smoothstep(phase(t,item.fade[0],item.fade[1]-item.fade[0])):1;
    if(item.mutedAt!==undefined&&t>=item.mutedAt)opacity=.72;
    const recede=item.recede!==undefined?phase(t,item.recede,.39):0;
    if(recede>0)opacity*=1-.86*ease(recede);
    
    css(slot.node,'opacity',String(rounded(opacity)));
    const elapsed=t-item.at;
    if(slot.brand){
      const p=reduce.matches||!item.morph?1:ease(elapsed/1.05);
      if(p<1)letterEvent='brand transformation';
      slot.brand.forEach(suffix=>{
        css(suffix,'maxWidth',p===1?'none':`${rounded(p*5.4)}em`);
        css(suffix,'opacity',String(rounded(p)));
      });
    }
    const accentScene=item.role==='churchName'||item.role==='churchPlace'?1:index;
    if(slot.accentScene!==accentScene){
      slot.accentScene=accentScene;
      slot.accents=accentWords(accentScene,slot.tokens.map(token=>token.textContent));
      slot.tokens.forEach((token,index)=>{
        const accent=slot.accents[index];
        if(accent)token.dataset.accent=accent.mode;
        else token.removeAttribute('data-accent');
      });
    }
    const stagger=Math.min(currentMotion.step??.041,.27/Math.max(1,slot.tokens.length-1));
    for(let j=0;j<slot.tokens.length;j++){
      const token=slot.tokens[j];
      const delay=item.family==='reverse'?slot.tokens.length-1-j:j;
      const motionDuration=item.family==='present'?4.18:item.family==='confrontation'?.58:.31;
      const p=reduce.matches||item.family==='still'?1:phase(elapsed,delay*stagger,motionDuration);
      if(p<1)letterEvent=item.family;
      const motion=recede>0&&!reduce.matches?`perspective(760px) translate3d(0,${rounded(-.18*recede)}em,${rounded(-100*recede)}px) scale(${rounded(1-.16*recede)})`:letterTransform(item.family,p,j);
      const emphasis=wordCue(currentMotion,token.textContent);
      const accent=slot.accents[j];
      if(accent){
        const from=(accent.from??item.at+.16)+(accent.mode==='sequence'?.095*accent.offset:0);
        const fill=t<from||(accent.until!=null&&t>=accent.until)?0:reduce.matches?1:ease((t-from)/(accent.mode==='press'?.12:.24));
        const value=String(rounded(fill));
        if(token.style.getPropertyValue('--accent-fill')!==value)token.style.setProperty('--accent-fill',value);
        token.classList.toggle('accent-solid',fill>=.95);
      }
      const gain=emphasis&&!reduce.matches?1+.027*Math.sin(Math.PI*emphasis.level):1;
      const rest=motion==='none'?'':motion;
      css(token,'transform',gain===1?motion:`${rest} scale(${rounded(gain)})`.trim());
      const opacityProgress=item.family==='present'?ease(elapsed/.34):ease(p);
      css(token,'opacity',p===1?'1':String(rounded(.28+.72*opacityProgress)));
    }
  }
}

const currentTime=()=>captureTime??pendingSeek??(music.currentTime||0);
const format=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
function syncUI(t,force=false){
  if(!force&&Math.abs(t-lastControl)<.10)return;
  lastControl=t;
  if(!seek.matches(':active'))seek.value=String(Math.min(duration,t));
  content($('#clock'),format(t)+' / '+format(duration));
  $('#jump').value=String(acts.findLast(a=>t>=a)??0);
  content(play,music.paused?'Play':'Pause');
}
function paintInteraction(t){
  const gesture=currentMotion.pointer;
  show(pointer,Boolean(gesture));
  if(gesture){
    const size=gesture.press?.78:1;
    css(pointer,'transform',`translate3d(${rounded(gesture.x)}cqw,${rounded(gesture.y)}cqh,0) scale(${size})`);
    css(pointer,'opacity',String(rounded(gesture.opacity)));
    pointer.dataset.pressed=String(gesture.press);
  }
  const canEngage=active&&captureTime===null&&t>=132.137;
  show(engagement,canEngage);
  show(musicCredit,t>=131.172);
  if(canEngage)engagementButtons.forEach((button,i)=>{
    const progress=reduce.matches?1:ease((t-132.137-i*.075)/.30);
    css(button,'opacity',String(rounded(.49+.51*progress)));
    css(button,'transform',progress===1?'none':`translateY(${rounded((1-progress)*.46)}em) scale(${rounded(.92+.08*progress)})`);
  });
}
function render(time){
  const t=clamp(time,0,duration-.00002);
  const index=cueAt(t);
  if(index<0)return;
  currentMotion=motionState(index,t,reduce.matches);
  priorities(t);
  if(index===20&&scene!==20)clearPhotos();
  photos(t);
  special(t);
  paintTypography(index,t);
  paintInteraction(t);
  if(scene!==index){
    scene=index;
    stage.dataset.scene=String(index+1);
    record(trace.events,{type:'scene',scene:index+1,audio:rounded(time),wall:rounded(performance.now()-startedAt)});
  }
  visualTime=t;
  stage.dataset.act=String(acts.findLastIndex(a=>t>=a)+1);
  renderCount++;
}
let lastPanel=0;
let frameStats={peakWorkMs:0,dropped:0,budgetMs:16.667,frames:0};
const frameGaps=[];
function scheduler(now){
  request=0;
  const live=active&&!music.paused&&!ended&&captureTime===null;
  const t=clamp(currentTime(),0,duration);
  const begin=performance.now();
  if(live&&lastTick){
    const gap=now-lastTick;
    if(frameGaps.length<60&&gap<35){
      frameGaps.push(gap);
      if(frameGaps.length%15===0)frameStats.budgetMs=[...frameGaps].sort((a,b)=>a-b)[Math.floor(frameGaps.length/2)];
    }
    frameStats.dropped+=Math.max(0,Math.round(gap/frameStats.budgetMs)-1);
  }
  const gap=live&&lastTick?now-lastTick:0;
  lastTick=live?now:0;
  if(t!==wasDrawn||!live||mediaChanged){
    render(t);
    wasDrawn=t;
  }
  mediaChanged=false;
  syncUI(t);
  const work=performance.now()-begin;
  if(live){
    analytics.frame(t,Number(stage.dataset.act),scene+1,visibleNarration,gap,work);
    frameStats.frames++;
    frameStats.peakWorkMs=Math.max(frameStats.peakWorkMs,work);
    if(meters)record(trace.frames,{scene:scene+1,audio:rounded(t),visual:rounded(visualTime),work:rounded(work),gap:rounded(gap),asset:photosState().asset,image:photoEvent,animation:letterEvent},18000);
  }
  if(t>=duration&&active&&!ended&&captureTime===null){
    finishPlayback();
  }
  if(meters&&now-lastPanel>185)updateDiagnostic();
  if(live&&!ended)schedule();
}
function schedule(){
  if(!request)request=requestAnimationFrame(scheduler);
}
function showControls(){
  if(!active)return;
  if(currentTime()>=132.137){show(controls,false);return;}
  show(controls,true);controls.classList.remove('concealed');clearTimeout(hideTimer);
  if(!music.paused&&!controls.matches(':focus-within'))hideTimer=setTimeout(()=>controls.classList.add('concealed'),2750);
}
function finishPlayback(){
  if(ended)return;
  ended=true;
  analytics.finish(duration);
  if(!music.paused)music.pause();
  syncUI(duration,true);
  showControls();
  schedule();
}
function seekTo(time, track=true){
  if(track)analytics.markSeek(currentTime(),time);
  const t=clamp(time,0,duration);
  epoch++;
  captureTime=null;
  ended=false;
  if(music.readyState>=1){
    if(Math.abs(music.currentTime-t)>.00005)music.currentTime=t;
    pendingSeek=null;
  }else{
    pendingSeek=t;
  }
  clearPhotos();
  wasDrawn=-1;
  syncUI(t,true);
  showControls();
  schedule();
}
async function start(replay=false){
  if(replay||ended||music.ended){analytics.beginReplay();seekTo(0,false);}
  try{
    const gesture=performance.now();
    const first=!active;
    active=true;
    await music.play();
    analytics.playedAudio();
    show($('#welcome'),false);
    errorText('');
    if(first&&meters){trace.gestureToPlayMs=rounded(performance.now()-gesture);trace.navigationToPlayMs=rounded(performance.now()-startedAt);}
    showControls();
    schedule();
  }catch{
    active=false;
    analytics.emit('playback_error',{ error_kind:'start' });
    analytics.emit('audio_failed',{ error_kind:'start' });
    errorText('Playback could not start. Select Play teaser to try again.');
  }
}
function requestFull() {
  analytics.emit('fullscreen_attempt');
  if (!document.fullscreenEnabled || !stage.requestFullscreen) {
    analytics.emit('fullscreen_failure',{ reason:'unsupported' });
    return;
  }
  try {
    Promise.resolve(stage.requestFullscreen()).then(
      ()=>{},
      ()=>analytics.emit('fullscreen_failure',{ reason:'denied' })
    );
  } catch { analytics.emit('fullscreen_failure',{ reason:'denied' }); }
}
$('#start').addEventListener('click',()=>{
  analytics.emit('play_click');
  start();
  requestFull();
});
$('#finalReplay').addEventListener('click',()=>start(true));
play.addEventListener('click',()=>music.paused?start():music.pause());
$('#replay').addEventListener('click',()=>start(true));
let scrubStart=null;
seek.addEventListener('input',()=>{scrubStart??=visualTime;seekTo(Number(seek.value),false);});
seek.addEventListener('change',()=>{analytics.markSeek(scrubStart??visualTime,Number(seek.value));scrubStart=null;});
$('#jump').addEventListener('change',()=>seekTo(Number($('#jump').value)));
$('#mute').addEventListener('click',()=>{
  music.muted=!music.muted;
  content($('#mute'),music.muted?'Unmute':'Mute');
  $('#mute').setAttribute('aria-pressed',String(music.muted));
  analytics.emit(music.muted?'audio_muted':'audio_unmuted');
});
const full=$('#full');
if(!document.fullscreenEnabled)show(full,false);
else full.addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else requestFull();
  }catch{errorText('Fullscreen is unavailable in this browser.');}
});
document.addEventListener('fullscreenchange',()=>{
  content(full,document.fullscreenElement?'Exit full':'Full');
  analytics.emit(document.fullscreenElement?'fullscreen_entered':'fullscreen_exited');
  schedule();
});
document.addEventListener('keydown',event=>{
  if(event.code==='Space'&&!['BUTTON','SELECT','INPUT'].includes(document.activeElement.tagName)){
    event.preventDefault();
    if(music.paused)start();else music.pause();
  }
});
['pointerdown','pointermove','focusin','focusout'].forEach(event=>stage.addEventListener(event,showControls));
music.addEventListener('loadedmetadata',()=>{if(pendingSeek!==null)seekTo(pendingSeek);schedule();});
music.addEventListener('error',()=>{
  const fields={error_kind:'media',code:music.error?.code||0};
  analytics.emit('playback_error',fields);analytics.emit('audio_failed',fields);
  errorText('The audio track could not be opened.');
});
for(const name of ['play','pause','seeking','seeked','ended','waiting','playing']){
  music.addEventListener(name,()=>{
    record(trace.events,{type:name,audio:rounded(music.currentTime),wall:rounded(performance.now()-startedAt)});
    if(name==='ended')finishPlayback();
    if(name==='pause'&&!ended&&active&&captureTime===null)analytics.markPause();
    if(name==='seeking'||name==='waiting')analytics.interrupt();
    if(name==='seeking'&&active&&Math.abs(music.currentTime-visualTime)>.26){
      epoch++;
      clearPhotos();
      wasDrawn=-1;
    }
    if(name==='pause'||name==='play'||name==='ended')syncUI(currentTime(),true);
    showControls();schedule();
  });
}
document.addEventListener('visibilitychange',()=>{lastTick=0;analytics.interrupt();if(!document.hidden)schedule();});
reduce.addEventListener?.('change',schedule);
window.addEventListener('resize',schedule);


function photosState(){
  const index=shotAt(visualTime),target=shots[index];
  return {asset:target?.asset??null,readiness:photoEvent,drawn:front?shots[front.shot].asset:null,outgoing:back?shots[back.shot].asset:null,
    pending:media.working.size,decoded:media.ready.size,bytes:media.readyBytes,maxBytes:trace.maxReadyBytes};
}
function diagnosticSnapshot(){
  return {scene:scene+1,act:Number(stage.dataset.act),audioTime:rounded(music.currentTime),visualTime:rounded(visualTime),duration:music.duration,
    viewport:{width:innerWidth,height:innerHeight},typography:letterEvent,narration:[...visibleNarration],special:specialEvent,assets:photosState(),frames:{...frameStats},longTasks:trace.longTasks.length,
    year:$('#year').dataset.year??null,archive:archiveYear.textContent,archiveCount:archiveCount.textContent,motion:currentMotion?.name,pointer:currentMotion?.pointer??null,mode:reduce.matches?'reduced':'normal',renderCount,active:active&&!music.paused};
}
let diagnosticReadout,diagnosticPanel;
function updateDiagnostic(){
  lastPanel=performance.now();
  if(!diagnosticReadout||diagnosticPanel.hidden)return;
  const d=diagnosticSnapshot();
  content(diagnosticReadout,`Act ${d.act} · Scene ${d.scene}
Audio ${d.audioTime.toFixed(3)} · Visual ${d.visualTime.toFixed(3)}
${d.typography} · ${d.special||'no special'}
Image ${d.assets.readiness} · ${d.assets.drawn||'none'}
Decode queue ${d.assets.pending} · ${(d.assets.bytes/1048576).toFixed(1)} MiB cached
Frames ${d.frames.frames} · missed ${d.frames.dropped} · max work ${d.frames.peakWorkMs.toFixed(1)} ms`);
}
async function captureFrame(t,wait=2200){
  music.pause();
  captureTime=clamp(t,0,duration);
  active=true;
  show($('#welcome'),false);show(controls,false);
  if(diagnosticPanel)show(diagnosticPanel,false);
  if(captureTime<visualTime||captureTime-visualTime>.25)epoch++;
  priorities(captureTime);
  const wanted=shots[shotAt(captureTime)]?.asset;
  const mode=specialMode(captureTime);
  const objects=mode==='archive'?cards.years:mode==='offers'?cards.offerings:[];
  const need=[...objects,...(wanted?[wanted]:[])];
  const start=performance.now();
  while(need.some(asset=>!media.ready.has(asset))&&performance.now()-start<wait){
    await new Promise(resolve=>setTimeout(resolve,18));
  }
  render(captureTime);
  wasDrawn=captureTime;
  return diagnosticSnapshot();
}
if(meters){
  diagnosticPanel=document.createElement('details');
  diagnosticPanel.id='diagnostic';
  diagnosticPanel.innerHTML='<summary>Diagnostics</summary><pre></pre><button type="button">Save log</button>';
  stage.append(diagnosticPanel);
  diagnosticReadout=diagnosticPanel.querySelector('pre');
  diagnosticPanel.addEventListener('toggle',updateDiagnostic);
  diagnosticPanel.querySelector('button').addEventListener('click',()=>{
    const blob=new Blob([JSON.stringify({snapshot:diagnosticSnapshot(),trace},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;link.download='btv-v03-colour-diagnostics.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    new PerformanceObserver(list=>{
      for(const event of list.getEntries())record(trace.longTasks,{start:rounded(event.startTime),ms:rounded(event.duration)});
    }).observe({type:'longtask',buffered:true});
  }
  window.BTV_DIAGNOSTICS=Object.freeze({snapshot:diagnosticSnapshot,log:()=>trace,captureFrame});
}
schedule();









