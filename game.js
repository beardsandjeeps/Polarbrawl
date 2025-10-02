const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let player = { x: 100, y: canvas.height/2, r: 20, hp: 100, maxHp: 100 };
let enemies = [];
let coins = [];
let level = 1;
let weaponLevel = 1;
let coinCount = 0;
let canAttack = true;

const hud = {
  hp: document.getElementById("hp"),
  coins: document.getElementById("coins"),
  level: document.getElementById("level"),
  weapon: document.getElementById("weapon"),
  upgradeBtn: document.getElementById("upgradeBtn")
};

function updateHUD() {
  hud.hp.textContent = `HP: ${player.hp}/${player.maxHp}`;
  hud.coins.textContent = `Coins: ${coinCount}`;
  hud.level.textContent = `Level: ${level}`;
  hud.weapon.textContent = `Weapon L${weaponLevel}`;
}
updateHUD();

function spawnEnemy() {
  const y = Math.random() * (canvas.height - 100) + 50;
  const hp = 20 + level * 10;
  enemies.push({ x: canvas.width + 40, y, w: 40, h: 30, hp, speed: 1 + level * 0.3 });
}

function dropCoin(x, y) {
  coins.push({ x, y, r: 6 });
}

function attack() {
  if (!canAttack) return;
  canAttack = false;
  const dmg = 12 + weaponLevel * 6;
  enemies.forEach(e => {
    const dx = e.x - player.x, dy = e.y - player.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist < 80) e.hp -= dmg;
  });
  setTimeout(()=> canAttack = true, Math.max(300, 800 - weaponLevel*100));
}

hud.upgradeBtn.addEventListener("click", () => {
  const cost = weaponLevel * 10;
  if (coinCount >= cost) {
    coinCount -= cost;
    weaponLevel++;
    updateHUD();
  }
});

function gameLoop() {
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = "blue";
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.r, 0, Math.PI*2);
  ctx.fill();

  enemies.forEach((e,i) => {
    e.x -= e.speed;
    ctx.fillStyle = "white";
    ctx.fillRect(e.x-e.w/2, e.y-e.h/2, e.w, e.h);
    if (e.hp <= 0) {
      dropCoin(e.x, e.y);
      enemies.splice(i,1);
    } else if (e.x < player.x + player.r && Math.abs(e.y - player.y) < e.h/2+player.r) {
      player.hp -= 5;
      enemies.splice(i,1);
      if (player.hp <= 0) alert("Defeated! Refresh to restart.");
    }
  });

  coins.forEach((c,i) => {
    ctx.fillStyle = "yellow";
    ctx.beginPath();
    ctx.arc(c.x,c.y,c.r,0,Math.PI*2);
    ctx.fill();
    if (Math.hypot(c.x-player.x, c.y-player.y) < player.r + c.r) {
      coinCount++;
      coins.splice(i,1);
    }
  });

  if (enemies.length === 0 && coins.length === 0) {
    level++;
    for (let i=0; i<3+level; i++) setTimeout(spawnEnemy, i*800);
  }

  updateHUD();
  requestAnimationFrame(gameLoop);
}
gameLoop();

canvas.addEventListener("touchstart", () => attack());
canvas.addEventListener("click", () => attack());
