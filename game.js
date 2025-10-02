const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
function resize(){ canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
resize(); window.addEventListener('resize', resize);

// Fancy background stars
(function spawnStars(){
  for(let i=0;i<60;i++){
    const s=document.createElement('div'); s.className='star';
    s.style.left = Math.random()*100+'vw';
    s.style.top = Math.random()*100+'vh';
    s.style.opacity = (0.3+Math.random()*0.7).toFixed(2);
    document.body.appendChild(s);
  }
})();

// Audio
let audioCtx=null, soundOn=true;
function initAudio(){ if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)(); }
function beep(freq=440, dur=0.08, type='sine', gain=0.06){
  if(!soundOn) return;
  initAudio();
  const t=audioCtx.currentTime;
  const o=audioCtx.createOscillator(); const g=audioCtx.createGain();
  o.type=type; o.frequency.setValueAtTime(freq,t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t+0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t+dur);
}

// Game state
let player = { x: 120, y: canvas.height/2, r: 22, hp: 100, maxHp: 100, iFrames:0 };
let enemies=[], coinsArr=[], particles=[];
let level=1, weaponLevel=1, coinCount=0;
let canAttack=true, paused=true, gameOver=false;
let shake=0;

// Attack animation
let attackT = 0;
const ATTACK_DUR = 0.18;

// Thumbstick
const stick = {
  active:false, id:null, startX:0, startY:0, x:0, y:0, dx:0, dy:0, radius:70, dead:0.12
};
const MOVE_SPEED = 420;

// HUD & overlay
const hud = {
  hp: document.getElementById('hp'),
  coins: document.getElementById('coins'),
  level: document.getElementById('level'),
  weapon: document.getElementById('weapon'),
  upgradeBtn: document.getElementById('upgradeBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  soundBtn: document.getElementById('soundBtn'),
  overlay: document.getElementById('overlay'),
  startBtn: document.getElementById('startBtn'),
  title: document.getElementById('title'),
  subtitle: document.getElementById('subtitle')
};
function updateHUD(){
  hud.hp.textContent = `HP: ${player.hp}/${player.maxHp}`;
  hud.coins.textContent = `Coins: ${coinCount}`;
  hud.level.textContent = `Level: ${level}`;
  hud.weapon.textContent = `Weapon L${weaponLevel}`;
}
updateHUD();

// Particles
function sparkle(x,y,color='#ffd54a'){ for(let i=0;i<18;i++) particles.push({x,y,vx:(Math.random()-0.5)*200,vy:(Math.random()-0.5)*200,life:0.4+Math.random()*0.4,r:2+Math.random()*2,c:color}); }
function puff(x,y,color='rgba(255,255,255,0.8)'){ for(let i=0;i<22;i++){ const a=Math.random()*Math.PI*2, sp=60+Math.random()*120; particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:0.6,r:3+Math.random()*3,c:color}); } }
function drawParticles(dt){ particles = particles.filter(p=> (p.life-=dt) > 0 ); for(const p of particles){ p.x += p.vx*dt; p.y += p.vy*dt; p.vx *= 0.98; p.vy *= 0.98; ctx.globalAlpha = Math.max(0, p.life*1.3); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha=1; } }

