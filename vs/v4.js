/* ============================================================
   딱멈춰 v4 — 화이트 스트릿 2.5D
   단일 스크립트 · 외부 라이브러리 0 · 서버 0 · 지출 0원
   v3의 게임 규칙/링크/GA4/사운드는 그대로, 비주얼만 전면 교체
   ============================================================ */
(function(){
"use strict";

/* ---------- config ---------- */
const CFG = {
  version: 4.3, linkVersion: 3, rounds: 3,
  gaps: [1200, 1000, 780],     // (기본 3판) 중앙 통과 간격(ms)
  tieMs: 20, minValid: 15, maxRound: 6000, countStep: 480, perfectMs: 30
};
/* 1·3·5판 — 판 수별 속도 단계 */
const ROUND_GAPS = { 1:[1200], 3:[1200,1000,780], 5:[1350,1180,1020,880,760] };
const SPD_LABELS = {
  1:["보통"],
  3:["보통","빠름","초스피드"],
  5:["보통","조금 빠름","빠름","더 빠름","초스피드"]
};
const SALT = "nx-vs-2026";

const MODES = {
  straight: { id:"straight", name:"직선", phi:[0.25,0.75], per:g=>2*g, start:0,   desc:"일자로 왔다 갔다" },
  curve:    { id:"curve",    name:"곡선", phi:[0.25,0.75], per:g=>2*g, start:0,   desc:"물결처럼 흔들리며" },
  zig:      { id:"zig",      name:"직각", phi:[1/6],       per:g=>g,   start:0.5, desc:"직각으로 꺾어서" }
};

/* ------------------------------------------------------------
   스킨 세트 = 기둥(단면·파편 포함) + 움직이는 발사체
   kind: knife(칼) · spoon(젤리 스푼) · duck · hero · cat · ufo · shiba
   v4.1: 칼 일색 → 칼 1 + 물체 1 + 캐릭터 5
   legacy 항목은 예전 도전 링크(#v=3…sk=neon)를 그대로 열기 위해 남겨 둔다.
   ------------------------------------------------------------ */
const SKINS = {
  classic:{ id:"classic", name:"클래식 칼", full:"클래식 칼", kind:"knife", deco:"none",
    fx:"watermelon", fxName:"수박 절단",
    base:"#C8F63B", light:"#EBFFA4", deep:"#A6D321", shade:"#7FA611", rim:"#EFFFBE",
    flesh:"#FF6B6B", fleshDeep:"#D6403F", seed:"#4A1414",
    c1:"#FBFCFD", c2:"#C8F63B", handle:"#1B1B16", grip:"#C8F63B" },
  jelly:  { id:"jelly", name:"말랑 젤리", full:"말랑 젤리", kind:"spoon", deco:"none",
    fx:"jellymelt", fxName:"흐물 용해",
    base:"#FFA6C1", light:"#FFD8E4", deep:"#F1709A", shade:"#CE4E78", rim:"#FFF1F5",
    flesh:"#FF7BA6", fleshDeep:"#DE4477", seed:"#5E1030",
    c1:"#FFD3E0", c2:"#FF7BA6", handle:"#FFE3EC", grip:"#FF7BA6" },
  duck:   { id:"duck", name:"멍한 오리", full:"멍한 오리", kind:"duck", deco:"cheese",
    fx:"cheese", fxName:"치즈 박살",
    base:"#FFD75E", light:"#FFF1AC", deep:"#F0B537", shade:"#D09420", rim:"#FFFCE2",
    flesh:"#FFE9A3", fleshDeep:"#E8BE55", seed:"#C08A1F", seedN:6,
    c1:"#FFF6C7", c2:"#FFB020" },
  makeup: { id:"makeup", name:"메이크업 변신", full:"메이크업 변신", kind:"lipstick", deco:"skin",
    fx:"glam", fxName:"얼굴 변신", faceStyle:"human", pillarK:1.16,
    base:"#FFD3AE", light:"#FFEBD6", deep:"#EFB58C", shade:"#D2936C", rim:"#FFF8F0",
    flesh:"#FFC9A8", fleshDeep:"#E8A382", seed:"#B06A48", seedN:4,
    c1:"#FFD9E6", c2:"#FF6F9C" },
  super:  { id:"super", name:"허당 슈퍼맨", full:"허당 슈퍼맨", kind:"hero", deco:"building",
    fx:"collapse", fxName:"빌딩 파괴",
    base:"#C7D4E8", light:"#ECF3FD", deep:"#A0B2CB", shade:"#7C90AC", rim:"#F8FBFF",
    flesh:"#9FB0C7", fleshDeep:"#7A8CA6", seed:"#5E7089", seedN:4,
    c1:"#FFD2CD", c2:"#E8433F" },
  cat:    { id:"cat", name:"냥냥 펀치", full:"냥냥 펀치", kind:"cat", deco:"milk",
    fx:"milk", fxName:"우유팩 강타",
    base:"#DCF1FD", light:"#F8FDFF", deep:"#B6DDF0", shade:"#8AC2DB", rim:"#FFFFFF",
    flesh:"#FFFFFF", fleshDeep:"#E1F3FE", seed:"#8FC9E4", seedN:5,
    c1:"#FFD6E6", c2:"#7FD3F7" },
  ufo:    { id:"ufo", name:"외계인 UFO", full:"외계인 UFO", kind:"ufo", deco:"moon",
    fx:"crater", fxName:"달 분화구",
    base:"#D9E1EE", light:"#F8FBFF", deep:"#B4C1D6", shade:"#8F9DB6", rim:"#FFFFFF",
    flesh:"#C6D3E7", fleshDeep:"#9FAFC9", seed:"#7C8CA6", seedN:4,
    c1:"#D9FFB8", c2:"#9BE94F" },
  shiba:  { id:"shiba", name:"시바견 로켓", full:"시바견 로켓", kind:"shiba", deco:"bone",
    fx:"bone", fxName:"뼈다귀 폭격",
    base:"#FFF6E3", light:"#FFFDF6", deep:"#EFDFBE", shade:"#D5C098", rim:"#FFFFFF",
    flesh:"#FFD9C7", fleshDeep:"#E6B29A", seed:"#C08568", seedN:5,
    c1:"#FFE2A6", c2:"#E8A85C" },
  /* --- 예전 링크 호환용(서랍에는 안 보임) --- */
  neon:   { id:"neon", name:"라임네온", full:"라임 네온", kind:"knife", legacy:1, deco:"none",
    fx:"watermelon", fxName:"수박 절단",
    base:"#A6FF5E", light:"#D8FFAE", deep:"#63C42B", shade:"#3E8F17", rim:"#F2FFD6",
    flesh:"#FF5CC8", fleshDeep:"#D22E9B", seed:"#4A0E36",
    c1:"#C8F63B", c2:"#7BF7C4", handle:"#14140F", grip:"#7BF7C4" },
  holo:   { id:"holo", name:"홀로그램", full:"홀로그램", kind:"knife", legacy:1, deco:"none",
    fx:"burst", fxName:"산산조각",
    base:"#D8C7FF", light:"#F3EAFF", deep:"#A98CFF", shade:"#8163D6", rim:"#FFE9FF", holo:1,
    flesh:"#9BE9FF", fleshDeep:"#58C4E6", seed:"#0E3A4A",
    c1:"#D8C7FF", c2:"#8FE9FF", handle:"#1B1B16", grip:"#D8C7FF" },
  bolt:   { id:"bolt", name:"번개", full:"번개", kind:"knife", legacy:1, deco:"none",
    fx:"burst", fxName:"산산조각",
    base:"#FFD84D", light:"#FFF3B0", deep:"#EFAF00", shade:"#C08A00", rim:"#FFFCE0",
    flesh:"#FF9E00", fleshDeep:"#DE7B00", seed:"#4A2400",
    c1:"#FFF1A8", c2:"#FFB020", handle:"#1B1B16", grip:"#FFD84D" }
};
const SKIN_IDS = Object.keys(SKINS).filter(id=>!SKINS[id].legacy);
const HIT_WORD = {
  classic:["칼같네!","깔끔","톡"],
  jelly:["말랑!","쫀득","찐득"],
  duck:["꽥!","꽉","꽈악"],
  makeup:["변신 완료!","반쯤 변신","덜 변신"],
  super:["정의 구현!","퍽","뿡"],
  cat:["냥!","냥냥","냣?"],
  ufo:["삐빅","삐-","삐..."],
  shiba:["왈!","멍","낑"]
};
/* 링크 호환용 id 집합 (v1~v4.1 링크의 fx 값을 그대로 받아들인다) */
const FXS = {
  auto:{name:"자동"}, slice:{name:"싹둑"}, burst:{name:"쾅"}, melt:{name:"스르르"}, glam:{name:"변신"},
  watermelon:{name:"수박 절단"}, jellymelt:{name:"흐물 용해"}, cheese:{name:"치즈 박살"},
  collapse:{name:"빌딩 파괴"}, milk:{name:"우유팩 강타"}, crater:{name:"달 분화구"}, bone:{name:"뼈다귀 폭격"}
};
const MISSIONS = { none:"", dish:"설거지", king:"형님 인정", proof:"패배 인증" };
const MISSION_SHARE = {
  none:"", dish:"지는 쪽 설거지", king:"지는 쪽이 '형님' 인정", proof:"지는 쪽이 단톡방에 '제가 졌습니다' 인증"
};

const TAU = Math.PI*2;
const $ = id => document.getElementById(id);
const clamp = (v,a,b) => v<a?a:(v>b?b:v);
const lerp = (a,b,t) => a+(b-a)*t;
const easeOut = t => 1-Math.pow(1-t,3);
const easeInOut = t => t<.5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2;
const easeIn = t => t*t*t;
const FONT = "Pretendard Variable,Pretendard,-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',system-ui,sans-serif";
const INK = "#14140F";

/* ---------- state ---------- */
const S = {
  scene:"home", mode:"straight", skin:"classic", rounds:3, gaps:ROUND_GAPS[3],
  challenge:null, results:[], round:0, P:2400, gap:1200, startPhase:0,
  running:false, armed:false, started:0, finalMs:null, tally:{w:0,l:0,t:0}, perfect:false,
  mission:"none", gameAt:0, muted:false, demo:true, demoStart:0, demoFired:false,
  arena:{x:0,y:0,w:1,h:1}, arenaT:{x:0,y:0,w:1,h:1}
};
const G = {
  blade:{x:.5,y:.5,a:0}, trail:[], parts:[], dmg:null, ghost:null, pops:[], cubes:[],
  flash:0, appearAt:0, last:0, shake:0
};

const LS_STATS = "ddal.v3.stats", LS_MUTE = "ddal.v3.mute", LS_PREF = "ddal.v3.prefs";
let LOW = false;
try{ LOW = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4); }catch(e){}

/* ---------- canvas ---------- */
const cv = $("stage");
const ctx = cv.getContext("2d", { alpha:false });
let DPR = 1, W = 0, H = 0;
let bgGrad = null;

function resize(){
  const r = cv.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
  cv.width = Math.round(W*DPR); cv.height = Math.round(H*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  bgGrad = null;
  computeArena(true);
}
function zoneRect(el){
  const a = cv.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x:r.left-a.left, y:r.top-a.top, w:Math.max(60,r.width), h:Math.max(90,r.height) };
}
let drawerOpen = false;
function computeArena(instant){
  let r;
  if(S.scene === "play") r = zoneRect($("playZone"));
  else if(S.scene === "result"){
    const el = $("resultZone");
    r = (el && el.offsetParent) ? zoneRect(el) : { x:0, y:0, w:W, h:H*0.3 };
  }
  else {
    r = zoneRect($("homeZone"));
    if(drawerOpen){
      const a = cv.getBoundingClientRect(), d = $("drawer").getBoundingClientRect();
      const h = Math.max(120, d.top - a.top - r.y - 10);
      r = { x:r.x, y:r.y, w:r.w, h:Math.min(r.h, h) };
    }
  }
  r = { x:r.x, y:r.y+2, w:r.w, h:Math.max(120, r.h-4) };
  S.arenaT = r;
  if(instant) S.arena = { x:r.x, y:r.y, w:r.w, h:r.h };
}

/* ---------- sound (v4.3) ----------------------------------------------
   외부 음원 파일 0 — 전부 Web Audio 합성.
   master → limiter → destination, 버스 2개(SFX / BGM).
   BGM: 126BPM 아케이드 그루브 8마디 루프(25ms lookahead 스케줄러).
   SFX: 세트별 타격 8종 + 스냅/판정/UI/결과.
   ---------------------------------------------------------------------- */
let actx = null, audioReady = false;
let ACOMP = null, AMAST = null, ASFX = null, ABGM = null, ADLY = null, ADEMO = null, AANA = null;

function audioGraph(){
  try{
    if(actx && !AMAST){
      ACOMP = actx.createDynamicsCompressor();
      ACOMP.threshold.value = -13; ACOMP.knee.value = 20; ACOMP.ratio.value = 3.4;
      ACOMP.attack.value = .004; ACOMP.release.value = .22;
      AMAST = actx.createGain(); AMAST.gain.value = .92;
      ASFX = actx.createGain();  ASFX.gain.value = 1;
      ABGM = actx.createGain();  ABGM.gain.value = 0;
      ADEMO = actx.createGain(); ADEMO.gain.value = .42;
      ASFX.connect(ACOMP); ABGM.connect(ACOMP); ADEMO.connect(ASFX);
      ACOMP.connect(AMAST); AMAST.connect(actx.destination);
      /* 멜로디 에코(짧은 딜레이) */
      ADLY = actx.createDelay(1); ADLY.delayTime.value = (60/BPM/4)*3;
      const fb = actx.createGain(); fb.gain.value = .26;
      const dw = actx.createGain(); dw.gain.value = .34;
      ADLY.connect(fb); fb.connect(ADLY); ADLY.connect(dw); dw.connect(ABGM);
    }
  }catch(e){}
  return actx;
}
/* iOS Safari: 첫 제스처 안에서 컨텍스트를 깨우고 무음 버퍼를 한 번 재생해야 이후 소리가 난다.
   (제스처 밖에서 만든 컨텍스트는 계속 suspended 로 남는다) */
function unlockAudio(){
  try{
    if(S.muted) return;
    if(!actx){
      const A = window.AudioContext || window.webkitAudioContext;
      if(!A) return;
      actx = new A();
    }
    if(actx.state === "suspended") actx.resume();
    audioGraph();
    if(audioReady){ bgmWake(); return; }
    const n = Math.max(1, Math.floor(actx.sampleRate * 0.03));
    const buf = actx.createBuffer(1, n, actx.sampleRate);
    const src = actx.createBufferSource();
    const g = actx.createGain();
    g.gain.value = 0.0001;
    src.buffer = buf; src.connect(g); g.connect(actx.destination);
    src.start(0); src.onended = () => { audioReady = true; };
    audioReady = true;
    bgmWake();
  }catch(e){}
}
function bindAudioUnlock(){
  const evs = ["touchstart","touchend","pointerdown","mousedown","keydown","click"];
  const fn = () => unlockAudio();
  for(const ev of evs) document.addEventListener(ev, fn, { passive:true, capture:true });
  document.addEventListener("visibilitychange", () => {
    if(document.hidden){ bgmPause(); return; }
    if(actx && actx.state === "suspended") actx.resume();
    bgmWake();
  });
}
function ac(){
  if(S.muted) return null;
  try{
    if(!actx){ const A = window.AudioContext || window.webkitAudioContext; if(!A) return null; actx = new A(); }
    if(actx.state === "suspended") actx.resume();
    audioGraph();
    return actx;
  }catch(e){ return null; }
}
function fxBus(){ return ASFX || (actx && actx.destination); }

/* ---------- 저수준 합성 ---------- */
let NOISE = null;
function noiseBuf(){
  if(!NOISE && actx){
    const n = Math.floor(actx.sampleRate * 1.1);
    NOISE = actx.createBuffer(1, n, actx.sampleRate);
    const d = NOISE.getChannelData(0);
    for(let i=0;i<n;i++) d[i] = Math.random()*2-1;
  }
  return NOISE;
}
/* o: { ff(필터 주파수), ft(필터 종류), q, vib(Hz), vibAmt, atk, det } */
function oTo(dest, f0, f1, dur, type, gain, t0, o){
  if(!actx || !dest || !isFinite(t0)) return;
  o = o || {};
  try{
    const os = actx.createOscillator(), g = actx.createGain();
    os.type = type || "square";
    if(o.det) os.detune.value = o.det;
    os.frequency.setValueAtTime(Math.max(20, f0), t0);
    if(f1 && f1 !== f0) os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0+dur);
    let tail = os;
    if(o.ff){
      const bq = actx.createBiquadFilter();
      bq.type = o.ft || "bandpass";
      bq.frequency.setValueAtTime(Math.max(60, o.ff), t0);
      bq.Q.value = o.q == null ? 2 : o.q;
      os.connect(bq); tail = bq;
    }
    if(o.vib){
      const lfo = actx.createOscillator(), la = actx.createGain();
      lfo.type = "sine"; lfo.frequency.value = o.vib; la.gain.value = o.vibAmt || 20;
      lfo.connect(la); la.connect(os.frequency);
      lfo.start(t0); lfo.stop(t0+dur+.05);
    }
    const atk = o.atk == null ? .008 : o.atk;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(.0003, gain || .06), t0+atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    tail.connect(g); g.connect(dest);
    os.start(t0); os.stop(t0+dur+.05);
  }catch(e){}
}
function nTo(dest, dur, f0, f1, gain, t0, q, ftype, atk){
  if(!actx || !dest || !isFinite(t0)) return;
  try{
    const src = actx.createBufferSource();
    src.buffer = noiseBuf(); src.loop = true; src.playbackRate.value = 1;
    const bq = actx.createBiquadFilter();
    bq.type = ftype || "bandpass"; bq.Q.value = q || 1.1;
    bq.frequency.setValueAtTime(Math.max(60, f0), t0);
    if(f1) bq.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t0+dur);
    const g = actx.createGain();
    const a = atk == null ? .003 : atk;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(.0003, gain || .1), t0+a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    src.connect(bq); bq.connect(g); g.connect(dest);
    src.start(t0, Math.random()*0.6); src.stop(t0+dur+.02);
  }catch(e){}
}
function tone(f0,f1,dur,type,gain,delay,opt){
  const c = ac(); if(!c) return;
  oTo(fxBus(), f0, f1, dur, type, gain, c.currentTime + (delay||0), opt);
}
function noiseBurst(dur,f0,f1,gain,delay,q,ftype,atk){
  const c = ac(); if(!c) return;
  nTo(fxBus(), dur, f0, f1, gain, c.currentTime + (delay||0), q, ftype, atk);
}

/* ---------- BGM: 126BPM · Am–F–C–G 8마디 ---------- */
const BPM = 126, S16 = 60/BPM/4;
const NT = {
  A1:55, C2:65.41, D2:73.42, E2:82.41, F2:87.31, G2:98, A2:110, B2:123.47,
  C3:130.81, D3:146.83, E3:164.81, F3:174.61, G3:196, A3:220, B3:246.94,
  C4:261.63, D4:293.66, E4:329.63, F4:349.23, G4:392, A4:440, B4:493.88,
  C5:523.25, D5:587.33, E5:659.25, F5:698.46, G5:783.99, A5:880, B5:987.77,
  C6:1046.5, D6:1174.66, E6:1318.5, G6:1568
};
const PROG = [
  { root:NT.A2, fifth:NT.E3, oct:NT.A3, ch:[NT.A3, NT.C4, NT.E4] },
  { root:NT.F2, fifth:NT.C3, oct:NT.F3, ch:[NT.F3, NT.A3, NT.C4] },
  { root:NT.C3, fifth:NT.G3, oct:NT.C4, ch:[NT.C4, NT.E4, NT.G4] },
  { root:NT.G2, fifth:NT.D3, oct:NT.G3, ch:[NT.G3, NT.B3, NT.D4] },
  { root:NT.A2, fifth:NT.E3, oct:NT.A3, ch:[NT.A3, NT.C4, NT.E4] },
  { root:NT.F2, fifth:NT.C3, oct:NT.F3, ch:[NT.F3, NT.A3, NT.C4] },
  { root:NT.C3, fifth:NT.G3, oct:NT.C4, ch:[NT.C4, NT.E4, NT.G4] },
  { root:NT.G2, fifth:NT.D3, oct:NT.G3, ch:[NT.G3, NT.B3, NT.D4] }
];
/* 훅 멜로디 [스텝, 음, 길이(16분음표)] — 8마디 */
const MEL = [
  [[0,"A4",3],[3,"C5",3],[6,"E5",2],[8,"D5",2],[10,"C5",2],[12,"E5",4]],
  [[0,"A4",3],[3,"C5",3],[6,"F5",2],[8,"E5",2],[10,"C5",2],[12,"A4",4]],
  [[0,"G4",3],[3,"C5",3],[6,"E5",2],[8,"G5",2],[10,"E5",2],[12,"D5",4]],
  [[0,"D5",3],[3,"B4",3],[6,"G4",2],[8,"A4",2],[10,"B4",2],[12,"D5",4]],
  [[0,"E5",2],[2,"A5",2],[6,"G5",2],[8,"E5",2],[10,"D5",2],[12,"C5",4]],
  [[0,"A4",2],[2,"C5",2],[6,"F5",2],[8,"A5",2],[10,"G5",2],[12,"F5",4]],
  [[0,"G5",2],[2,"E5",2],[6,"C6",2],[8,"G5",2],[10,"E5",2],[12,"D5",4]],
  [[0,"D5",2],[2,"B4",2],[4,"G4",2],[8,"A4",2],[10,"B4",2],[12,"D5",2],[14,"G5",2]]
];
/* 마디 안 베이스 리듬: [스텝, 'R'근음 '5'5도 'O'옥타브] */
const BASS_PAT = [[0,"O"],[3,"R"],[6,"5"],[8,"R"],[11,"5"],[14,"R"]];

const BGM = { on:false, timer:null, step:0, next:0, scene:"home", level:.20, hold:0 };
function bgmLevelFor(scene){
  return scene === "play" ? .25 : scene === "result" ? .24 : .22;
}
function bgmWake(){
  if(!actx || S.muted) return;
  audioGraph();
  if(!ABGM) return;
  if(!BGM.on) bgmStart();
  bgmScene(BGM.scene);
}
function bgmStart(){
  if(!actx || !ABGM || S.muted) return;
  if(BGM.on) return;
  BGM.on = true;
  BGM.next = actx.currentTime + .08;
  if(BGM.timer) clearInterval(BGM.timer);
  BGM.timer = setInterval(bgmTick, 25);
  bgmTick();
}
function bgmStop(){
  BGM.on = false;
  if(BGM.timer){ clearInterval(BGM.timer); BGM.timer = null; }
  if(actx && ABGM){
    try{
      ABGM.gain.cancelScheduledValues(actx.currentTime);
      ABGM.gain.setTargetAtTime(0, actx.currentTime, .10);
    }catch(e){}
  }
}
function bgmPause(){ if(BGM.on) bgmStop(); }
function bgmScene(scene){
  BGM.scene = scene || "home";
  BGM.level = bgmLevelFor(BGM.scene);
  if(actx && ABGM && BGM.on){
    try{
      ABGM.gain.cancelScheduledValues(actx.currentTime);
      ABGM.gain.setTargetAtTime(BGM.level, actx.currentTime, .35);
    }catch(e){}
  }
}
function duckBgm(mult, hold){
  if(!actx || !ABGM || !BGM.on) return;
  try{
    const t = actx.currentTime;
    ABGM.gain.cancelScheduledValues(t);
    ABGM.gain.setTargetAtTime(BGM.level*(mult||.4), t, .02);
    ABGM.gain.setTargetAtTime(BGM.level, t + (hold||.22)/1000, .18);
  }catch(e){}
}
function bgmTick(){
  if(!actx || !ABGM || !BGM.on) return;
  try{
    const now = actx.currentTime;
    if(BGM.next < now - .4) BGM.next = now + .05;   // 백그라운드 스로틀 복구
    let guard = 0;
    while(BGM.next < now + .14 && guard++ < 24){
      bgmStep(BGM.step, BGM.next);
      BGM.step = (BGM.step + 1) % 128;
      BGM.next += S16;
    }
  }catch(e){}
}
function bgmKick(t){
  oTo(ABGM, 152, 46, .17, "sine", .85, t, {atk:.002});
  oTo(ABGM, 320, 96, .045, "triangle", .10, t, {atk:.001});
}
function bgmSnare(t){
  nTo(ABGM, .11, 2100, 1500, .24, t, .9, "bandpass", .002);
  oTo(ABGM, 205, 145, .08, "triangle", .085, t, {atk:.002});
}
function bgmHat(t, open){
  nTo(ABGM, open?.13:.032, 8400, 8000, open?.058:.055, t, .7, "highpass", .001);
}
function bgmBass(f, t, dur, gain){
  oTo(ABGM, f, f, dur, "triangle", gain, t, {atk:.006});
  oTo(ABGM, f*2, f*2, dur*.85, "sine", gain*.34, t, {atk:.006});
  oTo(ABGM, f, f, dur, "sawtooth", gain*.20, t, {ff:560, ft:"lowpass", q:.9, atk:.012});
}
function bgmLead(f, t, dur, gain){
  oTo(ABGM, f, f, dur, "triangle", gain, t, {atk:.012});
  oTo(ABGM, f*2, f*2, dur*.65, "sine", gain*.26, t, {atk:.02});
  if(ADLY && !LOW) oTo(ADLY, f, f, dur*.75, "triangle", gain*.42, t, {atk:.02});
}
function bgmPad(ch, t, dur){
  if(LOW) return;
  for(const f of ch){
    oTo(ABGM, f, f, dur, "sawtooth", .032, t, {ff:1000, ft:"lowpass", q:.6, atk:.28});
    oTo(ABGM, f*1.006, f*1.006, dur, "sawtooth", .022, t, {ff:880, ft:"lowpass", q:.6, atk:.34});
  }
}
function bgmArp(ch, t, k){
  const seq = [ch[0]*2, ch[1]*2, ch[2]*2, ch[1]*2];
  oTo(ABGM, seq[k%4], seq[k%4], .075, "square", .07, t, {ff:2600, ft:"lowpass", q:.8, atk:.003});
}
function bgmStep(step, t){
  const bar = Math.floor(step/16) % 8, s = step % 16;
  const P = PROG[bar], scene = BGM.scene;
  const play = scene === "play";

  if(s===0 || s===4 || s===8 || s===12) bgmKick(t);
  if(s===4 || s===12) bgmSnare(t);
  if(play || LOW){ if(s%2===0) bgmHat(t, s===14 && !LOW); }
  else { if(s%2===0) bgmHat(t, s===14); if(s%2===1 && !LOW) bgmHat(t,false); }

  for(const [bs, kind] of BASS_PAT){
    if(bs !== s) continue;
    const f = kind==="R" ? P.root : kind==="5" ? P.fifth : P.oct;
    bgmBass(f, t, S16*(kind==="R"?1.7:1.2), kind==="R"?.46:.36);
  }
  if(play){
    /* 라운드가 갈수록 아르페지오가 촘촘해져 긴장감을 만든다 */
    const dense = !LOW && S.round >= 2;
    if(s%2===0 || dense) bgmArp(P.ch, t, step);
    if(s===0) bgmBass(P.root, t, S16*3.4, .16);
  }else{
    if(s===0) bgmPad(P.ch, t, S16*15.4);
    for(const [ms, note, len] of MEL[bar]){
      if(ms !== s) continue;
      const f = NT[note];
      if(f) bgmLead(f, t, Math.max(.09, S16*len*.92), .205);
    }
    if(scene === "result" && (s===0 || s===8)){
      oTo(ABGM, P.ch[2]*2, P.ch[2]*2, .18, "triangle", .045, t, {atk:.01});
    }
  }
}

/* ---------- SFX ---------- */
function sTick(){
  const c = ac(); if(!c) return; const t = c.currentTime;
  oTo(fxBus(), 540, 540, .055, "triangle", .05, t, {atk:.002});
  nTo(fxBus(), .025, 2600, 2200, .025, t, 1.4, "bandpass", .001);
}
function sGo(){
  const c = ac(); if(!c) return; const t = c.currentTime;
  oTo(fxBus(), 880, 1320, .10, "triangle", .085, t, {atk:.004});
  oTo(fxBus(), 1320, 1320, .13, "sine", .05, t+.055, {atk:.006});
}
/* 멈춤 순간의 쫀득한 스냅 "착!" */
function sSnap(){
  const c = ac(); if(!c) return; const t = c.currentTime;
  nTo(fxBus(), .042, 2800, 1700, .115, t, 1.2, "bandpass", .001);
  oTo(fxBus(), 1250, 250, .045, "triangle", .07, t, {atk:.001});
}
/* 발사 순간 — 아주 옅은 손맛 */
function sLaunch(){
  const c = ac(); if(!c) return; const t = c.currentTime;
  nTo(fxBus(), .18, 320, 1100, .075, t, 1.1, "bandpass", .045);
}
/* 궤적이 꺾일 때의 은은한 리듬 틱 */
function sTurnTick(){
  const c = ac(); if(!c) return; const t = c.currentTime;
  oTo(fxBus(), 1180, 880, .04, "triangle", .022, t, {atk:.001});
  nTo(fxBus(), .02, 3000, 2600, .012, t, 1.6, "bandpass", .001);
}
/* 판정음 — 캐릭터 타격음이 주인공이 되도록 낮게 깔리는 보조 레이어.
   soft=true 이면 타격음 위에 아주 작게(약 1/3)만 얹고 55ms 늦게 들어간다. */
