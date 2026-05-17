const C = document.getElementById('c');
const ctx = C.getContext('2d');
const W = 960, H = 500;
C.width = W; C.height = H;

const BASE_MUSIC_VOL = 0.3;
const BASE_SFX_VOL = 0.6;
const BASE_SUCCESS_VOL = 0.15;

const bgMusic = new Audio('assets/audios/som.mp3');
bgMusic.loop = true; 
bgMusic.volume = BASE_MUSIC_VOL;

const somColetavel = new Audio('assets/audios/powerup.mp3'); 
somColetavel.volume = BASE_SFX_VOL;

const somErro = new Audio('assets/audios/hit.mp3');
somErro.volume = BASE_SFX_VOL;

const somGameOver = new Audio('assets/audios/gameover.mp3'); 
somGameOver.volume = BASE_SFX_VOL;

const somAcerto = new Audio('assets/audios/sucesso.mp3'); 
somAcerto.volume = BASE_SUCCESS_VOL;

const spritesAluno = {
  idle: {
    down:  new Image(),
    up:    new Image(),
    left:  new Image(),
    right: new Image()
  },
  walk: {
    down:  [new Image(), new Image()],
    up:    [new Image(), new Image()],
    left:  [new Image(), new Image()],
    right: [new Image(), new Image()]
  }
};

spritesAluno.idle.down.src  = 'assets/imagens/bluefront.png';
spritesAluno.idle.up.src    = 'assets/imagens/blueback.png';
spritesAluno.idle.left.src  = 'assets/imagens/blueleft.png';
spritesAluno.idle.right.src = 'assets/imagens/blueright.png';

spritesAluno.walk.down[0].src = 'assets/imagens/bluedown1.png';
spritesAluno.walk.down[1].src = 'assets/imagens/bluedown2.png';

spritesAluno.walk.up[0].src = 'assets/imagens/blueback.png'; 
spritesAluno.walk.up[1].src = 'assets/imagens/blueback.png';

spritesAluno.walk.left[0].src = 'assets/imagens/blueleftwalk1.png';
spritesAluno.walk.left[1].src = 'assets/imagens/blueleftwalk2.png';

spritesAluno.walk.right[0].src = 'assets/imagens/bluerightwalk1.png';
spritesAluno.walk.right[1].src = 'assets/imagens/bluerightwalk2.png';


let state, keys, particles, floatingTexts, screenShake, flashAlpha;
let highScore = 0;
let gameRunning = false;
let isPaused = false;
let isMuted = false;

function generateQuestion(period) {
  let q = "", a = 0;
  let p = Math.min(10, Math.max(1, period)); 
  
  if (p === 1) { 
    let n1 = Math.floor(Math.random()*10)+1;
    let n2 = Math.floor(Math.random()*10)+1;
    q = `${n1} + ${n2} = ?`; a = n1+n2;
  } else if (p === 2) { 
    let n1 = Math.floor(Math.random()*20)+10;
    let n2 = Math.floor(Math.random()*10)+1;
    q = `${n1} - ${n2} = ?`; a = n1-n2;
  } else if (p === 3) { 
    let n1 = Math.floor(Math.random()*9)+2;
    let n2 = Math.floor(Math.random()*9)+2;
    q = `${n1} × ${n2} = ?`; a = n1*n2;
  } else if (p === 4) { 
    let n2 = Math.floor(Math.random()*9)+2;
    let a_temp = Math.floor(Math.random()*9)+2;
    let n1 = n2 * a_temp;
    q = `${n1} ÷ ${n2} = ?`; a = a_temp;
  } else if (p === 5) { 
    let n1 = Math.floor(Math.random()*8)+2;
    q = `${n1}² = ?`; a = n1*n1;
  } else if (p === 6) { 
    let a_temp = Math.floor(Math.random()*12)+3;
    q = `√${a_temp*a_temp} = ?`; a = a_temp;
  } else if (p === 7) { 
    let perc = [10, 20, 25, 50][Math.floor(Math.random()*4)];
    let val = (Math.floor(Math.random()*10)+1)*20; 
    q = `${perc}% de ${val} = ?`; a = (perc/100)*val;
  } else if (p === 8) { 
    let dec = Math.floor(Math.random()*12)+3; 
    q = `${dec.toString(2)} (bin) = ?`; a = dec;
  } else if (p === 9) { 
    let x = Math.floor(Math.random()*10)+1;
    let mult = Math.floor(Math.random()*4)+2;
    q = `${mult}x = ${mult*x}. x=?`; a = x;
  } else { 
    let dec = Math.floor(Math.random()*20)+10; 
    q = `0x${dec.toString(16).toUpperCase()} (hex) = ?`; a = dec;
  }
  
  let opts = [a];
  while(opts.length < 4) {
    let variation = Math.floor(Math.random()*11) - 5;
    if (variation === 0) variation = 1;
    let fake = a + variation;
    if (fake < 0 && a > 0) fake = a + Math.abs(variation) + 1; 
    if (!opts.includes(fake)) opts.push(fake);
  }
  opts.sort(() => Math.random() - 0.5); 
  
  return { q, a, opts, diff: p };
}

