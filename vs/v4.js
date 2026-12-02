/* ============================================================
   딱멈춰 v4 — 화이트 스트릿 2.5D
   단일 스크립트 · 외부 라이브러리 0 · 서버 0 · 지출 0원
   v3의 게임 규칙/링크/GA4/사운드는 그대로, 비주얼만 전면 교체
   ============================================================ */
(function(){
"use strict";

/* ---------- config ---------- */
const CFG = {
  version: 4, linkVersion: 3, rounds: 3,
  gaps: [1200, 1000, 780],     // 중앙 통과 간격(ms) — 회차별
  tieMs: 20, minValid: 15, maxRound: 6000, countStep: 480, perfectMs: 30
};
const SALT = "nx-vs-2026";

const MODES = {
  straight: { id:"straight", name:"직선", phi:[0.25,0.75], per:g=>2*g, start:0,   desc:"일자로 왔다 갔다" },
  curve:    { id:"curve",    name:"곡선", phi:[0.25,0.75], per:g=>2*g, start:0,   desc:"물결처럼 흔들리며" },
  zig:      { id:"zig",      name:"직각", phi:[1/6],       per:g=>g,   start:0.5, desc:"직각으로 꺾어서" }
};

/* 스킨 = 칼 + 기둥 컬러 세트 (화이트 배경에서 2.5D 광택·그림자) */
const SKINS = {
  classic:{ id:"classic", name:"클래식", full:"실버 블레이드", tier:"free",
    base:"#C8F63B", light:"#EBFFA4", deep:"#A6D321", shade:"#7FA611", rim:"#EFFFBE",
    flesh:"#FF6B6B", fleshDeep:"#D6403F", seed:"#4A1414",
    c1:"#FBFCFD", c2:"#C8F63B", handle:"#1B1B16", grip:"#C8F63B", finish:"slice" },
  neon:   { id:"neon", name:"라임네온", full:"라임 네온", tier:"free",
    base:"#A6FF5E", light:"#D8FFAE", deep:"#63C42B", shade:"#3E8F17", rim:"#F2FFD6",
    flesh:"#FF5CC8", fleshDeep:"#D22E9B", seed:"#4A0E36",
    c1:"#C8F63B", c2:"#7BF7C4", handle:"#14140F", grip:"#7BF7C4", finish:"slice" },
  jelly:  { id:"jelly", name:"말랑젤리", full:"말랑 젤리", tier:"free",
    base:"#FFA6C1", light:"#FFD8E4", deep:"#F1709A", shade:"#CE4E78", rim:"#FFF1F5",
    flesh:"#FF7BA6", fleshDeep:"#DE4477", seed:"#5E1030",
    c1:"#FFD3E0", c2:"#FF7BA6", handle:"#FFE3EC", grip:"#FF7BA6", finish:"melt" },
  holo:   { id:"holo", name:"홀로그램", full:"홀로그램", tier:"premium",
    base:"#D8C7FF", light:"#F3EAFF", deep:"#A98CFF", shade:"#8163D6", rim:"#FFE9FF", holo:1,
    flesh:"#9BE9FF", fleshDeep:"#58C4E6", seed:"#0E3A4A",
    c1:"#D8C7FF", c2:"#8FE9FF", handle:"#1B1B16", grip:"#D8C7FF", finish:"burst" },
  cat:    { id:"cat", name:"고양이발바닥", full:"고양이 발바닥", tier:"premium",
    base:"#FFD0E0", light:"#FFEDF4", deep:"#F5A0BF", shade:"#DE84A6", rim:"#FFF6FA",
    flesh:"#FF8FB8", fleshDeep:"#E2608D", seed:"#5E1030",
    c1:"#FFD0E0", c2:"#FF8FB8", handle:"#1B1B16", grip:"#FF8FB8", finish:"burst" },
  bolt:   { id:"bolt", name:"번개", full:"번개", tier:"premium",
    base:"#FFD84D", light:"#FFF3B0", deep:"#EFAF00", shade:"#C08A00", rim:"#FFFCE0",
    flesh:"#FF9E00", fleshDeep:"#DE7B00", seed:"#4A2400",
    c1:"#FFF1A8", c2:"#FFB020", handle:"#1B1B16", grip:"#FFD84D", finish:"burst" }
};
const SKIN_IDS = Object.keys(SKINS);
const FXS = { auto:{name:"자동"}, slice:{name:"싹둑"}, burst:{name:"쾅"}, melt:{name:"스르르"} };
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
  scene:"home", mode:"straight", skin:"classic", fx:"auto",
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

/* ---------- sound ---------- */
let actx = null;
function ac(){
  if(S.muted) return null;
  try{
    if(!actx){ const A = window.AudioContext || window.webkitAudioContext; if(!A) return null; actx = new A(); }
    if(actx.state === "suspended") actx.resume();
    return actx;
  }catch(e){ return null; }
}
function tone(f0,f1,dur,type,gain,delay){
  const c = ac(); if(!c) return;
  try{
    const t0 = c.currentTime + (delay||0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type||"square";
    o.frequency.setValueAtTime(Math.max(30,f0), t0);
    if(f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30,f1), t0+dur);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.exponentialRampToValueAtTime(gain||.07, t0+.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0+dur+.03);
  }catch(e){}
}
function noiseBurst(dur,f0,f1,gain,delay,q){
  const c = ac(); if(!c) return;
  try{
    const t0 = c.currentTime + (delay||0);
    const len = Math.max(1, Math.floor(c.sampleRate*dur));
    const buf = c.createBuffer(1,len,c.sampleRate), d = buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/len,1.6);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type="bandpass"; bp.Q = q||1.2;
    bp.frequency.setValueAtTime(Math.max(60,f0),t0);
    if(f1) bp.frequency.exponentialRampToValueAtTime(Math.max(60,f1), t0+dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain||.1,t0);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t0);
  }catch(e){}
}
function sTick(){ tone(560,560,.07,"square",.045); }
function sGo(){ tone(1040,1040,.12,"triangle",.08); }
function sStop(err){
  const good = err<=20;
  tone(good?1180:err<=50?880:err<=100?620:420, good?1500:360, .1, "triangle", .085);
  if(good) tone(1760,1760,.12,"sine",.04,.06);
}
function sHit(type, skin){
  if(type==="slice"){ noiseBurst(.16,4200,900,.13,0,2.2); tone(900,240,.1,"triangle",.055); }
  else if(type==="burst"){ noiseBurst(.34,1500,90,.19,0,.9); tone(180,46,.42,"sine",.13); }
  else { tone(560,70,.55,"sawtooth",.055); noiseBurst(.5,900,150,.06,0,1.4); }
  if(skin==="neon") tone(2600,900,.09,"square",.028,.02);
  if(skin==="bolt") noiseBurst(.5,6000,2600,.05,.02,2.6);
  if(skin==="cat"){ tone(1046,1046,.09,"sine",.045,.12); tone(1318,1318,.12,"sine",.045,.2); }
  if(skin==="jelly") tone(240,540,.2,"sine",.05,.04);
  if(skin==="holo") [1200,1600,2000].forEach((f,i)=>tone(f,f*1.02,.08,"sine",.035,.03+i*.05));
}
function sWin(){ tone(660,660,.1,"square",.065,0); tone(880,880,.1,"square",.065,.1); tone(1320,1320,.16,"triangle",.075,.2); }
function sLose(){ tone(300,220,.14,"sawtooth",.045); tone(210,160,.2,"sine",.055,.12); }
function sPerfect(){ [784,988,1175,1568].forEach((f,i)=>tone(f,f,.14,"triangle",.07,i*.09)); }
function sWhoosh(){ noiseBurst(.22,700,2200,.08,0,1.1); }
function buzz(ms){ try{ if(navigator.vibrate) navigator.vibrate(ms); }catch(e){} }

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
    if(SKINS[p.skin]) S.skin = p.skin;
    if(FXS[p.fx]) S.fx = p.fx;
  }catch(e){}
}
function savePrefs(){ try{ localStorage.setItem(LS_PREF, JSON.stringify({mode:S.mode, skin:S.skin, fx:S.fx})); }catch(e){} }

