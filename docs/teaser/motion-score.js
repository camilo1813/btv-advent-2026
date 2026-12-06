/* The motion score is sampled from the same audio time as the pictures and text. */
const clamp=value=>Math.min(1,Math.max(0,value));
const smooth=p=>{const x=clamp(p);return x*x*(3-2*x);};
const at=(from,to,words,kind='emphasis')=>({from,to,words:new Set(words.split(' ')),kind});
const cue=(name,description,options={})=>({name,description,windows:[],...options});

export const score=[
  cue('assembled identity','B, T, V and ORIGINAL assemble on their original marks.'),
  cue('continuing brand','The existing letter transformation hands attention to the church identity.'),
  cue('identity confirmation','PRESENTS joins the continuing church and brand composition.'),
  cue('declaration','The year makes room for the full Advent title in a strong reading hold.',{step:.049,windows:[at(16.2,19.7,'ADVENT NEW')]}),
  cue('arrival','The foreground sentence builds progressively over a stable photographic plane.',{step:.055}),
  cue('gesture-led rhythm','Ritual cues alternate the reading direction, then settle before the next photograph.',{step:.047}),
  cue('paper selection','A scripted pointer selects the calendar while the original flaps assemble and turn; the question advances when the cue changes.',{
    windows:[at(31.48,33.94,'WE','emphasis')],
    cursor:[[30.72,21,54],[31.08,34,62],[31.27,36,63],[31.54,41,58],[31.75,57,61],[31.86,57,61],[32.13,66,57]],
    press:[31.22,31.75]
  }),
  cue('opposing selections','Food alternatives stay in one split phrase; focus travels from the first to the second without hiding either.',{
    step:.05,windows:[at(34.37,35.10,'CHICKEN GRAVY','select'),at(35.27,36.82,'MUTTON BIRIYANI','select')],
    cursor:[[34.09,19,37],[34.43,31,44],[34.69,31,44],[35.24,62,51],[35.45,72,55],[35.62,72,55],[35.94,80,58]],press:[34.43,35.45]
  }),
  cue('word handover','Hymns stays present as the later Lyrics cue receives the selected emphasis.',{
    step:.049,windows:[at(37.23,37.91,'HYMNS'),at(37.99,38.83,'LYRICS','select')],
    cursor:[[37.48,31,45],[37.80,40,49],[38.05,65,54],[38.23,72,56],[38.48,72,56]],press:[38.23]
  }),
  cue('timing comparison','A pointer visits both time cards. The existing service transition reads as a change of selection.',{
    cursor:[[38.99,16,32],[39.30,27,43],[39.51,34,43],[39.90,45,48],[40.23,62,61],[40.45,72,64],[40.64,78,66]],press:[39.51,40.45]
  }),
  cue('browsed archive','Two revised readings accompany the chronological deck and its position counter. The film then cuts to the Christ confrontation.'),
  cue('protected confrontation','The approved Christ confrontation remains image-free and untouched.'),
  cue('offering and response','The existing offertory covers progress in depth before the questions claim their own still beats.',{
    windows:[at(53.3,54.65,'INJUSTICE'),at(55.15,56.62,'ENOUGH')]}),
  cue('scripture selections','The scripture anchor stays readable, then each weightier matter takes a separate impact.',{
    windows:[at(57.49,59.72,'PHARISEES','select'),at(59.96,60.31,'JUSTICE'),at(60.33,60.68,'MERCY'),at(60.70,61.28,'FAITHFULNESS')]}),
  cue('hinge and reveal','BEYOND stays in place across complement changes. A scripted press cues the curtain camera move.',{
    windows:[at(63.24,65.91,'BEYOND'),at(66.56,68.66,'BEHIND SCENES')],
    cursor:[[65.97,22,36],[66.28,43,42],[66.46,55,44],[66.56,55,44],[66.89,64,48],[67.07,68,51]],press:[66.46]
  }),
  cue('Peter opening','The text-only historical opening remains, with a selective Peter emphasis.',{step:.048,windows:[at(69.2,71.35,'PETER')]}),
  cue('Council staging','Historical photography eases into a delayed, shallow move under the progressive Council wording.',{step:.05,windows:[at(75.50,77.85,'COUNCIL JERUSALEM')]}),
  cue('historical proposition','The first phrase settles before the contextual RELIGIOUS emphasis.',{step:.046,windows:[at(78.71,81.53,'RELIGIOUS')]}),
  cue('responsive history','The question stays visible while PAUL and BARNABAS receive a contextual emphasis.',{step:.045,windows:[at(83.47,84.70,'PAUL BARNABAS')]}),
  cue('standalone action','Peter’s action takes one selective emphasis over the retained historical portrait.',{step:.05,windows:[at(85.30,87.08,'QUESTION')]}),
  cue('grace and tradition','The later phrase remains readable as attention passes to GRACE and then TRADITION.',{
    step:.04,windows:[at(87.9,89.30,'GRACE'),at(90.0,91.75,'TRADITION')]}),
  cue('protected courage reveal','Church imagery and prayerful reading hold are retained, with a restrained courage emphasis.',{windows:[at(95.25,97.22,'COURAGE')]}),
  cue('Storm name to personality','The stable name reveal yields in depth to the curiosity wording.',{step:.047,windows:[at(101.38,103.70,'CURIOSITY')]}),
  cue('Borsche name to personality','The name gives way to the two distinct RUSTY and THOUGHT beats without layout jumping.',{
    step:.046,windows:[at(107.85,109.15,'RUSTY'),at(109.35,110.55,'THOUGHT')]}),
  cue('two perspectives','The two thoughts remain independently readable as the second advances.',{step:.045,windows:[at(113.68,116.40,'SHOULD NOT')]}),
  cue('reflection','The supporting scene stays visible while emphasis travels to INHERITED.',{step:.045,windows:[at(117.17,119.08,'INHERITED')]}),
  cue('Think impact','THINK takes a single controlled foreground depth strike.',{windows:[at(119.55,121.85,'THINK')]}),
  cue('Question perspective','QUESTION uses a deliberate perspective turn before a fixed hold.',{windows:[at(122.35,124.02,'QUESTION')]}),
  cue('Participate hold','PARTICIPATE advances on one line then holds without clipping.',{windows:[at(124.49,126.72,'PARTICIPATE')]}),
  cue('comic title assembly','The title hierarchy builds from its existing editorial beats.',{step:.052}),
  cue('release preparation','Release date settles in place while the support wording completes.',{step:.043}),
  cue('real engagement assembly','The final BTV card holds while the real Like, Share and Replay controls assemble. No simulated click can trigger them.')
];
const norm=token=>token.replace(/[^A-Za-z]+/g,'').toUpperCase();
export function motionState(index,t,reduced){
  const s=score[index];
  let selected=null;
  for(const window of s.windows){
    if(t>=window.from&&t<window.to){
      selected={...window,level:reduced?1:smooth((t-window.from)/.14)};
      break;
    }
  }
  let pointer=null;
  const route=s.cursor;
  if(!reduced&&route&&t>=route[0][0]&&t<route.at(-1)[0]){
    let j=1;
    while(t>=route[j][0])j++;
    const [a,x,y]=route[j-1], [b,nextX,nextY]=route[j];
    const p=smooth((t-a)/(b-a));
    const press=s.press.some(mark=>t>=mark&&t<mark+.13);
    pointer={
      x:x+(nextX-x)*p,y:y+(nextY-y)*p,press,
      opacity:Math.min(smooth((t-route[0][0])/.14),smooth((route.at(-1)[0]-t)/.15))
    };
  }
  return {name:s.name,step:s.step,selected,pointer};
}
export function wordCue(state,token){
  return state.selected?.words.has(norm(token))?state.selected:null;
}
export function cameraProgress(shot,t){
  const progress=clamp((t-shot.a)/(shot.b-shot.a));
  if(shot.mode==='curtain')return .25*progress+.75*smooth((t-66.46)/1.95);
  if(shot.mode==='churchPortrait')return smooth((t-shot.a)/2.72);
  if(shot.asset.includes('council'))return smooth((progress-.14)/.86);
  return progress;
}