function startGame() {
  document.getElementById('startScreen').classList.remove('active');
  document.getElementById('gameOverScreen').classList.remove('active');
  document.getElementById('winScreen').classList.remove('active'); 
  
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) pauseBtn.style.display = 'block';

  gameRunning = true;
  isPaused = false;
  
  if (!isMuted) bgMusic.play().catch(e => console.log("Aguardando interação para tocar o áudio"));

  keys = {}; 
  particles = [];
  floatingTexts = [];
  screenShake = { x:0, y:0, t:0 };
  flashAlpha = 0;

  state = {
    px: W/2, py: H/2 + 50,
    pvx: 0, pvy: 0,
    
    lastDir: 'down',
    frameX: 0,
    animTimer: 0,
    
    stamina: 100, maxStamina: 100,
    staminaExhausted: false, 
    
    focusCharge: 100,
    focusExhausted: false, 
    
    speed: 2.6, 
    sprinting: false,
    cafeActive: false, cafTimer: 0,
    cafeTrail: [],
    
    focusActive: false, 
    altVision: false,
    
    bx: -80, by: H/2,
    bspeed: 1.4,
    bstunned: 0,
    bboost: 1,
    
    period: 1,
    correctInPeriod: 0, 
    
    question: null,
    doors: [],
    questionTimer: 0,
    questionTimeout: 8000,
    awaitingDoor: false,
    score: 0,
    combo: 1,
    comboTimer: 0,
    scrollX: 0,
    bgTiles: initBgTiles(),
    powerups: [],
    puSpawnTimer: 0,
    alive: true,
  };

  spawnQuestion();
  requestAnimationFrame(loop);
}

function initBgTiles() {
  let tiles = [];
  for (let i = 0; i < 20; i++) {
    tiles.push({ x: i*80, y: 0, type: Math.random()<0.3?'crack':'plain' });
  }
  return tiles;
}

let last = 0;
function loop(ts) {
  if (!gameRunning) return;
  const dt = Math.min(ts - last, 50);
  last = ts;
  
  if (!isPaused) {
    update(dt);
  }
  
  draw();
  
  if (state.alive) requestAnimationFrame(loop);
  else endGame();
}