// Utilities
function clamp(v,a,b){ return Math.max(a, Math.min(b,v)); }
function dist(a,b){ return Math.hypot(a.x-b.x, a.y-b.y); }
function screenShake(intensity=8){ shake = Math.max(shake, intensity); }
function pulse(el){ el.animate([{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:200}); }
function shakeUI(el){ el.animate([{transform:'translateX(0)'},{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'translateX(0)'}],{duration:180}); }

// Enemies
function spawnEnemy(){
  const y = Math.random()*(canvas.height-160)+80;
  const hp = 28 + level*12;
  const speed = 1.2 + level*0.35;
  enemies.push({ x: canvas.width + 50, y, w: 46, h: 34, hp, speed, hitFlash:0 });
}
function startWave(){ const count = Math.min(6+level, 22); for(let i=0;i<count;i++) setTimeout(spawnEnemy, i*600); }

// Start game
function startGame(){
  paused=false; gameOver=false;
  player = { x: 120, y: canvas.height/2, r: 22, hp: 100, maxHp: 100, iFrames:0 };
  level=1; weaponLevel=1; coinCount=0; enemies=[]; coinsArr=[]; particles=[];
  hud.overlay.classList.add('hidden'); updateHUD(); sparkle(canvas.width/2, canvas.height/2, '#7cf');
  beep(660,0.08,'square',0.05); beep(880,0.08,'square',0.04);
  startWave(); loop();
}

// Attack
function handleAttack(){
  if(paused||gameOver) return;
  if(!canAttack) return;
  canAttack=false;
  attackT = ATTACK_DUR;
  const dmg = 14 + weaponLevel*7;
  enemies.forEach(e=>{
    if(Math.hypot(e.x-player.x, e.y-player.y)<86){ e.hp -= dmg; e.hitFlash = 0.12; sparkle(e.x, e.y, '#fff'); beep(520,0.05,'triangle',0.04); }
  });
  setTimeout(()=> canAttack=true, Math.max(260, 760 - weaponLevel*90));
  screenShake(6);
}

// Coin
function dropCoin(x,y){ coinsArr.push({x,y,r:7,vx:(Math.random()-0.5)*40,vy:80,life:2}); }

// Draw cartoon bear
function drawBear(ctx, bear) {
  const {x, y, w, h} = bear;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = bear.hitFlash>0 ? '#ff9ab3' : 'white';

  // Body
  ctx.beginPath(); ctx.ellipse(0, 0, w/2, h/2, 0, 0, Math.PI*2); ctx.fill();
  // Head
  ctx.beginPath(); ctx.arc(0, -h*0.7, h*0.5, 0, Math.PI*2); ctx.fill();
  // Ears
  ctx.beginPath();
  ctx.arc(-h*0.35, -h*1.1, h*0.2, 0, Math.PI*2);
  ctx.arc( h*0.35, -h*1.1, h*0.2, 0, Math.PI*2);
  ctx.fill();
  // Eyes + nose
  ctx.fillStyle = "black";
  ctx.beginPath();
  ctx.arc(-h*0.15, -h*0.75, h*0.08, 0, Math.PI*2);
  ctx.arc( h*0.15, -h*0.75, h*0.08, 0, Math.PI*2);
  ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -h*0.65, h*0.15, h*0.1, 0, 0, Math.PI*2); ctx.fill();
  ctx.restore();
}