/* ---------- analytics ---------- */
function fxType(){ return S.fx==="auto" ? SKINS[S.skin].finish : S.fx; }
function track(name, params){
  try{
    if(window.__nxQA) return;
    if(typeof window.gtag !== "function") return;
    const p = {
      game_version: CFG.version, game_id:"ddalmeomchwo", rule_version: CFG.linkVersion,
      mode: S.challenge ? "challenge" : "solo",
      trajectory: S.mode, skin: S.skin, skin_tier: SKINS[S.skin].tier, effect: fxType()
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
  const w = clamp(A.w*0.19, 46, 82);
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
    if(!o.s1 || !o.s2 || !o.s3) return null;
    const t = String(o.t||""), sk = String(o.sk||""), fx = String(o.fx||"auto");
    if(!MODES[t] || !SKINS[sk] || !FXS[fx]) return null;
    const d = [parseInt(o.s1,10), parseInt(o.s2,10), parseInt(o.s3,10)];
    for(let i=0;i<3;i++){ if(!isFinite(d[i]) || Math.abs(d[i])>600) return null; }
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
  const k = sign3(S.mode, S.skin, S.fx, d, cid, depth, m, name);
  let q = "v=3&r=3&t="+S.mode+"&sk="+S.skin+"&fx="+S.fx
        + "&s1="+d[0]+"&s2="+d[1]+"&s3="+d[2]
        + "&c="+cid+"&h="+depth+"&k="+k;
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
function inkLine(w, alpha){
  ctx.strokeStyle = alpha===undefined ? INK : "rgba(20,20,15,"+alpha+")";
  ctx.lineWidth = w;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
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

  // 검은 아웃라인
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.8, w*0.042); ctx.lineJoin = "round";
  bodyPath(x, y0, y1, w); ctx.stroke();

  // 얼굴
  if(o.face){
    drawFace(x+w/2, o.faceY==null?faceY(w):o.faceY, w, o.face, o.t||0);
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

/* ---------- 얼굴 ---------- */
function drawFace(cx, cy, w, mood, t){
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

/* ---------- 단면 ---------- */
function drawCutFace(cx, y, w, alpha){
  const sk = SKINS[S.skin];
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
  const seeds = (S.skin==="cat") ? 3 : 5;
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
    if(d.type==="slice") drawSlice(pg,d,t,now);
    else if(d.type==="burst") drawBurst(pg,d,t,now);
    else drawMelt(pg,d,t,now);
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
  drawBody(x, pg.top, pg.bottom, w, { face:"idle", now });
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
  drawBody(x, pg.top, pg.bottom, w, { face:"idle", now });
  ctx.restore();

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

  // 서 있는 아래쪽: 땀 흘리며 늘어지는 표정
  ctx.save();
  ctx.beginPath(); ctx.rect(x-w*2, cut, w*5, pg.bottom-cut+60); ctx.clip();
  drawBody(x, pg.top, pg.bottom, w, { face:"melt", now, t });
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
  if(tl.length > 2){
    const sk = SKINS[S.skin];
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
  ctx.save();
  ctx.translate(p.x, p.y);
  if(Math.cos(ang) < 0){
    ctx.scale(-1,1);
    ctx.rotate(Math.atan2(Math.sin(ang), -Math.cos(ang)));
  }else{
    ctx.rotate(ang);
  }
  ctx.translate(-spec.L*0.18, 0);   // 칼날 가운데가 기준점에 오도록
  paintKnife(ctx, S.skin, spec.L, spec.T, now);
  ctx.restore();
}

/* ---------- particles ---------- */
function addParts(n, x, y, o){
  const max = LOW ? 26 : 70;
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
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
      const s2 = p.size;
      rrLocal(ctx, -s2*0.9, -s2*0.9, s2*1.8, s2*1.8, s2*0.55);
      ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.42)";
      rrLocal(ctx, -s2*0.66, -s2*0.70, s2*0.72, s2*0.42, s2*0.22); ctx.fill();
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
function burstFor(type, x, y, dir){
  const sk = SKINS[S.skin];
  if(type==="slice"){
    addParts(16, x, y+6, { skin:S.skin, spread:4.0, vx:2.4, vy:.5, size:3.0, life:560, shape:"shard", colors:["#FFFFFF", sk.flesh, sk.base], grav:1.1 });
    addParts(7, x, y, { skin:S.skin, spread:1.4, dx:dir*5, dy:-1.6, size:2.2, life:430, shape:"spark", colors:[sk.c1,"#FFFFFF"], grav:.2 });
    addParts(5, x, y, { skin:S.skin, spread:2.0, size:2.4, life:620, shape:"drop", colors:[sk.flesh,sk.fleshDeep], grav:1.6 });
  }else if(type==="burst"){
    addParts(LOW?7:12, x, y, { skin:S.skin, spread:2.5, size:Math.max(7, pillarGeom().w*0.30), life:950, shape:"chunk", colors:[sk.base, sk.flesh, sk.deep, sk.base], grav:1.1 });
    addParts(LOW?8:18, x, y, { skin:S.skin, spread:4.6, size:3.4, life:700, shape:"shard", colors:[sk.light, sk.flesh, "#FFC94A","#FFFFFF"], grav:1.0 });
    addParts(LOW?6:14, x, y, { skin:S.skin, spread:2.4, size:2.2, life:560, shape:"spark", colors:[sk.c1, "#FFFFFF", "#FFC94A"], grav:.15 });
    if(S.skin==="cat") addParts(8, x, y, { skin:S.skin, spread:2.8, size:2.4, life:740, shape:"paw", colors:["#FFD1E4","#FF8FB8"], grav:.35 });
  }else{
    addParts(12, x, y, { skin:S.skin, spread:1.5, vy:1.8, size:3.2, life:800, shape:"drop", colors:[sk.flesh, sk.fleshDeep, sk.base], grav:1.7 });
    addParts(6, x, y, { skin:S.skin, spread:2.4, size:2.2, life:660, shape:"dot", colors:[sk.flesh], grav:1.3 });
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
  const P = mode.per(CFG.gaps[Math.min(idx,2)]);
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
  G.dmg = { type:t, ny:0.5, dir: tg.dx >= 0 ? 1 : -1, t0:now, dur:t==="melt"?1150:1000 };
  burstFor(t, pg.cx, pg.cy, G.dmg.dir);
  G.flash = 0.6;
  if(actx) sHit(t, S.skin);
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
    drawArenaFrame(now);
    ctx.save();
    ctx.beginPath(); ctx.rect(A.x-1, A.y-1, A.w+2, A.h+2); ctx.clip();
    drawPillar(now);
    drawGhost();
    drawBlade(now);
    drawParts();
    drawPops(now);
    drawFlash();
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
    S.fx = S.challenge.fx || "auto";
    S.mission = S.challenge.mission;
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
  const gap = CFG.gaps[Math.min(S.round,2)];
  const m = MODES[S.mode];
  S.gap = gap; S.P = m.per(gap); S.startPhase = m.start;
  S.running = true; S.armed = true; S.started = performance.now();
  G.dmg = null; G.trail.length = 0; G.ghost = null;
  G.appearAt = performance.now();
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

  const fx = fxType();
  if(contact){
    const cutY = clamp(by, pg.top+22, pg.bottom-22);
    G.dmg = { type:fx, ny:(cutY-A.y)/A.h, dir, t0:performance.now(), dur:fx==="melt"?1150:1000 };
    burstFor(fx, pg.cx, cutY, dir);
    G.flash = err<=20 ? .85 : .6;
    sHit(fx, S.skin);
    buzz(err<=20 ? 18 : 12);
    popup("+"+fmt(err)+"초", pg.cx, cutY-26, err<=20 ? "#7FA611" : INK);
  }else{
    sWhoosh();
    buzz(8);
    popup("빗나감", bx, by-24, "#D6403F");
    G.flash = .15;
  }
  sStop(err);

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
    cmp.textContent = err<=20 ? "완벽에 가까움" : err<=50 ? "나쁘지 않음" : err<=100 ? "한 번 더" : (contact ? "조금만 더" : "기둥을 못 맞혔어요");
  }

  const pad = $("hitpad");
  pad.className = "hitpad wait";
  $("hitMain").textContent = S.results.length>=CFG.rounds ? "결과 보기" : "다음 라운드";
  $("hitSub").textContent = "잠시 후 자동으로";
  setTimeout(()=>{ if(S.scene==="play") $("roundPop").classList.add("on"); }, 380);
  paintPlayHud();

  const wait = (c && c.ver>=2) ? 1250 : 1000;
  setTimeout(()=>{
    $("roundPop").classList.remove("on");
    if(S.results.length >= CFG.rounds){ finish(); }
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
  $("rdNow").textContent = String(Math.min(S.round+1,3));
  const dots = $("dots").children;
  for(let i=0;i<dots.length;i++){
    dots[i].className = i < S.results.length ? "done" : (i === S.round ? "now" : "");
  }
  $("modeChip").textContent = MODES[S.mode].name;
  const spd = $("spdChip");
  spd.textContent = ["보통","빠름","초스피드"][Math.min(S.round,2)];
  spd.classList.toggle("hot", S.round>=2);
}

function renderResult(){
  const me = S.finalMs, c = S.challenge, abs = absAll(S.results);
  $("resScore").textContent = fmt(me);
  $("titleChip").textContent = titleOf(me);
  const fxn = fxType()==="slice" ? "싹둑" : fxType()==="burst" ? "쾅" : "스르르";
  $("comboLine").textContent = MODES[S.mode].name + " · " + SKINS[S.skin].name + " · " + fxn;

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
  if(c && c.ver>=2 && c.rounds.length===3){
    $("cardHd").textContent = "나 : " + (c.name || "친구");
    let html = "";
    const best = Math.min.apply(null, abs);
    for(let i=0;i<3;i++){
      const mine = abs[i], theirs = Math.abs(c.rounds[i]), d2 = mine-theirs;
      const st = Math.abs(d2)<=10 ? ["무",""] : (d2<0 ? ["승","w"] : ["패","l"]);
      html += '<div class="rrow"><span class="rn">'+(i+1)+'차</span>'
            + '<span class="v num'+(mine===best?" best":"")+'">'+fmt(mine)+'</span>'
            + '<span class="mid">:</span>'
            + '<span class="v them num">'+fmt(theirs)+'</span>'
            + '<span class="st '+st[1]+'">'+st[0]+'</span></div>';
    }
    rows.innerHTML = html;
    tally.innerHTML = "라운드 <b>"+S.tally.w+"승 "+S.tally.l+"패 "+S.tally.t+"무</b> · 3라운드 중앙값 판정";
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
    tally.innerHTML = "3라운드 중앙값 <b>"+fmt(me)+"초</b> · 낮을수록 잘한 기록";
  }

  const st = loadStats();
  st.plays = (st.plays|0)+1;
  if(!st.best[S.mode] || me < st.best[S.mode]) st.best[S.mode] = me;
  if(c){
    if(outcome==="win"){ st.streak = (st.streak|0)+1; st.wins = (st.wins|0)+1; }
    else if(outcome==="lose"){ st.streak = 0; }
  }
  saveStats(st);
  try{ sessionStorage.setItem("ddal.lastComplete", String(Date.now())); }catch(e){}

  if(S.perfect) sPerfect(); else if(outcome==="win") sWin(); else if(outcome==="lose") sLose();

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
  requestAnimationFrame(()=>{ computeArena(true); });
}

function renderHome(){
  const c = S.challenge, banner = $("chalBanner");
  if(c){
    banner.classList.add("on");
    $("chalWho").textContent = (c.name ? c.name+"님의 도전장" : "친구 도전장") + (c.mission!=="none" ? " · "+MISSIONS[c.mission] : "");
    $("chalSub").textContent = (MODES[c.mode]||MODES.straight).name + " 궤적 · " + (SKINS[c.skin]||SKINS.classic).name + " · 이 기록보다 안쪽에서 멈추면 이김";
    $("chalScore").textContent = fmt(c.score)+"초";
    $("heroTitle").innerHTML = "이 기록<br><em>이길 수 있어?</em>";
    $("heroSub").innerHTML = "규칙은 똑같아요. 가운데서 멈추면 끝.<br><b>3라운드</b>로 겨뤄요.";
  }else{
    banner.classList.remove("on");
    $("heroTitle").innerHTML = "가운데서<br><em>딱 멈춰!</em>";
    $("heroSub").innerHTML = "움직이는 칼을 기둥 한가운데서 멈추면 끝.<br><b>3번 중 제일 잘한 기록</b>으로 겨뤄요.";
  }
  paintSticker(c);
  paintModeUI(); paintStats(); paintSwatch();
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
  document.querySelectorAll("#fxRow .fx").forEach(b=>{
    b.setAttribute("aria-pressed", b.getAttribute("data-fx")===S.fx ? "true":"false");
  });
  document.querySelectorAll("#skinRow .skin").forEach(b=>{
    b.setAttribute("aria-pressed", b.getAttribute("data-sk")===S.skin ? "true":"false");
  });
  const sk = SKINS[S.skin];
  if(sk){
    $("skinBarName").textContent = sk.name;
    $("skinBarSub").textContent = sk.tier==="premium" ? "프리미엄 · 체험 중" : "무료 스킨 · "+MODES[S.mode].desc;
  }
}

function paintSwatch(){
  const cvs = $("skinSwatch");
  const c = cvs.getContext("2d");
  c.clearRect(0,0,cvs.width,cvs.height);
  c.save();
  c.translate(cvs.width*0.52, cvs.height*0.5);
  c.rotate(-0.10);
  paintKnife(c, S.skin, cvs.width*0.92, cvs.height*0.16, performance.now());
  c.restore();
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
  const m = S.mission, base = MODES[S.mode].name+" 모드 "+fmt(S.finalMs)+"초";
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
    b.setAttribute("aria-label", sk.full + (sk.tier==="premium" ? " (프리미엄 체험)" : ""));
    b.innerHTML = '<canvas width="152" height="76"></canvas><b>'+sk.name+'</b>'
      + '<span class="bg '+(sk.tier==="premium"?"prem":"free")+'">'+(sk.tier==="premium"?"PRO":"FREE")+'</span>'
      + (sk.tier==="premium" ? '<span class="lock"><svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 00-5 5v3H6a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2v-8a2 2 0 00-2-2h-1V7a5 5 0 00-5-5zm3 8H9V7a3 3 0 016 0z"/></svg></span>' : "");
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
  setTimeout(()=>{ if(!drawerOpen) $("scrim").hidden = true; }, 260);
  computeArena(true);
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
  track("trajectory_select", {});
}
function selectSkin(id){
  if(!SKINS[id]) return;
  S.skin = id; savePrefs(); paintModeUI(); paintSwatch(); restartDemo();
  track("skin_select", {});
  if(SKINS[id].tier==="premium") toast("프리미엄 스킨 체험 중 · 정식 출시 때 열려요");
}
function selectFx(f){
  if(!FXS[f]) return;
  S.fx = f; savePrefs(); paintModeUI(); restartDemo();
  track("effect_select", {});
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
    c.save();
    c.translate(cvs.width*0.52, cvs.height*0.52);
    c.rotate(-0.12);
    paintKnife(c, id, cvs.width*0.86, cvs.height*0.17, now);
    c.restore();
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
    S.fx = S.challenge.fx;
  }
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
    if(!S.muted) sGo();
  });
  $("modeRow").addEventListener("click", e=>{
    const b = e.target.closest(".mode"); if(!b) return;
    selectMode(b.getAttribute("data-m"));
  });
  $("modeGrid").addEventListener("click", e=>{
    const b = e.target.closest(".mcard"); if(!b) return;
    selectMode(b.getAttribute("data-m"));
  });
  $("skinRow").addEventListener("click", e=>{
    const b = e.target.closest(".skin"); if(!b) return;
    selectSkin(b.getAttribute("data-sk"));
  });
  $("fxRow").addEventListener("click", e=>{
    const b = e.target.closest(".fx"); if(!b) return;
    selectFx(b.getAttribute("data-fx"));
  });
  $("chips").addEventListener("click", e=>{
    const b = e.target.closest(".chip"); if(!b) return;
    S.mission = b.getAttribute("data-m");
    paintChips();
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
  if(window.__nxQA){ window.__ddal = { S, G, pathAt, crossError, MODES, SKINS, _dbg:{ drawSlice, drawBurst, drawMelt, drawPillar, drawBody, pillarGeom, drawBG, paintKnife } }; }
}

if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

})();