function update(dt) {
  const s = state;

  s.bspeed = 1.6 + (s.period * 0.25); 
  s.questionTimeout = Math.max(4000, 8000 - (s.period * 300)); 

  if (s.focusCharge <= 0) s.focusExhausted = true; 
  if (s.focusExhausted && s.focusCharge > 20) s.focusExhausted = false; 

  const isCtrl = keys['Control'] && !s.focusExhausted;
  const isAlt = (keys['Alt'] || keys['AltGraph']) && !s.focusExhausted;
  const usingFocus = (isCtrl || isAlt);
  
  if (usingFocus) {
    s.focusCharge = Math.max(0, s.focusCharge - dt * 0.05); 
  } else {
    s.focusCharge = Math.min(100, s.focusCharge + dt * 0.018); 
  }
  
  const timeScale = isCtrl ? 0.3 : 1; 
  s.altVision = isAlt; 

  let dx = 0, dy = 0;
  if (keys['w'] || keys['ArrowUp'])    { dy = -1; s.lastDir = 'up'; }
  if (keys['s'] || keys['ArrowDown'])  { dy =  1; s.lastDir = 'down'; }
  if (keys['a'] || keys['ArrowLeft'])  { dx = -1; s.lastDir = 'left'; }
  if (keys['d'] || keys['ArrowRight']) { dx =  1; s.lastDir = 'right'; }
  const moving = dx !== 0 || dy !== 0;

  if (moving) {
    s.animTimer += dt;
    if (s.animTimer > 150) { 
      s.frameX = (s.frameX === 0) ? 1 : 0; 
      s.animTimer = 0;
    }
  } else {
    s.frameX = 0; 
    s.animTimer = 0;
  }

  if (s.stamina <= 0) s.staminaExhausted = true; 
  if (s.staminaExhausted && s.stamina > 20) s.staminaExhausted = false; 

  s.sprinting = keys['Shift'] && moving && !s.staminaExhausted;
  const sprintBoost = s.sprinting ? 2.0 : 1; 
  const spd = s.speed * (s.cafeActive ? 1.6 : 1) * sprintBoost * timeScale;

  if (moving) {
    const len = Math.sqrt(dx*dx + dy*dy);
    s.pvx = dx/len * spd;
    s.pvy = dy/len * spd;
  } else {
    s.pvx *= 0.85;
    s.pvy *= 0.85;
  }

  s.px = Math.max(20, Math.min(W-20, s.px + s.pvx));
  s.py = Math.max(20, Math.min(H-20, s.py + s.pvy));

  if (s.sprinting) {
    s.stamina = Math.max(0, s.stamina - dt * 0.05);
  } else {
    s.stamina = Math.min(s.maxStamina, s.stamina + dt * 0.015);
  }

  if (s.cafeActive) {
    s.cafTimer -= dt;
    if (s.cafTimer <= 0) s.cafeActive = false;
    s.cafeTrail.unshift({ x: s.px, y: s.py, a: 1 });
    if (s.cafeTrail.length > 14) s.cafeTrail.pop();
    s.cafeTrail.forEach(t => t.a -= 0.06);
  } else { s.cafeTrail = []; }

  s.scrollX -= spd * 0.5 * dt * 0.016;

  if (s.bstunned > 0) {
    s.bstunned -= dt;
  } else {
    const bdx = s.px - s.bx, bdy = s.py - s.by;
    const bd = Math.sqrt(bdx*bdx + bdy*bdy) || 1;
    const bsp = s.bspeed * s.bboost * timeScale;
    s.bx += (bdx/bd) * bsp;
    s.by += (bdy/bd) * bsp;

    const hitboxSize = 28 + (s.period * 2); 
    if (bd < hitboxSize) s.alive = false;
  }

  if (s.awaitingDoor) {
    s.questionTimer -= dt;
    if (s.questionTimer <= 0) {
      addFloat('TEMPO ESGOTADO!', s.px, s.py - 30, '#ff3366');
      s.bboost = Math.min(s.bboost + 0.5, 3);
      doShake(8, 300);
      flashAlpha = 0.4;
      resetPositionsAndSpawn();
    }
  }

  if (s.awaitingDoor) {
    for (let d of s.doors) {
      if (s.altVision && d.isFake) continue; 

      if (!d.entered && Math.abs(s.px - d.x) < 30 && Math.abs(s.py - d.y) < 40) {
        d.entered = true;
        
        if (d.value === s.question.a) {
          if (!isMuted) {
            somAcerto.currentTime = 0;
            somAcerto.play().catch(e => console.log("Erro no som de acerto"));
          }

          s.combo++;
          s.comboTimer = 3000;
          s.score += 100 * s.combo * s.period; 
          addFloat(`+${100*s.combo*s.period} COMBO×${s.combo}!`, s.px, s.py-40, '#00ff88');
          spawnParticles(s.px, s.py, '#00ff88', 20);
          
          s.bboost = Math.max(1, s.bboost - 0.3);
          s.bstunned = 1800; 
          doShake(3, 150);
          
          s.correctInPeriod++;
          if (s.correctInPeriod >= 3) {
            if (s.period < 10) {
              s.period++;
              s.correctInPeriod = 0;
              addFloat(`Aprovado! Indo para o ${s.period}º Período!`, W/2, H/2, '#ffd700', 24);
            } else {
              winGame();
              return; 
            }
          }
        } else {
          s.combo = 1;
          if (!isMuted) {
            somErro.currentTime = 0;
            somErro.play().catch(e => console.log("Erro no som de hit"));
          }
          addFloat('ERROU! DP!', s.px, s.py-30, '#ff3366');
          spawnParticles(s.px, s.py, '#ff3366', 15);
          s.bboost = Math.min(s.bboost + 0.8, 3);
          doShake(10, 400);
          flashAlpha = 0.5;
        }
        resetPositionsAndSpawn();
      }
    }
  }

  s.puSpawnTimer -= dt;
  if (s.puSpawnTimer <= 0) {
    spawnPowerup();
    s.puSpawnTimer = 5000 + Math.random()*4000;
  }
  for (let p of s.powerups) {
    p.bob += dt * 0.003;
    if (!p.collected && Math.abs(s.px - p.x) < 24 && Math.abs(s.py - p.y) < 24) {
      p.collected = true;
      collectPowerup(p);
    }
  }
  s.powerups = s.powerups.filter(p => !p.collected);

  if (s.comboTimer > 0) {
    s.comboTimer -= dt;
    if (s.comboTimer <= 0) s.combo = 1;
  }

  if (screenShake.t > 0) {
    screenShake.t -= dt;
    screenShake.x = (Math.random()-0.5) * screenShake.mag * (screenShake.t / screenShake.dur);
    screenShake.y = (Math.random()-0.5) * screenShake.mag * (screenShake.t / screenShake.dur);
  } else { screenShake.x = 0; screenShake.y = 0; }

  flashAlpha = Math.max(0, flashAlpha - dt * 0.002);

  particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life -= dt * 0.002; });
  particles = particles.filter(p => p.life > 0);

  floatingTexts.forEach(t => { t.y -= 1.2; t.a -= dt * 0.0015; });
  floatingTexts = floatingTexts.filter(t => t.a > 0);
}