function sJudge(err, soft){
  const c = ac(); if(!c) return;
  const t = c.currentTime + (soft ? .055 : .02);
  const K = soft ? .34 : 1;
  if(!soft) duckBgm(.45, .30);
  if(err <= 20){
    /* 띠링 — 아주 짧은 2음 차임 (본체는 캐릭터 소리가 맡는다) */
    oTo(fxBus(), NT.C6, NT.C6, .16, "triangle", .085*K, t, {atk:.003});
    oTo(fxBus(), NT.G6, NT.G6, .20, "triangle", .075*K, t+.045, {atk:.003});
    oTo(fxBus(), 2093, 2093, .22, "sine", .030*K, t+.11, {atk:.008});
    nTo(fxBus(), .18, 6000, 8200, .020*K, t+.06, 1.3, "bandpass", .02);
  }else if(err <= 60){
    /* 밝은 확인음 */
    oTo(fxBus(), 880, 880, .09, "triangle", .070*K, t, {atk:.004});
    oTo(fxBus(), 1319, 1319, .12, "sine", .050*K, t+.06, {atk:.006});
  }else{
    /* 짧고 웃긴 하강 "뿌웅~" */
    oTo(fxBus(), 430, 108, .26, "sawtooth", .075*K, t, {ff:620, ft:"bandpass", q:1.5, vib:13, vibAmt:26, atk:.01});
    oTo(fxBus(), 190, 72, .30, "sine", .080*K, t+.02, {atk:.01});
  }
}
/* 라운드 팝 등장 — 짧은 아케이드 스팅 */
function sRoundPop(grade){
  const c = ac(); if(!c) return; const t = c.currentTime + .01;
  const seq = grade === "perfect" ? [[NT.C6,.05],[NT.E6,.05],[NT.G6,.055]]
            : grade === "normal"  ? [[NT.G5,.045],[NT.C6,.048]]
            : [[NT.E5,.042],[NT.C5,.042]];
  seq.forEach(([f,g],i)=>oTo(fxBus(), f, f, .18, "triangle", g*1.7, t+i*.07, {atk:.004}));
}
/* 최종 결과 팡파레 */
function sFinale(kind, record){
  const c = ac(); if(!c) return; const t = c.currentTime + .04;
  const chord = [NT.C5, NT.E5, NT.G5, NT.C6];
  if(record){
    /* 신기록 — 특별 팡파레 */
    [NT.G5, NT.C6, NT.E6, NT.G6].forEach((f,i)=>oTo(fxBus(), f, f, .24, "triangle", .105, t+i*.085, {atk:.004}));
    [NT.C6, NT.E6, NT.G6].forEach(f=>oTo(fxBus(), f, f, .55, "sine", .05, t+.35, {atk:.02}));
    nTo(fxBus(), .40, 6800, 9000, .017, t+.20, 1.2, "bandpass", .04);
    oTo(fxBus(), 1046, 2093, .18, "square", .028, t+.34, {ff:3200, ft:"lowpass", q:.7, atk:.01});
  }else if(kind === "perfect"){
    chord.forEach((f,i)=>oTo(fxBus(), f, f, .26, "triangle", .09, t+i*.08, {atk:.005}));
    nTo(fxBus(), .3, 6800, 9000, .014, t+.2, 1.2, "bandpass", .05);
  }else if(kind === "win"){
    [NT.C5, NT.E5, NT.G5].forEach((f,i)=>oTo(fxBus(), f, f, .20, "triangle", .088, t+i*.09, {atk:.005}));
    oTo(fxBus(), NT.C6, NT.C6, .30, "sine", .056, t+.27, {atk:.01});
  }else if(kind === "lose"){
    [NT.E5, NT.D5, NT.A4].forEach((f,i)=>oTo(fxBus(), f, f, .20, "triangle", .072, t+i*.10, {atk:.006}));
  }else if(kind === "tie"){
    [NT.G5, NT.E5, NT.G5].forEach((f,i)=>oTo(fxBus(), f, f, .18, "triangle", .078, t+i*.09, {atk:.005}));
  }else{
    [NT.C5, NT.E5, NT.G5].forEach((f,i)=>oTo(fxBus(), f, f, .20, "sine", .072, t+i*.075, {atk:.008}));
  }
}
/* 도전 링크 복사 완료 */
function sCopyDone(){
  const c = ac(); if(!c) return; const t = c.currentTime + .01;
  oTo(fxBus(), 1046, 1046, .11, "sine", .078, t, {atk:.003});
  oTo(fxBus(), 1568, 1568, .20, "sine", .07, t+.085, {atk:.004});
}
/* UI 클릭 팝 */
function sPop(kind){
  const c = ac(); if(!c) return; const t = c.currentTime;
  const base = kind === "skin" ? 900 : kind === "rounds" ? 720 : kind === "mode" ? 820 : 780;
  oTo(fxBus(), base, base*1.28, .045, "triangle", .045, t, {atk:.002});
  nTo(fxBus(), .02, 3200, 2600, .018, t, 1.5, "bandpass", .001);
}
function sWhoosh(){
  const c = ac(); if(!c) return; const t = c.currentTime;
  nTo(fxBus(), .22, 900, 2400, .115, t, 1.1, "bandpass", .035);
}
/* ---------- v4.3.1 타격음: 캐릭터 8종 시그니처 ----------
   폰 스피커 기준 설계
   · 120~260Hz 펀치 바디  — 손에 "퍽" 하고 닿는 무게
   · 1~3.5kHz 어택 클릭   — "짝/쾅" 하고 튀는 선명도
   · 그 위에 캐릭터 고유 소리(꽥·야옹·멍·삐융·쿠웅·샤라랑·보잉·스웩)를 가장 크게
   ------------------------------------------------------------------ */
/* 펀치 바디 + 어택 클릭 (모든 타격의 공통 뼈대) */
function hitBody(B, t, f0, f1, dur, gain){
  oTo(B, f0, f1, dur, "sine", gain, t, {atk:.002});
  oTo(B, f0*1.55, f1*1.45, dur*0.55, "triangle", gain*0.40, t, {atk:.002});
  nTo(B, dur*0.5, 260, 90, gain*0.42, t, 0.8, "lowpass", .003);
}
function hitClick(B, t, freq, gain){
  nTo(B, .026, freq, freq*0.52, gain, t, 1.15, "bandpass", .001);
  oTo(B, 3600, 1500, .034, "square", gain*0.34, t, {atk:.001});
}
/* 포먼트 음성 — 꽥/야옹/멍 같은 동물·기계 소리 (톱니파 → 포먼트 밴드패스) */
function fmtVoice(B, t, o){
  if(!actx || !B) return;
  try{
    const dur = o.dur || .18;
    const os = actx.createOscillator(), out = actx.createGain();
    os.type = o.type || "sawtooth";
    os.frequency.setValueAtTime(Math.max(30, o.f0), t);
    if(o.f1) os.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t + dur*(o.f1at==null?.55:o.f1at));
    if(o.f2) os.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t + dur);
    if(o.vib){
      const lfo = actx.createOscillator(), la = actx.createGain();
      lfo.type = "sine"; lfo.frequency.value = o.vib; la.gain.value = o.vibAmt || 18;
      lfo.connect(la); la.connect(os.frequency);
      lfo.start(t); lfo.stop(t + dur + .05);
    }
    (o.formants || [[800,6,.9]]).forEach(f => {
      const bq = actx.createBiquadFilter(); bq.type = "bandpass";
      bq.frequency.setValueAtTime(f[0], t); bq.Q.value = f[1];
      const bg = actx.createGain(); bg.gain.value = f[2];
      os.connect(bq); bq.connect(bg); bg.connect(out);
    });
    /* 몸통(숨소리·그르렁) */
    const lp = actx.createBiquadFilter(); lp.type = "lowpass";
    lp.frequency.setValueAtTime(o.body || 700, t);
    const lg = actx.createGain(); lg.gain.value = .40;
    os.connect(lp); lp.connect(lg); lg.connect(out);
    const g = o.gain == null ? .2 : o.gain;
    out.gain.setValueAtTime(.0001, t);
    out.gain.exponentialRampToValueAtTime(Math.max(.0003, g), t + (o.atk||.006));
    out.gain.exponentialRampToValueAtTime(Math.max(.0003, g*.72), t + dur*.5);
    out.gain.exponentialRampToValueAtTime(.0001, t + dur);
    out.connect(B);
    os.start(t); os.stop(t + dur + .05);
  }catch(e){}
}
/* 파편·유리·콘크리트 부서지는 잔조각 */
function shards(B, t, n, spread, gain, f0){
  for(let i=0;i<n;i++){
    const f = f0*(0.55 + Math.random()*1.15);
    nTo(B, .045+Math.random()*.05, f, f*0.55, gain*(0.7+Math.random()*.6), t + spread*(i/n) + Math.random()*.03, 1.3, "bandpass", .002);
  }
}
/* 세트별 음량 트림 — 8종이 같은 세기로 들리도록 (클리핑 방지용 헤드룸 포함) */
function hitBus(skin, dest){
  const trims = { classic:1.00, jelly:1.06, duck:1.00, makeup:1.02, super:.95, cat:1.05, ufo:.74, shiba:1.30 };
  const gk = trims[skin] || 1;
  if(!actx || Math.abs(gk-1) < 0.01) return dest;
  try{
    const tg = actx.createGain(); tg.gain.value = gk; tg.connect(dest);
    setTimeout(()=>{ try{ tg.disconnect(); }catch(e){} }, 1800);
    return tg;
  }catch(e){ return dest; }
}
/* 세트 전용 타격음 — 8종 1:1 (dst 로 홈 미리보기 볼륨 조절) */
function sHit(fx, skin, grade, dst){
  const c = ac(); if(!c) return;
  const B = hitBus(skin, dst || fxBus());
  const t0 = c.currentTime, g = grade || "perfect";
  if(!dst) duckBgm(.15, .30);
  switch(fx){
    case "watermelon": case "slice":      /* 클래식 칼 — 금속 슬래시 "스웩!" + 수박 쩍 파열 */
      hitBody(B, t0, 250, 108, .17, .30);
      hitClick(B, t0, 3100, .17);
      nTo(B, .14, 6800, 2500, .17, t0, 2.5, "bandpass", .002);          /* 금속 슬래시 */
      oTo(B, 3200, 900, .07, "triangle", .10, t0+.008, {atk:.001});
      nTo(B, .22, 1600, 300, .21, t0+.022, 1.0, "lowpass", .004);       /* 과육 파열 */
      oTo(B, 185, 68, .24, "sine", .17, t0+.05, {atk:.004});
      nTo(B, .11, 900, 260, .08, t0+.11, 1.1, "bandpass", .006);        /* 즙 튐 */
      break;
    case "jellymelt": case "melt":        /* 말랑 젤리 — "보잉~" 탄성 + 찰박 */
      hitBody(B, t0, 215, 120, .15, .28);
      hitClick(B, t0, 2600, .18);
      nTo(B, .05, 3400, 1500, .07, t0, 1.4, "bandpass", .001);
      oTo(B, 150, 430, .16, "sine", .30, t0, {atk:.004});               /* 보잉 상승 */
      oTo(B, 430, 142, .30, "sine", .26, t0+.135, {vib:11, vibAmt:38, atk:.006});
      nTo(B, .22, 1150, 320, .11, t0+.10, 1.3, "bandpass", .012);       /* 젤리 찰박 */
      break;
    case "cheese":                        /* 멍한 오리 — 펀치 + "꽥-꽥!" 2연타 */
      hitBody(B, t0, 240, 120, .14, .30);
      hitClick(B, t0, 2900, .17);
      fmtVoice(B, t0+.03, { f0:470, f1:330, dur:.15, formants:[[760,7,.95],[1900,9,.58],[2750,10,.26]], gain:.44, body:900, vib:24, vibAmt:16 });
      fmtVoice(B, t0+.175, { f0:430, f1:290, dur:.15, formants:[[720,7,.92],[1800,9,.55],[2650,10,.24]], gain:.38, body:850, vib:22, vibAmt:15 });
      oTo(B, 300, 180, .10, "triangle", .09, t0+.31, {atk:.01});
      break;
    case "glam":                          /* 메이크업 변신 — 묵직 팝 + "샤라랑~" / 빗나가면 "푸쉬-뾱!" */
      if(g === "miss"){
        oTo(B, 340, 92, .26, "sawtooth", .21, t0, {ff:900, ft:"bandpass", q:2, vib:16, vibAmt:46, atk:.006});
        oTo(B, 130, 62, .20, "sine", .15, t0+.03, {atk:.006});
        nTo(B, .10, 1300, 520, .07, t0+.02, 1.2, "bandpass", .004);
      }else{
        hitBody(B, t0, 225, 96, .15, .29);
        hitClick(B, t0, 2700, .13);
        const ar = g === "normal" ? [[1046,.11],[1318,.11],[1568,.10]]
                                  : [[1046,.12],[1318,.12],[1568,.12],[2093,.11]];
        ar.forEach((f,i)=>oTo(B, f[0], f[0], .22, "sine", f[1], t0+.04+i*.045, {atk:.003}));
        nTo(B, .26, 5200, 8400, .05, t0+.02, 1.2, "bandpass", .02);     /* 샤라랑 */
        oTo(B, 2093, 3136, .16, "triangle", .05, t0+.20, {atk:.006});
      }
      break;
    case "collapse":                      /* 허당 슈퍼맨 — 초인 착지 "쿠웅!!" + 와장창 */
      hitBody(B, t0, 165, 46, .44, .36);
      nTo(B, .32, 340, 62, .17, t0, 0.7, "lowpass", .004);              /* 땅 울림 */
      oTo(B, 96, 38, .52, "sine", .18, t0+.05, {atk:.006});
      nTo(B, .05, 3200, 1400, .10, t0, 1.2, "bandpass", .001);
      shards(B, t0+.09, 7, .30, .105, 3400);                            /* 유리·콘크리트 파편 */
      break;
    case "milk":                          /* 냥냥 펀치 — "퍽!" + "야옹!" + 팩 터짐 */
      hitBody(B, t0, 225, 110, .14, .29);
      hitClick(B, t0, 2800, .17);
      fmtVoice(B, t0+.03, { f0:560, f1:780, dur:.12, f1at:.45, formants:[[1050,9,.9],[2000,10,.6],[3200,10,.26]], gain:.40, body:900 });
      fmtVoice(B, t0+.14, { f0:720, f1:430, dur:.20, formants:[[1080,9,.86],[2050,10,.56],[3150,10,.24]], gain:.42, body:820, vib:6, vibAmt:10 });
      nTo(B, .08, 1500, 700, .11, t0+.10, 1.2, "bandpass", .002);       /* 팩 터짐 */
      oTo(B, 190, 92, .12, "sine", .12, t0+.10, {atk:.003});
      break;
    case "crater":                        /* 외계인 UFO — "삐유웅!" 레이저 + 운석 "쿠웅!" */
      hitBody(B, t0, 200, 72, .28, .30);
      oTo(B, 2150, 240, .28, "sine", .26, t0, {vib:28, vibAmt:80, atk:.003});
      oTo(B, 1500, 340, .22, "square", .10, t0, {ff:3000, ft:"lowpass", q:1, atk:.004});
      oTo(B, 110, 34, .46, "sine", .30, t0+.11, {atk:.005});
      nTo(B, .34, 320, 58, .15, t0+.11, 0.7, "lowpass", .004);
      shards(B, t0+.16, 4, .22, .07, 2400);
      break;
    case "bone":                          /* 시바견 로켓 — 힘찬 "멍!" + 뼈다귀 "와작!" */
      hitBody(B, t0, 215, 100, .14, .29);
      hitClick(B, t0, 2900, .16);
      fmtVoice(B, t0+.02, { f0:340, f1:265, dur:.17, formants:[[560,7,.92],[1150,8,.52],[2350,9,.24]], gain:.46, body:700, vib:18, vibAmt:12 });
      fmtVoice(B, t0+.20, { f0:310, f1:235, dur:.11, formants:[[550,7,.85],[1120,8,.48],[2280,9,.22]], gain:.28, body:680 });
      for(let i=0;i<3;i++) nTo(B, .05, 2300-i*260, 1200-i*160, .085, t0+.30+i*.055, 1.3, "bandpass", .002);  /* 와작 */
      oTo(B, 140, 60, .20, "sine", .12, t0+.30, {atk:.004});
      break;
    case "burst":                         /* 옛 링크 세트(홀로그램·번개) */
      hitBody(B, t0, 190, 55, .40, .30);
      nTo(B, .34, 1500, 120, .16, t0, .9, "bandpass", .004);
      hitClick(B, t0, 3600, .12);
      break;
    default:
      hitBody(B, t0, 220, 100, .16, .28);
      hitClick(B, t0, 3000, .14);
      nTo(B, .16, 4200, 900, .12, t0, 2.2, "bandpass", .003);
  }
  if(skin === "neon") oTo(B, 2600, 900, .09, "square", .026, t0+.02, {atk:.002});
  if(skin === "bolt") nTo(B, .40, 5200, 2400, .04, t0+.02, 2.4, "bandpass", .01);
  if(skin === "holo") [1200,1600,2000].forEach((f,i)=>oTo(B, f, f*1.02, .08, "sine", .032, t0+.03+i*.05, {atk:.004}));
}

function buzz(ms){ try{ if(navigator.vibrate) navigator.vibrate(ms); }catch(e){} }
/* QA 계측용: 마스터 출력 피크 */
function audioProbe(){
  if(!actx || !AMAST) return { state:null, rms:0, bgm:false };
  try{
    if(!AANA){
      AANA = actx.createAnalyser(); AANA.fftSize = 1024;
      AMAST.connect(AANA);
    }
    const buf = new Float32Array(AANA.fftSize);
    AANA.getFloatTimeDomainData(buf);
    let peak = 0, sum = 0;
    for(let i=0;i<buf.length;i++){ const v = Math.abs(buf[i]); if(v > peak) peak = v; sum += v*v; }
    return { state:actx.state, rms:+Math.sqrt(sum/buf.length).toFixed(4), peak:+peak.toFixed(4),
             bgm:BGM.on, scene:BGM.scene, bus:ABGM ? +ABGM.gain.value.toFixed(3) : 0 };
  }catch(e){ return { state:actx.state, rms:0, bgm:BGM.on }; }
}

/* ---------- storage ---------- */
function loadStats(){
  try{
    const r = JSON.parse(localStorage.getItem(LS_STATS)||"{}");
    return { best:(r.best&&typeof r.best==="object")?r.best:{}, plays:r.plays|0, streak:r.streak|0, wins:r.wins|0 };
  }catch(e){ return { best:{}, plays:0, streak:0, wins:0 }; }
}
function saveStats(s){ try{ localStorage.setItem(LS_STATS, JSON.stringify(s)); }catch(e){} }
function loadPrefs(){
  try{
    const p = JSON.parse(localStorage.getItem(LS_PREF)||"{}");
    if(MODES[p.mode]) S.mode = p.mode;
    if(SKINS[p.skin] && !SKINS[p.skin].legacy) S.skin = p.skin;
    if(ROUND_GAPS[p.rounds]){ S.rounds = p.rounds; S.gaps = ROUND_GAPS[p.rounds]; }
  }catch(e){}
}
function savePrefs(){ try{ localStorage.setItem(LS_PREF, JSON.stringify({mode:S.mode, skin:S.skin, rounds:S.rounds})); }catch(e){} }

/* ---------- analytics ---------- */
function skinFx(){ return SKINS[S.skin].fx; }
function fxType(){ return skinFx(); }
const FX_DUR = { watermelon:1000, jellymelt:1150, glam:1500, cheese:1050, collapse:1250, milk:1100, crater:1200, bone:1050, slice:1000, burst:1000, melt:1150 };
function fxDur(id){ return FX_DUR[id] || 1000; }
function fxLabel(id){ return (SKINS[S.skin] && id===SKINS[S.skin].fx ? SKINS[S.skin].fxName : (FXS[id]&&FXS[id].name) || ""); }
function track(name, params){
  try{
    if(window.__nxQA) return;
    if(typeof window.gtag !== "function") return;
    const p = {
      game_version: CFG.version, game_id:"ddalmeomchwo", rule_version: CFG.linkVersion, rounds: S.rounds,
      mode: S.challenge ? "challenge" : "solo",
      trajectory: S.mode, skin: S.skin, effect: fxType()
    };
    if(S.challenge){ p.challenge_id = S.challenge.cid; p.challenge_depth = S.challenge.h; p.mission = S.challenge.mission; }
    for(const k in params){ if(params[k]!==undefined && params[k]!==null) p[k] = params[k]; }
    window.gtag("event", name, p);
  }catch(e){}
}

/* ---------- geometry ---------- */
const ZG_P = [[0.26,0.5],[0.74,0.5],[0.74,0.26],[0.26,0.26],[0.26,0.5]];
const ZG_L = [0.48,0.24,0.48,0.24], ZG_T = 1.44;

function pathAt(mode, s){
  s = ((s%1)+1)%1;
  if(mode==="curve"){
    return { x:0.5+0.42*Math.cos(TAU*s), y:0.5+0.12*Math.sin(2*TAU*s) };
  }
  if(mode==="zig"){
    let d = s*ZG_T;
    for(let i=0;i<4;i++){
      if(d <= ZG_L[i] || i===3){
        const k = ZG_L[i] ? clamp(d/ZG_L[i],0,1) : 0;
        return { x: ZG_P[i][0]+(ZG_P[i+1][0]-ZG_P[i][0])*k, y: ZG_P[i][1]+(ZG_P[i+1][1]-ZG_P[i][1])*k };
      }
      d -= ZG_L[i];
    }
  }
  return { x:0.5+0.46*Math.cos(TAU*s), y:0.5 };
}
function tangent(mode, s){
  const a = pathAt(mode, s-0.0025), b = pathAt(mode, s+0.0025);
  return { dx:b.x-a.x, dy:b.y-a.y };
}
function arenaPx(p){
  const A = S.arena;
  return { x:A.x+p.x*A.w, y:A.y+p.y*A.h };
}
function pillarGeom(){
  const A = S.arena;
  const pk = SKINS[S.skin].pillarK || 1;
  const w = clamp(A.w*0.19*pk, 46*pk, 82*pk);
  return { cx:A.x+A.w/2, cy:A.y+A.h*0.5, w, top:A.y+4, bottom:A.y+A.h-2 };
}
function bladeSpec(){
  const A = S.arena;
  const L = clamp(A.w*0.44, 96, 168);
  return { L, T: L*0.132 };
}

