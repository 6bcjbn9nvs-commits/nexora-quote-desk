/* ============================================================
   딱멈춰 v3 — Canvas 캐주얼 게임 UI
   단일 스크립트 · 외부 라이브러리 0 · 서버 0 · 지출 0원
   ============================================================ */
(function(){
"use strict";

/* ---------- config ---------- */
const CFG = {
  version: 3, rounds: 3,
  gaps: [1200, 1000, 780],     // 중앙 통과 간격(ms) — 회차별
  tieMs: 20, minValid: 15, maxRound: 6000, countStep: 480, perfectMs: 30
};
const SALT = "nx-vs-2026";

const MODES = {
  straight: { id:"straight", name:"직선", phi:[0.25,0.75], per:g=>2*g, start:0,   desc:"일자로 왔다 갔다" },
  curve:    { id:"curve",    name:"곡선", phi:[0.25,0.75], per:g=>2*g, start:0,   desc:"물결처럼 흔들리며" },
  zig:      { id:"zig",      name:"직각", phi:[1/6],       per:g=>g,   start:0.5, desc:"직각으로 꺾어서" }
};

const SKINS = {
  classic:{ id:"classic", name:"클래식", tier:"free",    c1:"#F7F3E9", c2:"#D7FF3F", glow:"rgba(215,255,63,.55)",  finish:"slice" },
  neon:   { id:"neon",    name:"네온 블레이드", tier:"free", c1:"#8CF7FF", c2:"#FF5AC8", glow:"rgba(92,231,255,.6)", finish:"slice" },
  jelly:  { id:"jelly",   name:"말랑 젤리", tier:"free",  c1:"#FFC2DF", c2:"#FF7A9C", glow:"rgba(255,138,178,.6)", finish:"melt" },
  holo:   { id:"holo",    name:"홀로그램", tier:"premium", c1:"#C9B4FF", c2:"#5BE1FF", glow:"rgba(183,156,255,.62)", finish:"burst" },
  cat:    { id:"cat",     name:"고양이 발바닥", tier:"premium", c1:"#FFD1E4", c2:"#FF8FB8", glow:"rgba(255,143,184,.6)", finish:"burst" },
  bolt:   { id:"bolt",    name:"번개", tier:"premium", c1:"#FFE37A", c2:"#FFB020", glow:"rgba(255,201,74,.65)", finish:"burst" }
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

/* ---------- state ---------- */
const S = {
  scene:"home", mode:"straight", skin:"classic", fx:"auto",
  challenge:null, results:[], round:0, P:2400, gap:1200, startPhase:0,
  running:false, armed:false, started:0, finalMs:null, tally:{w:0,l:0,t:0}, perfect:false,
  mission:"none", gameAt:0, muted:false, demo:true, demoStart:0, demoFired:false,
  arena:{x:0,y:0,w:1,h:1}, arenaT:{x:0,y:0,w:1,h:1}
};
const G = {
  blade:{x:.5,y:.5,a:0}, trail:[], parts:[], dmg:null, ghost:null, pops:[],
  flash:0, appearAt:0, last:0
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
      game_version: CFG.version, game_id:"ddalmeomchwo", rule_version: CFG.version,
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
  const w = clamp(A.w*0.155, 40, 64);
  return { cx:A.x+A.w/2, cy:A.y+A.h*0.5, w, top:A.y+10, bottom:A.y+A.h-10 };
}
function bladeSpec(){
  const A = S.arena;
  return { L: clamp(A.w*0.30, 66, 104), T: clamp(A.w*0.052, 12, 18) };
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
  return ($("nameInput").value||"").trim().replace(/[<>&#"']/g,"").slice(0,10);
}

/* ---------- canvas helpers ---------- */
function rr(x,y,w,h,r){
  r = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

/* ---------- background ---------- */
const dust = [];
for(let i=0;i<26;i++) dust.push({ x:Math.random(), y:Math.random(), r:0.6+Math.random()*1.6, s:0.06+Math.random()*0.18, o:0.15+Math.random()*0.4 });

function drawBG(now){
  if(!bgGrad){
    bgGrad = ctx.createLinearGradient(0,0,0,H);
    bgGrad.addColorStop(0,"#0B0B13");
    bgGrad.addColorStop(.55,"#08080E");
    bgGrad.addColorStop(1,"#05050A");
  }
  ctx.fillStyle = bgGrad; ctx.fillRect(0,0,W,H);

  const A = S.arena;
  let g = ctx.createRadialGradient(A.x+A.w/2, A.y+A.h*0.42, 10, A.x+A.w/2, A.y+A.h*0.42, Math.max(120,A.w*0.95));
  g.addColorStop(0,"rgba(215,255,63,.085)");
  g.addColorStop(.45,"rgba(120,180,90,.022)");
  g.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);

  g = ctx.createRadialGradient(A.x+A.w*0.85, H*1.02, 10, A.x+A.w*0.85, H*1.02, Math.max(120,A.w*0.8));
  g.addColorStop(0,"rgba(255,107,90,.07)");
  g.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.05)";
  const step = 26, ox = (W%step)/2, oy = (H%step)/2;
  for(let x=ox; x<W; x+=step){
    for(let y=oy; y<H; y+=step){ ctx.fillRect(x,y,1.2,1.2); }
  }
  ctx.restore();

  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for(const d of dust){
    const y = ((d.y - (now/1000)*d.s*0.05) % 1 + 1) % 1;
    ctx.globalAlpha = d.o*0.5;
    ctx.fillStyle = "#CFF58A";
    ctx.beginPath(); ctx.arc(A.x+d.x*A.w, A.y+y*A.h, d.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawArenaFrame(){
  const A = S.arena, m = 2, len = 16;
  ctx.save();
  ctx.strokeStyle = "rgba(215,255,63,.22)"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
  const corners = [[A.x+m,A.y+m,1,1],[A.x+A.w-m,A.y+m,-1,1],[A.x+m,A.y+A.h-m,1,-1],[A.x+A.w-m,A.y+A.h-m,-1,-1]];
  for(const c of corners){
    const x=c[0], y=c[1], sx=c[2], sy=c[3];
    ctx.beginPath(); ctx.moveTo(x,y+sy*len); ctx.lineTo(x,y); ctx.lineTo(x+sx*len,y); ctx.stroke();
  }
  const g = ctx.createLinearGradient(0,A.y+A.h-26,0,A.y+A.h+6);
  g.addColorStop(0,"rgba(215,255,63,0)");
  g.addColorStop(.7,"rgba(215,255,63,.10)");
  g.addColorStop(1,"rgba(215,255,63,0)");
  ctx.fillStyle = g; ctx.fillRect(A.x+10, A.y+A.h-26, A.w-20, 32);
  ctx.restore();
}

/* ---------- pillar ---------- */
function paintColumn(y0,y1,alpha){
  const pg = pillarGeom();
  if(y1-y0 < 3) return;
  const x = pg.cx-pg.w/2, w = pg.w;
  ctx.save();
  if(alpha!==undefined) ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(x,0,x+w,0);
  g.addColorStop(0,"#11121A"); g.addColorStop(.16,"#252836"); g.addColorStop(.48,"#3C4054");
  g.addColorStop(.74,"#262936"); g.addColorStop(1,"#0E0F16");
  ctx.fillStyle = g; rr(x,y0,w,y1-y0,9); ctx.fill();

  ctx.save(); ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,.055)"; ctx.lineWidth = 1;
  for(let y=y0+24; y<y1-8; y+=24){ ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+w,y); ctx.stroke(); }
  ctx.fillStyle = "rgba(255,255,255,.03)";
  for(let y=y0+6; y<y1-6; y+=48){ ctx.fillRect(x+4,y,w-8,14); }
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x+1,y0+10); ctx.lineTo(x+1,y1-10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x+w-1,y0+10); ctx.lineTo(x+w-1,y1-10); ctx.stroke();
  ctx.restore();
}
function coreProx(){
  try{
    if(!G.blade) return 0;
    return clamp(1 - Math.abs(G.blade.x-0.5)/0.30, 0, 1);
  }catch(e){ return 0; }
}
function paintCore(now, alpha){
  const pg = pillarGeom(), cx = pg.cx, cy = pg.cy, w = pg.w;
  const pulse = 0.5+0.5*Math.sin(now/340);
  const px = coreProx();
  ctx.save();
  if(alpha!==undefined) ctx.globalAlpha = alpha;

  // 바깥 글로우 (막대가 가까울수록 밝아진다)
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const g = ctx.createRadialGradient(cx,cy,2,cx,cy,w*(1.9+0.5*px));
  g.addColorStop(0,"rgba(215,255,63,"+(0.30+0.14*pulse+0.30*px).toFixed(3)+")");
  g.addColorStop(.45,"rgba(215,255,63,"+(0.10+0.10*px).toFixed(3)+")");
  g.addColorStop(1,"rgba(215,255,63,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx,cy,w*(1.9+0.5*px),0,TAU); ctx.fill();
  ctx.restore();

  // 도는 링
  ctx.save();
  ctx.globalAlpha = (0.18+0.45*px)*(alpha===undefined?1:alpha);
  ctx.strokeStyle = "rgba(215,255,63,.9)";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6,9]);
  ctx.lineDashOffset = -now/34;
  ctx.beginPath(); ctx.arc(cx, cy, w*(0.95+0.25*px), 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 코어 슬롯
  const h = Math.min(34, w*0.62) * (1+0.12*px);
  const gg = ctx.createLinearGradient(0,cy-h/2,0,cy+h/2);
  gg.addColorStop(0,"rgba(215,255,63,0)");
  gg.addColorStop(.32,"rgba(215,255,63,.85)");
  gg.addColorStop(.5,"#F4FFC9");
  gg.addColorStop(.68,"rgba(215,255,63,.85)");
  gg.addColorStop(1,"rgba(215,255,63,0)");
  ctx.fillStyle = gg;
  rr(cx-w/2, cy-h/2, w, h, 5); ctx.fill();

  // 브래킷
  ctx.strokeStyle = "rgba(245,255,200,.9)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  for(const sy of [-1,1]){
    const yy = cy + sy*(h/2+11+pulse*3+px*5);
    ctx.beginPath();
    ctx.moveTo(cx-w/2+3, yy); ctx.lineTo(cx-w/2+3, yy-sy*7); ctx.lineTo(cx-w/2+15, yy-sy*7);
    ctx.moveTo(cx+w/2-3, yy); ctx.lineTo(cx+w/2-3, yy-sy*7); ctx.lineTo(cx+w/2-15, yy-sy*7);
    ctx.stroke();
  }

  // 중앙 티
  ctx.strokeStyle = "rgba(215,255,63,.35)"; ctx.lineWidth = 1;
  ctx.setLineDash([3,5]);
  ctx.beginPath(); ctx.moveTo(cx, pg.top+6); ctx.lineTo(cx, cy-h/2-16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy+h/2+16); ctx.lineTo(cx, pg.bottom-6); ctx.stroke();
  ctx.setLineDash([]);

  // 기둥 주위 에너지 입자
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for(let i=0;i<9;i++){
    const a = now/1900 + i*0.7;
    const ry = cy + Math.sin(a*0.9+i)*pg.w*2.2;
    const rx = cx + Math.cos(a*1.3+i*2.1)*pg.w*(0.95+0.25*Math.sin(a+i));
    const o = 0.10+0.22*(0.5+0.5*Math.sin(a*2+i));
    ctx.globalAlpha = o*(alpha===undefined?1:alpha);
    ctx.fillStyle = i%3===0 ? "#F4FFC9" : "#D7FF3F";
    ctx.beginPath(); ctx.arc(rx, ry, 1.4+0.8*Math.abs(Math.sin(a+i)), 0, TAU); ctx.fill();
  }
  ctx.restore();

  // 접근할 때 살짝 이어지는 빔
  if(px > 0.35){
    const A = S.arena, bx = A.x + G.blade.x*A.w;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = (px-0.35)*0.5;
    const bg = ctx.createLinearGradient(bx, cy, cx, cy);
    bg.addColorStop(0,"rgba(215,255,63,0)");
    bg.addColorStop(1,"rgba(215,255,63,.55)");
    ctx.strokeStyle = bg; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, cy); ctx.lineTo(cx, cy); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawPillar(now){
  const pg = pillarGeom();
  let ap = 1;
  if(G.appearAt){
    const k = (now-G.appearAt)/340;
    if(k < 1) ap = easeOut(clamp(k,0,1));
  }
  ctx.save();
  if(ap < 1){
    const sy = 0.82 + 0.18*ap;
    ctx.translate(pg.cx, pg.cy); ctx.scale(1, sy); ctx.translate(-pg.cx, -pg.cy);
    ctx.globalAlpha = ap;
  }
  if(!G.dmg){
    paintColumn(pg.top, pg.bottom);
    paintCore(now, ap);
  }else{
    const d = G.dmg, t = clamp((now-d.t0)/d.dur, 0, 1);
    if(d.type==="slice") drawSlice(pg,d,t);
    else if(d.type==="burst") drawBurst(pg,d,t);
    else drawMelt(pg,d,t);
  }
  ctx.restore();
}

function drawSlice(pg,d,t){
  const cut = S.arena.y + d.ny*S.arena.h;
  const e = easeOut(clamp(t*1.2,0,1));
  paintColumn(cut, pg.bottom);

  ctx.save();
  const Ah = S.arena.h;
  ctx.globalAlpha = 1 - Math.max(0,(t-0.66)/0.34)*0.9;
  ctx.translate(d.dir*58*e, Ah*0.52*e*e);
  ctx.translate(pg.cx, cut); ctx.rotate(d.dir*0.5*e); ctx.translate(-pg.cx, -cut);
  paintColumn(pg.top, cut);
  ctx.restore();

  // 절단면
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const flash = Math.max(0, 1-t*4.2);
  const glowA = Math.max(0, 0.9-t*1.1);
  if(flash > 0){
    const g = ctx.createLinearGradient(pg.cx-pg.w*1.6, cut, pg.cx+pg.w*1.6, cut);
    g.addColorStop(0,"rgba(215,255,63,0)"); g.addColorStop(.5,"rgba(255,255,235,"+flash.toFixed(3)+")"); g.addColorStop(1,"rgba(215,255,63,0)");
    ctx.fillStyle = g; ctx.fillRect(pg.cx-pg.w*1.6, cut-2.4, pg.w*3.2, 4.8);
  }
  if(glowA > 0){
    ctx.globalAlpha = glowA;
    ctx.fillStyle = "rgba(215,255,63,.75)";
    ctx.fillRect(pg.cx-pg.w/2, cut-1, pg.w, 2.2);
    for(let i=0;i<4;i++){
      const off = (i-1.5)*pg.w*0.42;
      ctx.globalAlpha = glowA*(0.5+0.5*Math.random());
      ctx.fillRect(pg.cx+off-1.5, cut+Math.sin(t*14+i)*5, 3, 8+t*18);
    }
  }
  ctx.restore();
}

function drawBurst(pg,d,t){
  const cut = S.arena.y + d.ny*S.arena.h;
  const e = easeOut(t), gap = 6+30*e;
  ctx.save();
  ctx.translate(0, 3*(1-Math.cos(t*7))*Math.max(0,1-t*3));
  ctx.translate(pg.cx, cut); ctx.rotate(0.012*t); ctx.translate(-pg.cx, -cut);
  paintColumn(pg.top, cut-gap);
  ctx.restore();
  paintColumn(cut+gap, pg.bottom);

  // 파손면 톱니
  ctx.save();
  ctx.fillStyle = "#1B1C26";
  for(let i=0;i<4;i++){
    const x = pg.cx-pg.w/2 + i*pg.w/4;
    const hh = 6+10*Math.sin(i*2.3+t*3);
    ctx.beginPath();
    ctx.moveTo(x, cut+gap);
    ctx.lineTo(x+pg.w/4, cut+gap);
    ctx.lineTo(x+pg.w/8, cut+gap-hh);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = Math.max(0, 1-t*1.4);
  const gg = ctx.createRadialGradient(pg.cx, cut, 4, pg.cx, cut, pg.w*1.9);
  gg.addColorStop(0,"rgba(255,255,240,.95)");
  gg.addColorStop(.32,"rgba(255,201,74,.55)");
  gg.addColorStop(1,"rgba(255,107,90,0)");
  ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(pg.cx, cut, pg.w*1.9, 0, TAU); ctx.fill();

  const r = 10 + 96*e;
  ctx.globalAlpha = Math.max(0, 0.9-t*1.5);
  ctx.strokeStyle = SKINS[S.skin].c1;
  ctx.lineWidth = Math.max(1, 3.4*(1-t));
  ctx.beginPath(); ctx.arc(pg.cx, cut, r, 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawMelt(pg,d,t){
  const cut = S.arena.y + d.ny*S.arena.h;
  paintColumn(cut+7, pg.bottom);

  const fall = easeOut(clamp(t*2.0,0,1));
  const ty = (pg.bottom - cut - 7) * fall;
  const squash = clamp((t-0.42)/0.45, 0, 1);
  ctx.save();
  ctx.globalAlpha = 1 - Math.max(0,(t-0.78)/0.22)*0.7;
  ctx.translate(0, cut+ty);
  ctx.scale(1+0.85*squash, Math.max(0.09, 1-0.91*squash));
  ctx.translate(0, -cut);
  paintColumn(pg.top, cut-7);
  ctx.restore();

  // 절단면
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const a = Math.max(0, 0.8-t*1.2);
  ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(255,255,220,.9)";
  ctx.fillRect(pg.cx-pg.w/2, cut-1.4, pg.w, 2.8);
  ctx.restore();

  if(t > 0.3){
    const k = clamp((t-0.30)/0.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.6*(1-Math.max(0,(t-0.85)/0.15));
    const rx = pg.w*(0.5+1.25*k), ry = pg.w*(0.08+0.15*k);
    const g = ctx.createRadialGradient(pg.cx, pg.bottom-2, 2, pg.cx, pg.bottom-2, rx);
    g.addColorStop(0,"rgba(255,255,220,.9)");
    g.addColorStop(.5, "rgba(215,255,63,.35)");
    g.addColorStop(1,"rgba(215,255,63,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(pg.cx, pg.bottom-2, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for(let i=0;i<4;i++){
    const px = pg.cx + (i-1.5)*pg.w*0.30;
    const py = cut + (pg.bottom-cut)*clamp(t*2.2 - i*0.10, 0, 1);
    ctx.globalAlpha = 0.45*(1-t);
    ctx.fillStyle = "#EAFFA0";
    ctx.beginPath(); ctx.arc(px, py, 2+1.6*Math.abs(Math.sin(i+t*9)), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ---------- blade ---------- */
function paintBlade(c, skinId, x, y, ang, sc, now){
  const sk = SKINS[skinId] || SKINS.classic;
  const spec = bladeSpec();
  const L2 = spec.L*sc, T2 = spec.T*sc;
  const t = now/1000;
  c.save();
  c.translate(x,y); c.rotate(ang||0);

  c.save(); c.globalCompositeOperation = "lighter";
  const gg = c.createRadialGradient(0,0,2,0,0,L2*0.72);
  gg.addColorStop(0, sk.glow);
  gg.addColorStop(.55, "rgba(0,0,0,0)");
  c.fillStyle = gg; c.beginPath(); c.arc(0,0,L2*0.72,0,TAU); c.fill();
  c.restore();

  if(skinId==="classic"){
    const g = c.createLinearGradient(0,-T2/2,0,T2/2);
    g.addColorStop(0,"#FFFFFF"); g.addColorStop(.42,"#F7F3E9"); g.addColorStop(1,"#C9C4B5");
    c.fillStyle = g;
    c.beginPath(); c.rect(-L2/2,-T2/2,L2,T2); c.fill();
    c.strokeStyle = "rgba(215,255,63,.95)"; c.lineWidth = Math.max(1,1.6*sc);
    c.strokeRect(-L2/2+1,-T2/2+1,L2-2,T2-2);
    c.fillStyle = "rgba(215,255,63,.95)";
    for(let i=-1;i<=1;i++){ c.beginPath(); c.arc(i*T2*0.62,0,Math.max(1.1,1.6*sc),0,TAU); c.fill(); }
  }
  else if(skinId==="neon"){
    const g = c.createLinearGradient(-L2/2,0,L2/2,0);
    g.addColorStop(0,"rgba(255,90,200,.15)"); g.addColorStop(.35,"#FF5AC8"); g.addColorStop(.62,"#8CF7FF"); g.addColorStop(1,"rgba(140,247,255,.2)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(L2/2, 0);
    c.lineTo(L2*0.12, -T2*0.72); c.lineTo(-L2/2, -T2*0.30);
    c.lineTo(-L2/2, T2*0.30); c.lineTo(L2*0.12, T2*0.72);
    c.closePath(); c.fill();
    c.save(); c.globalCompositeOperation = "lighter";
    c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = Math.max(1,1.6*sc);
    c.beginPath(); c.moveTo(-L2*0.42,0); c.lineTo(L2*0.44,0); c.stroke();
    c.restore();
  }
  else if(skinId==="jelly"){
    const wob = Math.sin(t*7)*T2*0.16;
    const g = c.createLinearGradient(0,-T2,0,T2);
    g.addColorStop(0,"#FFF2F8"); g.addColorStop(.42,"#FFC2DF"); g.addColorStop(1,"#FF6E96");
    c.fillStyle = g;
    const w = L2*0.94, h = T2*1.35 + wob;
    const r = h/2;
    c.beginPath();
    c.moveTo(-w/2+r, -h/2);
    c.lineTo(w/2-r, -h/2);
    c.quadraticCurveTo(w/2+wob*0.5, -h/2, w/2+wob*0.5, 0);
    c.quadraticCurveTo(w/2+wob*0.5, h/2, w/2-r, h/2);
    c.lineTo(-w/2+r, h/2);
    c.quadraticCurveTo(-w/2-wob*0.5, h/2, -w/2-wob*0.5, 0);
    c.quadraticCurveTo(-w/2-wob*0.5, -h/2, -w/2+r, -h/2);
    c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,.75)";
    c.beginPath(); c.ellipse(-L2*0.14,-T2*0.30, L2*0.20, T2*0.16, -0.12, 0, TAU); c.fill();
    c.fillStyle = "rgba(255,255,255,.35)";
    c.beginPath(); c.arc(L2*0.22,-T2*0.05, T2*0.12, 0, TAU); c.fill();
  }
  else if(skinId==="holo"){
    const hue = (t*40)%360;
    const g = c.createLinearGradient(-L2/2,-T2/2,L2/2,T2/2);
    g.addColorStop(0,"hsla("+hue+",100%,82%,.95)");
    g.addColorStop(.35,"hsla("+((hue+70)%360)+",100%,72%,.95)");
    g.addColorStop(.7,"hsla("+((hue+150)%360)+",100%,74%,.95)");
    g.addColorStop(1,"hsla("+((hue+220)%360)+",100%,80%,.95)");
    c.fillStyle = g;
    c.beginPath(); c.rect(-L2/2,-T2/2,L2,T2); c.fill();
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = Math.max(.8,1.2*sc);
    c.strokeRect(-L2/2,-T2/2,L2,T2);
    c.save(); c.globalAlpha = .55; c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1;
    for(let i=-1;i<=1;i++){ c.beginPath(); c.moveTo(i*L2*0.2,-T2/2); c.lineTo(i*L2*0.2+L2*0.12,T2/2); c.stroke(); }
    c.restore();
  }
  else if(skinId==="cat"){
    const g = c.createLinearGradient(0,-T2,0,T2);
    g.addColorStop(0,"#FFE3EE"); g.addColorStop(1,"#FF8FB8");
    c.fillStyle = g;
    c.beginPath(); c.ellipse(0, T2*0.16, T2*0.86, T2*0.66, 0, 0, TAU); c.fill();
    for(let i=0;i<4;i++){
      const px = (-1.5+i)*T2*0.50;
      const py = -T2*0.56 - Math.abs(i-1.5)*T2*0.10;
      c.beginPath(); c.ellipse(px, py, T2*0.24, T2*0.30, 0, 0, TAU); c.fill();
    }
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = Math.max(.8,1.1*sc);
    c.beginPath(); c.ellipse(0, T2*0.16, T2*0.86, T2*0.66, 0, 0, TAU); c.stroke();
  }
  else if(skinId==="bolt"){
    const g = c.createLinearGradient(-L2/2,0,L2/2,0);
    g.addColorStop(0,"#FFF6C2"); g.addColorStop(.5,"#FFD43B"); g.addColorStop(1,"#FF9E00");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-L2*0.46, -T2*0.55);
    c.lineTo(L2*0.10, -T2*0.55);
    c.lineTo(-L2*0.04, -T2*0.06);
    c.lineTo(L2*0.46, -T2*0.06);
    c.lineTo(-L2*0.10, T2*0.72);
    c.lineTo(L2*0.02, T2*0.16);
    c.lineTo(-L2*0.40, T2*0.16);
    c.closePath(); c.fill();
    c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = .8;
    c.strokeStyle = "#FFFDE8"; c.lineWidth = 1;
    for(let i=0;i<2;i++){
      c.beginPath();
      c.moveTo(-L2*0.5+ i*L2*0.5, T2*(0.5-i*0.9));
      c.lineTo(-L2*0.2+ i*L2*0.6, T2*(0.2-i*0.4));
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

function drawBlade(now){
  const A = S.arena;
  const p = arenaPx(G.blade);
  const tl = G.trail;
  if(tl.length > 2){
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const sk = SKINS[S.skin];
    for(let i=1;i<tl.length;i++){
      const a = tl[i-1], b = tl[i];
      const age = (now - b.t)/240;
      if(age > 1 || age < 0) continue;
      ctx.globalAlpha = 0.40*(1-age);
      ctx.strokeStyle = sk.c2;
      ctx.lineWidth = clamp((1-age)*8, 1, 10);
      ctx.beginPath();
      ctx.moveTo(A.x+a.x*A.w, A.y+a.y*A.h);
      ctx.lineTo(A.x+b.x*A.w, A.y+b.y*A.h);
      ctx.stroke();
    }
    ctx.restore();
  }
  paintBlade(ctx, S.skin, p.x, p.y, G.blade.a, 1, now);
}

/* ---------- particles ---------- */
function addParts(n, x, y, o){
  const max = LOW ? 20 : 60;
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
      ctx.fillRect(-p.size*1.5, -p.size*0.5, p.size*3, p.size);
      ctx.restore();
    }else if(p.shape==="spark"){
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1,p.size*0.5);
      ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x-p.vx*3, p.y-p.vy*3); ctx.stroke();
      ctx.restore();
    }else if(p.shape==="paw"){
      ctx.beginPath(); ctx.ellipse(p.x,p.y,p.size*1.5,p.size*1.2,p.rot,0,TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x-p.size*1.5,p.y-p.size*1.4,p.size*0.6,0,TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x+p.size*1.5,p.y-p.size*1.4,p.size*0.6,0,TAU); ctx.fill();
    }else{
      ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,TAU); ctx.fill();
    }
  }
  ctx.restore();
}
function burstFor(type, x, y, dir){
  const sk = SKINS[S.skin];
  if(type==="slice"){
    addParts(16, x, y+6, { skin:S.skin, spread:3.6, vx:2.2, vy:.5, size:2.6, life:520, shape:"shard", colors:["#FBFFE0", sk.c2, sk.c1], grav:1.1 });
    addParts(6, x, y, { skin:S.skin, spread:1.2, dx:dir*4, dy:-1.6, size:2, life:420, shape:"spark", colors:[sk.c1,"#FFFFFF"] });
  }else if(type==="burst"){
    addParts(LOW?14:30, x, y, { skin:S.skin, spread:5.4, size:3.2, life:620, shape:"shard", colors:[sk.c1, sk.c2, "#FFC94A","#FFFFFF"], grav:.85 });
    addParts(LOW?6:14, x, y, { skin:S.skin, spread:2.4, size:2.2, life:520, shape:"spark", colors:[sk.c1, sk.c2], grav:.2 });
    if(S.skin==="cat") addParts(8, x, y, { skin:S.skin, spread:2.6, size:2.4, life:700, shape:"paw", colors:["#FFD1E4","#FF8FB8"], grav:.35 });
  }else{
    addParts(12, x, y, { skin:S.skin, spread:1.4, vy:1.6, size:3, life:760, shape:"dot", colors:[sk.c2, sk.c1,"#EAFFA0"], grav:1.6 });
    addParts(5, x, y, { skin:S.skin, spread:2.2, size:2, life:640, shape:"dot", colors:[sk.c2], grav:1.2 });
  }
}

/* ---------- popups ---------- */
function popup(text, x, y, color){
  G.pops.push({ text, x, y, t0:performance.now(), color:color||"#F7F3E9" });
}
function drawPops(now){
  if(!G.pops.length) return;
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for(let i=G.pops.length-1;i>=0;i--){
    const p = G.pops[i], k = (now-p.t0)/900;
    if(k>=1){ G.pops.splice(i,1); continue; }
    const e = easeOut(k);
    ctx.globalAlpha = 1-k;
    ctx.font = "900 "+Math.round(20+8*e)+"px "+FONT;
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y - 30*e);
  }
  ctx.restore();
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
  ctx.globalAlpha = .9;
  ctx.strokeStyle = "#FF6B5A"; ctx.lineWidth = 1.5;
  ctx.setLineDash([4,4]);
  ctx.beginPath(); ctx.arc(a.x, a.y, 13, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,107,90,.85)";
  ctx.beginPath(); ctx.arc(a.x, a.y, 3.4, 0, TAU); ctx.fill();
  ctx.font = "800 10px "+FONT;
  const txt = G.ghost.label, w = ctx.measureText(txt).width + 14;
  const lx = clamp(a.x - w/2, A.x+2, A.x+A.w-w-2), ly = a.y + 20;
  ctx.fillStyle = "rgba(20,20,28,.92)";
  rr(lx, ly, w, 18, 9); ctx.fill();
  ctx.strokeStyle = "rgba(255,107,90,.5)"; ctx.lineWidth = 1; rr(lx,ly,w,18,9); ctx.stroke();
  ctx.fillStyle = "#FF8E80"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(txt, lx+w/2, ly+9.5);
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
  G.dmg = { type:t, ny:0.5, dir:1, t0:now, dur:t==="melt"?1150:950 };
  burstFor(t, pg.cx, pg.cy, 1);
  G.flash = 0.75;
  if(actx) sHit(t, S.skin);
}
function updateDemo(now){
  const mode = S.mode, phi = MODES[mode].phi[0];
  const CYC = 2700, AP = 780, HOLD = 900;
  if(!S.demoStart) S.demoStart = now;
  const t = (now - S.demoStart) % CYC;

  if(t < AP){
    const e = easeInOut(t/AP);
    const s = phi - 0.30 + 0.30*e;
    const p = pathAt(mode, s);
    const tg = tangent(mode, s);
    G.blade = { x:p.x, y:p.y, a:Math.atan2(tg.dy*S.arena.h, tg.dx*S.arena.w) };
    pushTrail(now);
  }else if(t < AP+HOLD){
    if(!S.demoFired){ S.demoFired = true; fireDemo(now); }
    const p = pathAt(mode, phi);
    G.blade = { x:p.x, y:p.y, a:G.blade.a };
  }else if(t < AP+HOLD+420){
    if(G.dmg && now-G.dmg.t0 > G.dmg.dur){ G.dmg = null; G.appearAt = now; }
  }else{
    if(G.dmg){ G.dmg = null; G.appearAt = now; }
    S.demoFired = false;
    G.trail.length = 0;
  }
}

function drawFlash(){
  if(G.flash <= 0) return;
  const A = S.arena, p = arenaPx(G.blade);
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = G.flash*0.55;
  const g = ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,Math.max(60,A.w*0.55));
  g.addColorStop(0,"rgba(255,255,240,.9)");
  g.addColorStop(.4,"rgba(215,255,63,.25)");
  g.addColorStop(1,"rgba(215,255,63,0)");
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
  drawArenaFrame();
  ctx.save();
  ctx.beginPath(); ctx.rect(A.x-1, A.y-1, A.w+2, A.h+2); ctx.clip();
  drawPillar(now);
  drawGhost();
  drawBlade(now);
  drawParts();
  drawPops(now);
  drawFlash();
  ctx.restore();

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
    G.dmg = { type:fx, ny:(cutY-A.y)/A.h, dir, t0:performance.now(), dur:fx==="melt"?1150:950 };
    burstFor(fx, pg.cx, cutY, dir);
    G.flash = err<=20 ? 1 : .7;
    sHit(fx, S.skin);
    buzz(err<=20 ? 18 : 12);
    popup("+"+fmt(err)+"초", pg.cx, cutY-26, err<=20 ? "#D7FF3F" : "#F7F3E9");
  }else{
    sWhoosh();
    buzz(8);
    popup("빗나감", bx, by-24, "#FF6B5A");
    G.flash = .18;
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
  $("hitMain").textContent = "";
  $("hitSub").textContent = S.results.length>=CFG.rounds ? "결과 보기" : "다음 라운드";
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
    $("heroTitle").innerHTML = "가운데서<br><em>딱 멈춰</em>";
    $("heroSub").innerHTML = "움직이는 막대를 기둥 한가운데서 멈추면 끝.<br><b>3번 중 제일 잘한 기록</b>으로 겨뤄요.";
  }
  paintModeUI(); paintStats(); paintSwatch();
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
  const c = $("skinSwatch").getContext("2d");
  c.clearRect(0,0,64,64);
  paintBlade(c, S.skin, 32, 32, 0, 0.62, performance.now());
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
    b.setAttribute("aria-label", sk.name + (sk.tier==="premium" ? " (프리미엄 체험)" : ""));
    b.innerHTML = '<canvas width="128" height="80"></canvas><b>'+sk.name+'</b>'
      + '<span class="bg '+(sk.tier==="premium"?"prem":"free")+'">'+(sk.tier==="premium"?"프리미엄":"FREE")+'</span>'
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
    c.strokeStyle = m===S.mode ? "rgba(215,255,63,.85)" : "rgba(255,255,255,.28)";
    c.lineWidth = 2.4; c.lineJoin = "round";
    c.beginPath();
    for(let i=0;i<=48;i++){
      const p = pathAt(m, i/48);
      const x = 10 + p.x*(w-20), y = 8 + p.y*(h-16);
      if(i) c.lineTo(x,y); else c.moveTo(x,y);
    }
    c.stroke();
    c.fillStyle = "rgba(215,255,63,.55)";
    c.fillRect(w/2-1.2, 6, 2.4, h-12);
    const ph = ((now/2600)%1);
    const p = pathAt(m, ph);
    c.fillStyle = "#F7F3E9";
    c.beginPath(); c.arc(10+p.x*(w-20), 8+p.y*(h-16), 3.4, 0, TAU); c.fill();
  });
  document.querySelectorAll("#skinRow .skin").forEach(b=>{
    const id = b.getAttribute("data-sk");
    const cvs = b.querySelector("canvas");
    if(!cvs) return;
    const c = cvs.getContext("2d");
    c.clearRect(0,0,cvs.width,cvs.height);
    paintBlade(c, id, cvs.width/2, cvs.height/2, -0.12, 0.62, now);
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
  if(window.__nxQA){ window.__ddal = { S, G, pathAt, crossError, MODES, SKINS, _dbg:{ drawSlice, drawBurst, drawMelt, drawPillar, paintColumn, pillarGeom, drawBG } }; }
}

if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

})();