function draw() {
  const s = state;
  ctx.save();
  ctx.translate(screenShake.x, screenShake.y);

  drawBackground();
  drawDoors();
  drawPowerups();

  for (let t of s.cafeTrail) {
    ctx.globalAlpha = Math.max(0, t.a) * 0.5;
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 6, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawBoleto();
  drawPlayer(); 

  for (let p of particles) {
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (let t of floatingTexts) {
    ctx.globalAlpha = t.a;
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px 'Courier New'`;
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  drawHUD();

  if (keys['Control'] && !s.focusExhausted) {
    const vign = ctx.createRadialGradient(W/2,H/2,100,W/2,H/2,W*0.7);
    vign.addColorStop(0,'rgba(80,0,160,0)');
    vign.addColorStop(1,'rgba(80,0,160,0.55)');
    ctx.fillStyle = vign;
    ctx.fillRect(0,0,W,H);
  } 
  else if ((keys['Alt'] || keys['AltGraph']) && !s.focusExhausted) {
    const vign = ctx.createRadialGradient(W/2,H/2,100,W/2,H/2,W*0.7);
    vign.addColorStop(0,'rgba(0,180,255,0)');
    vign.addColorStop(1,'rgba(0,180,255,0.4)');
    ctx.fillStyle = vign;
    ctx.fillRect(0,0,W,H);
  }

  if (flashAlpha > 0) {
    ctx.fillStyle = `rgba(255,50,80,${flashAlpha})`;
    ctx.fillRect(0,0,W,H);
  }

  if (s.question && s.awaitingDoor) {
    drawQuestion();
  }

  ctx.restore();
}

function drawBackground() {
  const s = state;
  
  ctx.fillStyle = '#0a0a14';
  ctx.fillRect(0, 0, W, 90);
  
  ctx.fillStyle = '#131326';
  ctx.fillRect(0, 90, W, 120);
  
  ctx.fillStyle = '#0b0b12';
  ctx.fillRect(0, 210, W, H - 210);
  
  let wallSpacing = 240;
  for (let i = -1; i < (W / wallSpacing) + 2; i++) {
    let x = (i * wallSpacing + (s.scrollX * 0.8)) % (W + wallSpacing);
    if (x < 0) x += W + wallSpacing;
    
    ctx.fillStyle = '#1a1a35';
    ctx.fillRect(x, 90, 18, 120);
    
    ctx.fillStyle = '#ff3366';
    ctx.globalAlpha = 0.3;
    ctx.fillRect(x, 206, 18, 4);
    ctx.globalAlpha = 1;
    
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 12;
    ctx.fillRect(x + 100, 45, 50, 4);
    ctx.shadowBlur = 0;
  }

  ctx.strokeStyle = '#1f1f3d';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 90); ctx.lineTo(W, 90); ctx.stroke();

  ctx.strokeStyle = '#16162d';
  ctx.lineWidth = 1.5;
  let floorGrid = 60;
  for (let i = -2; i < (W / floorGrid) + 2; i++) {
    let x = (i * floorGrid + (s.scrollX * 1.5)) % (W + floorGrid);
    if (x < 0) x += W + floorGrid;
    
    ctx.beginPath();
    ctx.moveTo(x, 210);
    ctx.lineTo(x - 80, H); 
    ctx.stroke();
  }
  
  ctx.strokeStyle = '#0f0f1f';
  for (let y = 210; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

function drawDoors() {
  const s = state;
  for (let d of s.doors) {
    if (s.altVision && d.isFake) continue;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 6;
    
    ctx.fillStyle = '#090915';
    ctx.fillRect(d.x - 32, d.y - 54, 64, 98);
    
    ctx.fillStyle = d.isFake && s.altVision ? '#ff3366' : '#22223b'; 
    ctx.fillRect(d.x - 28, d.y - 50, 56, 90);
    
    ctx.fillStyle = '#4cc9f0';
    ctx.globalAlpha = 0.5;
    ctx.fillRect(d.x - 10, d.y - 36, 20, 26);
    ctx.globalAlpha = 1.0;
    
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(d.x - 6, d.y - 32); ctx.lineTo(d.x + 4, d.y - 14); ctx.stroke();
    
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(d.x + 18, d.y + 8, 3.5, 0, Math.PI * 2); ctx.fill();
    
    ctx.fillStyle = '#0b0b12';
    ctx.fillRect(d.x - 18, d.y + 16, 36, 18);
    ctx.strokeStyle = '#3d3d5c';
    ctx.strokeRect(d.x - 18, d.y + 16, 36, 18);
    
    ctx.fillStyle = '#fff';
    ctx.font = `bold 13px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(d.value, d.x, d.y + 30);
    
    ctx.restore();
  }
}

function drawBoleto() {
  const s = state;
  const stunned = s.bstunned > 0;
  ctx.save();
  ctx.translate(s.bx, s.by);
  
  const growFactor = 1 + (s.period * 0.08); 
  ctx.scale(growFactor, growFactor);

  const stripeColor = stunned ? '#555' : '#ff3366';
  const paperColor = stunned ? '#2c2c35' : '#ffffff';
  const limbColor = stunned ? '#555' : '#fff'; 

  if (!stunned) {
    ctx.shadowColor = '#ff3366'; 
    ctx.shadowBlur = 25 + Math.sin(Date.now() * 0.008) * 10;
  } else {
    ctx.shadowColor = '#00ff88'; 
    ctx.shadowBlur = 10;
  }

  ctx.fillStyle = paperColor;
  ctx.fillRect(-22, -32, 44, 58);
  
  ctx.fillStyle = stunned ? '#444' : '#e0e0e0';
  ctx.fillRect(-16, -26, 32, 3);
  ctx.fillRect(-16, -20, 20, 3);

  ctx.shadowBlur = 0;
  ctx.fillStyle = stunned ? '#444' : '#111';
  let barX = -18;
  let barWidths = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 2, 1]; 
  for (let w of barWidths) {
    if (barX + w > 18) break;
    ctx.fillRect(barX, 12, w, 10);
    barX += w + 1;
  }

  ctx.fillStyle = stripeColor;
  ctx.fillRect(-18, -12, 36, 4);

  ctx.fillStyle = stunned ? '#666' : '#ff3366'; 
  ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('BOLETO', 0, -36); 

  if (!stunned) {
    ctx.fillStyle = '#ff0044';
    ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 8;
    
    ctx.beginPath();
    ctx.moveTo(-12, -8); ctx.lineTo(-4, -4); ctx.lineTo(-10, 0);
    ctx.closePath(); ctx.fill();
    
    ctx.beginPath(); 
    ctx.moveTo(12, -8); ctx.lineTo(4, -4); ctx.lineTo(10, 0);
    ctx.closePath(); ctx.fill();
    
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(-4, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -10); ctx.lineTo(4, -6); ctx.stroke();

    ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-10, 4); ctx.quadraticCurveTo(0, 12, 10, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-8, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(8, 7); ctx.stroke();
  } else {
    ctx.fillStyle = '#888'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
    ctx.fillText('× ×', 0, -2);
    ctx.font = '10px monospace'; ctx.fillText('__', 0, 6);
    
    ctx.font = '12px serif'; ctx.fillStyle = '#ffd700';
    let rot = (Date.now() * 0.006);
    ctx.fillText('★', Math.cos(rot) * 16, -44 + Math.sin(rot) * 3);
    ctx.fillText('★', Math.cos(rot + Math.PI) * 16, -44 + Math.sin(rot + Math.PI) * 3);
  }

  ctx.strokeStyle = limbColor; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; 

  if (!stunned) {
    const cycle = (Date.now() * 0.015);
    ctx.beginPath(); ctx.moveTo(-10, 26); ctx.lineTo(-14, 38 + Math.sin(cycle)*4); ctx.lineTo(-8, 42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 26); ctx.lineTo(14, 38 + Math.cos(cycle)*4); ctx.lineTo(8, 42); ctx.stroke();

    ctx.strokeStyle = stripeColor; 
    const armWave = Math.sin(Date.now() * 0.01) * 6;
    ctx.beginPath(); ctx.moveTo(-22, -2); ctx.bezierCurveTo(-35, -10 + armWave, -30, 10, -40, armWave); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22, -2); ctx.bezierCurveTo(35, -10 - armWave, 30, 10, 40, -armWave); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-10, 26); ctx.lineTo(-12, 37); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 26); ctx.lineTo(8, 37); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -2); ctx.lineTo(-28, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22, -2); ctx.lineTo(26, 14); ctx.stroke();
  }

  ctx.save();
  ctx.rotate(-0.25);
  ctx.fillStyle = stunned ? 'rgba(120,120,120,0.5)' : 'rgba(255, 0, 50, 0.75)';
  ctx.font = 'bold 8px Arial';
  ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6;
  ctx.strokeRect(-18, -1, 36, 10);
  ctx.fillText('  VENCIDO', -18, 7);
  ctx.restore();

  ctx.restore();
}