/* ---------- challenge / URL ---------- */
function fnv(str){
  let h = 0x811c9dc5;
  for(let i=0;i<str.length;i++){
    h ^= str.charCodeAt(i);
    h = (h + ((h<<1)+(h<<4)+(h<<7)+(h<<8)+(h<<24))) >>> 0;
  }
  return ("0000000"+h.toString(36)).slice(-7);
}
function sign1(v,r,s,cid,h,name){ return fnv([SALT,v,r,s,cid,h,name].join("|")); }
function sign2(d,cid,h,m,name){ return fnv([SALT,"2","2",d.join(","),cid,h,m,name].join("|")); }
function sign3(t,sk,fx,d,cid,h,m,name){ return fnv([SALT,"3",t,sk,fx,d.join(","),cid,h,m,name].join("|")); }
function randId(){
  const a = "abcdefghijkmnpqrstuvwxyz23456789"; let out="";
  for(let i=0;i<8;i++) out += a[Math.floor(Math.random()*a.length)];
  return out;
}
function median(arr){
  const a = arr.slice().sort((x,y)=>x-y);
  return a[Math.floor(a.length/2)];
}
function absAll(a){ return a.map(v=>Math.abs(v)); }
function fmt(ms){ return (ms/1000).toFixed(2); }
function titleOf(ms){
  if(ms<=20) return "신의 손가락";
  if(ms<=40) return "딱멈춰 마스터";
  if(ms<=70) return "꽤 하는데?";
  if(ms<=100) return "평범한 인간";
  return "손떨림 주의";
}
function parseChallenge(){
  const raw = location.hash ? location.hash.slice(1) : "";
  if(!raw) return null;
  const o = {};
  raw.split("&").forEach(kv=>{
    const i = kv.indexOf("="); if(i<0) return;
    o[decodeURIComponent(kv.slice(0,i))] = decodeURIComponent(kv.slice(i+1));
  });
  const v = parseInt(o.v,10), cid = String(o.c||""), name = String(o.n||"").slice(0,10);
  let h = parseInt(o.h||"0",10); h = isFinite(h)?h:0;
  const m = MISSIONS.hasOwnProperty(o.m) ? o.m : "none";

  if(v===3){
    const t = String(o.t||""), sk = String(o.sk||""), fx = String(o.fx||"auto");
    if(!MODES[t] || !SKINS[sk] || !FXS[fx]) return null;
    const r = parseInt(o.r||"3",10);
    if(!ROUND_GAPS[r]) return null;
    const d = [];
    for(let i=1;i<=r;i++){
      const vv = parseInt(o["s"+i],10);
      if(!isFinite(vv) || Math.abs(vv)>600) return null;
      d.push(vv);
    }
    if(median(absAll(d)) < 1) return null;
    if(sign3(t,sk,fx,d,cid,h,(o.m||""),name) !== String(o.k||"")) return null;
    return { ver:3, rounds:d, score:median(absAll(d)), name, cid, h, mission:m, mode:t, skin:sk, fx, raw };
  }
  if(v===2){
    if(!o.s1 || !o.s2 || !o.s3) return null;
    const d = [parseInt(o.s1,10), parseInt(o.s2,10), parseInt(o.s3,10)];
    for(let i=0;i<3;i++){ if(!isFinite(d[i]) || Math.abs(d[i])>600) return null; }
    if(median(absAll(d)) < CFG.minValid) return null;
    if(sign2(d,cid,h,(o.m||""),name) !== String(o.k||"")) return null;
    return { ver:2, rounds:d, score:median(absAll(d)), name, cid, h, mission:m, mode:"straight", skin:"classic", fx:"auto", raw };
  }
  if(v===1){
    const s = parseInt(o.s,10);
    if(!isFinite(s) || s<0 || s>600) return null;
    if(s < CFG.minValid) return null;
    if(String(o.r||"") !== "1") return null;
    if(sign1(1,"1",s,cid,h,name) !== String(o.k||"")) return null;
    return { ver:1, rounds:[s], score:s, name, cid, h, mission:"none", mode:"straight", skin:"classic", fx:"auto", raw };
  }
  return null;
}
function buildUrl(){
  const d = S.results, cid = randId();
  const depth = S.challenge ? (S.challenge.h+1) : 0;
  const name = cleanName();
  const m = S.mission==="none" ? "" : S.mission;
  /* v4.2: 링크의 fx 는 세트의 전용 타격 id — 받는 쪽에서도 같은 연출로 열린다 */
  const k = sign3(S.mode, S.skin, skinFx(), d, cid, depth, m, name);
  let q = "v=3&r="+S.rounds+"&t="+S.mode+"&sk="+S.skin+"&fx="+skinFx();
  for(let i=0;i<d.length;i++) q += "&s"+(i+1)+"="+d[i];
  q += "&c="+cid+"&h="+depth+"&k="+k;
  if(m) q += "&m="+m;
  if(name) q += "&n="+encodeURIComponent(name);
  return location.origin + location.pathname + "#" + q;
}
function cleanName(){
  return ($("nameInput").value||"").trim().replace(/[<>&#"'`]/g,"").slice(0,10);
}

/* ---------- canvas helpers ---------- */
function rr(x,y,w,h,r){
  r = Math.max(0, Math.min(r, w/2, h/2));
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}
/* 현재 path에 이어 붙이는 둥근 사각형 (clip evenodd용) */
function rrPath(x,y,w,h,r){
  r = Math.max(0, Math.min(r, w/2, h/2));
  ctx.moveTo(x+r,y);
  ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}
function inkLine(w, alpha){
  ctx.strokeStyle = alpha===undefined ? INK : "rgba(20,20,15,"+alpha+")";
  ctx.lineWidth = w;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
}
/* v4.3.1 — 들쭉날쭉 파단면. 매끈한 원(arc) 대신 톱니 다각형으로 뜯긴 자리를 만든다.
   현재 path 에 이어 붙이므로 beginPath 없이 moveTo/lineTo 만 쓴다(evenodd 클립용). */
function jagHole(cx, cy, rx, ry, teeth, seed, jit){
  const n = Math.max(7, teeth|0), j = jit==null?.30:jit, s = seed||0;
  for(let i=0;i<=n;i++){
    const a = (i%n)/n*TAU;
    const k = 1 + Math.sin(i*12.9898 + s*78.233)*j + Math.cos(i*5.233 + s*37.719)*j*0.70;
    const x = cx + Math.cos(a)*rx*k, y = cy + Math.sin(a)*ry*k;
    if(i) ctx.lineTo(x,y); else ctx.moveTo(x,y);
  }
  ctx.closePath();
}

/* ---------- background ---------- */
const dust = [];
for(let i=0;i<14;i++) dust.push({ x:Math.random(), y:Math.random(), s:0.55+Math.random()*0.9, sp:1.2+Math.random()*2.4, o:0.5+Math.random()*0.5 });

function gameCubes(){
  const cols = ["#FF6B6B","#C8F63B","#FF6B6B","#C8F63B","#FF9E9E","#DDFB79","#FFC94A"];
  for(let i=0;i<7;i++){
    G.cubes.push({
      x:Math.random(), y:Math.random(), s:4+Math.random()*6,
      r:Math.random()*TAU, vr:(Math.random()-.5)*0.5,
      dy:-0.004-Math.random()*0.008, ph:Math.random()*TAU,
      col:cols[i%cols.length]
    });
  }
}

function drawBG(now){
  if(!G.cubes.length) gameCubes();
  ctx.fillStyle = "#FAF9F5"; ctx.fillRect(0,0,W,H);

  if(!bgGrad){
    bgGrad = ctx.createRadialGradient(W*0.5, -H*0.02, 8, W*0.5, H*0.12, Math.max(W,H)*0.95);
    bgGrad.addColorStop(0,"rgba(255,255,255,.95)");
    bgGrad.addColorStop(.55,"rgba(255,253,246,.55)");
    bgGrad.addColorStop(1,"rgba(246,244,236,0)");
  }
  ctx.fillStyle = bgGrad; ctx.fillRect(0,0,W,H);

  // 미세 그리드
  const step = 30;
  ctx.save();
  ctx.strokeStyle = "rgba(20,20,15,.05)"; ctx.lineWidth = 1;
  ctx.beginPath();
  for(let x=0.5; x<W; x+=step){ ctx.moveTo(x,0); ctx.lineTo(x,H); }
  for(let y=0.5; y<H; y+=step){ ctx.moveTo(0,y); ctx.lineTo(W,y); }
  ctx.stroke();
  ctx.restore();

  // 은은한 라임/코랄 기운
  const A = S.arena;
  let g = ctx.createRadialGradient(A.x+A.w*0.5, A.y+A.h*0.46, 8, A.x+A.w*0.5, A.y+A.h*0.46, Math.max(150,A.w*0.95));
  g.addColorStop(0,"rgba(200,246,59,.20)");
  g.addColorStop(.5,"rgba(200,246,59,.05)");
  g.addColorStop(1,"rgba(200,246,59,0)");
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  g = ctx.createRadialGradient(W*0.9, H*1.0, 8, W*0.9, H*1.0, Math.max(160,W*0.7));
  g.addColorStop(0,"rgba(255,107,107,.13)");
  g.addColorStop(1,"rgba(255,107,107,0)");
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);

  // 떠다니는 2.5D 조각 (플레이 영역 안에서만)
  const AR = S.arena;
  ctx.save();
  rr(AR.x, AR.y, AR.w, AR.h, Math.min(26, AR.w*0.075));
  ctx.clip();
  for(const c of G.cubes){
    c.r += c.vr*0.004;
    const y = ((c.y + now*0.00001*c.sp) % 1 + 1) % 1;
    const wob = Math.sin(now/1400 + c.ph)*3;
    drawCube(AR.x + c.x*AR.w + wob, AR.y + y*AR.h, c.s, c.r, c.col, 0.55);
  }
  ctx.restore();
}

function drawCube(x,y,s,rot,col,alpha){
  ctx.save();
  ctx.translate(x,y); ctx.rotate(rot);
  ctx.globalAlpha = (alpha==null?1:alpha);
  const dx = s*0.86, dy = s*0.5, hz = s*0.34;
  // top
  ctx.fillStyle = shade(col, .45);
  ctx.beginPath(); ctx.moveTo(0,-dy); ctx.lineTo(dx,-dy+hz); ctx.lineTo(0,-dy+hz*2); ctx.lineTo(-dx,-dy+hz); ctx.closePath(); ctx.fill();
  // left
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-dx,-dy+hz); ctx.lineTo(0,-dy+hz*2); ctx.lineTo(0,dy); ctx.lineTo(-dx,dy-hz); ctx.closePath(); ctx.fill();
  // right
  ctx.fillStyle = shade(col, -.18);
  ctx.beginPath(); ctx.moveTo(dx,-dy+hz); ctx.lineTo(dx,dy-hz); ctx.lineTo(0,dy); ctx.lineTo(0,-dy+hz*2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* hex color 밝기 조절 */
function shade(hex, amt){
  let h = hex.replace("#","");
  if(h.length===3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  let r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
  if(amt>=0){ r=r+(255-r)*amt; g=g+(255-g)*amt; b=b+(255-b)*amt; }
  else { r=r*(1+amt); g=g*(1+amt); b=b*(1+amt); }
  const to = v => Math.round(clamp(v,0,255)).toString(16).padStart(2,"0");
  return "#"+to(r)+to(g)+to(b);
}

/* ---------- arena ---------- */
function drawArenaFrame(now){
  const A = S.arena;
  if(A.w < 30) return;
  const r = Math.min(26, A.w*0.075);
  ctx.save();
  // 플레이 매트
  ctx.fillStyle = "rgba(255,255,255,.52)";
  rr(A.x, A.y, A.w, A.h, r); ctx.fill();
  ctx.strokeStyle = "rgba(20,20,15,.10)"; ctx.lineWidth = 1.4; ctx.stroke();

  // 코너 틱
  const m = 3, len = Math.min(18, A.w*0.06);
  inkLine(2.4, .55);
  const cs = [[A.x+m,A.y+m,1,1],[A.x+A.w-m,A.y+m,-1,1],[A.x+m,A.y+A.h-m,1,-1],[A.x+A.w-m,A.y+A.h-m,-1,-1]];
  for(const c of cs){
    ctx.beginPath(); ctx.moveTo(c[0], c[1]+c[3]*len); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0]+c[2]*len, c[1]); ctx.stroke();
  }

  // 중앙(타깃) 가이드
  const pg = pillarGeom();
  const cy = A.y + A.h*0.5;
  const gap = pg.w*0.78;
  ctx.save();
  ctx.setLineDash([3,6]); inkLine(1.6, .30);
  ctx.beginPath(); ctx.moveTo(A.x+12, cy); ctx.lineTo(pg.cx-gap, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(pg.cx+gap, cy); ctx.lineTo(A.x+A.w-12, cy); ctx.stroke();
  ctx.setLineDash([]);
  // 타깃 브래킷
  ctx.fillStyle = INK;
  for(const sx of [-1,1]){
    const bx = pg.cx + sx*gap;
    ctx.beginPath();
    if(sx<0){ ctx.moveTo(bx-7, cy-5); ctx.lineTo(bx, cy); ctx.lineTo(bx-7, cy+5); }
    else { ctx.moveTo(bx+7, cy-5); ctx.lineTo(bx, cy); ctx.lineTo(bx+7, cy+5); }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // 손그림 스파클 포인트
  drawSparkle(A.x+A.w*0.13, A.y+A.h*0.14, 8, -0.2, .5);
  drawSparkle(A.x+A.w*0.87, A.y+A.h*0.80, 6, 0.5, .4);
  ctx.restore();
}

/* 4꼭지 손그림 별 */
function drawSparkle(x,y,s,rot,alpha){
  ctx.save();
  ctx.translate(x,y); ctx.rotate(rot||0);
  ctx.globalAlpha = alpha==null?1:alpha;
  inkLine(2, .8);
  ctx.beginPath();
  ctx.moveTo(0,-s); ctx.quadraticCurveTo(s*0.16,-s*0.16, s,0);
  ctx.quadraticCurveTo(s*0.16,s*0.16, 0,s);
  ctx.quadraticCurveTo(-s*0.16,s*0.16, -s,0);
  ctx.quadraticCurveTo(-s*0.16,-s*0.16, 0,-s);
  ctx.closePath(); ctx.stroke();
  ctx.restore();
}

/* ---------- pillar ---------- */
function bodyPath(x, y0, y1, w){
  const h = y1-y0;
  const r = Math.min(w*0.46, Math.max(1, h/2));
  rr(x, y0, w, h, r);
}
function faceY(w){
  if(SKINS[S.skin].faceStyle === "human") return S.arena.y + S.arena.h*0.48;
  return S.arena.y + S.arena.h*0.5 + w*0.62;
}

function drawBody(x, y0, y1, w, o){
  o = o || {};
  const sk = SKINS[S.skin];
  const d = Math.max(4, w*0.19);
  const alpha = o.alpha==null?1:o.alpha;
  ctx.save();
  ctx.globalAlpha = alpha;

  // 2.5D 두께
  ctx.fillStyle = sk.shade;
  bodyPath(x+d, y0+d*0.40, y1+d, w); ctx.fill();
  ctx.strokeStyle = "rgba(20,20,15,.50)"; ctx.lineWidth = 1.3; ctx.stroke();

  // 앞면
  const g = ctx.createLinearGradient(x,0,x+w,0);
  if(o.flesh){
    g.addColorStop(0, shade(sk.flesh,.22)); g.addColorStop(.22, sk.flesh);
    g.addColorStop(.74, sk.flesh); g.addColorStop(1, sk.fleshDeep);
  }else if(sk.holo && !o.flat){
    const hue = (performance.now()/26)%360;
    g.addColorStop(0, "hsl("+hue+",100%,92%)");
    g.addColorStop(.30, "hsl("+((hue+60)%360)+",100%,86%)");
    g.addColorStop(.62, "hsl("+((hue+150)%360)+",100%,84%)");
    g.addColorStop(1, "hsl("+((hue+220)%360)+",100%,78%)");
  }else{
    g.addColorStop(0, sk.light); g.addColorStop(.17, sk.light); g.addColorStop(.48, sk.base);
    g.addColorStop(.84, sk.base); g.addColorStop(1, sk.deep);
  }
  ctx.fillStyle = g;
  bodyPath(x, y0, y1, w); ctx.fill();

  // 광택 · 세로 음영
  ctx.save();
  bodyPath(x, y0, y1, w); ctx.clip();
  const vg = ctx.createLinearGradient(0,y0,0,y1);
  vg.addColorStop(0,"rgba(255,255,255,.20)");
  vg.addColorStop(.12,"rgba(255,255,255,0)");
  vg.addColorStop(.82,"rgba(20,20,15,0)");
  vg.addColorStop(1,"rgba(20,20,15,.13)");
  ctx.fillStyle = vg; ctx.fillRect(x-1, y0, w+2, y1-y0);

  ctx.fillStyle = "rgba(255,255,255,.55)";
  rr(x+w*0.12, y0+w*0.14, w*0.11, Math.max(10,(y1-y0)-w*0.28), w*0.06); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.30)";
  rr(x+w*0.30, y0+w*0.20, w*0.05, Math.max(8,(y1-y0)-w*0.40), w*0.03); ctx.fill();

  // 오른쪽 안쪽 그림자
  const eg = ctx.createLinearGradient(x+w*0.72,0,x+w,0);
  eg.addColorStop(0,"rgba(20,20,15,0)"); eg.addColorStop(1,"rgba(20,20,15,.16)");
  ctx.fillStyle = eg; ctx.fillRect(x+w*0.72, y0, w*0.28, y1-y0);
  ctx.restore();

  // 세트별 기둥 무늬(치즈 구멍·빌딩 창·우유팩·달 크레이터)
  drawPillarDeco(x, y0, y1, w, sk, o);

  // 검은 아웃라인
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.8, w*0.042); ctx.lineJoin = "round";
  bodyPath(x, y0, y1, w); ctx.stroke();

  // 뼈다귀 기둥: 위아래 관절 혹
  drawPillarPost(x, y0, y1, w, sk, o);

  // 얼굴
  if(o.face){
    drawFace(x+w/2, o.faceY==null?faceY(w):o.faceY, o.faceW||w, o.face, o.t||0);
  }
  ctx.restore();
}

function drawGroundShadow(pg, ap){
  ctx.save();
  ctx.globalAlpha = ap;
  const g = ctx.createRadialGradient(pg.cx+pg.w*0.22, pg.bottom, 1, pg.cx+pg.w*0.22, pg.bottom, pg.w*1.5);
  g.addColorStop(0,"rgba(20,20,15,.17)");
  g.addColorStop(1,"rgba(20,20,15,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(pg.cx+pg.w*0.22, pg.bottom, pg.w*1.3, pg.w*0.30, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawPillarDeco(x, y0, y1, w, sk, o){
  const deco = sk.deco;
  if(!deco || deco==="none" || o.flat) return;
  const h = y1-y0;
  ctx.save();
  bodyPath(x, y0, y1, w); ctx.clip();

  if(deco==="cheese"){
    // 치즈 구멍 — 2.5D 음영 + 하이라이트
    const holes = [[.30,.12,.16],[.63,.22,.12],[.38,.36,.14],[.60,.78,.10],[.34,.88,.13],[.66,.94,.08]];
    for(const hr of holes){
      const cx = x+hr[0]*w, cy = y0+hr[1]*h, r = hr[2]*w;
      ctx.fillStyle = shade(sk.deep,-.10);
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r*0.86, .18, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.30)";
      ctx.beginPath(); ctx.ellipse(cx-r*0.20, cy-r*0.26, r*0.44, r*0.30, .18, 0, TAU); ctx.fill();
    }
  } else if(deco==="building"){
    // 빌딩 창문 — 얼굴(중앙)은 비워 두고 위·아래에만
    for(let fy=0.05; fy<0.96; fy+=0.062){
      if(fy>0.40 && fy<0.76) continue;
      for(const fx of [0.18,0.58]){
        const wx = x+fx*w, wy = y0+fy*h, ww = w*0.24, wh = Math.min(h*0.026, w*0.17);
        ctx.fillStyle = "rgba(150,196,232,.85)";
        rr(wx, wy, ww, wh, Math.min(2.5, wh*0.4)); ctx.fill();
        ctx.strokeStyle = "rgba(20,20,15,.30)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.70)";
        ctx.fillRect(wx+1.4, wy+1.1, ww*0.34, Math.max(1, wh*0.20));
      }
    }
  } else if(deco==="milk"){
    // 우유팩 — 위 파란 띠 · 우유 방울 · 아래 접힌 선
    ctx.fillStyle = "rgba(127,211,247,.95)";
    rr(x, y0+h*0.052, w, h*0.034, 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.70)";
    rr(x+w*0.12, y0+h*0.059, w*0.30, h*0.010, 2); ctx.fill();
    const dx = x+w*0.52, dy = y0+h*0.19;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(dx, dy-w*0.20);
    ctx.quadraticCurveTo(dx+w*0.16, dy+w*0.02, dx, dy+w*0.11);
    ctx.quadraticCurveTo(dx-w*0.16, dy+w*0.02, dx, dy-w*0.20);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,20,15,.35)"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.setLineDash([w*0.11, w*0.07]);
    ctx.strokeStyle = "rgba(20,20,15,.16)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y0+h*0.92); ctx.lineTo(x+w, y0+h*0.92); ctx.stroke();
    ctx.setLineDash([]);
  } else if(deco==="moon"){
    // 달 크레이터
    const cr = [[.30,.13,.17],[.66,.10,.10],[.34,.30,.12],[.62,.82,.13],[.32,.90,.085],[.66,.94,.07]];
    for(const q of cr){
      const cx = x+q[0]*w, cy = y0+q[1]*h, r = q[2]*w;
      ctx.fillStyle = shade(sk.deep,-.08);
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r*0.62, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.40)";
      ctx.beginPath(); ctx.ellipse(cx, cy+r*0.22, r*0.80, r*0.32, 0, 0, TAU); ctx.fill();
    }
  } else if(deco==="skin"){
    // 주근깨 · 수염 자국 · 목 주름
    ctx.fillStyle = "rgba(176,106,72,.30)";
    const fr = [[.26,.60],[.34,.65],[.62,.61],[.70,.66],[.30,.73],[.67,.76],[.42,.80],[.58,.82],[.22,.46],[.76,.44]];
    for(const q of fr){
      ctx.beginPath(); ctx.arc(x+q[0]*w, y0+q[1]*h, Math.max(1,w*0.020), 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = "rgba(20,20,15,.12)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x+w*0.16, y0+h*0.92); ctx.quadraticCurveTo(x+w*0.5, y0+h*0.885, x+w*0.84, y0+h*0.92); ctx.stroke();
  } else if(deco==="bone"){
    // 뼈다귀 — 관절 이음새
    ctx.fillStyle = "rgba(214,192,152,.55)";
    rr(x, y0+h*0.15, w, h*0.018, 3); ctx.fill();
    rr(x, y0+h*0.83, w, h*0.018, 3); ctx.fill();
    ctx.strokeStyle = "rgba(20,20,15,.10)"; ctx.lineWidth = 1.2;
    for(let i=0;i<3;i++){
      ctx.beginPath();
      ctx.moveTo(x+w*(0.22+i*0.26), y0+h*0.20);
      ctx.lineTo(x+w*(0.22+i*0.26), y0+h*0.80);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPillarPost(x, y0, y1, w, sk, o){
  if(o.flat) return;
  if(sk.faceStyle === "human"){
    // 부스스한 머리카락
    ctx.save();
    ctx.fillStyle = "#4A3226"; ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.2, w*0.028); ctx.lineJoin = "round";
    const top = y0 + 2;
    for(let i=0;i<6;i++){
      const cx0 = x + w*(0.08 + i*0.168);
      const hgt = w*(0.11 + 0.07*Math.sin(i*2.1));
      ctx.beginPath();
      ctx.moveTo(cx0-w*0.055, top);
      ctx.quadraticCurveTo(cx0-w*0.025, top-hgt, cx0+w*0.020, top-hgt*0.62);
      ctx.quadraticCurveTo(cx0+w*0.060, top-hgt*0.28, cx0+w*0.055, top);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if(sk.deco!=="bone") return;
  const r = w*0.23;
  for(const cy of [y0+r*0.30, y1-r*0.30]){
    for(const cx of [x+w*0.02, x+w*0.98]){
      ctx.fillStyle = sk.base;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, w*0.036); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.beginPath(); ctx.arc(cx-r*0.28, cy-r*0.30, r*0.34, 0, TAU); ctx.fill();
    }
  }
}

/* ---------- 얼굴 ---------- */
function drawFace(cx, cy, w, mood, t){
  if(SKINS[S.skin].faceStyle === "human"){ drawHumanFace(cx, cy, w, mood, t); return; }
  const s = w;                       // 스케일 단위
  const ex = s*0.178;                // 눈 좌우 간격
  const ey = cy - s*0.055;
  const lw = Math.max(2.2, s*0.075);
  ctx.save();
  ctx.strokeStyle = INK; ctx.fillStyle = INK;
  ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.lineJoin = "round";

  if(mood==="idle" || mood==="melt"){
    if(mood==="idle"){
      // 왼쪽 눈: 세로 획 / 오른쪽 눈: 윙크
      ctx.beginPath(); ctx.moveTo(cx-ex, ey-s*0.10); ctx.lineTo(cx-ex, ey+s*0.10); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx+ex-s*0.095, ey-s*0.105);
      ctx.lineTo(cx+ex+s*0.062, ey);
      ctx.lineTo(cx+ex-s*0.095, ey+s*0.105);
      ctx.stroke();
    }else{
      // 스르르: 축 처진 눈
      for(const sx of [-1,1]){
        ctx.beginPath();
        ctx.moveTo(cx+sx*ex-s*0.075, ey-s*0.02);
        ctx.quadraticCurveTo(cx+sx*ex, ey+s*0.055, cx+sx*ex+s*0.075, ey-s*0.02);
        ctx.stroke();
      }
    }
    // 입
    ctx.beginPath();
    ctx.arc(cx, ey+s*0.115, s*0.215, 0.18*Math.PI, 0.82*Math.PI);
    ctx.stroke();
    // 혀
    ctx.fillStyle = SKINS[S.skin].flesh;
    ctx.beginPath();
    ctx.ellipse(cx+s*0.062, ey+s*0.275, s*0.080, s*0.095, 0.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.2, s*0.030); ctx.stroke();

    if(mood==="melt"){
      // 땀방울
      for(let i=0;i<2;i++){
        const dx = (i?1:-1)*s*0.30, dy = cy - s*(0.05+0.10*((t*1.6+i*0.35)%1));
        ctx.fillStyle = "#7FE7FF";
        ctx.beginPath(); ctx.ellipse(cx+dx, dy, s*0.045, s*0.065, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = Math.max(1.1, s*0.026); ctx.strokeStyle = INK; ctx.stroke();
      }
    }
  }
  else if(mood==="dazed"){
    // + 눈, x 눈, 꾸불꾸불 입
    ctx.beginPath();
    ctx.moveTo(cx-ex-s*0.06, ey); ctx.lineTo(cx-ex+s*0.06, ey);
    ctx.moveTo(cx-ex, ey-s*0.075); ctx.lineTo(cx-ex, ey+s*0.075);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx+ex-s*0.06, ey-s*0.07); ctx.lineTo(cx+ex+s*0.06, ey+s*0.07);
    ctx.moveTo(cx+ex+s*0.06, ey-s*0.07); ctx.lineTo(cx+ex-s*0.06, ey+s*0.07);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx-s*0.13, ey+s*0.16);
    ctx.quadraticCurveTo(cx-s*0.04, ey+s*0.115, cx+s*0.03, ey+s*0.17);
    ctx.quadraticCurveTo(cx+s*0.09, ey+s*0.215, cx+s*0.14, ey+s*0.165);
    ctx.stroke();
  }
  else if(mood==="love"){
    // 반한 눈 (하트) + 활짝 웃음
    for(const sx of [-1,1]){
      const hx = cx+sx*ex, hy = ey-s*0.01, r = s*0.085;
      ctx.save(); ctx.translate(hx,hy);
      ctx.fillStyle = "#FF6B8A";
      ctx.beginPath();
      ctx.moveTo(0,r*0.75);
      ctx.bezierCurveTo(-r*1.35,-r*0.25,-r*0.55,-r*1.30, 0,-r*0.42);
      ctx.bezierCurveTo(r*0.55,-r*1.30, r*1.35,-r*0.25, 0,r*0.75);
      ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.2,s*0.028); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, ey+s*0.10, s*0.20, 0.10*Math.PI, 0.90*Math.PI);
    ctx.stroke();
    // 반짝이
    for(const q of [[-0.33,-0.16,0.075],[0.33,-0.10,0.060]]){
      drawSparkle(cx+q[0]*s, cy+q[1]*s, s*q[2], 0.2, .95);
    }
  }
  else if(mood==="shock"){
    for(const sx of [-1,1]){
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.ellipse(cx+sx*ex, ey, s*0.085, s*0.105, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6,s*0.045); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(cx+sx*ex, ey+s*0.008, s*0.036, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(cx, ey+s*0.20, s*0.075, s*0.085, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = SKINS[S.skin].flesh;
    ctx.beginPath(); ctx.ellipse(cx, ey+s*0.235, s*0.045, s*0.035, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* 사람 얼굴 기둥(메이크업 세트) — 못생김 → 단계별 변신 */
function drawHumanFace(cx, cy, w, mood, t){
  const s = w, lw = Math.max(1.9, s*0.040);
  const X = v=>cx+v*s, Y = v=>cy+v*s;
  const ink = (k)=>{ ctx.strokeStyle = INK; ctx.lineWidth = k||lw; ctx.lineCap = "round"; ctx.lineJoin = "round"; };
  const glam  = mood==="glam";
  const half  = mood==="half";
  const bad   = mood==="smeared";
  const dazed = mood==="dazed";
  const shock = mood==="shock";

  ctx.save();
  const FS = glam ? 1.34 : 1.22;
  ctx.translate(cx, cy); ctx.scale(FS, FS); ctx.translate(-cx, -cy);

  /* ---- 볼터치 ---- */
  ctx.save();
  const blush = (x,y,rx,ry,a)=>{ ctx.globalAlpha=a; ctx.fillStyle="#FF7C8E"; ctx.beginPath(); ctx.ellipse(X(x),Y(y),rx*s,ry*s,0,0,TAU); ctx.fill(); };
  if(bad){ blush(-0.30,0.10,0.18,0.135,.55); blush(0.30,0.10,0.18,0.135,.55); }
  else if(half){ blush(-0.30,0.09,0.13,0.09,.36); }
  else if(glam){ blush(-0.29,0.09,0.10,0.055,.30); blush(0.29,0.09,0.10,0.055,.30); }
  else { blush(-0.31,0.09,0.10,0.07,.22); blush(0.31,0.09,0.10,0.07,.22); }
  ctx.restore();

  /* ---- 눈썹 ---- */
  ink(lw*(glam?0.95:1.35));
  if(glam){
    ctx.beginPath(); ctx.moveTo(X(-0.30),Y(-0.235)); ctx.quadraticCurveTo(X(-0.20),Y(-0.290),X(-0.09),Y(-0.240)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0.09),Y(-0.240)); ctx.quadraticCurveTo(X(0.20),Y(-0.290),X(0.30),Y(-0.235)); ctx.stroke();
  } else if(half){
    ctx.beginPath(); ctx.moveTo(X(-0.30),Y(-0.235)); ctx.quadraticCurveTo(X(-0.20),Y(-0.285),X(-0.09),Y(-0.240)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0.08),Y(-0.270)); ctx.lineTo(X(0.31),Y(-0.245)); ctx.stroke();
  } else if(bad){
    ctx.beginPath(); ctx.moveTo(X(-0.33),Y(-0.285)); ctx.lineTo(X(-0.09),Y(-0.205)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0.09),Y(-0.300)); ctx.lineTo(X(0.32),Y(-0.260)); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(X(-0.32),Y(-0.230)); ctx.lineTo(X(-0.09),Y(-0.262)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0.08),Y(-0.262)); ctx.lineTo(X(0.31),Y(-0.218)); ctx.stroke();
  }

  /* ---- 눈 ---- */
  const eye = (x,y,rx,ry,mode)=>{
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.ellipse(X(x),Y(y),rx*s,ry*s,0,0,TAU); ctx.fill();
    ink(Math.max(1.4,s*0.024)); ctx.stroke();
    if(mode==="closed"){
      ink(Math.max(1.6,s*0.032));
      ctx.beginPath(); ctx.arc(X(x),Y(y-s*0.005),rx*s*0.82,0.16*Math.PI,0.84*Math.PI); ctx.stroke();
    }else if(mode==="dizzy"){
      ink(Math.max(1.5,s*0.030));
      ctx.beginPath();
      ctx.moveTo(X(x-rx*0.55),Y(y-ry*0.55)); ctx.lineTo(X(x+rx*0.55),Y(y+ry*0.55));
      ctx.moveTo(X(x+rx*0.55),Y(y-ry*0.55)); ctx.lineTo(X(x-rx*0.55),Y(y+ry*0.55));
      ctx.stroke();
    }else{
      ctx.fillStyle = INK;
      const pr = Math.min(rx*s*0.58, s*0.046);
      const px = mode==="wide"?0:-s*0.012, py = mode==="wide"?0:s*0.006;
      ctx.beginPath(); ctx.arc(X(x)+px,Y(y)+py,pr,0,TAU); ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(X(x)+px-pr*0.34,Y(y)+py-pr*0.36, Math.max(1,s*0.014),0,TAU); ctx.fill();
    }
    ctx.restore();
  };

  if(glam){
    eye(-0.185,-0.105,0.085,0.070);
    eye( 0.185,-0.105,0.085,0.070);
    // 속눈썹
    ink(Math.max(1.3,s*0.026));
    for(const sx of [-1,1]){
      for(let i=0;i<2;i++){
        const bx0 = sx*(0.245 - i*0.020), by0 = -0.135 + i*0.032;
        ctx.beginPath();
        ctx.moveTo(X(bx0), Y(by0));
        ctx.quadraticCurveTo(X(bx0+sx*0.020), Y(by0-0.050), X(bx0+sx*0.052), Y(by0-0.060+i*0.010));
        ctx.stroke();
      }
    }
  } else if(half){
    eye(-0.185,-0.105,0.085,0.070);
    eye( 0.190,-0.100,0.055,0.048);
    ink(Math.max(1.3,s*0.026));
    for(let i=0;i<3;i++){
      const a = -Math.PI*0.72 + i*0.20;
      const ex = -0.185 + Math.cos(a)*0.085, ey = -0.105 + Math.sin(a)*0.070;
      ctx.beginPath(); ctx.moveTo(X(ex),Y(ey)); ctx.lineTo(X(ex+Math.cos(a)*0.045),Y(ey+Math.sin(a)*0.042)); ctx.stroke();
    }
  } else if(bad){
    eye(-0.190,-0.100,0.062,0.055,"closed");
    eye( 0.195,-0.105,0.070,0.062);
  } else if(dazed){
    eye(-0.190,-0.100,0.060,0.052,"dizzy");
    eye( 0.190,-0.100,0.060,0.052,"dizzy");
  } else if(shock){
    eye(-0.185,-0.100,0.090,0.080,"wide");
    eye( 0.185,-0.100,0.090,0.080,"wide");
  } else {
    eye(-0.195,-0.100,0.072,0.060);
    eye( 0.190,-0.105,0.064,0.055);
  }

  /* ---- 코 ---- */
  ctx.save();
  if(glam){
    ctx.fillStyle = "#F7B99C";
    ctx.beginPath(); ctx.ellipse(X(0),Y(0.035),0.038*s,0.028*s,0,0,TAU); ctx.fill();
    ink(Math.max(1.1,s*0.020)); ctx.stroke();
  } else if(bad){
    ctx.fillStyle = "#F0A987";
    ctx.beginPath(); ctx.ellipse(X(0.015),Y(0.045),0.105*s,0.090*s,-0.15,0,TAU); ctx.fill();
    ink(); ctx.stroke();
    ink(Math.max(1.2,s*0.022));
    ctx.beginPath(); ctx.arc(X(-0.030),Y(0.065),0.028*s,0.1*Math.PI,0.9*Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(0.052),Y(0.062),0.028*s,0.1*Math.PI,0.9*Math.PI); ctx.stroke();
  } else {
    ctx.fillStyle = "#F0A987";
    ctx.beginPath(); ctx.ellipse(X(0),Y(0.040),0.098*s,0.082*s,0,0,TAU); ctx.fill();
    ink(); ctx.stroke();
    ink(Math.max(1.2,s*0.022));
    ctx.beginPath(); ctx.arc(X(-0.030),Y(0.058),0.026*s,0.1*Math.PI,0.9*Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(0.052),Y(0.055),0.026*s,0.1*Math.PI,0.9*Math.PI); ctx.stroke();
  }
  ctx.restore();

  /* ---- 입 ---- */
  ctx.save();
  ink(Math.max(1.6,s*0.032));
  if(glam){
    // 하트 입술
    ctx.fillStyle = "#F0385C";
    ctx.beginPath();
    ctx.moveTo(X(0),Y(0.232));
    ctx.bezierCurveTo(X(-0.115),Y(0.150),X(-0.200),Y(0.218),X(-0.072),Y(0.252));
    ctx.bezierCurveTo(X(-0.050),Y(0.258),X(-0.024),Y(0.258),X(0),Y(0.244));
    ctx.bezierCurveTo(X(0.024),Y(0.258),X(0.050),Y(0.258),X(0.072),Y(0.252));
    ctx.bezierCurveTo(X(0.200),Y(0.218),X(0.115),Y(0.150),X(0),Y(0.232));
    ctx.fill();
    ink(Math.max(1.3,s*0.024)); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.80)";
    ctx.beginPath(); ctx.ellipse(X(-0.055),Y(0.212),0.030*s,0.012*s,-0.35,0,TAU); ctx.fill();
  } else if(half){
    // 반만 붉은, 삐뚤어진 입술
    ctx.fillStyle = "#F0385C";
    ctx.beginPath();
    ctx.moveTo(X(0.010),Y(0.205));
    ctx.quadraticCurveTo(X(0.095),Y(0.190),X(0.120),Y(0.225));
    ctx.quadraticCurveTo(X(0.060),Y(0.258),X(0.010),Y(0.232));
    ctx.closePath(); ctx.fill();
    ink(Math.max(1.3,s*0.024)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-0.16),Y(0.225)); ctx.quadraticCurveTo(X(0),Y(0.255),X(0.16),Y(0.222)); ctx.stroke();
  } else if(bad){
    // 번진 립스틱
    ctx.fillStyle = "#F0385C";
    ctx.beginPath();
    ctx.ellipse(X(0.055),Y(0.225),0.185*s,0.080*s,-0.22,0,TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X(0.20),Y(0.245),0.070*s,0.038*s,-0.5,0,TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X(-0.16),Y(0.205),0.045*s,0.025*s,0.4,0,TAU); ctx.fill();
    ink(Math.max(1.2,s*0.022)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-0.17),Y(0.230)); ctx.quadraticCurveTo(X(0.02),Y(0.275),X(0.19),Y(0.245)); ctx.stroke();
  } else if(dazed){
    ctx.beginPath();
    ctx.moveTo(X(-0.13),Y(0.220));
    ctx.quadraticCurveTo(X(-0.05),Y(0.195),X(0.02),Y(0.225));
    ctx.quadraticCurveTo(X(0.08),Y(0.250),X(0.14),Y(0.215));
    ctx.stroke();
  } else if(shock){
    ctx.fillStyle = "#8A3B2E";
    ctx.beginPath(); ctx.ellipse(X(0),Y(0.235),0.075*s,0.095*s,0,0,TAU); ctx.fill();
    ink(); ctx.stroke();
  } else {
    // 큰 웃음 + 앞니
    ctx.beginPath(); ctx.moveTo(X(-0.19),Y(0.190)); ctx.quadraticCurveTo(X(0),Y(0.310),X(0.19),Y(0.190)); ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); rrLocal(ctx, X(-0.055),Y(0.212),0.110*s,0.052*s,0.012*s); ctx.fill();
    ink(Math.max(1.2,s*0.022)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0),Y(0.212)); ctx.lineTo(X(0),Y(0.264)); ctx.stroke();
  }
  ctx.restore();

  /* ---- 이중턱 · 수염 ---- */
  if(!glam){
    ctx.save();
    ctx.globalAlpha = bad?0.55:0.35;
    ink(Math.max(1.2,s*0.024));
    ctx.beginPath(); ctx.arc(X(0.01),Y(0.300),0.185*s,0.18*Math.PI,0.82*Math.PI); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.28; ctx.fillStyle = INK;
    for(let i=0;i<7;i++){
      const ax = -0.18 + (i%4)*0.085, ay = 0.285 + Math.floor(i/4)*0.045 + (i%3)*0.012;
      ctx.beginPath(); ctx.arc(X(ax),Y(ay),Math.max(0.7,s*0.008),0,TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ---- 반짝이 (변신 성공) ---- */
  if(glam){
    for(const q of [[-0.34,-0.24,0.09],[0.33,-0.18,0.070],[0.30,0.30,0.060],[-0.30,0.28,0.050]]){
      drawSparkle(X(q[0]), Y(q[1]), s*q[2], 0.25, 0.9);
    }
  }
  if(bad){
    // 땀방울
    ctx.save();
    ctx.fillStyle = "#7FE7FF";
    for(let i=0;i<2;i++){
      const k = ((t*1.4+i*0.4)%1);
      const x = (i? 0.34 : -0.36), y = -0.22 + k*0.16;
      ctx.beginPath(); ctx.ellipse(X(x),Y(y),0.030*s,0.045*s,0,0,TAU); ctx.fill();
      ink(Math.max(1.1,s*0.018)); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- 단면 ---------- */
function drawCutFace(cx, y, w, alpha){
  const sk = SKINS[S.skin];
  const seedN = sk.seedN || 5;
  const rx = w*0.53, ry = w*0.195;
  ctx.save();
  if(alpha!=null) ctx.globalAlpha = alpha;
  ctx.fillStyle = sk.deep;
  ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = sk.flesh;
  ctx.beginPath(); ctx.ellipse(cx, y, rx*0.85, ry*0.76, 0, 0, TAU); ctx.fill();
  const g = ctx.createLinearGradient(cx-rx, y-ry, cx+rx, y+ry);
  g.addColorStop(0,"rgba(255,255,255,.55)");
  g.addColorStop(.45,"rgba(255,255,255,.06)");
  g.addColorStop(1,"rgba(20,20,15,.10)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(cx, y, rx*0.85, ry*0.76, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = sk.seed;
  const seeds = seedN;
  for(let i=0;i<seeds;i++){
    const a = i*1.26+0.5;
    ctx.beginPath();
    ctx.ellipse(cx+Math.cos(a)*rx*0.46, y+Math.sin(a)*ry*0.42, w*0.030, w*0.020, a, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, w*0.036);
  ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

/* ---------- pillar draw ---------- */
function drawPillar(now){
  const pg = pillarGeom();
  let ap = 1;
  if(G.appearAt){
    const k = (now-G.appearAt)/360;
    if(k < 1) ap = easeOut(clamp(k,0,1));
  }
  drawGroundShadow(pg, ap);

  ctx.save();
  if(ap < 1){
    const sy = 0.72 + 0.28*ap;
    ctx.translate(pg.cx, pg.bottom); ctx.scale(1, sy); ctx.translate(-pg.cx, -pg.bottom);
    ctx.globalAlpha = ap;
  }
  if(!G.dmg){
    const prox = coreProx();
    if(prox > 0.02){ // 칼이 가까우면 살짝 움찔
      ctx.translate(pg.cx, pg.bottom);
      ctx.scale(1+0.035*prox, 1-0.030*prox);
      ctx.translate(-pg.cx, -pg.bottom);
    }
    drawBody(pg.cx-pg.w/2, pg.top, pg.bottom, pg.w, { face:"idle", now });
  }else{
    const d = G.dmg, t = clamp((now-d.t0)/d.dur, 0, 1);
    /* v4.2: 세트 ↔ 타격 1:1 — 한 세트의 연출은 다른 세트에서 쓰지 않는다 */
    const full = FULLFX[d.type];
    if(full && d.center) full(pg,d,t,now);
    else if(full && d.type==="glam") full(pg,d,t,now);   /* 메이크업은 옆맞음도 반쪽 변신 */
    else drawChip(pg,d,t,now);
  }
  ctx.restore();
}

function gradeFace(d){
  return d.grade==="perfect" ? "love" : d.grade==="miss" ? "dazed" : "idle";
}

/* 옆을 맞았을 때 파인 단면의 세트별 질감 (v4.2 — 겹치지 않게) */
function chipExtra(kind, ix, cut, r, w, sk){
  ctx.save();
  if(kind==="duck"){                       /* 치즈 — 구멍 */
    ctx.fillStyle = shade(sk.deep, -0.08);
    for(const q of [[-0.34,-0.26,0.20],[0.30,0.14,0.16],[0.02,0.46,0.12]]){
      ctx.beginPath();
      ctx.ellipse(ix+q[0]*r, cut+q[1]*r, r*q[2], r*q[2]*0.85, .2, 0, TAU);
      ctx.fill();
    }
  } else if(kind==="hero"){                /* 빌딩 — 철근·콘크리트 */
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.beginPath(); ctx.arc(ix-r*0.22, cut-r*0.28, r*0.42, 0, TAU); ctx.fill();
    inkLine(Math.max(1, r*0.10), .6);
    for(let i=0;i<2;i++){
      ctx.beginPath();
      ctx.moveTo(ix-r*0.82, cut+(i-0.5)*r*0.48);
      ctx.lineTo(ix+r*0.82, cut+(i-0.5)*r*0.48);
      ctx.stroke();
    }
  } else if(kind==="cat"){                 /* 우유 — 흰 방울 */
    ctx.fillStyle = "rgba(255,255,255,.96)";
    for(let i=0;i<3;i++){
      ctx.beginPath();
      ctx.ellipse(ix+r*(i-1)*0.46, cut+r*(0.42+i*0.14), r*0.15, r*0.21, 0, 0, TAU);
      ctx.fill();
    }
  } else if(kind==="ufo"){                 /* 달 — 초록 발광 테두리 */
    ctx.strokeStyle = "#9BE94F"; ctx.lineWidth = Math.max(1.6, r*0.10);
    ctx.beginPath(); ctx.arc(ix, cut, r*0.90, 0, TAU); ctx.stroke();
    ctx.fillStyle = "rgba(30,38,50,.45)";
    for(const q of [[-0.24,-0.18,0.16],[0.26,0.22,0.13]]){
      ctx.beginPath(); ctx.ellipse(ix+q[0]*r, cut+q[1]*r, r*q[2], r*q[2]*0.8, .2, 0, TAU); ctx.fill();
    }
  } else if(kind==="shiba"){               /* 뼈 — 골수 */
    ctx.beginPath(); ctx.ellipse(ix, cut, r*0.34, r*0.30, .2, 0, TAU);
    ctx.fillStyle = "#F2A0A8"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r*0.06); ctx.stroke();
  }
  ctx.restore();
}

/* 옆을 맞았을 때: 맞은 쪽만 깎여 나가고 기둥은 서 있다 */
function drawChip(pg,d,t,now){
  const x = pg.cx-pg.w/2, w = pg.w;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+16, pg.bottom-16);
  const ix = pg.cx + d.u*w*0.5;
  const r = w*0.34*easeOut(clamp(t*2.6,0,1));
  const sk = SKINS[S.skin];
  const sd = (d.side||1)*3.7 + (d.u||0)*11 + (d.grade==="perfect"?2.4:0);

  ctx.save();
  ctx.translate(pg.cx, pg.bottom);
  ctx.rotate(d.side*0.016*Math.sin(Math.min(1,t*1.5)*Math.PI));
  ctx.translate(-pg.cx, -pg.bottom);

  // 기둥 — 맞은 쪽만 들쭉날쭉 뜯겨 나간 모양(톱니 단면)
  ctx.save();
  ctx.beginPath();
  rrPath(x, pg.top, w, pg.bottom-pg.top, Math.min(w*0.46,(pg.bottom-pg.top)/2));
  jagHole(ix, cut, r*1.02, r*0.94, 9, sd);
  ctx.clip("evenodd");
  drawBody(x, pg.top, pg.bottom, w, { face:gradeFace(d), now });
  ctx.restore();

  // 파인 자리 단면 — 안쪽 그늘(두께) → 과육 → 찢긴 섬유 → 톱니 테두리
  ctx.save();
  bodyPath(x, pg.top, pg.bottom, w); ctx.clip();
  ctx.fillStyle = "rgba(20,20,15,.34)";
  ctx.beginPath(); jagHole(ix, cut+r*0.12, r*1.05, r*0.98, 9, sd+1.7); ctx.fill();
  ctx.fillStyle = sk.flesh;
  ctx.beginPath(); jagHole(ix, cut, r, r*0.92, 9, sd); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.50)"; ctx.lineWidth = Math.max(1, w*0.017);
  for(let i=0;i<5;i++){
    const a = i*1.31+0.4;
    ctx.beginPath();
    ctx.moveTo(ix+Math.cos(a)*r*0.28, cut+Math.sin(a)*r*0.24);
    ctx.lineTo(ix+Math.cos(a)*r*0.84, cut+Math.sin(a)*r*0.76);
    ctx.stroke();
  }
  ctx.fillStyle = sk.seed;
  for(let i=0;i<4;i++){
    const a = i*1.43+0.4;
    ctx.beginPath();
    ctx.ellipse(ix+Math.cos(a)*r*0.42, cut+Math.sin(a)*r*0.38, Math.max(1,r*0.11), Math.max(1,r*0.07), a, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.8, w*0.04);
  ctx.beginPath(); jagHole(ix, cut, r, r*0.92, 9, sd); ctx.stroke();
  chipExtra(sk.kind, ix, cut, r, w, sk);
  ctx.restore();

  // 균열 — 파인 자리에서 위·아래로 갈라진다
  drawCrackFan(ix, cut, w, 0.85, 5, sd, r*0.92);
  ctx.save();
  ctx.globalAlpha = Math.max(0,1-t*1.6)*0.8;
  inkLine(Math.max(1.3, w*0.026), .75);
  ctx.beginPath();
  ctx.moveTo(ix + d.side*r*0.30, cut + r*0.85);
  ctx.lineTo(ix + d.side*r*0.02, cut + r*1.35);
  ctx.lineTo(ix + d.side*r*0.36, cut + r*1.80);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/* 메이크업 변신: 맞은 좌표·정확도에 따라 얼굴이 바뀐다 */
function drawGlam(pg,d,t,now){
  const e = easeOut(clamp(t*1.6,0,1));
  const w = (d.center && d.grade==="perfect") ? pg.w*(1-0.13*e) : pg.w;
  const mood = d.grade==="perfect" ? "glam" : d.grade==="normal" ? "half" : "smeared";
  const x = pg.cx - w/2;

  if(d.grade==="perfect"){
    ctx.save();
    ctx.globalAlpha = Math.max(0,1-t*1.15)*0.75;
    const g = ctx.createRadialGradient(pg.cx, pg.cy, 4, pg.cx, pg.cy, pg.w*3.4);
    g.addColorStop(0,"rgba(255,255,225,.98)");
    g.addColorStop(.38,"rgba(255,214,120,.42)");
    g.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(S.arena.x, S.arena.y, S.arena.w, S.arena.h);
    ctx.globalAlpha = Math.max(0,1-t*1.35)*0.8;
    inkLine(2.4,.8);
    for(let i=0;i<10;i++){
      const a = i*TAU/10 + t*0.55;
      const r0 = pg.w*(0.95+0.9*e), r1 = r0 + pg.w*0.55;
      ctx.beginPath();
      ctx.moveTo(pg.cx+Math.cos(a)*r0, pg.cy+Math.sin(a)*r0);
      ctx.lineTo(pg.cx+Math.cos(a)*r1, pg.cy+Math.sin(a)*r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(Math.sin(t*22)*pg.w*0.012*(1-t), 0);
  if(d.center){
    drawBody(x, pg.top, pg.bottom, w, { face:mood, now, faceY: faceY(w), faceW: pg.w*0.94 });
  }else{
    // 맞은 쪽 반쪽만 변신, 반대쪽은 그대로
    ctx.save();
    ctx.beginPath();
    if(d.side<0) ctx.rect(pg.cx-pg.w*1.4, pg.top-60, pg.w*1.4, pg.bottom-pg.top+120);
    else ctx.rect(pg.cx, pg.top-60, pg.w*1.4, pg.bottom-pg.top+120);
    ctx.clip();
    drawBody(x, pg.top, pg.bottom, w, { face:mood, now, faceY: faceY(w) });
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    if(d.side<0) ctx.rect(pg.cx, pg.top-60, pg.w*1.4, pg.bottom-pg.top+120);
    else ctx.rect(pg.cx-pg.w*1.4, pg.top-60, pg.w*1.4, pg.bottom-pg.top+120);
    ctx.clip();
    drawBody(x, pg.top, pg.bottom, w, { face:"idle", now, faceY: faceY(w) });
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = .30; inkLine(1.4,.6);
    ctx.setLineDash([4,4]);
    ctx.beginPath(); ctx.moveTo(pg.cx, pg.top+6); ctx.lineTo(pg.cx, pg.bottom-6); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.restore();
}

function coreProx(){
  try{
    if(!G.blade) return 0;
    return clamp(1 - Math.abs(G.blade.x-0.5)/0.32, 0, 1);
  }catch(e){ return 0; }
}

function drawSlice(pg,d,t,now){
  const x = pg.cx-pg.w/2, w = pg.w;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+14, pg.bottom-14);

  // 서 있는 아래쪽
  ctx.save();
  ctx.beginPath(); ctx.rect(x-w*2, cut, w*5, pg.bottom-cut+60); ctx.clip();
  drawBody(x, pg.top, pg.bottom, w, { face:gradeFace(d), now });
  ctx.restore();
  drawCutFace(pg.cx, cut, w, 1);

  // 날아가는 위쪽 (단면 + 멍한 표정)
  const e = easeOut(clamp(t*1.35,0,1));
  ctx.save();
  const al = 1 - Math.max(0,(t-0.66)/0.34)*0.95;
  ctx.globalAlpha = al;
  const flyX = d.dir * pg.w*0.85 * e;
  const flyY = -S.arena.h*0.10*Math.sin(Math.PI*e) + S.arena.h*0.34*e*e;
  ctx.translate(flyX, flyY);
  ctx.translate(pg.cx, cut); ctx.rotate(d.dir*0.42*e); ctx.translate(-pg.cx, -cut);

  ctx.save();
  ctx.beginPath(); ctx.rect(x-w*2, pg.top-60, w*5, cut-pg.top+60); ctx.clip();
  drawBody(x, pg.top, cut+w*0.55, w, { face:null, now });
  ctx.restore();
  drawCutFace(pg.cx, cut, w, 1);
  drawFace(pg.cx, cut-w*0.55, w, "dazed", t);
  ctx.restore();

  // 스치른 선
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1-t*2.2)*0.6;
  inkLine(2.2, .8);
  for(let i=0;i<3;i++){
    const off = (i-1)*w*0.42;
    const len = w*(1.1+0.5*i);
    ctx.beginPath();
    ctx.moveTo(pg.cx - d.dir*len, cut+off*0.5);
    ctx.lineTo(pg.cx - d.dir*w*0.55, cut+off*0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBurst(pg,d,t,now){
  const x = pg.cx-pg.w/2, w = pg.w;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+20, pg.bottom-20);

  if(t < 0.26){
    const k = easeOut(t/0.26);
    ctx.save();
    ctx.translate(pg.cx, cut);
    ctx.scale(1+0.34*k, 1-0.10*k);
    ctx.translate(-pg.cx, -cut);
    ctx.translate(Math.sin(t*90)*2.2, 0);
    drawBody(x, pg.top, pg.bottom, w, { face:"shock", now });
    ctx.restore();
    return;
  }

  // 터진 뒤: 아래 기둥은 남고, 톱니진 파손면 + 조각은 파티클이 그린다.
  const gap = 8 + 20*easeOut(clamp((t-0.26)/0.35,0,1));
  ctx.save();
  ctx.beginPath(); ctx.rect(x-w*2, cut+gap*0.55, w*5, pg.bottom-cut+60); ctx.clip();
  drawBody(x, pg.top, pg.bottom, w, { face:gradeFace(d), now });
  ctx.restore();

  // 정중앙을 맞으면 위쪽 반쪽이 통째로 솟구쳤다 떨어진다 (두 동강)
  if(d.center){
    ctx.save();
    const e2 = easeOut(clamp(t/0.55,0,1));
    ctx.globalAlpha = 1 - Math.max(0,(t-0.70)/0.30)*0.95;
    ctx.translate(0, -S.arena.h*0.18*e2);
    ctx.translate(pg.cx, cut);
    ctx.rotate(d.dir*0.22*e2);
    ctx.translate(-pg.cx, -cut);
    ctx.beginPath(); ctx.rect(x-w*1.5, pg.top-90, w*4, cut-pg.top+90); ctx.clip();
    drawBody(x, pg.top, pg.bottom, w, { face:"dazed", now });
    drawCutFace(pg.cx, cut, w, 1);
    ctx.restore();
  }

  ctx.save();
  const n = 4;
  for(let i=0;i<n;i++){
    const x0 = x + i*w/n, x1 = x + (i+1)*w/n;
    const hh = gap*(i%2 ? 0.55 : 1);
    ctx.beginPath();
    ctx.moveTo(x0, cut+gap*0.55);
    ctx.lineTo((x0+x1)/2, cut+gap*0.55-hh);
    ctx.lineTo(x1, cut+gap*0.55);
    ctx.closePath();
    ctx.fillStyle = SKINS[S.skin].base; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.stroke();
  }
  ctx.restore();

  // 팡! 방사선
  const pup = clamp((t-0.24)/0.30, 0, 1);
  if(pup < 1){
    ctx.save();
    ctx.globalAlpha = (1-pup)*0.9;
    inkLine(2.6, .9);
    for(let i=0;i<7;i++){
      const a = -Math.PI*0.5 + (i-3)*0.52;
      const r0 = w*(0.8+0.5*pup), r1 = r0 + w*0.55*(1-pup*0.5);
      ctx.beginPath();
      ctx.moveTo(pg.cx+Math.cos(a)*r0, cut+Math.sin(a)*r0);
      ctx.lineTo(pg.cx+Math.cos(a)*r1, cut+Math.sin(a)*r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFlashRing(pg.cx, cut, w, clamp((t-0.24)/0.5,0,1));
}

function drawFlashRing(cx, cy, w, k){
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1-k*1.2);
  ctx.strokeStyle = "#FFC94A"; ctx.lineWidth = Math.max(1, 5*(1-k));
  ctx.beginPath(); ctx.arc(cx, cy, w*(0.4+1.7*k), 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawMelt(pg,d,t,now){
  const x = pg.cx-pg.w/2, w = pg.w;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+16, pg.bottom-16);

  // 서 있는 아래쪽: 정확도에 따라 표정이 바뀐다
  ctx.save();
  ctx.beginPath(); ctx.rect(x-w*2, cut, w*5, pg.bottom-cut+60); ctx.clip();
  drawBody(x, pg.top, pg.bottom, w, { face:d.grade==="perfect"?"love":d.grade==="miss"?"dazed":"melt", now, t });
  ctx.restore();
  drawCutFace(pg.cx, cut, w, 1);

  // 위쪽은 절단면 자리에서 납작하게 퍼진다.
  const squash = clamp((t-0.10)/0.62,0,1);
  ctx.save();
  ctx.globalAlpha = 1 - Math.max(0,(t-0.80)/0.20)*0.85;
  ctx.translate(pg.cx, cut);
  ctx.scale(1+0.95*squash, Math.max(0.04, 1-0.96*squash));
  ctx.translate(-pg.cx, -cut);
  ctx.beginPath(); ctx.rect(x-w*2, pg.top-60, w*5, cut-pg.top+60); ctx.clip();
  drawBody(x, pg.top, pg.bottom, w, { face:null, now });
  ctx.restore();

  // 바닥 웅덩이 (절단면을 타고 내려온 즙)
  if(t > 0.34){
    const k = clamp((t-0.34)/0.46,0,1);
    const sk = SKINS[S.skin];
    ctx.save();
    ctx.globalAlpha = 0.9*(1-Math.max(0,(t-0.86)/0.14));
    ctx.fillStyle = sk.flesh;
    ctx.beginPath(); ctx.ellipse(pg.cx, pg.bottom-2, w*(0.40+0.95*k), w*(0.08+0.13*k), 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.ellipse(pg.cx-w*0.22, pg.bottom-2-w*0.03, w*0.22*k, w*0.05*k, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // 뚝뚝
  ctx.save();
  for(let i=0;i<4;i++){
    const k = clamp(t*1.6 - i*0.12, 0, 1);
    const px = pg.cx + (i-1.5)*w*0.30;
    const py = cut + (pg.bottom-cut)*k*k;
    ctx.globalAlpha = 0.75*(1-t*0.6);
    ctx.fillStyle = SKINS[S.skin].flesh;
    ctx.beginPath(); ctx.ellipse(px, py, w*0.045, w*0.075, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
  }
  ctx.restore();
}

/* ============================================================
   v4.2 — 세트 전용 타격 연출 (세트 : 타격 = 1 : 1)
   클래식 칼 수박 절단 · 말랑 젤리 흐물 용해 · 멍한 오리 치즈 박살
   메이크업 얼굴 변신 · 슈퍼맨 빌딩 파괴 · 냥냥 우유팩 강타
   UFO 달 분화구 · 시바견 뼈다귀 폭격
   ============================================================ */
const FULLFX = {
  watermelon: drawSlice, slice: drawSlice, burst: drawBurst, melt: drawMelt, jellymelt: drawMelt,
  glam: drawGlam, cheese: drawCheese, collapse: drawCollapse, milk: drawMilk,
  crater: drawCrater, bone: drawBone
};

/* 충격 자리에서 뻗는 금 — 갈라지는 지그재그 균열(굵기 점감 + 가지 + 하이라이트) */
function drawCrackFan(cx, y, w, k, n, seed, r0){
  n = n || 5; seed = seed || 0; r0 = r0 || 0;
  const life = Math.max(0, 1-k*0.22), steps = 4;
  const legs = [];
  for(let i=0;i<n;i++){
    const t01 = (i+0.5)/n;
    legs.push({ a:(-0.5+t01)*Math.PI*1.05 + Math.sin(i*7.3+seed*4.1)*0.34,
                len:w*(0.24+0.28*Math.abs(Math.sin(i*3.1+seed*2.3))), br:0.22+0.10*(i%3) });
  }
  legs.push({ a:-Math.PI*0.5+Math.sin(seed)*0.12, len:w*(0.30+0.16*Math.abs(Math.cos(seed))), br:0.18 });
  legs.push({ a: Math.PI*0.5+Math.sin(seed*2.1)*0.12, len:w*(0.26+0.14*Math.abs(Math.sin(seed))), br:0.16 });
  ctx.save();
  /* 기둥 살 위에만 금이 가도록 클립 */
  const _pg = pillarGeom();
  ctx.beginPath(); bodyPath(_pg.cx-_pg.w/2, _pg.top, _pg.bottom, _pg.w); ctx.clip();
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  for(let i=0;i<legs.length;i++){
    const L = legs[i];
    let px = cx + Math.cos(L.a)*r0, py = y + Math.sin(L.a)*r0;
    const pts = [[px,py]];
    for(let j=1;j<=steps;j++){
      const taper = 1-j/(steps+1.4);
      px += Math.cos(L.a)*L.len/steps + (j%2?1:-1)*w*0.048*taper;
      py += Math.sin(L.a)*L.len/steps;
      pts.push([px,py]);
    }
    const drawP = (ox,oy) => {
      ctx.beginPath(); ctx.moveTo(pts[0][0]+(ox||0),pts[0][1]+(oy||0));
      for(let j=1;j<pts.length;j++) ctx.lineTo(pts[j][0]+(ox||0),pts[j][1]+(oy||0));
    };
    /* 바깥 어두운 테 → 안쪽 진한 선 → 한쪽 밝은 면 (패인 두깨) */
    ctx.globalAlpha = 0.22*life; ctx.strokeStyle = "#14140F"; ctx.lineWidth = Math.max(3, w*0.062); drawP(); ctx.stroke();
    ctx.globalAlpha = 0.92*life; ctx.strokeStyle = "#14140F"; ctx.lineWidth = Math.max(1.2, w*0.028*(1-k*0.3)); drawP(); ctx.stroke();
    ctx.globalAlpha = 0.40*life; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = Math.max(.8, w*0.010);
    drawP(1.3,1.1); ctx.stroke();
    /* 가지 균열 */
    const bp = pts[2] || pts[1], ba = L.a + ((i%2)?L.br:-L.br);
    ctx.globalAlpha = 0.74*life; ctx.strokeStyle = "#14140F"; ctx.lineWidth = Math.max(1, w*0.018);
    ctx.beginPath(); ctx.moveTo(bp[0], bp[1]);
    ctx.lineTo(bp[0]+Math.cos(ba)*L.len*0.42 + w*0.02, bp[1]+Math.sin(ba)*L.len*0.42);
    ctx.stroke();
  }
  ctx.restore();
}

/* 치즈 단면 띠 (up=true 면 위쪽으로 깎인 면) */
function drawCheeseEdge(cx, y, w, alpha, up){
  const sk = SKINS[S.skin];
  const x0 = cx-w*0.58, ww = w*1.16, h = w*0.15, n = 5;
  ctx.save();
  ctx.globalAlpha = alpha==null?1:alpha;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  for(let i=0;i<n;i++){
    const xa = x0+ww*(i+0.5)/n;
    ctx.lineTo(xa, y + (up?-1:1)*w*0.05*(i%2?1:0.35));
    ctx.lineTo(x0+ww*(i+1)/n, y);
  }
  ctx.lineTo(x0+ww, y+(up?-h:h));
  ctx.lineTo(x0, y+(up?-h:h));
  ctx.closePath();
  ctx.fillStyle = sk.flesh; ctx.fill();
  inkLine(Math.max(1.3, w*0.028), .95); ctx.stroke();
  ctx.fillStyle = sk.fleshDeep;
  for(let i=0;i<3;i++){
    ctx.beginPath();
    ctx.ellipse(x0+ww*(0.27+0.23*i), y+(up?-h*0.55:h*0.55), w*0.042, w*0.030, .2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* --- 멍한 오리 : 치즈 박살 — 치즈 블록이 쐐기로 깨져 굴러간다 --- */
function drawCheese(pg,d,t,now){
  const w = pg.w, x = pg.cx-w/2, yT = pg.top;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+w*0.85, pg.bottom-w*1.05);

  if(t < 0.15){
    const k = easeOut(t/0.15);
    ctx.save();
    ctx.translate(pg.cx, cut);
    ctx.scale(1+0.15*k, 1-0.06*k);
    ctx.translate(-pg.cx, -cut);
    ctx.translate(Math.sin(t*140)*2.6*(1-k), 0);
    drawBody(x, yT, pg.bottom, w, { face:"shock", now });
    ctx.restore();
    drawCrackFan(pg.cx, cut, w, 0.2+k*0.5, 4);
    return;
  }

  const k = easeOut(clamp((t-0.15)/0.48, 0, 1));
  const al = 1 - Math.max(0,(t-0.74)/0.26)*0.92;
  const sway = d.dir;

  const piece = (rx0, rx1, ry0, tx, ty, rot, pa) => {
    if(pa <= 0.02) return;
    const pvx = (rx0+rx1)/2, pvy = cut;
    ctx.save();
    ctx.globalAlpha = pa;
    ctx.translate(pvx+tx, pvy+ty);
    ctx.rotate(rot);
    ctx.translate(-pvx, -pvy);
    ctx.beginPath(); ctx.rect(rx0, ry0, rx1-rx0, cut-ry0+2); ctx.clip();
    drawBody(x, yT, pg.bottom, w, { face:null, now });
    drawCheeseEdge(pg.cx, cut, w, 1, true);
    ctx.restore();
  };

  // 아래에 남는 치즈 덩어리
  ctx.save();
  ctx.globalAlpha = al;
  ctx.beginPath(); ctx.rect(x-w, cut, w*3, pg.bottom-cut+w); ctx.clip();
  drawBody(x, yT, pg.bottom, w, { face:gradeFace(d), now });
  ctx.restore();
  ctx.save(); drawCheeseEdge(pg.cx, cut, w, al, false); ctx.restore();

  // 왼쪽 쐐기 · 오른쪽 쐐기 · 윗동 뚜껑
  piece(x-w*0.1, pg.cx, yT, -w*1.02*k, -w*0.30*k+w*1.05*k*k, -0.95*k, al);
  piece(pg.cx, x+w*1.1, yT,  w*1.02*k, -w*0.20*k+w*0.98*k*k,  1.00*k, al);
  piece(x-w*0.1, x+w*1.1, yT, w*0.10*sway*k, -w*1.45*k+w*1.55*k*k, 1.35*k*sway, al*0.98);
}

/* --- 허당 슈퍼맨 : 빌딩 파괴 — 층이 차례로 주저앉는다 --- */
function drawCollapse(pg,d,t,now){
  const w = pg.w, x = pg.cx-w/2, H = pg.bottom-pg.top;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+H*0.14, pg.bottom-H*0.18);

  if(t < 0.12){
    const k = easeOut(t/0.12);
    ctx.save();
    ctx.translate(pg.cx, cut); ctx.scale(1+0.09*k, 1); ctx.translate(-pg.cx, -cut);
    drawBody(x, pg.top, pg.bottom, w, { face:"shock", now });
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.5*k; ctx.fillStyle = "#FFF6C7";
    bodyPath(x, pg.top, pg.bottom, w); ctx.fill();
    ctx.restore();
    drawCrackFan(pg.cx, cut, w, 0.25+k*0.4, 3);
    return;
  }

  const k = clamp((t-0.12)/0.66, 0, 1);
  const al = 1 - Math.max(0,(t-0.82)/0.18)*0.9;
  const FL = 5, fh = H/FL;

  const lat = 1 - Math.min(1, Math.abs(d.u||0));

  ctx.save();
  ctx.globalAlpha = al;
  for(let j=0;j<FL;j++){
    const y0 = pg.bottom-(j+1)*fh, y1 = pg.bottom-j*fh;
    const settle = clamp((k*1.55 - j*0.05)/0.5, 0, 1);
    const e = easeIn(settle);
    const dy = j*fh*0.62*e;
    const dx = (j%2?1:-1)*w*0.07*e*lat;
    const rot = (j%2?1:-1)*(0.03+0.02*(j===FL-1?2:0))*e*lat;
    const pvx = pg.cx, pvy = y1;
    ctx.save();
    ctx.translate(pvx+dx, pvy+dy);
    ctx.rotate(rot);
    ctx.translate(-pvx, -pvy);
    ctx.beginPath(); ctx.rect(x-w*0.2, y0+1, w*1.4, fh-2); ctx.clip();
    drawBody(x, pg.top, pg.bottom, w, { face: j===0 ? gradeFace(d) : null, now });
    // 층 경계 — 슬래브가 따로 논다
    inkLine(Math.max(1.6, w*0.040), .92);
    ctx.beginPath(); ctx.moveTo(x-1, y0+1.4); ctx.lineTo(x+w+1, y0+1.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-1, y1-1.4); ctx.lineTo(x+w+1, y1-1.4); ctx.stroke();
    ctx.restore();
    // 층 사이 먼지
    if(settle>0.12 && settle<0.99){
      ctx.save();
      ctx.globalAlpha = al*0.34*(1-settle);
      ctx.fillStyle = "#B9B6A8";
      ctx.beginPath(); ctx.ellipse(pg.cx+dx*2, y0+2, w*(0.5+0.7*settle), w*0.11, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  // 바닥 먼지 구름
  const dk = clamp((k-0.25)/0.6, 0, 1);
  if(dk>0){
    ctx.save();
    ctx.globalAlpha = al*0.55*(1-dk*0.55);
    for(let i=0;i<2;i++){
      ctx.fillStyle = i ? "#D9D6C8" : "#C3C0B2";
      ctx.beginPath();
      ctx.ellipse(pg.cx+(i?1:-1)*w*0.85*dk, pg.bottom-w*0.05, w*(0.55+0.95*dk), w*(0.16+0.22*dk), 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/* --- 냥냥 펀치 : 우유팩 강타 — 팩이 찌그러지고 우유가 터져 흘러내린다 --- */
function drawMilk(pg,d,t,now){
  const w = pg.w, x = pg.cx-w/2;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+w*0.85, pg.bottom-w*1.0);
  const r = w*(0.26+0.22*easeOut(clamp(t*2.2,0,1)));
  const al = 1 - Math.max(0,(t-0.82)/0.18)*0.85;
  const sq = easeOut(clamp(t*3,0,1));
  const wob = Math.sin(t*11)*0.012*(1-t);

  ctx.save();
  ctx.globalAlpha = al;
  /* 맞은 팩이 옆으로 퍼지며 찌그러진다 */
  ctx.translate(pg.cx, pg.bottom);
  ctx.scale(1+0.075*sq+wob, 1-0.055*sq);
  ctx.translate(-pg.cx, -pg.bottom);

  /* 찌그러져 뜯긴 팩 (톱니 홈) */
  ctx.save();
  ctx.beginPath();
  rrPath(x, pg.top, w, pg.bottom-pg.top, Math.min(w*0.46,(pg.bottom-pg.top)/2));
  jagHole(pg.cx, cut, r*1.18, r*0.90, 11, 4.3);
  ctx.clip("evenodd");
  drawBody(x, pg.top, pg.bottom, w, { face:gradeFace(d), now });
  ctx.restore();

  /* 홈 안쪽 — 안쪽 그늘(종이 두께) + 흰 우유 단면 + 눌린 그늘 */
  ctx.save();
  bodyPath(x, pg.top, pg.bottom, w); ctx.clip();
  ctx.fillStyle = "rgba(20,20,15,.30)";
  ctx.beginPath(); jagHole(pg.cx, cut+r*0.11, r*1.22, r*0.94, 11, 6.1); ctx.fill();
  ctx.beginPath(); jagHole(pg.cx, cut, r*1.18, r*0.90, 11, 4.3);
  const gg = ctx.createLinearGradient(0, cut-r, 0, cut+r);
  gg.addColorStop(0,"rgba(146,182,208,.97)");
  gg.addColorStop(.32,"rgba(212,237,250,.99)");
  gg.addColorStop(.64,"rgba(255,255,255,1)");
  gg.addColorStop(1,"rgba(255,255,255,1)");
  ctx.fillStyle = gg; ctx.fill();
  ctx.beginPath(); jagHole(pg.cx, cut+r*0.06, r*1.10, r*0.84, 11, 4.3);
  inkLine(Math.max(2.2, w*0.052), .95); ctx.stroke();
  ctx.beginPath(); jagHole(pg.cx, cut, r*1.18, r*0.90, 11, 4.3);
  inkLine(Math.max(1.4, w*0.030), .55); ctx.stroke();
  /* 눌린 주름 */
  ctx.globalAlpha = al*0.55;
  inkLine(Math.max(1.1, w*0.022), .7);
  for(let i=0;i<2;i++){
    ctx.beginPath();
    ctx.moveTo(pg.cx-r*1.0, cut+(i-0.35)*r*0.62);
    ctx.quadraticCurveTo(pg.cx, cut+(i-0.15)*r*0.7, pg.cx+r*1.0, cut+(i-0.30)*r*0.58);
    ctx.stroke();
  }
  ctx.restore();

  /* 뚫린 자리에서 갈라지는 균열 */
  drawCrackFan(pg.cx, cut, w, 0.8, 5, 4.3, r*1.05);

  /* 터진 우유 — 홈 둘레로 튀어나온 방울 */
  const st = clamp((t-0.04)/0.32, 0, 1);
  if(st > 0){
    ctx.save();
    const n = 6;
    for(let i=0;i<n;i++){
      const a = -Math.PI*0.72 + i*(Math.PI*1.44/(n-1));
      const dk = r*(0.92+0.55*st)*(i%2?0.82:1.0);
      const bx = pg.cx+Math.cos(a)*r*1.12, by = cut+Math.sin(a)*r*0.86;
      const ex = pg.cx+Math.cos(a)*dk*1.30, ey = cut+Math.sin(a)*dk*1.02;
      const rr2 = w*(0.055+0.020*(i%3));
      ctx.beginPath();
      ctx.ellipse((bx+ex)/2, (by+ey)/2, rr2*1.5, rr2*1.15, a, 0, TAU);
      ctx.fillStyle = "#FFFFFF"; ctx.fill();
      inkLine(Math.max(1, w*0.022), .9); ctx.stroke();
    }
    ctx.restore();
  }

  /* 흘러내리는 우유 줄기 */
  const rk = clamp((t-0.10)/0.55, 0, 1);
  if(rk > 0){
    ctx.save();
    ctx.globalAlpha = al*0.97;
    for(let i=0;i<3;i++){
      const rx = pg.cx + (i-1)*w*0.26;
      const len = (pg.bottom-cut)*rk*(0.75+0.12*i);
      ctx.beginPath();
      ctx.moveTo(rx-w*0.055, cut+r*0.55);
      ctx.quadraticCurveTo(rx-w*0.075, cut+len*0.55, rx-w*0.045, cut+len);
      ctx.quadraticCurveTo(rx, cut+len+w*0.09, rx+w*0.045, cut+len);
      ctx.quadraticCurveTo(rx+w*0.075, cut+len*0.55, rx+w*0.055, cut+r*0.55);
      ctx.closePath();
      ctx.fillStyle = "#FFFFFF"; ctx.fill();
      inkLine(Math.max(1.1, w*0.024), .9); ctx.stroke();
    }
    ctx.restore();
  }

  /* 뜯겨 나간 팩 모서리 */
  const ft = clamp((t-0.06)/0.42, 0, 1);
  if(ft>0 && ft<1){
    ctx.save();
    ctx.globalAlpha = al*(1-ft*0.9);
    ctx.translate(pg.cx-d.dir*w*0.62*ft, cut-w*0.55- w*0.75*ft*ft);
    ctx.rotate(-ft*1.9*d.dir);
    ctx.beginPath();
    ctx.moveTo(-w*0.16, w*0.10); ctx.lineTo(w*0.16, w*0.10); ctx.lineTo(0, -w*0.15);
    ctx.closePath();
    ctx.fillStyle = "#FFFFFF"; ctx.fill();
    inkLine(Math.max(1.4, w*0.03), .95); ctx.stroke();
    ctx.restore();
  }

  /* 바닥에 고인 우유 */
  if(t > 0.26){
    const pk = clamp((t-0.26)/0.45, 0, 1);
    ctx.save();
    ctx.globalAlpha = al*0.95;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(pg.cx, pg.bottom-w*0.03, w*(0.42+0.85*pk), w*(0.07+0.11*pk), 0, 0, TAU);
    ctx.fill();
    inkLine(Math.max(1.2, w*0.026), .9); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* --- 외계인 UFO : 달 분화구 — 표면이 파이고 초록빛 테두리가 남는다 --- */
function drawCrater(pg,d,t,now){
  const w = pg.w, x = pg.cx-w/2;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+w*0.85, pg.bottom-w*0.85);
  const rr2 = w*(d.grade==="perfect"?0.56:d.grade==="normal"?0.45:0.33)*easeOut(clamp(t*2.6,0,1));
  const al = 1 - Math.max(0,(t-0.84)/0.16)*0.85;

  ctx.save();
  ctx.globalAlpha = al;
  ctx.translate(pg.cx, pg.bottom);
  ctx.rotate(d.side*0.020*Math.sin(Math.min(1,t*1.6)*Math.PI));
  ctx.translate(-pg.cx, -pg.bottom);

  // 파인 달 표면
  ctx.save();
  ctx.beginPath();
  rrPath(x, pg.top, w, pg.bottom-pg.top, Math.min(w*0.46,(pg.bottom-pg.top)/2));
  jagHole(pg.cx, cut, rr2, rr2*0.94, 12, 7.9);
  ctx.clip("evenodd");
  drawBody(x, pg.top, pg.bottom, w, { face:gradeFace(d), now });
  ctx.restore();

  // 분화구 테두리 융기 (밝은 링)
  ctx.save();
  bodyPath(x, pg.top, pg.bottom, w); ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,.55)";
  ctx.lineWidth = Math.max(2, w*0.07);
  ctx.beginPath(); jagHole(pg.cx, cut, rr2*1.10, rr2*1.03, 12, 7.9); ctx.stroke();
  ctx.restore();

  // 분화구 안 (달 표면 실루엣 밖으로 새지 않게 클립)
  ctx.save();
  bodyPath(x, pg.top, pg.bottom, w); ctx.clip();
  /* 안쪽으로 페인 깊이(그림자) */
  ctx.fillStyle = "rgba(20,20,15,.42)";
  ctx.beginPath(); jagHole(pg.cx, cut+rr2*0.13, rr2*1.02, rr2*0.96, 12, 9.2); ctx.fill();
  ctx.beginPath(); jagHole(pg.cx, cut, rr2, rr2*0.94, 12, 7.9);
  const gg = ctx.createRadialGradient(pg.cx+rr2*0.18, cut+rr2*0.20, rr2*0.06, pg.cx, cut, rr2);
  gg.addColorStop(0,"#3E4859");
  gg.addColorStop(.58,"#66718A");
  gg.addColorStop(1,"#8B96A9");
  ctx.fillStyle = gg; ctx.fill();
  ctx.strokeStyle = "#9BE94F"; ctx.lineWidth = Math.max(2, w*0.055); ctx.stroke();
  // 안쪽 작은 분화구
  ctx.fillStyle = "rgba(30,38,50,.55)";
  for(const q of [[-0.30,-0.12,0.16],[0.22,0.30,0.13],[0.34,-0.26,0.10]]){
    ctx.beginPath(); ctx.ellipse(pg.cx+q[0]*rr2, cut+q[1]*rr2, rr2*q[2], rr2*q[2]*0.8, .25, 0, TAU); ctx.fill();
  }
  // 초록 발광
  ctx.globalAlpha = al*0.45*(0.4+0.6*Math.abs(Math.sin(t*6)));
  ctx.strokeStyle = "#D9FFB8"; ctx.lineWidth = Math.max(1.2, w*0.026);
  ctx.beginPath(); jagHole(pg.cx, cut, rr2*0.92, rr2*0.86, 12, 7.9); ctx.stroke();
  ctx.restore();

  /* 분화구에서 갈라지는 균열 */
  drawCrackFan(pg.cx, cut, w, 0.75, 5, 7.9, rr2*0.95);

  // 충격 링 + 튀는 달 먼지
  const rk = clamp((t-0.02)/0.55, 0, 1);
  if(rk < 1){
    ctx.save();
    ctx.globalAlpha = (1-rk)*0.7;
    ctx.strokeStyle = "#9BE94F"; ctx.lineWidth = Math.max(1.2, w*0.04*(1-rk));
    ctx.beginPath();
    ctx.ellipse(pg.cx, cut, rr2*(1+1.5*rk), rr2*(0.75+1.15*rk), 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* 뼈 골절면 (up=true 면 위쪽으로 꺾인 면) */
function drawBoneBreak(cx, y, w, up, alpha){
  const sk = SKINS[S.skin];
  const x0 = cx-w*0.56, ww = w*1.12, h = w*0.17, n = 4;
  ctx.save();
  ctx.globalAlpha = alpha==null?1:alpha;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  for(let i=0;i<n;i++){
    const xa = x0+ww*(i+0.5)/n;
    ctx.lineTo(xa, y + (up?-1:1)*w*0.075*(i%2?1:0.3));
    ctx.lineTo(x0+ww*(i+1)/n, y);
  }
  ctx.lineTo(x0+ww, y+(up?-h:h));
  ctx.lineTo(x0, y+(up?-h:h));
  ctx.closePath();
  ctx.fillStyle = sk.light; ctx.fill();
  inkLine(Math.max(1.3, w*0.028), .95); ctx.stroke();
  // 골수
  ctx.beginPath();
  ctx.ellipse(cx, y+(up?-h*0.52:h*0.52), ww*0.30, h*0.34, 0, 0, TAU);
  ctx.fillStyle = "#F2A0A8"; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, w*0.022); ctx.stroke();
  ctx.restore();
}

/* --- 시바견 로켓 : 뼈다귀 폭격 — 뼈가 골절되고 위동이 돌며 날아간다 --- */
function drawBone(pg,d,t,now){
  const w = pg.w, x = pg.cx-w/2;
  const cut = clamp(S.arena.y + d.ny*S.arena.h, pg.top+w*1.25, pg.bottom-w*1.25);

  if(t < 0.13){
    const k = easeOut(t/0.13);
    ctx.save();
    ctx.translate(pg.cx, cut);
    ctx.scale(1+0.12*k, 1-0.05*k);
    ctx.translate(-pg.cx, -cut);
    ctx.translate(Math.sin(t*150)*2.4*(1-k), 0);
    drawBody(x, pg.top, pg.bottom, w, { face:"shock", now });
    ctx.restore();
    drawCrackFan(pg.cx, cut, w, 0.2+k*0.4, 3);
    return;
  }

  const k = easeOut(clamp((t-0.13)/0.5, 0, 1));
  const al = 1 - Math.max(0,(t-0.76)/0.24)*0.92;

  // 아래 뼈
  ctx.save();
  ctx.globalAlpha = al;
  ctx.beginPath(); ctx.rect(x-w, cut, w*3, pg.bottom-cut+w); ctx.clip();
  drawBody(x, pg.top, pg.bottom, w, { face:gradeFace(d), now });
  ctx.restore();
  ctx.save(); drawBoneBreak(pg.cx, cut, w, false, al); ctx.restore();

  // 위동: 세 조각으로 부서져 돌며 날아간다
  const bands = [
    { a:-0.34, b:0.36, dx:-1.15, dy:-1.15, rot:-1.9 },
    { a: 0.18, b:0.70, dx: 0.10, dy:-1.55, rot: 1.5 },
    { a: 0.52, b:1.20, dx: 1.10, dy:-1.00, rot: 2.5 }
  ];
  for(const bd of bands){
    const rx0 = x + bd.a*w, rx1 = x + bd.b*w;
    const pvx = (rx0+rx1)/2, pvy = cut;
    ctx.save();
    ctx.globalAlpha = al*(1-0.45*k);
    ctx.translate(pvx + bd.dx*w*k, pvy + bd.dy*w*k + w*0.40*k*k);
    ctx.rotate(bd.rot*k*d.dir);
    ctx.translate(-pvx, -pvy);
    ctx.beginPath(); ctx.rect(rx0, pg.top-w, rx1-rx0, cut-pg.top+w); ctx.clip();
    drawBody(x, pg.top, pg.bottom, w, { face:null, now });
    drawBoneBreak(pg.cx, cut, w, true, 1);
    ctx.restore();
  }
}

/* ============================================================
   캐릭터 발사체 (v4.1)
   검은 외곽선 + 2.5D 하이라이트 + 멍한 표정
   drawCharacter(ctx, skinId, s, t, o)  s=길이 스케일, t=초, o={hit}
   로컬 +x 가 진행 방향(오리 부리, 슈퍼맨 주먹)
   ============================================================ */
function charInk(c,w){ c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = "round"; c.lineCap = "round"; }

function speedLines(c,s,t,n,alpha){
  c.save(); c.globalAlpha = alpha==null?.24:alpha;
  c.strokeStyle = INK; c.lineWidth = Math.max(1, s*0.022); c.lineCap = "round";
  for(let i=0;i<(n||3);i++){
    const y = -s*0.13 + i*s*0.12;
    const len = s*(0.16+0.05*i)*(0.6+0.4*Math.sin(t*11+i*1.7));
    c.beginPath(); c.moveTo(-s*0.56,y); c.lineTo(-s*0.56-len,y); c.stroke();
  }
  c.restore();
}

function sweatDrops(c,s,t,side){
  c.save();
  for(let i=0;i<2;i++){
    const k = ((t*1.5+i*0.45)%1);
    const x = side*s*0.30 + Math.sin(t*5+i)*s*0.02;
    const y = -s*0.36 + k*s*0.22;
    c.globalAlpha = 0.9*(1-k*0.55);
    c.fillStyle = "#7FE7FF";
    c.beginPath(); c.ellipse(x,y,s*0.035,s*0.05,0,0,TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = Math.max(1,s*0.017); c.stroke();
  }
  c.restore();
}

/* --- 멍한 오리: 옆으로 날아가 부리로 들이받기 --- */
function drawDuck(c,s,t,o){
  o = o||{}; const hit = !!o.hit;
  const flap = Math.sin(t*12);
  const bob = Math.sin(t*4.2)*s*0.016;
  c.save();
  c.translate(0, bob);
  speedLines(c,s,t,3,.22);

  // 꼬리깃
  c.fillStyle = "#F9C63F";
  c.beginPath();
  c.moveTo(-s*0.23,-s*0.03);
  c.quadraticCurveTo(-s*0.43,-s*0.18,-s*0.47,-s*0.01);
  c.quadraticCurveTo(-s*0.41,s*0.055,-s*0.23,s*0.07);
  c.closePath(); c.fill(); charInk(c,s*0.028); c.stroke();

  // 발 (몸 뒤)
  c.save(); c.strokeStyle = "#F08A1E"; c.lineWidth = s*0.045; c.lineCap = "round";
  for(let i=0;i<2;i++){
    const fx = -s*0.02 - i*s*0.09, fy = s*0.17;
    c.beginPath(); c.moveTo(fx,fy); c.lineTo(fx-s*0.07, fy+s*0.10+Math.sin(t*9+i)*s*0.015); c.stroke();
    c.beginPath(); c.moveTo(fx-s*0.07,fy+s*0.10); c.lineTo(fx-s*0.12,fy+s*0.13); c.stroke();
  }
  c.restore();

  // 몸통
  const bg = c.createLinearGradient(0,-s*0.26,0,s*0.26);
  bg.addColorStop(0,"#FFE98F"); bg.addColorStop(.42,"#FFD44F"); bg.addColorStop(1,"#EFB22A");
  c.fillStyle = bg;
  c.beginPath(); c.ellipse(-s*0.03,s*0.02,s*0.295,s*0.205,-0.05,0,TAU); c.fill();
  charInk(c,s*0.030); c.stroke();

  // 배 하이라이트
  c.save(); c.globalAlpha = .72; c.fillStyle = "#FFF4BC";
  c.beginPath(); c.ellipse(-s*0.06,s*0.075,s*0.16,s*0.072,0,0,TAU); c.fill();
  c.restore();

  // 날개 (퍼덕퍼덕)
  c.save();
  c.translate(-s*0.05,-s*0.02); c.rotate(-0.62 + flap*0.62);
  c.fillStyle = "#FFDF74";
  c.beginPath(); c.ellipse(-s*0.015,0,s*0.155,s*0.082,0.10,0,TAU); c.fill();
  charInk(c,s*0.026); c.stroke();
  c.fillStyle = "rgba(255,255,255,.55)";
  c.beginPath(); c.ellipse(-s*0.05,-s*0.025,s*0.075,s*0.030,-0.15,0,TAU); c.fill();
  c.restore();

  // 머리
  const hx = s*0.225, hy = -s*0.105;
  const hg = c.createRadialGradient(hx-s*0.06,hy-s*0.075,s*0.02,hx,hy,s*0.20);
  hg.addColorStop(0,"#FFEFA0"); hg.addColorStop(.55,"#FFD44F"); hg.addColorStop(1,"#F2B933");
  c.fillStyle = hg;
  c.beginPath(); c.arc(hx,hy,s*0.165,0,TAU); c.fill();
  charInk(c,s*0.030); c.stroke();

  // 부리 (열린)
  const gap = hit ? s*0.045 : s*0.016;
  c.save();
  c.fillStyle = "#FFA02E";
  c.beginPath();
  c.moveTo(hx+s*0.085, hy-s*0.035);
  c.quadraticCurveTo(hx+s*0.30, hy-s*0.075, hx+s*0.315, hy-s*0.004);
  c.quadraticCurveTo(hx+s*0.20, hy+s*0.014, hx+s*0.085, hy+s*0.010);
  c.closePath(); c.fill(); charInk(c,s*0.024); c.stroke();
  c.beginPath();
  c.moveTo(hx+s*0.085, hy+s*0.016+gap*0.4);
  c.quadraticCurveTo(hx+s*0.21, hy+s*0.030+gap, hx+s*0.265, hy+s*0.020+gap);
  c.quadraticCurveTo(hx+s*0.19, hy+s*0.065+gap*0.8, hx+s*0.075, hy+s*0.045+gap*0.4);
  c.closePath(); c.fill(); charInk(c,s*0.024); c.stroke();
  // 혀
  c.fillStyle = "#FF8FA8";
  c.beginPath(); c.ellipse(hx+s*0.165, hy+s*0.028+gap*0.55, s*0.033, s*0.018, 0, 0, TAU); c.fill();
  c.restore();

  // 눈 (초점 없는 왕눈 · 몸쪽으로 몰린 동공)
  c.save();
  const eyes = [[hx-s*0.050, hy-s*0.050, s*0.058],[hx+s*0.050, hy-s*0.048, s*0.047]];
  for(let i=0;i<2;i++){
    const ex = eyes[i][0], ey = eyes[i][1], er = eyes[i][2];
    c.fillStyle = "#FFFFFF";
    c.beginPath(); c.arc(ex,ey,er,0,TAU); c.fill();
    charInk(c,s*0.020); c.stroke();
    c.fillStyle = INK;
    const px = hit ? 0 : (i===0? er*0.34 : -er*0.34);
    const py = hit ? -er*0.10 : er*0.22;
    c.beginPath(); c.arc(ex+px, ey+py, er*0.40, 0, TAU); c.fill();
  }
  c.restore();

  // 볼
  c.save(); c.globalAlpha = .5; c.fillStyle = "#FF9BB0";
  c.beginPath(); c.ellipse(hx-s*0.115,hy+s*0.055,s*0.042,s*0.026,0,0,TAU); c.fill();
  c.restore();

  if(hit) sweatDrops(c,s,t,1);
  c.restore();
}

/* --- 허당 슈퍼맨: 망토 펄럭이며 두 팔 뻗고 날아오기 --- */
function drawHero(c,s,t,o){
  o = o||{}; const hit = !!o.hit;
  const wv = Math.sin(t*8.5), wv2 = Math.sin(t*8.5+1.6), wv3 = Math.sin(t*8.5+3.1);
  speedLines(c,s,t,3,.24);

  /* 망토 (뒤에서 펄럭) */
  c.save();
  const cg = c.createLinearGradient(-s*0.55,-s*0.2,-s*0.05,s*0.2);
  cg.addColorStop(0,"#C02C29"); cg.addColorStop(.5,"#E8433F"); cg.addColorStop(1,"#FF7365");
  c.fillStyle = cg;
  c.beginPath();
  c.moveTo(-s*0.04,-s*0.185);
  c.quadraticCurveTo(-s*0.28,-s*0.30+wv*s*0.05, -s*0.52,-s*0.20+wv*s*0.09);
  c.quadraticCurveTo(-s*0.44,-s*0.06, -s*0.56, s*0.10+wv2*s*0.07);
  c.quadraticCurveTo(-s*0.38, s*0.24+wv3*s*0.04, -s*0.22, s*0.16);
  c.quadraticCurveTo(-s*0.10, s*0.08, -s*0.04,-s*0.185);
  c.closePath(); c.fill();
  charInk(c,s*0.028); c.stroke();
  c.fillStyle = "rgba(255,255,255,.16)";
  c.beginPath();
  c.moveTo(-s*0.12,-s*0.12);
  c.quadraticCurveTo(-s*0.32,-s*0.19+wv*s*0.04,-s*0.44,-s*0.09);
  c.quadraticCurveTo(-s*0.30,s*0.03,-s*0.14,s*0.05);
  c.closePath(); c.fill();
  c.restore();

  /* 다리 + 빨간 부츠 (뒤로 뻗음) */
  c.save();
  const legs = [[-0.05,0.055,-0.26,0.115],[-0.035,0.10,-0.205,0.215]];
  for(const L of legs){
    c.strokeStyle = INK; c.lineWidth = s*0.095; c.lineCap = "round";
    c.beginPath(); c.moveTo(L[0]*s,L[1]*s); c.lineTo(L[2]*s,L[3]*s); c.stroke();
    c.strokeStyle = "#4A7BF7"; c.lineWidth = s*0.072;
    c.beginPath(); c.moveTo(L[0]*s,L[1]*s); c.lineTo(L[2]*s,L[3]*s); c.stroke();
  }
  for(const B of [[-0.285,0.132,-0.375,0.163],[-0.225,0.238,-0.315,0.268]]){
    c.strokeStyle = INK; c.lineWidth = s*0.085; c.lineCap = "round";
    c.beginPath(); c.moveTo(B[0]*s,B[1]*s); c.lineTo(B[2]*s,B[3]*s); c.stroke();
    c.strokeStyle = "#D8322E"; c.lineWidth = s*0.060;
    c.beginPath(); c.moveTo(B[0]*s,B[1]*s); c.lineTo(B[2]*s,B[3]*s); c.stroke();
  }
  c.restore();

  /* 몸통 */
  const bg = c.createLinearGradient(0,-s*0.16,0,s*0.18);
  bg.addColorStop(0,"#8FB2FF"); bg.addColorStop(.40,"#4A7BF7"); bg.addColorStop(1,"#2C53C4");
  c.fillStyle = bg;
  c.beginPath(); c.ellipse(-s*0.01,s*0.005,s*0.195,s*0.145,-0.12,0,TAU); c.fill();
  charInk(c,s*0.032); c.stroke();
  c.save(); c.globalAlpha = .35; c.fillStyle = "#FFFFFF";
  c.beginPath(); c.ellipse(-s*0.065,-s*0.045,s*0.085,s*0.042,-0.35,0,TAU); c.fill();
  c.restore();

  /* 가슴 엠블럼 */
  c.save();
  c.fillStyle = "#FFC93C";
  c.beginPath(); c.arc(s*0.035,-s*0.005,s*0.036,0,TAU); c.fill();
  charInk(c,s*0.014); c.stroke();
  c.fillStyle = "#D8322E";
  c.beginPath();
  c.moveTo(s*0.035,-s*0.028); c.lineTo(s*0.052,-s*0.002);
  c.lineTo(s*0.035,s*0.024); c.lineTo(s*0.018,-s*0.002);
  c.closePath(); c.fill();
  c.restore();

  /* 두 팔 앞으로 뻗기 */
  c.save();
  c.strokeStyle = "#4A7BF7"; c.lineWidth = s*0.062; c.lineCap = "round";
  c.beginPath(); c.moveTo(s*0.11,-s*0.055); c.lineTo(s*0.37,-s*0.085); c.stroke();
  c.beginPath(); c.moveTo(s*0.10, s*0.055); c.lineTo(s*0.35, s*0.105); c.stroke();
  c.strokeStyle = INK; c.lineWidth = Math.max(1.6,s*0.022);
  c.strokeStyle = "#4A7BF7"; c.lineWidth = s*0.062;
  c.fillStyle = "#FFD3AE";
  c.beginPath(); c.arc(s*0.40,-s*0.098,s*0.055,0,TAU); c.fill(); charInk(c,s*0.024); c.stroke();
  c.beginPath(); c.arc(s*0.38, s*0.118,s*0.055,0,TAU); c.fill(); charInk(c,s*0.024); c.stroke();
  c.restore();

  /* 머리 */
  const hx = s*0.245, hy = -s*0.140;
  c.fillStyle = "#FFD8B8";
  c.beginPath(); c.arc(hx,hy,s*0.172,0,TAU); c.fill();
  charInk(c,s*0.030); c.stroke();
  /* 귀 */
  c.fillStyle = "#FFD3AE";
  c.beginPath(); c.arc(hx-s*0.125,hy+s*0.015,s*0.042,0,TAU); c.fill(); charInk(c,s*0.022); c.stroke();

  /* 머리카락 */
  c.save(); c.fillStyle = "#1E1B18";
  c.beginPath();
  c.moveTo(hx-s*0.150, hy-s*0.030);
  c.quadraticCurveTo(hx-s*0.10, hy-s*0.190, hx+s*0.050, hy-s*0.150);
  c.quadraticCurveTo(hx+s*0.080, hy-s*0.105, hx+s*0.030, hy-s*0.078);
  c.quadraticCurveTo(hx+s*0.002, hy-s*0.048, hx-s*0.022, hy-s*0.072);
  c.quadraticCurveTo(hx-s*0.045, hy-s*0.020, hx-s*0.150, hy-s*0.030);
  c.closePath(); c.fill();
  c.restore();

  /* 눈 + 입 */
  c.save();
  if(hit){
    charInk(c,Math.max(1.5,s*0.026));
    for(let i=0;i<2;i++){
      const ex = hx + (i? s*0.075 : -s*0.050), ey = hy - s*0.010;
      c.beginPath(); c.moveTo(ex-s*0.024,ey-s*0.024); c.lineTo(ex+s*0.024,ey+s*0.024);
      c.moveTo(ex+s*0.024,ey-s*0.024); c.lineTo(ex-s*0.024,ey+s*0.024); c.stroke();
    }
  }else{
    const eyes = [[hx-s*0.052,hy-s*0.020,s*0.046],[hx+s*0.072,hy-s*0.026,s*0.040]];
    for(let i=0;i<2;i++){
      const ex=eyes[i][0], ey=eyes[i][1], er=eyes[i][2];
      c.fillStyle = "#FFFFFF";
      c.beginPath(); c.arc(ex,ey,er,0,TAU); c.fill(); charInk(c,s*0.016); c.stroke();
      c.fillStyle = INK;
      c.beginPath(); c.arc(ex+er*0.30,ey+er*0.20,er*0.42,0,TAU); c.fill();
    }
  }
  c.fillStyle = INK;
  c.beginPath(); c.ellipse(hx+s*0.024, hy+s*0.092, s*0.032, s*0.028, 0, 0, TAU); c.fill();
  c.fillStyle = "#FF8FA8";
  c.beginPath(); c.ellipse(hx+s*0.024, hy+s*0.101, s*0.017, s*0.012, 0, 0, TAU); c.fill();
  c.restore();

  if(hit) sweatDrops(c,s,t,-1);
}

/* --- 냥냥 펀치: 동그란 냥냥이가 앞발로 후려치기 --- */
function drawCat(c,s,t,o){
  o = o||{}; const hit = !!o.hit;
  const swing = Math.sin(t*10);
  speedLines(c,s,t,3,.20);

  // 꼬리 (뒤에서 살랑)
  c.save();
  c.strokeStyle = "#F4C79A"; c.lineWidth = s*0.085; c.lineCap = "round";
  c.beginPath();
  c.moveTo(-s*0.22,s*0.02);
  c.quadraticCurveTo(-s*0.46+s*0.03*swing, -s*0.06, -s*0.44, -s*0.24);
  c.stroke();
  c.strokeStyle = "#E09B62"; c.lineWidth = s*0.028;
  for(let i=0;i<3;i++){
    c.beginPath();
    c.moveTo(-s*(0.30+i*0.05), s*(0.0+i*0.005) - i*s*0.06);
    c.lineTo(-s*(0.34+i*0.05), s*(0.0+i*0.005) - i*s*0.06 - s*0.06);
    c.stroke();
  }
  c.restore();

  // 몸통
  const bg = c.createRadialGradient(-s*0.06,-s*0.08,s*0.03,0,0,s*0.30);
  bg.addColorStop(0,"#FFFDF8"); bg.addColorStop(.6,"#FFF1DD"); bg.addColorStop(1,"#F0D4B4");
  c.fillStyle = bg;
  c.beginPath(); c.ellipse(-s*0.02,0,s*0.255,s*0.235,0,0,TAU); c.fill();
  charInk(c,s*0.032); c.stroke();

  // 귀
  c.save(); c.fillStyle = "#FFF1DD";
  for(const ex of [-s*0.11, s*0.10]){
    c.beginPath();
    c.moveTo(ex-s*0.055,-s*0.19); c.lineTo(ex+s*0.025,-s*0.33); c.lineTo(ex+s*0.075,-s*0.17);
    c.closePath(); c.fill(); charInk(c,s*0.026); c.stroke();
    c.fillStyle = "#FFB6C6";
    c.beginPath();
    c.moveTo(ex-s*0.022,-s*0.205); c.lineTo(ex+s*0.022,-s*0.285); c.lineTo(ex+s*0.045,-s*0.195);
    c.closePath(); c.fill();
    c.fillStyle = "#FFF1DD";
  }
  c.restore();

  // 눈 (동그랗고 멍)
  c.save();
  for(let i=0;i<2;i++){
    const ex = -s*0.075 + i*s*0.145, ey = -s*0.035 + (i?s*0.012:0), er = i? s*0.052 : s*0.058;
    c.fillStyle = "#FFFFFF";
    c.beginPath(); c.arc(ex,ey,er,0,TAU); c.fill(); charInk(c,s*0.019); c.stroke();
    c.fillStyle = INK;
    if(hit){
      c.beginPath(); c.arc(ex,ey,er*0.20,0,TAU); c.fill();
    }else{
      c.beginPath(); c.arc(ex+(i?er*0.30:-er*0.30), ey+er*0.20, er*0.34, 0, TAU); c.fill();
    }
  }
  c.restore();

  // 코 + 입
  c.save(); c.fillStyle = "#FF8FA8";
  c.beginPath(); c.moveTo(-s*0.005,s*0.020); c.lineTo(s*0.028,s*0.020); c.lineTo(s*0.012,s*0.042); c.closePath(); c.fill();
  charInk(c,Math.max(1.3,s*0.016));
  c.beginPath(); c.moveTo(-s*0.02,s*0.062); c.quadraticCurveTo(s*0.012,s*0.085,s*0.042,s*0.060); c.stroke();
  c.beginPath(); c.moveTo(s*0.012,s*0.042); c.lineTo(s*0.012,s*0.060); c.stroke();
  // 수염
  c.globalAlpha = .55;
  for(let i=0;i<3;i++){
    c.beginPath(); c.moveTo(s*0.03,s*0.030+i*s*0.020); c.lineTo(s*0.20,s*0.010+i*s*0.036); c.stroke();
  }
  c.restore();

  // 앞발 펀치
  c.save();
  const px = s*0.32 + swing*s*0.018, py = s*0.030 + swing*s*0.010;
  c.strokeStyle = INK; c.lineWidth = s*0.130; c.lineCap = "round";
  c.beginPath(); c.moveTo(s*0.10,s*0.035); c.lineTo(px-s*0.04,py); c.stroke();
  c.strokeStyle = "#FFF7EC"; c.lineWidth = s*0.098;
  c.beginPath(); c.moveTo(s*0.10,s*0.035); c.lineTo(px-s*0.04,py); c.stroke();
  // 발 (한 덩어리)
  c.fillStyle = "#FFF7EC";
  c.beginPath(); c.ellipse(px,py,s*0.100,s*0.106,0,0,TAU); c.fill();
  charInk(c,s*0.030); c.stroke();
  // 발바닥 젤리
  c.fillStyle = "#FFB6C6";
  c.beginPath(); c.ellipse(px-s*0.018,py+s*0.008,s*0.046,s*0.040,0,0,TAU); c.fill();
  for(let i=-1;i<=1;i++){
    c.beginPath(); c.arc(px+s*0.055, py+i*s*0.045, s*0.016,0,TAU); c.fill();
  }
  charInk(c,Math.max(1.2,s*0.016));
  for(let i=-1;i<=1;i+=2){
    c.beginPath(); c.moveTo(px+s*0.098, py+i*s*0.020); c.lineTo(px+s*0.046, py+i*s*0.058); c.stroke();
  }
  c.restore();

  if(hit) sweatDrops(c,s,t,1);
}

/* --- 외계인 UFO: 눈 튀어나온 초록 외계인 --- */
function drawUfo(c,s,t,o){
  o = o||{}; const hit = !!o.hit;
  const bob = Math.sin(t*5)*s*0.02;
  const tilt = Math.sin(t*3.2)*0.06;
  c.save(); c.translate(0,bob); c.rotate(tilt);
  speedLines(c,s,t,2,.16);

  // 빛줄기
  c.save(); c.globalAlpha = .30;
  const lg = c.createLinearGradient(0,s*0.05,0,s*0.42);
  lg.addColorStop(0,"rgba(155,233,79,.85)"); lg.addColorStop(1,"rgba(155,233,79,0)");
  c.fillStyle = lg;
  c.beginPath(); c.moveTo(-s*0.16,s*0.05); c.lineTo(s*0.16,s*0.05); c.lineTo(s*0.30,s*0.42); c.lineTo(-s*0.30,s*0.42); c.closePath(); c.fill();
  c.restore();

  // 접시 본체
  const sg = c.createLinearGradient(0,-s*0.05,0,s*0.12);
  sg.addColorStop(0,"#FAFCFF"); sg.addColorStop(.45,"#D3DCEA"); sg.addColorStop(1,"#9FAEC4");
  c.fillStyle = sg;
  c.beginPath(); c.ellipse(0,s*0.02,s*0.40,s*0.105,0,0,TAU); c.fill();
  charInk(c,s*0.030); c.stroke();
  // 접시 띠
  c.save(); c.globalAlpha = .85; c.strokeStyle = INK; c.lineWidth = Math.max(1.2,s*0.020);
  c.beginPath(); c.ellipse(0,s*0.045,s*0.34,s*0.070,0,0,Math.PI); c.stroke();
  c.restore();

  // 아래 불빛
  c.save();
  const cols = ["#FF6B6B","#FFC93C","#7FD3F7"];
  for(let i=0;i<3;i++){
    const on = 0.55+0.45*Math.sin(t*7+i*2.1);
    c.globalAlpha = on;
    c.fillStyle = cols[i];
    c.beginPath(); c.arc(-s*0.17+i*s*0.17, s*0.085, s*0.032, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = Math.max(1,s*0.014); c.stroke();
  }
  c.restore();

  // 유리 돔
  c.save();
  const dg = c.createLinearGradient(0,-s*0.24,0,s*0.02);
  dg.addColorStop(0,"rgba(214,244,255,.95)"); dg.addColorStop(1,"rgba(150,215,240,.75)");
  c.fillStyle = dg;
  c.beginPath(); c.ellipse(0,-s*0.055,s*0.20,s*0.155,0,Math.PI,TAU); c.fill();
  charInk(c,s*0.026); c.stroke();
  c.fillStyle = "rgba(255,255,255,.75)";
  c.beginPath(); c.ellipse(-s*0.07,-s*0.12,s*0.055,s*0.035,-0.5,0,TAU); c.fill();
  c.restore();

  // 외계인 머리
  const hx = 0, hy = -s*0.085;
  c.save(); c.fillStyle = "#9BE94F";
  c.beginPath(); c.ellipse(hx,hy,s*0.115,s*0.105,0,0,TAU); c.fill();
  charInk(c,s*0.022); c.stroke();
  // 더듬이
  c.strokeStyle = INK; c.lineWidth = Math.max(1.2,s*0.018);
  c.beginPath(); c.moveTo(hx-s*0.03,hy-s*0.10); c.lineTo(hx-s*0.07,hy-s*0.18); c.stroke();
  c.beginPath(); c.moveTo(hx+s*0.03,hy-s*0.10); c.lineTo(hx+s*0.07,hy-s*0.18); c.stroke();
  c.fillStyle = "#FFC93C";
  c.beginPath(); c.arc(hx-s*0.07,hy-s*0.19,s*0.022,0,TAU); c.fill(); charInk(c,s*0.012); c.stroke();
  c.beginPath(); c.arc(hx+s*0.07,hy-s*0.19,s*0.022,0,TAU); c.fill(); charInk(c,s*0.012); c.stroke();
  c.restore();

  // 눈알 두 개 (튀어나옴)
  c.save();
  const er = hit ? s*0.075 : s*0.062;
  for(let i=0;i<2;i++){
    const ex = -s*0.052+i*s*0.104, ey = -s*0.115;
    c.fillStyle = "#FFFFFF";
    c.beginPath(); c.arc(ex,ey,er,0,TAU); c.fill(); charInk(c,s*0.018); c.stroke();
    c.fillStyle = INK;
    const px = hit? 0 : (i? 1:-1)*er*0.42;
    c.beginPath(); c.arc(ex+px,ey+er*0.15,er*0.42,0,TAU); c.fill();
    c.fillStyle = "rgba(255,255,255,.9)";
    c.beginPath(); c.arc(ex+px-er*0.15,ey+er*0.02,er*0.14,0,TAU); c.fill();
  }
  c.restore();

  // 입
  c.save(); charInk(c,Math.max(1.2,s*0.018));
  c.beginPath(); c.ellipse(hx,hy+s*0.055,s*0.030,s*0.018,0,0,TAU); c.stroke();
  c.restore();

  // 유리 돔 (외계인 위로 덮기)
  c.save();
  c.globalAlpha = .30; c.fillStyle = "#CFEFFF";
  c.beginPath(); c.ellipse(0,-s*0.070,s*0.215,s*0.170,0,Math.PI,TAU); c.fill();
  c.globalAlpha = .85; c.strokeStyle = INK; c.lineWidth = Math.max(1.4,s*0.024);
  c.beginPath(); c.ellipse(0,-s*0.070,s*0.215,s*0.170,0,Math.PI,TAU); c.stroke();
  c.globalAlpha = .75; c.strokeStyle = "#FFFFFF"; c.lineWidth = Math.max(1,s*0.018);
  c.beginPath(); c.ellipse(-s*0.02,-s*0.090,s*0.170,s*0.130,0,Math.PI*1.10,Math.PI*1.55); c.stroke();
  c.restore();

  if(hit) sweatDrops(c,s,t,1);
  c.restore();
}

/* --- 시바견 로켓 --- */
function drawShiba(c,s,t,o){
  o = o||{}; const hit = !!o.hit;
  const fl = Math.sin(t*22), fl2 = Math.sin(t*17+1.2);
  speedLines(c,s,t,2,.18);

  // 로켓 불꽃
  c.save();
  const fg = c.createLinearGradient(-s*0.40,0,-s*0.72,0);
  fg.addColorStop(0,"#FFF6C7"); fg.addColorStop(.45,"#FFC93C"); fg.addColorStop(1,"#FF6B3D");
  c.fillStyle = fg;
  c.beginPath();
  c.moveTo(-s*0.44,-s*0.10);
  c.quadraticCurveTo(-s*(0.64+0.05*fl),0, -s*0.44, s*0.10);
  c.closePath(); c.fill();
  c.fillStyle = "#FF9E3D";
  c.beginPath();
  c.moveTo(-s*0.44,-s*0.055);
  c.quadraticCurveTo(-s*(0.56+0.04*fl2),0, -s*0.44,s*0.06);
  c.closePath(); c.fill();
  c.restore();

  // 로켓 몸통
  c.save();
  const rg = c.createLinearGradient(0,-s*0.12,0,s*0.14);
  rg.addColorStop(0,"#FFFFFF"); rg.addColorStop(.45,"#EDF2F8"); rg.addColorStop(1,"#C6D0DE");
  c.fillStyle = rg;
  rrLocal(c,-s*0.46,-s*0.105,s*0.56,s*0.21,s*0.10); c.fill(); charInk(c,s*0.028); c.stroke();
  // 빨간 띠 + 노즈
  c.fillStyle = "#E8433F";
  rrLocal(c,-s*0.10,-s*0.105,s*0.06,s*0.21,s*0.01); c.fill();
  c.beginPath();
  c.moveTo(s*0.10,-s*0.105); c.quadraticCurveTo(s*0.30,-s*0.05, s*0.30,s*0.0);
  c.quadraticCurveTo(s*0.30,s*0.05, s*0.10,s*0.105); c.closePath(); c.fill(); charInk(c,s*0.026); c.stroke();
  // 창문
  c.fillStyle = "#BFE9FF";
  c.beginPath(); c.arc(-s*0.20,-s*0.005,s*0.058,0,TAU); c.fill(); charInk(c,s*0.020); c.stroke();
  c.fillStyle = "rgba(255,255,255,.8)";
  c.beginPath(); c.ellipse(-s*0.215,-s*0.020,s*0.022,s*0.014,-0.5,0,TAU); c.fill();
  // 꼬리날개
  c.fillStyle = "#E8433F";
  c.beginPath(); c.moveTo(-s*0.34,-s*0.10); c.lineTo(-s*0.48,-s*0.26); c.lineTo(-s*0.44,-s*0.08); c.closePath(); c.fill(); charInk(c,s*0.022); c.stroke();
  c.beginPath(); c.moveTo(-s*0.34,s*0.10); c.lineTo(-s*0.48,s*0.26); c.lineTo(-s*0.44,s*0.08); c.closePath(); c.fill(); charInk(c,s*0.022); c.stroke();
  c.restore();

  // 시바 머리 (로켓 위)
  const hx = s*0.06, hy = -s*0.20;
  c.save();
  // 귀
  c.fillStyle = "#E8A85C";
  for(const ex of [hx-s*0.085, hx+s*0.085]){
    c.beginPath();
    c.moveTo(ex-s*0.035,hy-s*0.075); c.lineTo(ex,hy-s*0.165); c.lineTo(ex+s*0.035,hy-s*0.070);
    c.closePath(); c.fill(); charInk(c,s*0.022); c.stroke();
    c.fillStyle = "#FFD9B8";
    c.beginPath();
    c.moveTo(ex-s*0.014,hy-s*0.085); c.lineTo(ex,hy-s*0.140); c.lineTo(ex+s*0.014,hy-s*0.082);
    c.closePath(); c.fill();
    c.fillStyle = "#E8A85C";
  }
  // 얼굴
  const hg = c.createRadialGradient(hx-s*0.03,hy-s*0.03,s*0.02,hx,hy,s*0.14);
  hg.addColorStop(0,"#FBD79E"); hg.addColorStop(.6,"#EBB269"); hg.addColorStop(1,"#D99245");
  c.fillStyle = hg;
  c.beginPath(); c.arc(hx,hy,s*0.125,0,TAU); c.fill(); charInk(c,s*0.026); c.stroke();
  // 흰 주둥이
  c.fillStyle = "#FFF6E6";
  c.beginPath(); c.ellipse(hx+s*0.035,hy+s*0.045,s*0.065,s*0.045,0,0,TAU); c.fill();
  charInk(c,s*0.016); c.stroke();
  // 눈
  c.fillStyle = INK;
  for(let i=0;i<2;i++){
    const ex = hx-s*0.03+i*s*0.075, ey = hy-s*0.012;
    if(hit){ c.beginPath(); c.moveTo(ex-s*0.016,ey-s*0.014); c.lineTo(ex+s*0.016,ey+s*0.014); c.moveTo(ex+s*0.016,ey-s*0.014); c.lineTo(ex-s*0.016,ey+s*0.014); charInk(c,Math.max(1.2,s*0.016)); c.stroke(); }
    else { c.beginPath(); c.arc(ex,ey,s*0.016,0,TAU); c.fill(); }
  }
  // 코 + 혀
  c.fillStyle = INK;
  c.beginPath(); c.ellipse(hx+s*0.045,hy+s*0.030,s*0.020,s*0.014,0,0,TAU); c.fill();
  c.fillStyle = "#FF8FA8";
  c.beginPath(); c.ellipse(hx+s*0.070,hy+s*0.080,s*0.028,s*0.036,0.2,0,TAU); c.fill();
  charInk(c,Math.max(1.1,s*0.013)); c.stroke();
  c.strokeStyle = INK; c.lineWidth = Math.max(1,s*0.012);
  c.beginPath(); c.moveTo(hx+s*0.070,hy+s*0.056); c.lineTo(hx+s*0.070,hy+s*0.072); c.stroke();
  c.restore();

  if(hit) sweatDrops(c,s,t,1);
}

/* --- 말랑 젤리 막대 (젤리 스푼) --- */
function drawSpoon(c,s,t,o){
  o = o||{}; const hit = !!o.hit;
  const wob = Math.sin(t*7.2)*(hit? s*0.010 : s*0.030);
  speedLines(c,s,t,2,.18);

  // 막대
  c.save();
  c.fillStyle = "#FFEBCB";
  rrLocal(c,-s*0.52,-s*0.032,s*0.52,s*0.064,s*0.03); c.fill();
  charInk(c,s*0.024); c.stroke();
  c.fillStyle = "rgba(255,255,255,.75)";
  rrLocal(c,-s*0.48,-s*0.019,s*0.34,s*0.012,s*0.006); c.fill();
  c.restore();

  // 젤리 블록
  c.save();
  c.translate(s*0.16, 0); c.rotate(wob*0.012);
  const jg = c.createLinearGradient(-s*0.2,-s*0.16,s*0.2,s*0.16);
  jg.addColorStop(0,"#FFE7F0"); jg.addColorStop(.45,"#FFA8C8"); jg.addColorStop(1,"#EE6D9C");
  c.fillStyle = jg;
  rrLocal(c,-s*0.28,-s*0.160,s*0.54,s*0.320,s*0.105); c.fill();
  charInk(c,s*0.030); c.stroke();
  // 유리 같은 하이라이트
  c.fillStyle = "rgba(255,255,255,.80)";
  rrLocal(c,-s*0.215,-s*0.128,s*0.17,s*0.046,s*0.023); c.fill();
  c.fillStyle = "rgba(255,255,255,.45)";
  rrLocal(c,-s*0.230,s*0.062,s*0.22,s*0.024,s*0.012); c.fill();
  // 기포
  c.fillStyle = "rgba(255,255,255,.55)";
  for(const b of [[0.03,-0.02,0.024],[0.14,0.06,0.016],[-0.10,0.09,0.013]]){
    c.beginPath(); c.arc(b[0]*s,b[1]*s,b[2]*s,0,TAU); c.fill();
  }
  c.restore();
}

/* --- 반짝이는 립스틱 (메이크업 세트) --- */
function charStar(c,x,y,r,rot,alpha){
  c.save(); c.globalAlpha = alpha==null?1:alpha;
  c.translate(x,y); c.rotate(rot||0);
  c.beginPath();
  c.moveTo(0,-r); c.quadraticCurveTo(r*0.16,-r*0.16,r,0);
  c.quadraticCurveTo(r*0.16,r*0.16,0,r);
  c.quadraticCurveTo(-r*0.16,r*0.16,-r,0);
  c.quadraticCurveTo(-r*0.16,-r*0.16,0,-r);
  c.closePath();
  c.fillStyle = "#FFFFFF"; c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1,r*0.24); c.stroke();
  c.restore();
}

function drawLipstick(c,s,t,o){
  o = o||{}; const hit = !!o.hit;
  speedLines(c,s,t,2,.18);

  // 케이스
  c.save();
  const cg = c.createLinearGradient(0,-s*0.10,0,s*0.10);
  cg.addColorStop(0,"#55554A"); cg.addColorStop(.38,"#2B2B24"); cg.addColorStop(1,"#14140F");
  c.fillStyle = cg;
  rrLocal(c,-s*0.52,-s*0.085,s*0.56,s*0.17,s*0.032); c.fill();
  charInk(c,s*0.026); c.stroke();
  // 금장 밴드
  c.fillStyle = "#FFC93C";
  rrLocal(c,-s*0.145,-s*0.085,s*0.058,s*0.17,s*0.012); c.fill();
  charInk(c,s*0.018); c.stroke();
  rrLocal(c,-s*0.50,-s*0.022,s*0.30,s*0.026,s*0.013); c.fill();
  c.restore();

  // 립스틱 불릿
  c.save();
  const bg = c.createLinearGradient(0,-s*0.09,0,s*0.09);
  bg.addColorStop(0,"#FF9FB2"); bg.addColorStop(.34,"#FF4D6D"); bg.addColorStop(1,"#D6264A");
  c.fillStyle = bg;
  c.beginPath();
  c.moveTo(s*0.02,-s*0.085);
  c.lineTo(s*0.30,-s*0.062);
  c.quadraticCurveTo(s*0.425,-s*0.02, s*0.30, s*0.030);
  c.lineTo(s*0.02, s*0.085);
  c.closePath(); c.fill();
  charInk(c,s*0.026); c.stroke();
  c.fillStyle = "rgba(255,255,255,.65)";
  c.beginPath(); c.ellipse(s*0.11,-s*0.038,s*0.062,s*0.017,-0.12,0,TAU); c.fill();
  c.restore();

  // 반짝이
  for(let i=0;i<3;i++){
    const k = ((t*0.9 + i*0.33) % 1);
    const sx = -s*0.24 + i*s*0.21, sy = -s*0.20 - k*s*0.10;
    charStar(c, sx, sy, s*(0.030+0.012*i)*(0.7+0.3*Math.sin(t*9+i)), 0.3, 0.55+0.45*Math.sin(k*Math.PI));
  }
  if(hit){
    charStar(c, s*0.42, -s*0.10, s*0.075, 0.2, 1);
  }
}

function drawCharacter(c, id, s, t, o){
  const sk = SKINS[id] || SKINS.classic;
  switch(sk.kind){
    case "duck": drawDuck(c,s,t,o); break;
    case "hero": drawHero(c,s,t,o); break;
    case "cat": drawCat(c,s,t,o); break;
    case "ufo": drawUfo(c,s,t,o); break;
    case "shiba": drawShiba(c,s,t,o); break;
    case "spoon": drawSpoon(c,s,t,o); break;
    case "lipstick": drawLipstick(c,s,t,o); break;
    default: paintKnife(c, id, s, s*0.132, t*1000);
  }
}

function charSize(){ const A = S.arena; return clamp(A.w*0.40, 88, 150); }
/* v4.3.1: 캐릭터·칼이 화면에 그려지는 크기만 13% 축소 (기둥·판정·UI는 그대로) */
const CHAR_VIS = 0.87;

/* 미리보기 썸네일 · 홈 스와치 공용 */
function paintSkinIcon(c, id, w, h, now){
  const sk = SKINS[id]; if(!sk) return;
  c.save();
  if(sk.kind === "knife"){
    c.translate(w*0.52, h*0.52); c.rotate(-0.12);
    paintKnife(c, id, w*0.86, h*0.17, now||0);
  }else{
    const s = Math.min(w*0.66, h*0.95);
    c.translate(w*0.46, h*0.54); c.rotate(-0.05);
    drawCharacter(c, id, s, (now||0)/1000, {});
  }
  c.restore();
}

/* ---------- knife ---------- */
function knifePath(c, L, T, skinId){
  c.beginPath();
  if(skinId==="bolt"){
    c.moveTo(-L*0.16, -T*0.52);
    c.lineTo(L*0.20, -T*0.52);
    c.lineTo(L*0.02, -T*0.10);
    c.lineTo(L*0.42, -T*0.10);
    c.lineTo(L*0.06, T*0.60);
    c.lineTo(L*0.16, T*0.12);
    c.lineTo(-L*0.10, T*0.12);
    c.closePath();
    return;
  }
  c.moveTo(-L*0.14, -T*0.50);
  c.lineTo(L*0.34, -T*0.50);
  c.quadraticCurveTo(L*0.50,-T*0.48, L*0.50, -T*0.02);
  c.quadraticCurveTo(L*0.33, T*0.54, -L*0.02, T*0.47);
  c.lineTo(-L*0.14, T*0.34);
  c.closePath();
}

function paintKnife(c, skinId, L, T, now){
  const sk = SKINS[skinId] || SKINS.classic;
  const t = (now||0)/1000;
  c.save();

  // 그림자 (2.5D 스티커)
  c.save();
  c.globalAlpha = .16; c.translate(0, Math.max(2,T*0.42));
  knifePath(c,L,T,skinId); c.fillStyle = INK; c.fill();
  c.restore();

  // 칼날
  c.save();
  let g;
  if(skinId==="neon"){
    g = c.createLinearGradient(-L*0.1,-T*0.5,L*0.4,T*0.5);
    g.addColorStop(0,"#F4FFD8"); g.addColorStop(.35,"#C8F63B"); g.addColorStop(1,"#6FE0B4");
  }else if(skinId==="jelly"){
    g = c.createLinearGradient(0,-T*0.5,0,T*0.5);
    g.addColorStop(0,"#FFF1F6"); g.addColorStop(.42,"#FFC2D6"); g.addColorStop(1,"#FF7BA6");
  }else if(skinId==="holo"){
    const hue = (t*46)%360;
    g = c.createLinearGradient(-L*0.2,-T*0.5,L*0.45,T*0.5);
    g.addColorStop(0, "hsl("+hue+",100%,86%)");
    g.addColorStop(.34, "hsl("+((hue+70)%360)+",100%,80%)");
    g.addColorStop(.68, "hsl("+((hue+160)%360)+",100%,82%)");
    g.addColorStop(1, "hsl("+((hue+230)%360)+",100%,88%)");
  }else if(skinId==="cat"){
    g = c.createLinearGradient(0,-T*0.5,0,T*0.5);
    g.addColorStop(0,"#FFE9F1"); g.addColorStop(.45,"#FFC6DA"); g.addColorStop(1,"#FF8FB8");
  }else if(skinId==="bolt"){
    g = c.createLinearGradient(-L*0.3,-T*0.5,L*0.3,T*0.5);
    g.addColorStop(0,"#FFF7CC"); g.addColorStop(.48,"#FFD84D"); g.addColorStop(1,"#F0A800");
  }else{
    g = c.createLinearGradient(0,-T*0.5,0,T*0.5);
    g.addColorStop(0,"#FFFFFF"); g.addColorStop(.34,"#F2F5F8"); g.addColorStop(.78,"#CDD4DC"); g.addColorStop(1,"#EEF1F5");
  }
  knifePath(c,L,T,skinId);
  c.fillStyle = g; c.fill();

  // 날 파인 광택
  c.save();
  knifePath(c,L,T,skinId); c.clip();
  const eg = c.createLinearGradient(0,T*0.10,0,T*0.55);
  eg.addColorStop(0,"rgba(255,255,255,0)");
  eg.addColorStop(.55,"rgba(255,255,255,.75)");
  eg.addColorStop(1,"rgba(255,255,255,0)");
  c.fillStyle = eg; c.fillRect(-L*0.2, T*0.10, L*0.7, T*0.45);
  c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = Math.max(1, T*0.07);
  c.beginPath(); c.moveTo(-L*0.10,-T*0.34); c.lineTo(L*0.30,-T*0.34); c.stroke();
  if(skinId==="holo"){
    c.globalAlpha = .6; c.strokeStyle = "#FFFFFF";
    for(let i=0;i<3;i++){
      c.beginPath(); c.moveTo(-L*0.05+i*L*0.13, -T*0.5); c.lineTo(L*0.05+i*L*0.13, T*0.5); c.stroke();
    }
    c.globalAlpha = 1;
  }
  if(skinId==="cat"){
    // 발바닥 무늬
    c.fillStyle = "rgba(232,74,122,.55)";
    const px = L*0.12, py = T*0.02;
    c.beginPath(); c.ellipse(px, py, T*0.22, T*0.17, 0, 0, TAU); c.fill();
    for(let i=0;i<3;i++){
      c.beginPath(); c.arc(px+(i-1)*T*0.19, py-T*0.24, T*0.075, 0, TAU); c.fill();
    }
  }
  if(skinId==="neon"){
    c.globalAlpha = .55; c.fillStyle = "#FFFFFF";
    c.fillRect(-L*0.08, -T*0.06, L*0.52, Math.max(1,T*0.05));
  }
  c.restore();

  c.strokeStyle = INK; c.lineWidth = Math.max(1.7, T*0.115); c.lineJoin = "round";
  knifePath(c,L,T,skinId); c.stroke();
  c.restore();

  // 손잡이
  c.save();
  c.fillStyle = sk.handle;
  rrLocal(c, -L*0.52, -T*0.36, L*0.40, T*0.72, T*0.26);
  c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1.6,T*0.105); c.stroke();
  // 그립 색띠
  c.fillStyle = sk.grip;
  rrLocal(c, -L*0.215, -T*0.33, L*0.075, T*0.66, T*0.1);
  c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1.2,T*0.075); c.stroke();
  // 리벳
  c.fillStyle = "#E7ECF1";
  for(const rx of [-L*0.44, -L*0.33]){
    c.beginPath(); c.arc(rx, 0, T*0.075, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = Math.max(1,T*0.05); c.stroke();
  }
  c.restore();
  c.restore();
}
function rrLocal(c,x,y,w,h,r){
  r = Math.max(0, Math.min(r, w/2, h/2));
  c.beginPath();
  c.moveTo(x+r,y);
  c.lineTo(x+w-r,y); c.quadraticCurveTo(x+w,y,x+w,y+r);
  c.lineTo(x+w,y+h-r); c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  c.lineTo(x+r,y+h); c.quadraticCurveTo(x,y+h,x,y+h-r);
  c.lineTo(x,y+r); c.quadraticCurveTo(x,y,x+r,y);
  c.closePath();
}

function drawBlade(now){
  const A = S.arena;
  const p = arenaPx(G.blade);
  const tl = G.trail;
  const sk = SKINS[S.skin];
  if(tl.length > 2){
    ctx.save(); ctx.lineCap = "round";
    for(let i=1;i<tl.length;i++){
      const a = tl[i-1], b = tl[i];
      const age = (now - b.t)/260;
      if(age > 1 || age < 0) continue;
      ctx.globalAlpha = 0.30*(1-age);
      ctx.strokeStyle = sk.c2;
      ctx.lineWidth = clamp((1-age)*7, 1, 9);
      ctx.beginPath();
      ctx.moveTo(A.x+a.x*A.w, A.y+a.y*A.h);
      ctx.lineTo(A.x+b.x*A.w, A.y+b.y*A.h);
      ctx.stroke();
    }
    ctx.restore();
  }
  const ang = G.blade.a||0;
  const spec = bladeSpec();
  if(sk.kind === "knife"){
    ctx.save();
    ctx.translate(p.x, p.y);
    if(Math.cos(ang) < 0){
      ctx.scale(-1,1);
      ctx.rotate(Math.atan2(Math.sin(ang), -Math.cos(ang)));
    }else{
      ctx.rotate(ang);
    }
    const LV = spec.L*CHAR_VIS;        // 표시 크기만 축소 (판정은 spec.L 그대로)
    ctx.translate(-LV*0.18, 0);       // 칼날 가운데가 기준점에 오도록
    paintKnife(ctx, S.skin, LV, LV*0.132, now);
    ctx.restore();
    return;
  }
  /* 캐릭터: 진행 방향으로 몸을 돌리고, 앞끝(부리·주먹)이 기준점에 닿게 */
  const s = charSize()*CHAR_VIS;
  const dir = Math.cos(ang) >= 0 ? 1 : -1;
  const slope = Math.atan2(Math.sin(ang), Math.abs(Math.cos(ang)));
  const tilt = clamp(slope*0.55, -0.42, 0.42);
  let hk = 0;
  if(G.recoil){
    const k = (now - G.recoil.t0)/G.recoil.dur;
    if(k > 0 && k < 1) hk = Math.sin(Math.PI*Math.min(1,k*1.2));
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(dir, 1);
  ctx.rotate(tilt);
  ctx.translate(-s*0.5 - s*0.08*hk, 0);
  if(hk > 0) ctx.scale(1-0.13*hk, 1+0.10*hk);
  if(SKINS[S.skin].kind === "lipstick") ctx.rotate(0.30);
  drawCharacter(ctx, S.skin, s, now/1000, { hit:hk>0.15 });
  ctx.restore();
}

/* ---------- particles ---------- */
function addParts(n, x, y, o){
  const max = LOW ? 34 : 120;
  const sk = SKINS[o.skin||S.skin];
  for(let i=0;i<n;i++){
    if(G.parts.length >= max) break;
    const a = Math.random()*TAU, sp = (o.spread||1)*(0.6+Math.random()*1.6);
    G.parts.push({
      x, y,
      vx: Math.cos(a)*sp*(o.vx||1) + (o.dx||0),
      vy: Math.sin(a)*sp*(o.vy||1) + (o.dy||0),
      life: 0, max: (o.life||520)*(0.6+Math.random()*0.8),
      size: (o.size||3)*(0.5+Math.random()),
      color: o.colors ? o.colors[(Math.random()*o.colors.length)|0] : sk.c2,
      shape: o.shape||"dot",
      rot: Math.random()*TAU, vr: (Math.random()-0.5)*10,
      verts: o.verts||5, rot0: Math.random()*TAU, k: 0.55+Math.random()*0.9,
      grav: o.grav===undefined?0.9:o.grav
    });
  }
}
function updateParts(dt){
  const s = dt/16.7;
  for(let i=G.parts.length-1;i>=0;i--){
    const p = G.parts[i];
    p.life += dt;
    if(p.life >= p.max){ G.parts.splice(i,1); continue; }
    p.x += p.vx*s; p.y += p.vy*s;
    p.vy += p.grav*s*0.42;
    p.vx *= (1-0.012*s);
    p.rot += p.vr*0.02*s;
  }
}
function drawParts(){
  if(!G.parts.length) return;
  ctx.save();
  for(const p of G.parts){
    const k = 1-p.life/p.max;
    ctx.globalAlpha = Math.max(0, k);
    ctx.fillStyle = p.color;
    if(p.shape==="shard"){
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.moveTo(-p.size*1.4,-p.size*0.6); ctx.lineTo(p.size*1.4,-p.size*0.15);
      ctx.lineTo(p.size*0.9,p.size*0.7); ctx.lineTo(-p.size*1.1,p.size*0.4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.restore();
    }else if(p.shape==="chunk"){
      /* v4.3.1: 각진 깨진 조각 — 둥근 사각 대신 모서리가 다른 다각형 */
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      const s2 = p.size, n = p.verts||6, ph = p.rot0||0;
      ctx.beginPath();
      for(let i=0;i<n;i++){
        const a = (i/n)*TAU + ph;
        const rk = 0.72 + Math.abs(Math.sin(i*2.2 + ph))*0.42;
        const vx = Math.cos(a)*s2*rk, vy = Math.sin(a)*s2*rk*0.92;
        if(i) ctx.lineTo(vx,vy); else ctx.moveTo(vx,vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.lineJoin = "round"; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.42)";
      ctx.beginPath(); ctx.arc(-s2*0.26,-s2*0.30, s2*0.30, 0, TAU); ctx.fill();
      ctx.restore();
    }else if(p.shape==="rock"){
      /* v4.3.1: 각지게 깨진 파편 — 변마다 반지름이 달라 매번 모양이 다르다 */
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      const s2 = p.size*(p.k==null?1:p.k), n = p.verts||5, ph = p.rot0||0;
      ctx.beginPath();
      for(let i=0;i<n;i++){
        const a = (i/n)*TAU + ph;
        const rk = 0.58 + Math.abs(Math.sin(i*2.7 + ph*1.9))*0.62;
        const vx = Math.cos(a)*s2*rk, vy = Math.sin(a)*s2*rk*0.88;
        if(i) ctx.lineTo(vx,vy); else ctx.moveTo(vx,vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.1, s2*0.20); ctx.lineJoin = "round"; ctx.stroke();
      ctx.globalAlpha *= .55; ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath(); ctx.arc(-s2*0.22,-s2*0.26, s2*0.26, 0, TAU); ctx.fill();
      ctx.restore();
    }else if(p.shape==="spark"){
      ctx.save(); ctx.globalAlpha = Math.max(0,k)*0.9;
      ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1,p.size*0.55); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x-p.vx*2.6, p.y-p.vy*2.6); ctx.stroke();
      ctx.restore();
    }else if(p.shape==="paw"){
      ctx.beginPath(); ctx.ellipse(p.x,p.y,p.size*1.5,p.size*1.2,p.rot,0,TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x-p.size*1.5,p.y-p.size*1.4,p.size*0.6,0,TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x+p.size*1.5,p.y-p.size*1.4,p.size*0.6,0,TAU); ctx.fill();
    }else if(p.shape==="star"){
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      ctx.beginPath();
      for(let i=0;i<10;i++){
        const rr2 = (i%2) ? p.size*0.46 : p.size*1.20;
        const a = -Math.PI/2 + i*Math.PI/5;
        if(i) ctx.lineTo(Math.cos(a)*rr2, Math.sin(a)*rr2); else ctx.moveTo(Math.cos(a)*rr2, Math.sin(a)*rr2);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }else if(p.shape==="heart"){
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      const hh = p.size*1.1;
      ctx.beginPath();
      ctx.moveTo(0, hh*0.72);
      ctx.bezierCurveTo(-hh*1.35,-hh*0.28,-hh*0.52,-hh*1.30, 0,-hh*0.42);
      ctx.bezierCurveTo(hh*0.52,-hh*1.30, hh*1.35,-hh*0.28, 0,hh*0.72);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }else if(p.shape==="drop"){
      ctx.save(); ctx.translate(p.x,p.y);
      ctx.beginPath(); ctx.ellipse(0,0,p.size*0.8,p.size*1.15,0,0,TAU); ctx.fill();
      ctx.restore();
    }else{
      ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,TAU); ctx.fill();
    }
  }
  ctx.restore();
}
function burstFor(type, x, y, dir, grade){
  const sk = SKINS[S.skin];
  const kind = sk.kind;
  const g = grade || "normal";
  if(type==="glam"){
    // 메이크업: 하트·별 반짝이
    addParts(g==="perfect"?10:5, x, y, { skin:S.skin, spread:2.6, vy:-1.2, size:3.0, life:900, shape:"heart", colors:["#FF6F9C","#FF9FBD","#FFD1E1"], grav:.35 });
    addParts(g==="perfect"?14:7, x, y, { skin:S.skin, spread:3.6, size:2.6, life:820, shape:"star", colors:["#FFC93C","#FFF0A8","#FFFFFF"], grav:.30 });
    addParts(8, x, y, { skin:S.skin, spread:2.2, size:2.0, life:620, shape:"spark", colors:["#FFD1E1","#FFFFFF"], grav:.1 });
    if(g==="perfect") addParts(10, x, y, { skin:S.skin, spread:2.0, vy:-1.6, size:2.2, life:1000, shape:"dot", colors:["#FFE3EE","#FFFFFF"], grav:.18 });
    return;
  }
  if(type==="slice"){
    addParts(16, x, y+6, { skin:S.skin, spread:4.0, vx:2.4, vy:.5, size:3.0, life:560, shape:"shard", colors:["#FFFFFF", sk.flesh, sk.base], grav:1.1 });
    addParts(7, x, y, { skin:S.skin, spread:1.4, dx:dir*5, dy:-1.6, size:2.2, life:430, shape:"spark", colors:[sk.c1,"#FFFFFF"], grav:.2 });
    addParts(5, x, y, { skin:S.skin, spread:2.0, size:2.4, life:620, shape:"drop", colors:[sk.flesh,sk.fleshDeep], grav:1.6 });
  }else if(type==="burst"){
    addParts(LOW?7:12, x, y, { skin:S.skin, spread:2.5, dy:-1.2, size:Math.max(6, pillarGeom().w*0.23), life:950, shape:"chunk", colors:[sk.base, sk.flesh, sk.deep, sk.base], grav:1.1 });
    addParts(LOW?8:18, x, y, { skin:S.skin, spread:4.6, size:3.4, life:700, shape:"shard", colors:[sk.light, sk.flesh, "#FFC94A","#FFFFFF"], grav:1.0 });
    addParts(LOW?6:14, x, y, { skin:S.skin, spread:2.4, size:2.2, life:560, shape:"spark", colors:[sk.c1, "#FFFFFF", "#FFC94A"], grav:.15 });
  }else if(type==="cheese"){
    /* 치즈 박살 — 노란 큐브 부스러기 */
    addParts(LOW?8:14, x, y, { skin:S.skin, spread:3.4, dy:-1.0, size:Math.max(5, pillarGeom().w*0.19), life:900, shape:"chunk", colors:[sk.flesh, "#FFE9A3", sk.fleshDeep], grav:1.15 });
    addParts(LOW?8:16, x, y, { skin:S.skin, spread:4.2, size:2.8, life:640, shape:"shard", colors:["#FFF6C7", sk.flesh, "#FFFFFF"], grav:1.0 });
    addParts(10, x, y, { skin:S.skin, spread:2.6, size:1.9, life:560, shape:"dot", colors:[sk.seed, sk.fleshDeep], grav:1.4 });
  }else if(type==="collapse"){
    /* 빌딩 파괴 — 콘크리트 조각 + 먼지 */
    addParts(LOW?7:13, x, y, { skin:S.skin, spread:2.8, dy:-0.6, size:Math.max(6, pillarGeom().w*0.24), life:1000, shape:"chunk", colors:[sk.base, sk.deep, "#B9B6A8"], grav:1.3 });
    addParts(LOW?8:18, x, y, { skin:S.skin, spread:3.8, size:3.0, life:760, shape:"shard", colors:[sk.light, "#D9D6C8", "#FFFFFF"], grav:1.0 });
    addParts(10, x, y, { skin:S.skin, spread:2.2, vy:.6, size:7, life:1100, shape:"dot", colors:["rgba(185,182,168,.55)","rgba(217,214,200,.5)"], grav:.15 });
  }else if(type==="milk"){
    /* 우유팩 강타 — 흰 우유 방울 + 팩 조각 */
    addParts(LOW?9:16, x, y, { skin:S.skin, spread:3.6, vx:1.6, vy:-1.8, size:3.4, life:820, shape:"drop", colors:["#FFFFFF","#E8F6FD","#CDE8F6"], grav:1.5 });
    addParts(10, x, y, { skin:S.skin, spread:4.6, size:2.6, life:620, shape:"spark", colors:["#FFFFFF","#DCF1FD"], grav:.4 });
    addParts(6, x, y, { skin:S.skin, spread:2.0, dy:-1.4, size:4.2, life:900, shape:"chunk", colors:["#FFFFFF","#DCF1FD"], grav:1.0 });
  }else if(type==="crater"){
    /* 달 분화구 — 달 조각 + 초록 빛 */
    addParts(LOW?8:15, x, y, { skin:S.skin, spread:3.6, size:3.2, life:900, shape:"chunk", colors:["#6E7A8C","#8B96A9","#4B5566"], grav:1.35 });
    addParts(LOW?8:16, x, y, { skin:S.skin, spread:4.2, size:2.5, life:720, shape:"spark", colors:["#9BE94F","#D9FFB8","#FFFFFF"], grav:.25 });
    addParts(6, x, y, { skin:S.skin, spread:2.0, vy:-1.5, size:2.6, life:820, shape:"star", colors:["#D9FFB8","#FFFFFF"], grav:.2 });
  }else if(type==="bone"){
    /* 뼈다귀 폭격 — 뼛조각 + 골수 */
    addParts(LOW?7:13, x, y, { skin:S.skin, spread:3.2, size:3.0, life:900, shape:"chunk", colors:["#FFFDF6","#EFDFBE","#D5C098"], grav:1.2 });
    addParts(8, x, y, { skin:S.skin, spread:3.6, size:2.4, life:760, shape:"shard", colors:["#FFFFFF","#F2A0A8"], grav:1.1 });
    addParts(6, x, y, { skin:S.skin, spread:2.2, size:2.0, life:680, shape:"drop", colors:["#F2A0A8","#E88C96"], grav:1.5 });
  }else{
    addParts(12, x, y, { skin:S.skin, spread:1.5, vy:1.8, size:3.2, life:800, shape:"drop", colors:[sk.flesh, sk.fleshDeep, sk.base], grav:1.7 });
    addParts(6, x, y, { skin:S.skin, spread:2.4, size:2.2, life:660, shape:"dot", colors:[sk.flesh], grav:1.3 });
  }

  /* --- 세트 전용 부스러기 --- */
  if(kind==="duck"){
    addParts(8, x, y, { skin:S.skin, spread:3.2, size:2.6, life:760, shape:"chunk", colors:["#FFF3B8","#FFD44F"], grav:.55 });
    addParts(6, x, y, { skin:S.skin, spread:2.0, vy:-1.4, size:2.2, life:820, shape:"dot", colors:["#FFFFFF","#FFF6C7"], grav:.28 });
  } else if(kind==="hero"){
    addParts(g==="perfect"?12:6, x, y, { skin:S.skin, spread:3.4, size:2.8, life:820, shape:"star", colors:["#FFC93C","#FFF0A8","#FFFFFF"], grav:.35 });
    addParts(5, x, y, { skin:S.skin, spread:1.6, dy:-1.2, size:2.0, life:640, shape:"drop", colors:["#9BE9FF","#7FE7FF"], grav:.35 });
  } else if(kind==="cat"){
    addParts(8, x, y, { skin:S.skin, spread:2.8, size:2.4, life:740, shape:"paw", colors:["#FFD1E4","#FF8FB8"], grav:.35 });
  } else if(kind==="ufo"){
    addParts(10, x, y, { skin:S.skin, spread:3.6, size:2.4, life:700, shape:"spark", colors:["#9BE94F","#D9FFB8"], grav:.2 });
  } else if(kind==="shiba"){
    addParts(6, x, y, { skin:S.skin, spread:2.8, size:2.2, life:780, shape:"chunk", colors:["#FFF6E3","#E8A85C"], grav:.7 });
    addParts(5, x, y, { skin:S.skin, spread:2.2, size:2.0, life:600, shape:"spark", colors:["#FFC93C","#FFFFFF"], grav:.2 });
  } else if(kind==="spoon"){
    addParts(8, x, y, { skin:S.skin, spread:2.4, size:2.6, life:760, shape:"drop", colors:["#FFB6CE","#FF7BA6"], grav:1.4 });
  }
  /* --- v4.3.1: 각진 파편 — 부서지는 테마는 크기·모양 제각각인 조각이 돌며 튄다 --- */
  if(type==="slice"||type==="cheese"||type==="collapse"||type==="milk"||type==="crater"||type==="bone"||type==="burst"){
    const pw = pillarGeom().w;
    addParts(LOW?6:8, x, y, { skin:S.skin, spread:4.2, vx:1.2, vy:-.2, size:pw*0.115, life:1250, shape:"rock", verts:5, colors:[sk.base, sk.flesh, sk.deep, sk.light], grav:1.35 });
    addParts(LOW?3:5, x, y, { skin:S.skin, spread:5.4, vy:-.7, size:pw*0.082, life:1050, shape:"rock", verts:6, colors:[sk.fleshDeep, sk.base, "#FFFFFF"], grav:1.55 });
    addParts(LOW?2:3, x, y, { skin:S.skin, spread:6.4, vy:-1.2, size:pw*0.052, life:880, shape:"rock", verts:4, colors:[sk.shade, sk.deep, "#FFFFFF"], grav:1.7 });
  }
  if(g==="perfect"){
    addParts(10, x, y, { skin:S.skin, spread:2.6, vy:-1.5, size:2.4, life:900, shape:"star", colors:["#FFC93C","#FFF0A8","#FFFFFF"], grav:.25 });
  } else if(g==="miss"){
    addParts(6, x, y, { skin:S.skin, spread:1.8, size:3.0, life:700, shape:"dot", colors:["#D9D7CC","#EDEBE3"], grav:.2 });
  }
}

/* ---------- popups ---------- */
function popup(text, x, y, color){
  G.pops.push({ text, x, y, t0:performance.now(), color:color||INK });
}
function drawPops(now){
  if(!G.pops.length) return;
  for(let i=G.pops.length-1;i>=0;i--){
    const p = G.pops[i], k = (now-p.t0)/950;
    if(k>=1){ G.pops.splice(i,1); continue; }
    const e = easeOut(k);
    const size = Math.round(15+4*e);
    ctx.save();
    ctx.globalAlpha = 1-k;
    ctx.font = "900 "+size+"px "+FONT;
    const w = ctx.measureText(p.text).width + 18, h = size+12;
    const yy = p.y - 34*e;
    ctx.translate(p.x, yy); ctx.rotate(-0.045);
    ctx.fillStyle = "#FFFFFF";
    rrLocal(ctx, -w/2, -h/2, w, h, 8); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = p.color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.text, 0, 0.5);
    ctx.restore();
  }
}

/* ---------- ghost ---------- */
function setGhost(idx){
  const c = S.challenge;
  if(!c || c.ver===1) return;
  const v = c.rounds[idx];
  if(typeof v !== "number") return;
  const mode = MODES[c.mode] || MODES.straight;
  const P = mode.per(S.gaps[Math.min(idx, S.gaps.length-1)]);
  const phi = mode.phi[Math.min(idx, mode.phi.length-1)];
  const p = pathAt(c.mode, phi + v/P);
  G.ghost = { x:p.x, y:p.y, label:(c.name||"친구")+" "+fmt(Math.abs(v)) };
}
function drawGhost(){
  if(!G.ghost) return;
  const a = arenaPx(G.ghost), A = S.arena;
  ctx.save();
  ctx.strokeStyle = "#FF6B6B"; ctx.lineWidth = 2;
  ctx.setLineDash([4,4]);
  ctx.beginPath(); ctx.arc(a.x, a.y, 13, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#FF6B6B";
  ctx.beginPath(); ctx.arc(a.x, a.y, 3.6, 0, TAU); ctx.fill();
  ctx.font = "900 10px "+FONT;
  const txt = G.ghost.label, w = ctx.measureText(txt).width + 16;
  const lx = clamp(a.x - w/2, A.x+2, A.x+A.w-w-2), ly = a.y + 20;
  ctx.fillStyle = "#FFFFFF";
  rr(lx, ly, w, 19, 9); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; rr(lx,ly,w,19,9); ctx.stroke();
  ctx.fillStyle = "#D6403F"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(txt, lx+w/2, ly+10);
  ctx.restore();
}

/* ---------- loop ---------- */
function pushTrail(now){
  const last = G.trail[G.trail.length-1];
  if(!last){ G.trail.push({ x:G.blade.x, y:G.blade.y, t:now }); return; }
  const dx = G.blade.x-last.x, dy = G.blade.y-last.y;
  const d = Math.hypot(dx,dy);
  if(d < 0.0015) return;
  const n = Math.min(6, Math.max(1, Math.ceil(d/0.012)));
  for(let i=1;i<=n;i++){
    G.trail.push({ x:last.x+dx*i/n, y:last.y+dy*i/n, t:now-(n-i)*7 });
  }
  while(G.trail.length > 26) G.trail.shift();
}

function fireDemo(now){
  const pg = pillarGeom();
  const t = fxType();
  const phi = MODES[S.mode].phi[0];
  const tg = tangent(S.mode, phi);
  G.dmg = { type:t, ny:0.5, dir: tg.dx >= 0 ? 1 : -1, t0:now,
            dur: fxDur(t),
            grade:"perfect", u:0, center:true, side:1 };
  burstFor(t, pg.cx, pg.cy, G.dmg.dir, "perfect");
  G.flash = 0.6;
  if(actx && !S.muted) sHit(t, S.skin, "perfect", ADEMO);
}
function updateDemo(now){
  const mode = S.mode, phi = MODES[mode].phi[0];
  const CYC = 3100, AP = 900, HOLD = 780;
  if(!S.demoStart) S.demoStart = now;
  const t = (now - S.demoStart) % CYC;

  if(t < AP){
    const e = easeInOut(t/AP);
    const s = phi - 0.34 + 0.34*e;
    const p = pathAt(mode, s);
    const tg = tangent(mode, s);
    G.blade = { x:p.x, y:p.y, a:Math.atan2(tg.dy*S.arena.h, tg.dx*S.arena.w) };
    pushTrail(now);
  }else if(t < AP+HOLD){
    if(!S.demoFired){ S.demoFired = true; fireDemo(now); }
    const p = pathAt(mode, phi);
    G.blade = { x:p.x, y:p.y, a:G.blade.a };
  }else{
    if(G.dmg && now-G.dmg.t0 > G.dmg.dur){ G.dmg = null; G.appearAt = now; }
    S.demoFired = false;
    G.trail.length = 0;
  }
}

function drawFlash(){
  if(G.flash <= 0) return;
  const A = S.arena, p = arenaPx(G.blade);
  ctx.save();
  ctx.globalAlpha = G.flash*0.45;
  const g = ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,Math.max(60,A.w*0.55));
  g.addColorStop(0,"rgba(255,255,240,.95)");
  g.addColorStop(.35,"rgba(200,246,59,.35)");
  g.addColorStop(1,"rgba(200,246,59,0)");
  ctx.fillStyle = g; ctx.fillRect(A.x,A.y,A.w,A.h);
  ctx.restore();
}

/* v4.3.1 — 타격 지점의 하얀 임팩트 플래시 + 방사 스파이크 (짧게) */
function drawImpactFlash(now){
  const d = G.dmg; if(!d) return;
  const age = (now - d.t0)/195; if(age >= 1 || age < 0) return;
  const A = S.arena, pg = pillarGeom();
  const x = pg.cx + (d.u||0)*pg.w*0.5;
  const y = clamp(A.y + d.ny*A.h, pg.top+10, pg.bottom-10);
  const k = 1-age, R = pg.w*(0.62+1.95*age);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = Math.min(1, 1.05*k);
  const g = ctx.createRadialGradient(x,y,1,x,y,R);
  g.addColorStop(0,"rgba(255,255,255,1)");
  g.addColorStop(.26,"rgba(255,255,240,.80)");
  g.addColorStop(.55,"rgba(255,252,220,.34)");
  g.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x,y,R,0,TAU); ctx.fill();
  ctx.globalAlpha = 0.9*k;
  ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = Math.max(1.4, pg.w*0.036);
  ctx.lineCap = "round";
  for(let i=0;i<8;i++){
    const a = (i/8)*TAU + 0.17 + d.side*0.1, L = pg.w*(0.30+0.60*age)*(i%2?0.62:1);
    ctx.beginPath();
    ctx.moveTo(x+Math.cos(a)*pg.w*0.09, y+Math.sin(a)*pg.w*0.09);
    ctx.lineTo(x+Math.cos(a)*L, y+Math.sin(a)*L);
    ctx.stroke();
  }
  ctx.restore();
}

function frame(now){
  const dt = Math.min(64, now - (G.last||now));
  G.last = now;

  const A = S.arena, T = S.arenaT;
  const f = 1-Math.exp(-dt/90);
  A.x = lerp(A.x,T.x,f); A.y = lerp(A.y,T.y,f);
  A.w = lerp(A.w,T.w,f); A.h = lerp(A.h,T.h,f);

  if(S.running) updateRun(now);
  else if(S.demo) updateDemo(now);

  updateParts(dt);
  if(G.flash > 0) G.flash = Math.max(0, G.flash - dt/260);

  drawBG(now);
  if(S.scene !== "result"){
    /* v4.3.1: 타격 순간의 짧은 기둥·화면 휘들림 */
    let shx = 0, shy = 0;
    if(G.shake){
      const k = (now - G.shake.t0)/G.shake.dur;
      if(k >= 1) G.shake = null;
      else{
        const e = (1-k)*(1-k), a = G.shake.amp;
        shx = Math.sin(now*0.93)*a*e;
        shy = Math.cos(now*1.17)*a*e*0.72;
      }
    }
    ctx.save();
    if(shx || shy) ctx.translate(shx, shy);
    drawArenaFrame(now);
    ctx.save();
    ctx.beginPath(); ctx.rect(A.x-1, A.y-1, A.w+2, A.h+2); ctx.clip();
    drawGhost();
    drawPillar(now);
    drawImpactFlash(now);
    drawBlade(now);   // 캐릭터·칼 모두 기둥 앞 — 얼굴이 가려지지 않게
    drawParts();
    drawPops(now);
    drawFlash();
    ctx.restore();
    ctx.restore();
  }

  if(drawerOpen) paintDrawerMinis(now);

  requestAnimationFrame(frame);
}

/* ---------- play ---------- */
function updateRun(now){
  const el = now - S.started;
  if(el > CFG.maxRound){ missRound(); return; }
  const s = (S.startPhase + el/S.P) % 1;
  const p = pathAt(S.mode, s);
  const tg = tangent(S.mode, s);
  G.blade = { x:p.x, y:p.y, a:Math.atan2(tg.dy*S.arena.h, tg.dx*S.arena.w) };
  /* 방향이 꺾이는 순간(끝단 반전·직각 코너·곡선 마루)에 아주 은은한 "톡" */
  const dirx = tg.dx > 0.0004 ? 1 : (tg.dx < -0.0004 ? -1 : (S.lastDir || 0));
  const diry = tg.dy > 0.0004 ? 1 : (tg.dy < -0.0004 ? -1 : (S.lastDirY || 0));
  const flip = (dirx && S.lastDir && dirx !== S.lastDir) || (diry && S.lastDirY && diry !== S.lastDirY);
  if(flip && now - (S.lastTick||0) > 200){
    S.lastTick = now; sTurnTick();
  }
  S.lastDir = dirx; S.lastDirY = diry;
  pushTrail(now);
}
function crossError(s){
  let best = null;
  for(const phi of MODES[S.mode].phi){
    let d = ((s-phi)%1+1)%1;
    if(d > 0.5) d -= 1;
    const ms = d*S.P;
    if(best===null || Math.abs(ms)<Math.abs(best)) best = ms;
  }
  return best;
}

function startGame(){
  S.results = []; S.round = 0; S.finalMs = null; S.perfect = false;
  S.tally = { w:0, l:0, t:0 };
  S.gameAt = performance.now();
  S.demo = false;
  if(S.challenge){
    S.mode = S.challenge.mode || "straight";
    S.skin = S.challenge.skin || S.skin;
    S.mission = S.challenge.mission;
    if(ROUND_GAPS[S.challenge.rounds.length]){ S.rounds = S.challenge.rounds.length; S.gaps = ROUND_GAPS[S.rounds]; }
  }else{
    S.mission = "none";
  }
  G.dmg = null; G.ghost = null; G.parts.length = 0; G.pops.length = 0; G.trail.length = 0;
  G.appearAt = performance.now();
  paintModeUI(); paintPlayHud(); clearGhost();
  show("play");
  let gap;
  try{
    const last = +sessionStorage.getItem("ddal.lastComplete") || 0;
    if(last) gap = Math.round((Date.now()-last)/1000);
  }catch(e){}
  track("game_start", {
    opponent_score_ms: S.challenge ? S.challenge.score : undefined,
    attempt_no: 1, speed_profile: "escalating", replay_gap_s: gap
  });
  countdown(()=>startRound());
}

function countdown(then){
  const box = $("countOv"), n = $("countNum");
  let left = 3;
  box.classList.add("on"); n.textContent = String(left); sTick();
  $("countMsg").textContent = S.round===0 ? "가운데서 멈춰" : (["","조금 빨라짐","제일 빠름"][S.round] || "");
  const tick = setInterval(()=>{
    left -= 1;
    if(left <= 0){ clearInterval(tick); box.classList.remove("on"); sGo(); then(); return; }
    n.textContent = String(left);
    n.style.animation = "none"; void n.offsetWidth; n.style.animation = "";
    sTick();
  }, CFG.countStep);
}

function startRound(){
  const gap = S.gaps[Math.min(S.round, S.rounds-1)];
  const m = MODES[S.mode];
  S.gap = gap; S.P = m.per(gap); S.startPhase = m.start;
  S.running = true; S.armed = true; S.started = performance.now();
  S.lastDir = 0; S.lastDirY = 0; S.lastTick = 0;
  G.dmg = null; G.trail.length = 0; G.ghost = null;
  G.appearAt = performance.now();
  sLaunch();
  bgmScene("play");
  const pad = $("hitpad");
  pad.className = "hitpad";
  $("hitMain").textContent = "멈춰";
  $("hitSub").textContent = m.name + " 궤적";
  $("playTip").textContent = "화면 아무 곳이나 눌러도 멈춰요";
  paintPlayHud();
}

function missRound(){
  S.running = false; S.armed = false;
  const pad = $("hitpad");
  pad.className = "hitpad wait";
  $("hitMain").textContent = "놓침";
  $("hitSub").textContent = "이번 판 다시";
  toast("6초 안에 멈춰야 해요. 이번 라운드 다시!");
  setTimeout(()=>{ if(S.scene==="play") startRound(); }, 800);
}

function clearGhost(){ G.ghost = null; }

function stopRound(t){
  if(!S.running || !S.armed) return;
  S.armed = false; S.running = false;

  const el = t - S.started;
  const s = (S.startPhase + el/S.P) % 1;
  const errSigned = Math.round(crossError(s));
  const err = Math.abs(errSigned);
  const p = pathAt(S.mode, s);
  const tg = tangent(S.mode, s);
  G.blade = { x:p.x, y:p.y, a:Math.atan2(tg.dy*S.arena.h, tg.dx*S.arena.w) };
  G.trail.length = 0;

  S.results.push(errSigned);
  S.round = S.results.length-1;

  const A = S.arena, pg = pillarGeom();
  const bx = A.x + G.blade.x*A.w, by = A.y + G.blade.y*A.h;
  const spec = bladeSpec();
  const dx = bx - pg.cx;
  const contact = Math.abs(dx) <= pg.w/2 + spec.L*0.30 && by > pg.top+6 && by < pg.bottom-6;
  const dir = ((tg.dx >= 0 ? 1 : -1) * (dx >= 0 ? 1 : -1)) || 1;
  const grade = err<=20 ? "perfect" : err<=60 ? "normal" : "miss";
  const word = (HIT_WORD[S.skin] || ["","",""])[grade==="perfect"?0:grade==="normal"?1:2];

  const fx = fxType();
  if(!contact) sSnap();
  if(contact){
    const cutY = clamp(by, pg.top+22, pg.bottom-22);
    // 실제 닿은 좌표: 캐릭터 앞끝(=기준점)이 기둥 폭 안 어디인가 (-1 왼끝 … 0 중앙 … +1 오른끝)
    const u = clamp(dx/(pg.w/2), -0.92, 0.92);
    const center = Math.abs(u) <= 0.34;
    if(SKINS[S.skin].kind !== "knife"){
      // 멈춘 순간의 실제 충돌 좌표로 보정 (기둥을 통과해 보이지 않게)
      G.blade.x = (pg.cx + u*pg.w/2 - A.x)/A.w;
      G.blade.y = (cutY - A.y)/A.h;
    }
    const hitX = pg.cx + u*pg.w*0.5;
    G.recoil = { t0:performance.now(), dur:560 };
    G.dmg = { type:fx, ny:(cutY-A.y)/A.h, dir, t0:performance.now(),
              dur: fxDur(fx),
              grade, u, center, side: u<0?-1:1 };
    burstFor(fx, hitX, cutY, dir, grade);
    G.flash = err<=20 ? .85 : .6;
    G.shake = { t0:performance.now(), dur: err<=20 ? 320 : 240, amp: (err<=20 ? 7.5 : 4.6)*clamp(pg.w/70,.75,1.25) };
    sHit(fx, S.skin, grade);
    buzz(err<=20 ? 18 : 12);
    popup(word+" "+fmt(err)+"초", hitX, Math.max(S.arena.y+26, cutY-78), err<=20 ? "#7FA611" : INK);
  }else{
    G.recoil = null;
    sWhoosh();
    buzz(8);
    popup("빗나감", bx, by-24, "#D6403F");
    G.flash = .15;
  }
  sJudge(err, contact);

  const c = S.challenge, cmp = $("rpCmp"), sub = $("rpSub");
  $("rpBig").textContent = fmt(err);
  $("rpBig").className = "big num" + (err<=20 ? "" : " bad");
  cmp.className = "cmp"; sub.textContent = "";

  if(c && c.ver>=2 && typeof c.rounds[S.round] === "number"){
    const theirs = Math.abs(c.rounds[S.round]);
    const diff = err - theirs;
    if(Math.abs(diff) <= 10){ cmp.className = "cmp tie"; cmp.textContent = "이번 라운드 무승부"; S.tally.t++; }
    else if(diff < 0){ cmp.textContent = "친구보다 "+fmt(Math.abs(diff))+"초 안쪽 · 이김"; S.tally.w++; }
    else { cmp.className = "cmp bad"; cmp.textContent = "친구보다 "+fmt(Math.abs(diff))+"초 바깥 · 짐"; S.tally.l++; }
    sub.textContent = "빨간 점선 = " + (c.name||"친구") + "가 멈춘 자리";
    setGhost(S.round);
  }else{
    cmp.textContent = word + " · " + (err<=20 ? "완벽에 가까움" : err<=50 ? "나쁘지 않음" : err<=100 ? "한 번 더" : (contact ? "조금만 더" : "기둥을 못 맞혔어요"));
  }

  const pad = $("hitpad");
  pad.className = "hitpad wait";
  $("hitMain").textContent = S.results.length>=S.rounds ? "결과 보기" : "다음 라운드";
  $("hitSub").textContent = "잠시 후 자동으로";
  setTimeout(()=>{
    if(S.scene==="play"){ $("roundPop").classList.add("on"); sRoundPop(grade); }
  }, 380);
  paintPlayHud();

  const wait = (c && c.ver>=2) ? 1250 : 1000;
  setTimeout(()=>{
    $("roundPop").classList.remove("on");
    if(S.results.length >= S.rounds){ finish(); }
    else{
      S.round = S.results.length;
      G.dmg = null; G.appearAt = performance.now();
      G.ghost = null;
      paintPlayHud();
      countdown(()=>startRound());
    }
  }, wait);
}

function finish(){
  const abs = absAll(S.results);
  S.finalMs = median(abs);
  S.perfect = abs.every(v=>v<=CFG.perfectMs);
  renderResult();
  show("result");
}

/* ---------- render ---------- */
function paintPlayHud(){
  $("rdNow").textContent = String(Math.min(S.round+1, S.rounds));
  paintDots();
  $("modeChip").textContent = MODES[S.mode].name;
  const spd = $("spdChip");
  const labels = SPD_LABELS[S.rounds] || SPD_LABELS[3];
  spd.textContent = labels[Math.min(S.round, labels.length-1)];
  spd.classList.toggle("hot", S.rounds>1 && S.round>=S.rounds-1);
}

function paintDots(){
  const box = $("dots");
  let h = "";
  for(let i=0;i<S.rounds;i++){
    h += '<i class="'+(i < S.results.length ? "done" : (i === S.round ? "now" : ""))+'"'+'></i>';
  }
  box.innerHTML = h;
}

function renderResult(){
  const me = S.finalMs, c = S.challenge, abs = absAll(S.results);
  $("resScore").textContent = fmt(me);
  $("titleChip").textContent = titleOf(me);
  $("comboLine").textContent = MODES[S.mode].name + " · " + SKINS[S.skin].name + " · " + SKINS[S.skin].fxName;

  const stamp = $("stamp"), sub = $("resSub"), vs = $("vsbox");
  let outcome = "solo";
  if(!c){
    stamp.className = "stamp solo"; stamp.textContent = "내 기록";
    sub.innerHTML = "친구한테 보내서 이길 수 있는지 보자.<br><b>지는 쪽 미션</b>도 걸 수 있어요.";
    vs.hidden = true;
  }else{
    const diff = me - c.score;
    $("vsThem").textContent = fmt(c.score);
    $("vsThemLb").textContent = c.name ? c.name : "친구";
    $("vsMe").textContent = fmt(me);
    vs.hidden = false;
    if(Math.abs(diff) <= CFG.tieMs){
      outcome = "tie"; stamp.className = "stamp tie"; stamp.textContent = "무승부";
      sub.innerHTML = "차이 <b>"+fmt(Math.abs(diff))+"초</b>. 이건 다시 붙어야죠.";
    }else if(diff < 0){
      outcome = "win"; stamp.className = "stamp"; stamp.textContent = "이김";
      sub.innerHTML = "<b>"+fmt(Math.abs(diff))+"초</b> 차이. 이 정도면 사과 받아도 됩니다.";
    }else{
      outcome = "lose"; stamp.className = "stamp lose"; stamp.textContent = "짐";
      sub.innerHTML = "<b>"+fmt(Math.abs(diff))+"초</b> 차이... 손가락에 문제 있음?";
    }
  }

  const card = $("card"), rows = $("rows"), tally = $("tally"), solo = $("soloRounds");
  if(c && c.ver>=2 && c.rounds.length===S.rounds){
    $("cardHd").textContent = "나 : " + (c.name || "친구");
    let html = "";
    const best = Math.min.apply(null, abs);
    for(let i=0;i<S.rounds;i++){
      const mine = abs[i], theirs = Math.abs(c.rounds[i]), d2 = mine-theirs;
      const st = Math.abs(d2)<=10 ? ["무",""] : (d2<0 ? ["승","w"] : ["패","l"]);
      html += '<div class="rrow"><span class="rn">'+(i+1)+'차</span>'
            + '<span class="v num'+(mine===best?" best":"")+'">'+fmt(mine)+'</span>'
            + '<span class="mid">:</span>'
            + '<span class="v them num">'+fmt(theirs)+'</span>'
            + '<span class="st '+st[1]+'">'+st[0]+'</span></div>';
    }
    rows.innerHTML = html;
    tally.innerHTML = "라운드 <b>"+S.tally.w+"승 "+S.tally.l+"패 "+S.tally.t+"무</b> · "+S.rounds+"라운드 중앙값 판정";
    card.hidden = false; solo.hidden = true;
  }else if(c){
    rows.innerHTML = "";
    tally.innerHTML = "예전 버전 도전장 · <b>같은 규칙(직선)</b>으로 겨룸";
    card.hidden = false; $("cardHd").textContent = "안내"; solo.hidden = true;
  }else{
    solo.hidden = true; card.hidden = false;
    const best = Math.min.apply(null, abs);
    $("cardHd").textContent = "최고 "+fmt(best)+"초";
    rows.innerHTML = abs.map((v,i)=>{
      const w = Math.max(5, Math.round((1-Math.min(1,v/120))*100));
      return '<div class="rrow solo"><span class="rn">'+(i+1)+'차</span>'
           + '<span class="v num'+(v===best?" best":"")+'">'+fmt(v)+'</span>'
           + '<span class="bar"><i class="'+(v<=30?"":"dim")+'" style="width:'+w+'%"></i></span></div>';
    }).join("");
    tally.innerHTML = (S.rounds===1 ? "단판 기록 <b>"+fmt(me)+"초</b>" : S.rounds+"라운드 중앙값 <b>"+fmt(me)+"초</b>") + " · 낮을수록 잘한 기록";
  }

  const st = loadStats();
  const prevBest = st.best[S.mode];
  const isRecord = !prevBest || me < prevBest;
  st.plays = (st.plays|0)+1;
  if(isRecord) st.best[S.mode] = me;
  if(c){
    if(outcome==="win"){ st.streak = (st.streak|0)+1; st.wins = (st.wins|0)+1; }
    else if(outcome==="lose"){ st.streak = 0; }
  }
  saveStats(st);
  try{ sessionStorage.setItem("ddal.lastComplete", String(Date.now())); }catch(e){}

  sFinale(S.perfect ? "perfect" : outcome, isRecord);

  track("game_complete", {
    score_ms: me, gap_ms: c ? (me-c.score) : undefined, outcome,
    duration_ms: Math.round(performance.now()-S.gameAt),
    r1_ms: abs[0], r2_ms: abs[1], r3_ms: abs[2],
    round_wins: S.tally.w, round_losses: S.tally.l,
    perfect: S.perfect, title: titleOf(me)
  });

  $("nameInput").value = "";
  S.mission = c ? c.mission : "none";
  paintChips(); updateShareLabel(outcome);
  setTimeout(()=>{ computeArena(true); }, 60);
}

/* ---------- ui ---------- */
function toast(msg){
  const el = $("toast");
  el.textContent = msg; el.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(()=>el.classList.remove("on"), 2300);
}

function show(which){
  S.scene = which;
  ["home","play","result"].forEach(k=>$("scr-"+k).classList.toggle("on", k===which));
  S.demo = which === "home";
  if(which === "home"){
    S.demoStart = performance.now(); S.demoFired = false;
    G.dmg = null; G.trail.length = 0; G.parts.length = 0;
    G.appearAt = performance.now();
    renderHome();
  }
  if(which === "play"){ $("roundPop").classList.remove("on"); }
  bgmScene(which === "result" ? "result" : which === "play" ? "play" : "home");
  requestAnimationFrame(()=>{ computeArena(true); });
}

function renderHome(){
  const c = S.challenge, banner = $("chalBanner");
  if(c){
    banner.classList.add("on");
    $("chalWho").textContent = (c.name ? c.name+"님의 도전장" : "친구 도전장") + (c.mission!=="none" ? " · "+MISSIONS[c.mission] : "");
    const csk = SKINS[c.skin] || SKINS.classic;
    $("chalSub").textContent = (MODES[c.mode]||MODES.straight).name + " 궤적 · " + csk.name + " " + csk.fxName + " · 이 기록보다 안쪽에서 멈추면 이김";
    $("chalScore").textContent = fmt(c.score)+"초";
    $("heroTitle").innerHTML = "이 기록<br><em>이길 수 있어?</em>";
    $("heroSub").innerHTML = "규칙은 똑같아요. 가운데서 멈추면 끝.<br><b>"+S.rounds+"라운드</b>로 겨뤄요.";
  }else{
    banner.classList.remove("on");
    $("heroTitle").innerHTML = "가운데서<br><em>딱 멈춰!</em>";
    $("heroSub").innerHTML = "날아오는 캐릭터를 기둥 한가운데서 멈추면 끝.<br><b>"+S.rounds+"판 중 제일 잘한 기록</b>으로 겨뤄요.";
  }
  paintSticker(c);
  paintModeUI(); paintStats(); paintSwatch(); paintRoundUI();
}

function paintSticker(c){
  const st = loadStats();
  const el = $("bestSticker");
  if(c){ el.style.display = "none"; return; }
  el.style.display = "";
  let best = 0;
  for(const k of ["straight","curve","zig"]) if(st.best[k] && (!best || st.best[k] < best)) best = st.best[k];
  if(best){
    $("stickLb").textContent = "오늘 최고";
    $("stickScore").textContent = fmt(best);
    $("stickTag").textContent = "BEST!";
  }else{
    $("stickLb").textContent = "내 기록";
    $("stickScore").textContent = "0.00";
    $("stickTag").textContent = "첫 판?";
  }
}

function paintModeUI(){
  document.querySelectorAll("#modeRow .mode").forEach(b=>{
    b.setAttribute("aria-pressed", b.getAttribute("data-m")===S.mode ? "true":"false");
  });
  document.querySelectorAll("#modeGrid .mcard").forEach(b=>{
    b.setAttribute("aria-pressed", b.getAttribute("data-m")===S.mode ? "true":"false");
  });
  document.querySelectorAll("#skinRow .skin").forEach(b=>{
    b.setAttribute("aria-pressed", b.getAttribute("data-sk")===S.skin ? "true":"false");
  });
  const sk = SKINS[S.skin];
  if(sk){
    $("skinBarName").textContent = sk.name;
    $("skinBarSub").textContent = sk.fxName + " · " + MODES[S.mode].desc;
  }
}

function paintSwatch(){
  const cvs = $("skinSwatch");
  const c = cvs.getContext("2d");
  c.clearRect(0,0,cvs.width,cvs.height);
  paintSkinIcon(c, S.skin, cvs.width, cvs.height, performance.now());
}

function paintStats(){
  const s = loadStats(), parts = [];
  for(const k of ["straight","curve","zig"]){
    if(s.best[k]) parts.push(MODES[k].name+" <b>"+fmt(s.best[k])+"</b>");
  }
  if(s.streak > 1) parts.push("<b>"+s.streak+"연승</b>");
  if(s.plays > 0) parts.push(s.plays+"판");
  $("stats").innerHTML = parts.length ? "최고 " + parts.join(" <i>·</i> ") : "아직 기록 없음 · 첫 판이 최고 기록";
}

function paintChips(){
  document.querySelectorAll("#chips .chip").forEach(b=>{
    b.setAttribute("aria-pressed", b.getAttribute("data-m")===S.mission ? "true":"false");
  });
  $("mNote").textContent = S.mission==="none"
    ? "친구끼리 즐기는 자율 장난입니다. 금전·상품은 걸지 않아요."
    : MISSION_SHARE[S.mission]+" · 금전·상품 없이 문구로만 전해져요.";
}
function updateShareLabel(outcome){
  let lbl = "도전장 보내기";
  if(S.mission !== "none") lbl = MISSIONS[S.mission]+" 걸고 보내기";
  if(S.challenge && outcome){
    lbl = "내 기록으로 역도전";
    if(S.mission !== "none") lbl = MISSIONS[S.mission]+" 걸고 역도전";
  }
  $("btnShare").textContent = lbl;
}

/* ---------- share ---------- */
function shareText(){
  const m = S.mission, base = (S.rounds===1?"단판 ":S.rounds+"판 중 ")+MODES[S.mode].name+" 모드 "+fmt(S.finalMs)+"초";
  if(m==="dish") return "지는 쪽 설거지. "+base+"인데 이길 수 있어?";
  if(m==="king") return "지는 쪽이 '형님' 인정하기. "+base+"인데 쫄리냐?";
  if(m==="proof") return "지는 쪽이 단톡방에 '제가 졌습니다' 올리기. "+base+"인데 해볼래?";
  return base+" 나왔는데, 이거 이길 수 있어?";
}
function doShare(){
  const url = buildUrl(), text = shareText();
  const ok = method => {
    track("challenge_share", {
      score_ms:S.finalMs, share_method:method, share_type: method==="native"?"web_share":"clipboard",
      mission:S.mission, score_r1:Math.abs(S.results[0]), score_r2:Math.abs(S.results[1]), score_r3:Math.abs(S.results[2])
    });
    toast(method==="native" ? "보냈어요. 답장 기다려보세요!" : "복사했어요. 카톡에 붙여넣으면 도전장!");
    sCopyDone();
  };
  if(navigator.share){
    navigator.share({ title:"딱멈춰", text, url }).then(()=>ok("native"))
      .catch(err=>{ if(!err || err.name!=="AbortError") copy(text+"\n"+url, ok); });
  }else{
    copy(text+"\n"+url, ok);
  }
}
function copy(str, ok){
  const done = ()=>ok("copy");
  const fail = ()=>{ window.prompt("이 문구를 복사해 카톡에 붙여넣으세요", str); };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(str).then(done).catch(fail);
  }else{
    try{
      const ta = document.createElement("textarea");
      ta.value = str; ta.style.position="fixed"; ta.style.opacity="0";
      document.body.appendChild(ta); ta.select();
      const r = document.execCommand("copy"); document.body.removeChild(ta);
      r ? done() : fail();
    }catch(e){ fail(); }
  }
}

/* ---------- drawer ---------- */
function buildSkinRow(){
  const row = $("skinRow");
  row.innerHTML = "";
  for(const id of SKIN_IDS){
    const sk = SKINS[id];
    const b = document.createElement("button");
    b.className = "skin"; b.setAttribute("data-sk", id);
    b.setAttribute("aria-pressed", id===S.skin ? "true":"false");
    b.setAttribute("aria-label", sk.full + " · " + sk.fxName + " (무료)");
    b.innerHTML = '<canvas width="152" height="76"></canvas><b>'+sk.name+'</b>'
      + '<span class="ft">'+sk.fxName+'</span>';
    row.appendChild(b);
  }
}
function openDrawer(){
  if(S.scene === "play"){ toast("플레이 중에는 바꿀 수 없어요"); return; }
  drawerOpen = true;
  $("scrim").hidden = false;
  requestAnimationFrame(()=>$("scrim").classList.add("on"));
  $("drawer").classList.add("on");
  $("drawer").setAttribute("aria-hidden","false");
  $("btnCustom").classList.add("hot");
  sPop();
  track("custom_open", { from:S.scene });
  restartDemo();
  computeArena(true);
  setTimeout(computeArena, 320);
}
function closeDrawer(){
  drawerOpen = false;
  $("scrim").classList.remove("on");
  $("drawer").classList.remove("on");
  $("drawer").setAttribute("aria-hidden","true");
  $("btnCustom").classList.remove("hot");
  sPop();
  setTimeout(()=>{ if(!drawerOpen) $("scrim").hidden = true; }, 260);
  computeArena(true);
}
/* QA 전용(?qa=1): 세트별 타격 연출을 결정적으로 재생 */
function qaImpact(sid, grade, u){
  if(SKINS[sid]) S.skin = sid;
  const pg = pillarGeom();
  const g = grade || "perfect", uu = (u==null?0:u);
  const cutY = pg.cy;
  G.dmg = { type: skinFx(), ny:(cutY-S.arena.y)/S.arena.h, dir:1,
            t0:performance.now(), dur: fxDur(skinFx()),
            grade:g, u:uu, center:Math.abs(uu)<=0.34, side: uu<0?-1:1 };
  burstFor(skinFx(), pg.cx+uu*pg.w*0.5, cutY, 1, g);
  G.flash = .8;
  paintSwatch(); paintModeUI();
  return { skin:S.skin, fx:skinFx(), name:SKINS[S.skin].fxName };
}
function restartDemo(){
  S.demoStart = performance.now(); S.demoFired = false;
  G.dmg = null; G.trail.length = 0; G.appearAt = performance.now();
}
function selectMode(m){
  if(S.challenge){
    if(m !== S.mode) toast("도전장은 같은 궤적으로 겨뤄요");
    return;
  }
  if(!MODES[m]) return;
  S.mode = m; savePrefs(); paintModeUI(); paintSwatch(); restartDemo();
  sPop("mode");
  track("trajectory_select", {});
}
function selectSkin(id){
  if(!SKINS[id]) return;
  S.skin = id; savePrefs(); paintModeUI(); paintSwatch(); restartDemo();
  sPop("skin");
  track("skin_select", { effect: skinFx() });
}


/* ---------- 판 수 ---------- */
function setRounds(n, silent){
  if(!ROUND_GAPS[n]) n = 3;
  S.rounds = n; S.gaps = ROUND_GAPS[n];
  paintRoundUI(); paintDots();
  if(!silent) savePrefs();
}
function paintRoundUI(){
  document.querySelectorAll("#roundRow .rbtn, #roundGrid .rbtn").forEach(b=>{
    b.setAttribute("aria-pressed", (+b.getAttribute("data-r")===S.rounds) ? "true":"false");
  });
}
function pickRounds(n){
  if(S.challenge){ toast("도전장은 같은 횟수로 겨뤄요"); return; }
  if(S.rounds === n) return;
  setRounds(n);
  sPop("rounds");
  if(S.scene === "home") renderHome();
  track("rounds_select", { rounds:n });
}

function paintDrawerMinis(now){
  document.querySelectorAll("#modeGrid .mcard").forEach(b=>{
    const m = b.getAttribute("data-m");
    const cvs = b.querySelector("canvas");
    if(!cvs) return;
    const c = cvs.getContext("2d");
    const w = cvs.width, h = cvs.height;
    c.clearRect(0,0,w,h);
    c.lineJoin = "round"; c.lineCap = "round";
    c.strokeStyle = m===S.mode ? INK : "rgba(20,20,15,.35)";
    c.lineWidth = 2.6;
    c.beginPath();
    for(let i=0;i<=56;i++){
      const p = pathAt(m, i/56);
      const x = 12 + p.x*(w-24), y = 9 + p.y*(h-18);
      if(i) c.lineTo(x,y); else c.moveTo(x,y);
    }
    c.stroke();
    c.fillStyle = "rgba(20,20,15,.18)";
    c.fillRect(w/2-1, 8, 2, h-16);
    const ph = ((now/2800)%1);
    const p = pathAt(m, ph);
    c.fillStyle = "#FF6B6B";
    c.beginPath(); c.arc(12+p.x*(w-24), 9+p.y*(h-18), 3.8, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  });
  document.querySelectorAll("#skinRow .skin").forEach(b=>{
    const id = b.getAttribute("data-sk");
    const cvs = b.querySelector("canvas");
    if(!cvs) return;
    const c = cvs.getContext("2d");
    c.clearRect(0,0,cvs.width,cvs.height);
    paintSkinIcon(c, id, cvs.width, cvs.height, now);
  });
}

/* ---------- input ---------- */
function evTime(e){
  let t = (e && e.timeStamp) ? e.timeStamp : performance.now();
  const now = performance.now();
  if(!isFinite(t) || Math.abs(now-t) > 1500 || t < 0) t = now;
  return t;
}
function grab(e){
  if(e && e.isTrusted === false) return;
  if(!S.running || !S.armed) return;
  if(e && e.preventDefault) e.preventDefault();
  stopRound(evTime(e));
}

/* ---------- boot ---------- */
function paintSoundBtn(){
  const b = $("btnSound");
  b.classList.toggle("hot", !S.muted);
  b.classList.toggle("muted", S.muted);
  b.setAttribute("aria-pressed", S.muted ? "false":"true");
  b.setAttribute("aria-label", S.muted ? "소리 꺼짐":"소리 켜짐");
}

function boot(){
  loadPrefs();
  try{ S.muted = localStorage.getItem(LS_MUTE) === "1"; }catch(e){}
  bindAudioUnlock();
  buildSkinRow();
  paintSoundBtn();
  resize();

  S.challenge = parseChallenge();
  if(location.hash && !S.challenge){
    try{ history.replaceState(null,"",location.pathname); }catch(e){}
    setTimeout(()=>toast("도전장이 손상돼 새로 시작해요"), 500);
  }
  if(S.challenge){
    S.mode = S.challenge.mode;
    S.skin = S.challenge.skin;
    setRounds(S.challenge.rounds.length, true);
  }
  paintRoundUI();
  renderHome();
  computeArena(true);
  requestAnimationFrame(frame);

  if(S.challenge){
    track("challenge_open", { opponent_score_ms:S.challenge.score, entry_source:"link", challenge_version:S.challenge.ver });
  }

  /* buttons */
  $("btnStart").addEventListener("click", startGame);
  $("skinBar").addEventListener("click", openDrawer);
  $("btnCustom").addEventListener("click", ()=>drawerOpen ? closeDrawer() : openDrawer());
  $("scrim").addEventListener("click", closeDrawer);
  $("dwClose").addEventListener("click", closeDrawer);
  $("dwDone").addEventListener("click", ()=>{ closeDrawer(); startGame(); });
  $("btnSound").addEventListener("click", ()=>{
    S.muted = !S.muted;
    try{ localStorage.setItem(LS_MUTE, S.muted?"1":"0"); }catch(e){}
    paintSoundBtn();
    track("sound_toggle", { muted:S.muted });
    if(!S.muted){ unlockAudio(); sGo(); bgmWake(); }
    else { bgmStop(); }
  });
  $("modeRow").addEventListener("click", e=>{
    const b = e.target.closest(".mode"); if(!b) return;
    selectMode(b.getAttribute("data-m"));
  });
  ["roundRow","roundGrid"].forEach(id=>{
    $(id).addEventListener("click", e=>{
      const b = e.target.closest(".rbtn"); if(!b) return;
      pickRounds(+b.getAttribute("data-r"));
    });
  });
  $("modeGrid").addEventListener("click", e=>{
    const b = e.target.closest(".mcard"); if(!b) return;
    selectMode(b.getAttribute("data-m"));
  });
  $("skinRow").addEventListener("click", e=>{
    const b = e.target.closest(".skin"); if(!b) return;
    selectSkin(b.getAttribute("data-sk"));
  });
  $("chips").addEventListener("click", e=>{
    const b = e.target.closest(".chip"); if(!b) return;
    S.mission = b.getAttribute("data-m");
    paintChips();
    sPop();
    const st = $("stamp").textContent;
    updateShareLabel(st==="이김" ? "win" : st==="짐" ? "lose" : st==="무승부" ? "tie" : "");
  });
  $("btnShare").addEventListener("click", doShare);
  $("btnAgain").addEventListener("click", ()=>{
    track("rematch_click", { previous_score_ms: S.finalMs, previous_outcome: $("stamp").textContent });
    startGame();
  });

  $("scr-play").addEventListener("pointerdown", grab, { passive:false });
  $("hitpad").addEventListener("pointerdown", grab, { passive:false });

  document.addEventListener("keydown", e=>{
    if(e.code==="Space" || e.code==="Enter"){
      if(S.running && S.armed){ e.preventDefault(); grab({isTrusted:true, timeStamp:performance.now(), preventDefault(){}}); }
      else if(S.scene==="home" && document.activeElement===document.body){ e.preventDefault(); startGame(); }
    }
  });

  document.addEventListener("visibilitychange", ()=>{
    if(document.hidden && S.running){
      S.running = false; S.armed = false;
      const pad = $("hitpad");
      pad.className = "hitpad wait";
      $("hitMain").textContent = "무효";
      $("hitSub").textContent = "화면을 벗어나 다시";
      setTimeout(()=>{ if(S.scene==="play") startRound(); }, 700);
    }
  });

  window.addEventListener("resize", ()=>resize());
  window.addEventListener("orientationchange", ()=>setTimeout(resize, 260));
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>resize()).catch(()=>{});
  setTimeout(resize, 300);
  setTimeout(resize, 1000);
  if(window.__nxQA){ window.__ddal = { S, G, pathAt, crossError, MODES, SKINS, FXS, ROUND_GAPS, setRounds, buildUrl, parseChallenge, skinFx, qaImpact, _dbg:{ drawSlice, drawBurst, drawMelt, drawChip, drawGlam, drawPillar, drawBody, drawCharacter, drawHumanFace, pillarGeom, drawBG, paintKnife, paintSkinIcon, charSize, burstFor, jagHole, drawCrackFan, drawImpactFlash, charVis:()=>CHAR_VIS, sHit, unlockAudio, sJudge, sFinale, sSnap, sPop, sRoundPop, sCopyDone, sLaunch, sTurnTick, sWhoosh, audioProbe, bgmTick,
    getAudio:()=>actx?{state:actx.state, sr:actx.sampleRate}:null,
    nodes:()=>({actx, master:AMAST, bgm:ABGM, sfx:ASFX, comp:ACOMP}),
    bgm:()=>({on:BGM.on, scene:BGM.scene, step:BGM.step, level:BGM.level, bus:ABGM?+ABGM.gain.value.toFixed(3):0, timer:!!BGM.timer}) } }; }
}

if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

})();