// Draw cartoon man with attack animation
function drawMan(ctx, man) {
  const {x, y, r} = man;
  ctx.save(); ctx.translate(x, y);

  // Body
  ctx.fillStyle = "#2e86de"; ctx.fillRect(-r*0.6, -r*0.2, r*1.2, r*1.6);
  // Head
  ctx.fillStyle = "#ffcc99"; ctx.beginPath(); ctx.arc(0, -r*0.9, r*0.7, 0, Math.PI*2); ctx.fill();
  // Eyes
  ctx.fillStyle = "black"; ctx.beginPath();
  ctx.arc(-r*0.25, -r*1.0, r*0.1, 0, Math.PI*2);
  ctx.arc( r*0.25, -r*1.0, r*0.1, 0, Math.PI*2); ctx.fill();
  // Left arm (static)
  ctx.fillStyle = "#ffcc99"; ctx.fillRect(-r*1.0, -r*0.1, r*0.4, r*1.0);
  // Legs
  ctx.fillStyle = "#444"; ctx.fillRect(-r*0.6, r*1.4, r*0.5, r*1.0); ctx.fillRect( r*0.1, r*1.4, r*0.5, r*1.0);

  // Right arm + weapon (animated)
  const p = attackT > 0 ? 1 - (attackT / ATTACK_DUR) : 0;
  const ease = (x)=> 1 - Math.pow(1 - x, 3);
  const q = ease(p);
  const startAng = -Math.PI*0.44, endAng = Math.PI*0.22;
  const ang = startAng + (endAng - startAng) * q;
  const shoulderX = r*0.6, shoulderY = r*0.2;

  ctx.save();
  ctx.translate(shoulderX, shoulderY); ctx.rotate(ang);
  ctx.fillStyle = "#ffcc99";
  ctx.fillRect(0, -r*0.1, r*0.6, r*0.2); // upper arm
  ctx.fillRect(r*0.55, -r*0.1, r*0.55, r*0.2); // forearm
  ctx.fillStyle = "#6b4e2e"; // club
  ctx.fillRect(r*1.0, -r*0.12, r*0.9, r*0.24);
  ctx.beginPath(); ctx.arc(r*1.9, 0, r*0.18, 0, Math.PI*2); ctx.fill();
  ctx.restore();

  // Slash trail
  if (attackT > 0) {
    const q2 = q;
    ctx.save(); ctx.globalAlpha = 0.35*(1-q2); ctx.strokeStyle = "#ffd54a"; ctx.lineWidth = 4;
    const cx = x + shoulderX, cy = y + shoulderY, rad = r*1.7;
    ctx.beginPath(); ctx.arc(cx, cy, rad, startAng, startAng + (endAng - startAng) * q2); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// Controls
function canvasTouchToLocal(t){ const rect = canvas.getBoundingClientRect(); return { x: t.clientX - rect.left, y: t.clientY - rect.top }; }

canvas.addEventListener('touchstart', (e) => {
  for (const t of e.changedTouches) {
    const p = canvasTouchToLocal(t);
    if (!stick.active && p.x < canvas.width * 0.5) {
      stick.active = true; stick.id = t.identifier; stick.startX = p.x; stick.startY = p.y; stick.x = p.x; stick.y = p.y; stick.dx=0; stick.dy=0;
      e.preventDefault();
    } else {
      handleAttack();
    }
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  if (!stick.active) return;
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      const p = canvasTouchToLocal(t);
      const vx = p.x - stick.startX, vy = p.y - stick.startY;
      const len = Math.hypot(vx, vy);
      if (len > stick.radius) {
        const s = stick.radius / (len || 1);
        stick.x = stick.startX + vx * s; stick.y = stick.startY + vy * s; stick.dx = vx * s; stick.dy = vy * s;
      } else { stick.x = p.x; stick.y = p.y; stick.dx = vx; stick.dy = vy; }
      e.preventDefault();
    }
  }
}, { passive: false });

function endStickIfMatches(id){ if (stick.active && stick.id === id) { stick.active=false; stick.id=null; stick.dx=0; stick.dy=0; } }
canvas.addEventListener('touchend',   (e)=>{ for (const t of e.changedTouches) endStickIfMatches(t.identifier); });
canvas.addEventListener('touchcancel',(e)=>{ for (const t of e.changedTouches) endStickIfMatches(t.identifier); });

// Desktop fallback
let mouseDown=false;
canvas.addEventListener('mousedown', (e)=>{ mouseDown=true; handleAttack(); });
canvas.addEventListener('mouseup',   ()=>{ mouseDown=false; });
canvas.addEventListener('mousemove', (e)=>{ if(mouseDown){ player.y = clamp(e.clientY, 60, canvas.height-60); } });

// Buttons
hud.upgradeBtn.addEventListener('click', ()=>{
  const cost = weaponLevel * 10;
  if(coinCount>=cost){ coinCount-=cost; weaponLevel++; updateHUD(); pulse(hud.upgradeBtn); beep(880,0.07,'triangle',0.05); sparkle(canvas.width-100, 60, '#6af'); }
  else { shakeUI(hud.upgradeBtn); beep(180,0.1,'sawtooth',0.03); }
});
hud.pauseBtn.addEventListener('click', ()=> { paused=!paused; hud.pauseBtn.textContent = paused?'Resume':'Pause'; if(!paused) loop(); });
hud.soundBtn.addEventListener('click', ()=>{ soundOn=!soundOn; hud.soundBtn.textContent = soundOn?'🔊':'🔈'; if(soundOn) beep(660,0.06,'square',0.04); });
hud.startBtn.addEventListener('click', ()=> startGame());

// Main loop
let last=0;
function loop(){
  if(paused) return;
  const now=performance.now(); const dt = Math.min(0.033, last ? (now-last)/1000 : 0.016); last=now;
  attackT = Math.max(0, attackT - dt);

  // Thumbstick movement
  if (stick.active) {
    const nx = stick.dx / stick.radius, ny = stick.dy / stick.radius;
    const mag = Math.hypot(nx, ny);
    if (mag > stick.dead) {
      const scale = (mag - stick.dead) / (1 - stick.dead);
      const ux = (nx / mag) * scale, uy = (ny / mag) * scale;
      player.x += ux * MOVE_SPEED * dt;
      player.y += uy * MOVE_SPEED * dt;
    }
  }
  player.x = clamp(player.x, 40, canvas.width-100);
  player.y = clamp(player.y, 60, canvas.height-60);

  // Shake
  let ox=0, oy=0; if(shake>0){ ox=(Math.random()-0.5)*shake; oy=(Math.random()-0.5)*shake; shake*=0.9; }
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,canvas.width,canvas.height); ctx.translate(ox,oy);

  // Parallax lines
  ctx.strokeStyle='rgba(108,214,255,0.07)'; ctx.lineWidth=1;
  for(let i=0;i<6;i++){ const y=(now/25 + i*120)%(canvas.height+120); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

  // Player
  if(player.iFrames>0) player.iFrames-=dt;
  drawMan(ctx, player);

  // Enemies
  enemies = enemies.filter(e=>{
    e.x -= e.speed* (140*dt);
    drawBear(ctx, e);
    if(e.hitFlash>0) e.hitFlash-=dt;

    // collision
    if(player.iFrames<=0 && Math.abs(e.x - player.x) < (player.r + e.w/2) && Math.abs(e.y - player.y) < (player.r + e.h/2)){
      player.hp = Math.max(0, player.hp - (6 + level*2)); player.iFrames = 0.5; screenShake(10); puff(player.x, player.y, 'rgba(255,120,120,0.8)'); beep(200,0.09,'sawtooth',0.05);
      if(player.hp<=0){
        gameOver=true; paused=true;
        hud.title.textContent = 'Defeated!'; hud.subtitle.textContent = 'Tap Start to try again.'; hud.startBtn.textContent = 'Restart'; hud.overlay.classList.remove('hidden');
      }
      updateHUD();
      return false;
    }

    if(e.hp<=0){ dropCoin(e.x, e.y); puff(e.x,e.y); screenShake(6); return false; }
    return e.x > -60;
  });

  // Coins
  coinsArr = coinsArr.filter(c=>{
    c.life -= dt; c.x += c.vx*dt; c.y += c.vy*dt; c.vy += 160*dt;
    ctx.fillStyle='#ffd54a'; ctx.beginPath(); ctx.arc(c.x,c.y,c.r,0,Math.PI*2); ctx.fill();
    if(dist(c,player) < player.r + c.r){ coinCount++; updateHUD(); sparkle(c.x,c.y,'#ffd54a'); beep(880,0.05,'square',0.03); return false; }
    return c.life>0 && c.y < canvas.height + 40;
  });

  // Particles
  drawParticles(dt);

  // Wave complete
  if(enemies.length===0 && coinsArr.length===0 && !gameOver){
    level++; updateHUD(); beep(660,0.06,'square',0.04); beep(990,0.06,'square',0.035);
    setTimeout(startWave, 400);
  }

  // Draw joystick
  if (stick.active) {
    ctx.save(); ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#6ae1ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(stick.startX, stick.startY, stick.radius, 0, Math.PI*2); ctx.stroke();
    ctx.fillStyle = '#6ae1ff'; ctx.beginPath(); ctx.arc(stick.x, stick.y, 22, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }

  requestAnimationFrame(loop);
}

// Buttons
hud.upgradeBtn.addEventListener('click', ()=>{}); // already set above
hud.pauseBtn.addEventListener('click', ()=>{});   // already set above
hud.soundBtn.addEventListener('click', ()=>{});   // already set above
hud.startBtn.addEventListener('click', ()=>{});   // already set above

// Service worker
if('serviceWorker' in navigator){ navigator.serviceWorker.register('./sw.js'); }