function drawPlayer() {
  const s = state;
  ctx.save();
  ctx.translate(s.px, s.py);

  if (s.cafeActive) {
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 25;
  }

  let imgToDraw;
  let dir = s.lastDir || 'down'; 
  let isMoving = s.pvx !== 0 || s.pvy !== 0; 

  if (isMoving) {
    imgToDraw = spritesAluno.walk[dir][s.frameX];
  } else {
    imgToDraw = spritesAluno.idle[dir];
  }

  const spriteWidth = 48; 
  const spriteHeight = 48; 
  
  if (imgToDraw && imgToDraw.complete && imgToDraw.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false; 
    ctx.drawImage(
      imgToDraw, 
      -spriteWidth / 2, 
      -spriteHeight / 2, 
      spriteWidth, 
      spriteHeight
    );
  } else {
    ctx.fillStyle = '#4488ff';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI*2);
    ctx.fill();
  }

  if (s.sprinting && (s.pvx !== 0 || s.pvy !== 0)) {
    ctx.strokeStyle = '#aaccff88';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s.pvx*5, -s.pvy*5); ctx.stroke();
  }

  ctx.restore();
}

function drawPowerups() {
  for (let p of state.powerups) {
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(p.bob) * 6);
    ctx.shadowColor = p.type === 'pizza' ? '#ff8800' : '#ffd700';
    ctx.shadowBlur = 15;
    if (p.type === 'pizza') {
      ctx.fillStyle = '#ff8800'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 18, -0.5, 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#cc3300'; ctx.beginPath(); ctx.arc(6, 0, 4, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ffcc00'; ctx.font = '20px serif'; ctx.textAlign = 'center'; ctx.fillText('🍕', 0, 8);
    } else {
      ctx.fillStyle = '#5c3317'; ctx.fillRect(-10, -12, 20, 18);
      ctx.fillStyle = '#8B4513'; ctx.fillRect(-8, -10, 16, 14);
      ctx.fillStyle = '#3d1a08'; ctx.fillRect(-8, -10, 16, 4);
      ctx.font = '20px serif'; ctx.textAlign = 'center'; ctx.fillText('☕', 0, 8);
    }
    ctx.restore();
  }
}

