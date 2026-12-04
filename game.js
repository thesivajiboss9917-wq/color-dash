
(() => {
  "use strict";

  // COLOR DASH v1.3 - OFFLINE CHALLENGE EDITION

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("bestScore");
  const finalEl = document.getElementById("finalScore");
  const bestMessage = document.getElementById("bestMessage");

  const startScreen = document.getElementById("startScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");
  const startButton = document.getElementById("startButton");
  const restartButton = document.getElementById("restartButton");

  const COLORS = ["#00E5FF", "#FF32CB", "#B5FF36", "#FFB52E"];

  const LEVELS = [
    { name: "BEGINNER", target: 10, speed: 190 },
    { name: "RISING", target: 25, speed: 215 },
    { name: "PRO", target: 45, speed: 245 },
    { name: "EXPERT", target: 70, speed: 275 },
    { name: "LEGEND", target: 100, speed: 310 }
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;

  let running = false;
  let paused = false;
  let soundOn = true;

  let score = 0;
  let best = 0;
  let level = 0;

  let player = null;
  let obstacles = [];
  let particles = [];
  let stars = [];

  let spawnTimer = 0;
  let elapsed = 0;
  let lastTime = 0;
  let animationTime = 0;
  let levelBannerTime = 0;
  let levelBannerText = "";

  let audioContext = null;

  let touchStartX = 0;
  let touchStartY = 0;
  let isSwiping = false;

  const rand = (min, max) => Math.random() * (max - min) + min;

  // ---------- OFFLINE STORAGE ----------

  function storageGet(key, fallback = "") {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (e) {}
  }

  function getToday() {
    const d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  }

  best = Number(storageGet("colorDashBest", "0")) || 0;
  bestEl.textContent = best;

  // Daily target changes according to the phone's date.
  const today = getToday();
  const dateNumber = Number(today.replaceAll("-", ""));
  const dailyTarget = 25 + (dateNumber % 16);

  let dailyCompleted =
    storageGet("colorDashDailyCompleted", "") === today;

  // ---------- EXTRA GAME UI ----------

  const gameArea = document.getElementById("game-area");
  gameArea.style.position = "relative";

  const controls = document.createElement("div");

  controls.style.cssText = `
    position:absolute;
    top:12px;
    right:12px;
    z-index:20;
    display:flex;
    gap:8px;
  `;

  function makeButton(label) {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = `
      width:42px;
      height:42px;
      border:1px solid rgba(0,229,255,.7);
      border-radius:13px;
      background:rgba(10,12,35,.92);
      color:#00E5FF;
      font-size:18px;
      font-weight:bold;
      box-shadow:0 0 14px rgba(0,229,255,.25);
      touch-action:manipulation;
      -webkit-tap-highlight-color:transparent;
    `;
    return b;
  }

  const pauseButton = makeButton("Ⅱ");
  const soundButton = makeButton("🔊");

  controls.append(pauseButton, soundButton);
  gameArea.appendChild(controls);

  const infoPanel = document.createElement("div");

  infoPanel.style.cssText = `
    position:absolute;
    top:12px;
    left:12px;
    z-index:10;
    padding:9px 11px;
    max-width:calc(100% - 125px);
    border:1px solid rgba(0,229,255,.3);
    border-radius:12px;
    background:rgba(9,10,32,.82);
    color:white;
    font-family:Arial,sans-serif;
    font-size:10px;
    line-height:1.7;
    pointer-events:none;
  `;

  gameArea.appendChild(infoPanel);

  const pauseOverlay = document.createElement("div");

  pauseOverlay.style.cssText = `
    position:absolute;
    inset:0;
    z-index:25;
    display:none;
    align-items:center;
    justify-content:center;
    flex-direction:column;
    background:rgba(5,5,25,.85);
    color:white;
    font-family:Arial,sans-serif;
    text-align:center;
  `;

  pauseOverlay.innerHTML = `
    <div style="font-size:34px;font-weight:900;letter-spacing:4px;
      color:#00E5FF;text-shadow:0 0 20px #00E5FF">PAUSED</div>
    <div style="margin-top:12px;font-size:13px;color:#aaa">
      TAKE A BREATHER!
    </div>
    <button id="resumeGameButton" style="
      margin-top:28px;padding:14px 35px;border:1px solid #00E5FF;
      border-radius:30px;background:#10152e;color:#00E5FF;
      font-weight:bold;font-size:15px">
      RESUME GAME ▶
    </button>
  `;

  gameArea.appendChild(pauseOverlay);

  const resumeButton = pauseOverlay.querySelector("#resumeGameButton");

  // ---------- UI UPDATE ----------

  function updateInfo() {
    const levelName = LEVELS[level].name;
    const nextTarget = LEVELS[level].target;

    const missionText =
      level === LEVELS.length - 1
        ? "FINAL LEVEL"
        : `Next level: ${nextTarget}`;

    const dailyText = dailyCompleted
      ? "DAILY: COMPLETED ✓"
      : `DAILY: ${dailyTarget} points`;

    infoPanel.innerHTML = `
      <div style="color:#00E5FF;font-weight:bold;letter-spacing:1px">
        LEVEL ${level + 1} · ${levelName}
      </div>
      <div style="color:#ddd">${missionText}</div>
      <div style="color:#FFB52E">${dailyText}</div>
    `;
  }

  updateInfo();

  // ---------- RESIZE ----------

  function resize() {
    const rect = canvas.getBoundingClientRect();

    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);

    dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (player) {
      player.x = Math.max(
        player.radius,
        Math.min(width - player.radius, player.x)
      );
      player.targetX = Math.max(
        player.radius,
        Math.min(width - player.radius, player.targetX)
      );
      player.y = height * 0.77;
    }

    createStars();
    draw();
  }

  window.addEventListener("resize", resize);

  // ---------- BACKGROUND STARS ----------

  function createStars() {
    stars = [];

    for (let i = 0; i < 55; i++) {
      stars.push({
        x: rand(0, width),
        y: rand(0, height),
        size: rand(0.5, 2),
        speed: rand(8, 30),
        alpha: rand(0.15, 0.65)
      });
    }
  }

  // ---------- SOUND ----------

  function sound(frequency, duration = 0.12, type = "sine") {
    if (!soundOn) return;

    try {
      if (!audioContext) {
        const AudioContext =
          window.AudioContext || window.webkitAudioContext;

        if (!AudioContext) return;

        audioContext = new AudioContext();
      }

      if (audioContext.state === "suspended") {
        audioContext.resume();
      }

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = type;
      oscillator.frequency.value = frequency;

      gain.gain.setValueAtTime(0.08, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
      );

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch (e) {}
  }

  soundButton.addEventListener("click", (event) => {
    event.stopPropagation();

    soundOn = !soundOn;
    soundButton.textContent = soundOn ? "🔊" : "🔇";

    if (soundOn) sound(700, 0.1);
  });

  // ---------- PAUSE / RESUME ----------

  function pauseGame() {
    if (!running || paused) return;

    paused = true;
    pauseOverlay.style.display = "flex";
    pauseButton.textContent = "▶";
  }

  function resumeGame() {
    if (!running || !paused) return;

    paused = false;
    pauseOverlay.style.display = "none";
    pauseButton.textContent = "Ⅱ";

    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  pauseButton.addEventListener("click", (event) => {
    event.stopPropagation();

    if (paused) {
      resumeGame();
    } else {
      pauseGame();
    }
  });

  resumeButton.addEventListener("click", resumeGame);

  // ---------- RESET ----------

  function resetGame() {
    score = 0;
    level = 0;
    elapsed = 0;
    animationTime = 0;
    spawnTimer = 0.7;
    levelBannerTime = 0;

    obstacles = [];
    particles = [];
    paused = false;

    player = {
      x: width / 2,
      targetX: width / 2,
      y: height * 0.77,
      radius: 13,
      glow: 0
    };

    scoreEl.textContent = "0";
    pauseOverlay.style.display = "none";
    pauseButton.textContent = "Ⅱ";

    updateInfo();
  }

  // ---------- START ----------

  function startGame() {
    resetGame();

    startScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");

    running = true;
    lastTime = performance.now();

    sound(520, 0.18);

    requestAnimationFrame(loop);
  }

  // ---------- PLAYER SWIPE ----------

  function movePlayer(direction) {
    if (!running || paused || !player) return;

    const moveDistance = width * 0.23;

    player.targetX = Math.max(
      player.radius + 8,
      Math.min(
        width - player.radius - 8,
        player.targetX + direction * moveDistance
      )
    );

    player.glow = 1;

    sound(direction < 0 ? 430 : 580, 0.07);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!running || paused) return;

    event.preventDefault();

    touchStartX = event.clientX;
    touchStartY = event.clientY;
    isSwiping = true;
  });

  canvas.addEventListener("pointerup", (event) => {
    if (!running || paused || !isSwiping) return;

    event.preventDefault();
    isSwiping = false;

    const dx = event.clientX - touchStartX;
    const dy = event.clientY - touchStartY;

    if (Math.abs(dx) > 25 && Math.abs(dx) > Math.abs(dy) * 0.8) {
      movePlayer(dx < 0 ? -1 : 1);
    }
  });

  canvas.addEventListener("pointercancel", () => {
    isSwiping = false;
  });

  // ---------- PARTICLES ----------

  function createParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(35, 150);

      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(0.25, 0.65),
        maxLife: 0.65,
        size: rand(2, 4),
        color
      });
    }
  }

  // ---------- LEVEL PROGRESSION ----------

  function checkLevel() {
    while (
      level < LEVELS.length - 1 &&
      score >= LEVELS[level].target
    ) {
      level++;

      levelBannerText = "LEVEL " + (level + 1) + " — " + LEVELS[level].name;
      levelBannerTime = 2.0;

      sound(880, 0.16);
      createParticles(player.x, player.y, "#FFB52E", 20);

      updateInfo();
    }
  }

  // ---------- DAILY CHALLENGE ----------

  function checkDailyChallenge() {
    if (dailyCompleted || score < dailyTarget) return;

    dailyCompleted = true;
    storageSet("colorDashDailyCompleted", today);

    // Bonus points are awarded once per daily challenge.
    score += 25;
    scoreEl.textContent = score;

    levelBannerText = "DAILY CHALLENGE COMPLETE! +25";
    levelBannerTime = 3;

    sound(1050, 0.25);
    createParticles(player.x, player.y, "#FFB52E", 35);

    checkLevel();
    updateInfo();
  }

  // ---------- OBSTACLES ----------

  function spawnObstacle() {
    const obstacleWidth = Math.min(95, width * 0.24);

    obstacles.push({
      x: rand(8, Math.max(9, width - obstacleWidth - 8)),
      y: -35,
      width: obstacleWidth,
      height: 23,
      color: Math.floor(rand(0, COLORS.length)),
      speed: LEVELS[level].speed,
      scored: false
    });
  }

  // ---------- GAME OVER ----------

  function endGame() {
    if (!running) return;

    running = false;
    paused = false;
    pauseOverlay.style.display = "none";

    sound(120, 0.35, "sawtooth");

    createParticles(player.x, player.y, COLORS[0], 28);

    if (score > best) {
      best = score;
      storageSet("colorDashBest", best);

      bestEl.textContent = best;
      bestMessage.textContent = "NEW PERSONAL BEST!";
    } else {
      bestMessage.textContent = "KEEP TRYING!";
    }

    finalEl.textContent = score;
    gameOverScreen.classList.remove("hidden");

    draw();
  }

  // ---------- UPDATE ----------

  function update(dt) {
    if (!running || paused) return;

    elapsed += dt;
    animationTime += dt;

    if (levelBannerTime > 0) {
      levelBannerTime -= dt;
    }

    player.x +=
      (player.targetX - player.x) *
      Math.min(1, dt * 12);

    player.glow = Math.max(0, player.glow - dt * 3);

    spawnTimer -= dt;

    if (spawnTimer <= 0) {
      spawnObstacle();

      spawnTimer = Math.max(
        0.68,
        1.35 - elapsed * 0.008 - level * 0.06
      );
    }

    const speedMultiplier = 1 + Math.min(elapsed * 0.035, 0.65);

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];

      o.y += o.speed * speedMultiplier * dt;

      const overlaps =
        player.x + player.radius > o.x &&
        player.x - player.radius < o.x + o.width &&
        player.y + player.radius > o.y &&
        player.y - player.radius < o.y + o.height;

      if (overlaps) {
        endGame();
        return;
      }

      if (!o.scored && o.y > player.y + player.radius) {
        o.scored = true;
        score++;

        scoreEl.textContent = score;

        sound(760, 0.07);
        createParticles(player.x, player.y, COLORS[0], 4);

        checkLevel();
        checkDailyChallenge();
      }

      if (o.y > height + 40) {
        obstacles.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.vx *= 0.97;
      p.vy *= 0.97;

      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }

    for (const star of stars) {
      star.y += star.speed * dt;

      if (star.y > height) {
        star.y = 0;
        star.x = rand(0, width);
      }
    }
  }

  // ---------- DRAW BACKGROUND ----------

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, width, height);

    gradient.addColorStop(0, "#080817");
    gradient.addColorStop(0.5, "#11102D");
    gradient.addColorStop(1, "#09091C");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(100,100,255,0.075)";
    ctx.lineWidth = 1;

    const offset = (animationTime * 12) % 35;

    for (let x = 0; x < width; x += 35) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = -35 + offset; y < height; y += 35) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    for (const star of stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = "#B9C8FF";

      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  // ---------- DRAW OBSTACLES ----------

  function drawObstacles() {
    for (const o of obstacles) {
      const color = COLORS[o.color];

      ctx.save();
      ctx.shadowBlur = 20;
      ctx.shadowColor = color;

      const gradient = ctx.createLinearGradient(
        o.x, o.y, o.x, o.y + o.height
      );

      gradient.addColorStop(0, "#FFFFFF");
      gradient.addColorStop(0.25, color);
      gradient.addColorStop(1, color);

      ctx.fillStyle = gradient;

      ctx.beginPath();
      ctx.roundRect(o.x, o.y, o.width, o.height, 7);
      ctx.fill();

      ctx.restore();
    }
  }

  // ---------- DRAW PLAYER ----------

  function drawPlayer() {
    if (!player) return;

    const color = COLORS[0];

    ctx.save();
    ctx.shadowBlur = 25 + player.glow * 20;
    ctx.shadowColor = color;

    const gradient = ctx.createRadialGradient(
      player.x - 4,
      player.y - 5,
      2,
      player.x,
      player.y,
      player.radius
    );

    gradient.addColorStop(0, "#FFFFFF");
    gradient.addColorStop(0.35, color);
    gradient.addColorStop(1, color);

    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(0,229,255,.55)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(
      player.x,
      player.y,
      player.radius + 5 + Math.sin(animationTime * 5) * 2,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    ctx.restore();
  }

  // ---------- DRAW PARTICLES ----------

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = p.color;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  // ---------- LEVEL-UP BANNER ----------

  function drawBanner() {
    if (levelBannerTime <= 0 || !levelBannerText) return;

    const alpha = Math.min(1, levelBannerTime * 2);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.font = "bold 16px Arial";
    ctx.shadowBlur = 18;
    ctx.shadowColor = "#00E5FF";
    ctx.fillStyle = "#FFFFFF";

    ctx.fillText(levelBannerText, width / 2, height * 0.38);

    ctx.restore();
  }

  // ---------- DRAW ----------

  function draw() {
    if (!width || !height) return;

    ctx.clearRect(0, 0, width, height);

    drawBackground();
    drawObstacles();
    drawParticles();
    drawPlayer();
    drawBanner();
  }

  // ---------- GAME LOOP ----------

  function loop(timestamp) {
    if (!running || paused) {
      draw();
      return;
    }

    const dt = Math.min((timestamp - lastTime) / 1000, 0.033);

    lastTime = timestamp;

    update(dt);
    draw();

    if (running && !paused) {
      requestAnimationFrame(loop);
    }
  }

  // ---------- BUTTON EVENTS ----------

  startButton.addEventListener("click", startGame);
  restartButton.addEventListener("click", startGame);

  document.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  document.addEventListener("selectstart", (e) => {
    e.preventDefault();
  });

  // ---------- INITIALIZE ----------

  resize();
  resetGame();
  draw();

})();