function drawHUD() {
  const s = state;
  const stColor = s.staminaExhausted ? '#ff3344' : (s.stamina/s.maxStamina > 0.5 ? '#00cc66' : '#ffaa00');
  ctx.fillStyle = '#111'; ctx.fillRect(10, H-44, 160, 14);
  ctx.fillStyle = stColor;
  ctx.fillRect(10, H-44, 160 * (s.stamina/s.maxStamina), 14);
  ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.strokeRect(10, H-44, 160, 14);
  ctx.fillStyle = '#fff'; ctx.font = '10px monospace'; ctx.textAlign = 'left'; ctx.fillText(s.staminaExhausted ? 'STAMINA (ESGOTADA)' : 'STAMINA', 14, H-33);

  const fcColor = s.focusExhausted ? '#ff3344' : (s.focusActive ? '#cc66ff' : '#7733bb');
  ctx.fillStyle = '#111'; ctx.fillRect(10, H-24, 160, 10);
  ctx.fillStyle = fcColor;
  ctx.fillRect(10, H-24, 160 * (s.focusCharge/100), 10);
  ctx.strokeStyle = '#333'; ctx.strokeRect(10, H-24, 160, 10);
  ctx.fillStyle = '#cc88ff'; ctx.font = '9px monospace'; ctx.fillText(s.focusExhausted ? 'FOCO (ESGOTADO)' : 'FOCO', 14, H-16);

  const dist = Math.sqrt((s.px-s.bx)**2 + (s.py-s.by)**2);
  const danger = Math.max(0, 1 - dist/350);
  ctx.fillStyle = '#111'; ctx.fillRect(W-170, H-30, 160, 18);
  ctx.fillStyle = `rgb(${Math.round(50+205*danger)},${Math.round(80*(1-danger))},50)`;
  ctx.fillRect(W-170, H-30, 160 * danger, 18);
  ctx.strokeStyle = '#333'; ctx.strokeRect(W-170, H-30, 160, 18);
  ctx.fillStyle = '#fff'; ctx.font = '10px monospace'; ctx.textAlign = 'right'; ctx.fillText('⚠ BOLETO', W-14, H-16);

  ctx.fillStyle = '#ffd700'; ctx.font = 'bold 20px monospace'; ctx.textAlign = 'left'; ctx.fillText(`${s.score}`, 10, 28);
  if (s.combo > 1) { ctx.fillStyle = '#00ff88'; ctx.font = `bold ${Math.min(22, 14+s.combo)}px monospace`; ctx.fillText(`×${s.combo} COMBO`, 10, 50); }
  
  ctx.fillStyle = '#00cc66'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'right'; 
  ctx.fillText(`${s.period}º PERÍODO`, W-10, 25);
  ctx.fillStyle = '#888'; ctx.font = '10px monospace'; 
  ctx.fillText(`(Acertos: ${s.correctInPeriod}/3)`, W-10, 40);

  if (s.cafeActive) { ctx.fillStyle = '#ffd700'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center'; ctx.fillText(`☕ CAFÉ ATIVO ${(s.cafTimer/1000).toFixed(1)}s`, W/2, H-10); }
  if (s.bstunned > 0) { ctx.fillStyle = '#00ff88'; ctx.font = '12px monospace'; ctx.textAlign = 'center'; ctx.fillText(`⚡ BOLETO ATORDOADO ${(s.bstunned/1000).toFixed(1)}s`, W/2, H-28); }

  if (state.awaitingDoor && state.questionTimer > 0) {
    const frac = state.questionTimer / state.questionTimeout;
    ctx.fillStyle = frac > 0.5 ? '#00cc66' : frac > 0.25 ? '#ffaa00' : '#ff3344';
    ctx.fillRect(W/2 - 80, 65, 160 * frac, 8);
    ctx.strokeStyle = '#333'; ctx.strokeRect(W/2-80, 65, 160, 8);
  }
}

function drawQuestion() {
  const s = state; const q = s.question;
  ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(W/2-120, 6, 240, 56);
  ctx.strokeStyle = '#ff3366'; ctx.lineWidth = 2; ctx.strokeRect(W/2-120, 6, 240, 56);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Courier New'; ctx.textAlign = 'center'; ctx.fillText(q.q, W/2, 36);
}

function resetPositionsAndSpawn() {
  const s = state;
  s.px = W/2;          
  s.py = H/2 + 100;    
  s.bx = -80;          
  s.by = H/2;
  spawnQuestion();
}

function spawnQuestion() {
  const s = state;
  const q = generateQuestion(s.period);
  s.question = q; s.questionTimer = s.questionTimeout; s.awaitingDoor = true;
  
  s.doors = [];
  const positions = [ { x: 140, y: 160 }, { x: 360, y: 160 }, { x: 580, y: 160 }, { x: 800, y: 160 } ].sort(() => Math.random()-0.5);
  for (let i = 0; i < 4; i++) { s.doors.push({ x: positions[i].x, y: positions[i].y, value: q.opts[i], entered: false, isFake: false }); }
  
  let wrongDoors = s.doors.filter(d => d.value !== q.a);
  for (let i = wrongDoors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wrongDoors[i], wrongDoors[j]] = [wrongDoors[j], wrongDoors[i]];
  }
  wrongDoors[0].isFake = true;
  wrongDoors[1].isFake = true;
}

function spawnPowerup() {
  const type = Math.random() < 0.5 ? 'pizza' : 'cafe';
  let px, py, isValid = false;
  
  while(!isValid) {
    px = 60 + Math.random() * (W - 120);
    py = 200 + Math.random() * (H - 250); 
    isValid = true;
    for(let d of state.doors) {
      if (Math.abs(px - d.x) < 60 && Math.abs(py - d.y) < 80) isValid = false;
    }
  }
  
  state.powerups.push({ x: px, y: py, type, collected: false, bob: Math.random()*Math.PI*2 });
}

function addFloat(text, x, y, color, size=16) { floatingTexts.push({ text, x, y, color, size, a: 1 }); }
function spawnParticles(x, y, color, n) {
  for (let i = 0; i < n; i++) { const angle = Math.random()*Math.PI*2; const spd = 2 + Math.random()*4; particles.push({ x, y, vx: Math.cos(angle)*spd, vy: Math.sin(angle)*spd - 2, color, r: 2+Math.random()*3, life: 0.8+Math.random()*0.2 }); }
}
function doShake(mag, dur) { screenShake.mag = mag; screenShake.dur = dur; screenShake.t = dur; }

function togglePause() {
  if (!gameRunning || !state.alive) return;
  
  isPaused = !isPaused;
  if (isPaused) {
    document.getElementById('pauseScreen').classList.add('active');
    bgMusic.pause();
  } else {
    document.getElementById('pauseScreen').classList.remove('active');
    keys = {};
    if (!isMuted) bgMusic.play().catch(e => console.log(e));
  }
}

function changeVolume(value) {
  let globalVolume = parseFloat(value);
  
  const percentage = Math.round(globalVolume * 100) + '%';
  document.getElementById('volumeStart').value = globalVolume;
  document.getElementById('volumePause').value = globalVolume;
  document.getElementById('volStartValue').innerText = percentage;
  document.getElementById('volPauseValue').innerText = percentage;

  bgMusic.volume = BASE_MUSIC_VOL * globalVolume;
  somColetavel.volume = BASE_SFX_VOL * globalVolume;
  //somErro.volume = BASE_SFX_VOL * globalVolume;
  somGameOver.volume = BASE_SFX_VOL * globalVolume;
  somAcerto.volume = BASE_SFX_VOL * globalVolume;

  if (globalVolume > 0 && isMuted) {
    toggleMute(); 
  }
}

function toggleMute() {
  isMuted = !isMuted;
  
  bgMusic.muted = isMuted;
  somColetavel.muted = isMuted;
  somErro.muted = isMuted;
  somGameOver.muted = isMuted;
  somAcerto.muted = isMuted;
  
  const muteBtn = document.getElementById('muteBtn');
  if (muteBtn) {
    muteBtn.innerHTML = isMuted ? '🔇 DESMUTAR' : '🔊 MUTAR SOM';
    muteBtn.style.background = isMuted ? '#cc0033' : '#555';
  }
}

function goToMainMenu() {
  isPaused = false;
  gameRunning = false;
  bgMusic.pause();
  bgMusic.currentTime = 0;
  
  document.getElementById('pauseScreen').classList.remove('active');
  document.getElementById('gameOverScreen').classList.remove('active');
  document.getElementById('winScreen').classList.remove('active');
  
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) pauseBtn.style.display = 'none';
  
  document.getElementById('startScreen').classList.add('active');
}

function endGame() {
  gameRunning = false;
  keys = {}; 
  if (state.score > highScore) highScore = state.score;
  document.getElementById('score-display').textContent = `Score: ${state.score}`;
  document.getElementById('hi-display').textContent = `High Score: ${highScore}`;
  document.getElementById('gameOverScreen').classList.add('active');
  
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) pauseBtn.style.display = 'none';
  bgMusic.pause();
  if (!isMuted) {
    somGameOver.currentTime = 0;
    somGameOver.play().catch(e => console.log("Erro no som de game over"));
  }
}

function winGame() {
  gameRunning = false;
  keys = {}; 
  if (state.score > highScore) highScore = state.score;
  document.getElementById('score-display-win').textContent = `Score Final: ${state.score}`;
  document.getElementById('winScreen').classList.add('active');
  
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) pauseBtn.style.display = 'none';
  bgMusic.pause();
}

function collectPowerup(p) {
  const s = state;

  if (!isMuted) {
    somColetavel.currentTime = 0; 
    somColetavel.play().catch(e => console.log("Erro no som do coletável"));
  }

  if (p.type === 'pizza') {
    s.stamina = Math.min(s.maxStamina, s.stamina + 60); 
    addFloat('+STAMINA 🍕', p.x, p.y-20, '#ff8800'); 
    spawnParticles(p.x, p.y, '#ff8800', 12);
  } else {
    s.cafeActive = true; 
    s.cafTimer = 5000; 
    addFloat('VELOCIDADE ☕', p.x, p.y-20, '#ffd700'); 
    spawnParticles(p.x, p.y, '#ffd700', 12);
  }
}

window.addEventListener('keydown', e => { 
  let key = e.key;
  if (key.length === 1) key = key.toLowerCase();
  
  if (key === 'p') { state.score = 99999; winGame(); return; }
  
  if (key === 'Escape' || key === 'escape') { togglePause(); return; } 
  
  keys[key] = true; 
  
  if (e.ctrlKey && ['a', 's', 'd', 'w'].includes(key)) {
    e.preventDefault();
  }
  
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(key)) e.preventDefault(); 
  if (key === 'Alt' || key === 'AltGraph') e.preventDefault(); 
});

window.addEventListener('keyup', e => { 
  let key = e.key;
  if (key.length === 1) key = key.toLowerCase();
  
  keys[key] = false; 
});

function resize() { 
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H); 
  C.style.width  = W * scale + 'px'; 
  C.style.height = H * scale + 'px'; 
}
window.addEventListener('resize', resize); resize();

function startMenuMusic() {
  if (!isMuted && bgMusic.paused) {
    bgMusic.play().catch(e => {
      console.log("Navegador bloqueou o autoplay. Aguardando interação...");
    });
  }
}

function confirmMainMenu() {
  const certeza = confirm("Tem certeza que deseja TRANCAR A FACULDADE? Todo o seu progresso neste semestre (Score) será perdido para sempre!");
  
  if (certeza) {
    goToMainMenu();
  }
}

startMenuMusic();

document.body.addEventListener('click', startMenuMusic, { once: true });
document.body.addEventListener('keydown', startMenuMusic, { once: true });