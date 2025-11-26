// ==========================================
// VINYL RUNNER - Main Game File
// ==========================================

// Canvas Setup
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Load Images
const images = {
    player: new Image(),
    background: new Image(),
    loaded: false,
    bgLoaded: false
};

images.player.src = 'vinyl_player.png';
images.player.onload = () => {
    images.loaded = true;
};

images.background.src = 'background4.png';
images.background.onload = () => {
    images.bgLoaded = true;
};

// Game State
const gameState = {
    isRunning: false,
    isPaused: false,
    score: 0,
    highScore: parseInt(localStorage.getItem('vinylRunnerHighScore')) || 0,
    combo: 1,
    consecutiveNotes: 0,
    gameSpeed: 1
};

// Configuration
const CONFIG = {
    GRAVITY: 0.6,
    JUMP_FORCE: -12,
    GROUND_Y: 0.65, // 65% down the canvas to match wooden floor
    GAME_SPEED: 4,
    NOTE_SPAWN_INTERVAL: 1500, // ms
    OBSTACLE_SPAWN_INTERVAL: 2500,
    PLATFORM_SPAWN_INTERVAL: 1200, // ms - more frequent platforms

    // Note values
    NOTES: {
        WHOLE: { points: 100, symbol: '𝅝', color: '#1DB954' },
        HALF: { points: 50, symbol: '𝅗𝅥', color: '#1ed760' },
        EIGHTH: { points: 25, symbol: '𝅘𝅥𝅮', color: '#1aa34a' }
    },

    // Power-ups
    POWERUPS: {
        HEADPHONES: { duration: 5000, symbol: '🎧' },
        SHUFFLE: { duration: 3000, symbol: '🔀' }
    }
};

// Player Object
const player = {
    x: 100,
    y: 0,
    width: 120,
    height: 120,
    velocityY: 0,
    isJumping: false,
    jumpsRemaining: 2,
    maxJumps: 2,
    isInvincible: false,
    invincibleTimer: 0,

    update(deltaTime) {
        // Apply gravity
        this.velocityY += CONFIG.GRAVITY;
        this.y += this.velocityY;

        // Ground collision
        const groundY = canvas.height * CONFIG.GROUND_Y - this.height;
        if (this.y >= groundY) {
            this.y = groundY;
            this.velocityY = 0;
            this.isJumping = false;
            this.jumpsRemaining = this.maxJumps; // Reset jumps when landing
        }

        // Update invincibility
        if (this.isInvincible) {
            this.invincibleTimer -= deltaTime;
            if (this.invincibleTimer <= 0) {
                this.isInvincible = false;
            }
        }
    },

    jump() {
        if (this.jumpsRemaining > 0) {
            this.velocityY = CONFIG.JUMP_FORCE;
            this.isJumping = true;
            this.jumpsRemaining--;
            playSound(this.jumpsRemaining === 0 ? 'doubleJump' : 'jump');
        }
    },

    draw() {
        ctx.save();

        // Invincibility effect
        if (this.isInvincible) {
            ctx.globalAlpha = 0.7 + Math.sin(Date.now() / 100) * 0.3;

            // Add golden glow when invincible
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 20;
        }

        // Bounce animation when jumping
        const bounceOffset = this.isJumping ? Math.sin(Date.now() / 100) * 3 : 0;

        // Draw the vinyl player sprite
        if (images.loaded) {
            // Add slight rotation when jumping for more dynamic feel
            const rotation = this.isJumping ? Math.sin(Date.now() / 200) * 0.1 : 0;

            ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
            ctx.rotate(rotation);

            // Draw image centered
            ctx.drawImage(
                images.player,
                -this.width / 2,
                -this.height / 2 + bounceOffset,
                this.width,
                this.height
            );

            ctx.rotate(-rotation);
            ctx.translate(-(this.x + this.width / 2), -(this.y + this.height / 2));
        } else {
            // Fallback: draw simple circle while image loads
            ctx.fillStyle = '#ff69b4';
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    },

    getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }
};

// Parallax Background Layers
class ParallaxLayer {
    constructor(speed, yPosition, color, height, useImage = false) {
        this.speed = speed;
        this.yPosition = yPosition;
        this.color = color;
        this.height = height;
        this.offset = 0;
        this.useImage = useImage;
    }

    update(deltaTime) {
        this.offset -= this.speed * CONFIG.GAME_SPEED * gameState.gameSpeed * (deltaTime / 16.67);

        // For seamless looping, reset when one full width has scrolled
        if (this.useImage && images.bgLoaded) {
            if (this.offset <= -canvas.width) {
                this.offset = 0;
            }
        } else {
            if (this.offset <= -canvas.width) {
                this.offset = 0;
            }
        }
    }

    draw() {
        if (this.useImage && images.bgLoaded) {
            // Draw image background with seamless scrolling
            for (let i = 0; i < 3; i++) {
                const x = this.offset + (i * canvas.width);
                ctx.drawImage(
                    images.background,
                    x,
                    this.yPosition,
                    canvas.width,
                    this.height
                );
            }
        } else {
            // Fallback: draw solid color
            ctx.fillStyle = this.color;
            for (let i = 0; i < 2; i++) {
                const x = this.offset + (i * canvas.width);
                ctx.fillRect(x, this.yPosition, canvas.width, this.height);
            }
        }
    }
}

// Equalizer bars for background
class EqualizerBar {
    constructor(x) {
        this.x = x;
        this.maxHeight = 100;
        this.height = Math.random() * this.maxHeight;
        this.speed = 0.1 + Math.random() * 0.2;
        this.phase = Math.random() * Math.PI * 2;
    }

    update() {
        this.phase += this.speed;
        this.height = (Math.sin(this.phase) * 0.5 + 0.5) * this.maxHeight;
    }

    draw() {
        const gradient = ctx.createLinearGradient(0, canvas.height - this.height, 0, canvas.height);
        gradient.addColorStop(0, '#1DB954');
        gradient.addColorStop(1, 'rgba(29, 185, 84, 0.2)');

        ctx.fillStyle = gradient;
        ctx.fillRect(this.x, canvas.height - this.height, 20, this.height);
    }
}

// Note Collectible
class Note {
    constructor(type) {
        this.type = type;
        this.config = CONFIG.NOTES[type];
        this.x = canvas.width;
        this.y = canvas.height * CONFIG.GROUND_Y - 80 - Math.random() * 150;
        this.width = 40;
        this.height = 40;
        this.speed = CONFIG.GAME_SPEED;
        this.collected = false;
        this.bobPhase = Math.random() * Math.PI * 2;
    }

    update(deltaTime) {
        this.x -= this.speed * gameState.gameSpeed * (deltaTime / 16.67);
        this.bobPhase += 0.1;
    }

    draw() {
        if (this.collected) return;

        // Bob animation
        const bobOffset = Math.sin(this.bobPhase) * 5;
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2 + bobOffset;

        // Glow effect
        ctx.save();
        ctx.shadowColor = this.config.color;
        ctx.shadowBlur = 20;

        // Draw custom note shape based on type
        ctx.fillStyle = this.config.color;

        if (this.type === 'WHOLE') {
            // Whole note - hollow oval
            ctx.beginPath();
            ctx.ellipse(centerX, centerY, 15, 12, -0.3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 3;
            ctx.strokeStyle = this.config.color;
            ctx.stroke();
        } else if (this.type === 'HALF') {
            // Half note - hollow oval with stem
            ctx.beginPath();
            ctx.ellipse(centerX - 5, centerY, 12, 10, -0.3, 0, Math.PI * 2);
            ctx.lineWidth = 3;
            ctx.strokeStyle = this.config.color;
            ctx.stroke();
            // Stem
            ctx.fillRect(centerX + 6, centerY - 25, 3, 25);
        } else if (this.type === 'EIGHTH') {
            // Eighth note - filled oval with stem and flag
            ctx.beginPath();
            ctx.ellipse(centerX - 5, centerY, 12, 10, -0.3, 0, Math.PI * 2);
            ctx.fill();
            // Stem
            ctx.fillRect(centerX + 6, centerY - 30, 3, 30);
            // Flag
            ctx.beginPath();
            ctx.moveTo(centerX + 9, centerY - 30);
            ctx.quadraticCurveTo(centerX + 18, centerY - 25, centerX + 12, centerY - 15);
            ctx.fill();
        }

        // Add sparkle effect
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(centerX - 8, centerY - 8, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }
}

// Obstacle
class Obstacle {
    constructor(type = 'piano') {
        this.type = type;
        this.x = canvas.width;
        this.y = canvas.height * CONFIG.GROUND_Y - 60;
        this.width = 50;
        this.height = 60;
        this.speed = CONFIG.GAME_SPEED;
    }

    update(deltaTime) {
        this.x -= this.speed * gameState.gameSpeed * (deltaTime / 16.67);
    }

    draw() {
        // Simple obstacle representation
        ctx.fillStyle = '#8b4513'; // Brown for piano
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Piano keys
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 4; i++) {
            ctx.fillRect(this.x + 5 + i * 10, this.y + 10, 8, 20);
        }

        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fillRect(this.x, this.y + this.height, this.width, 5);
    }

    getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }
}

// Platform
class Platform {
    constructor(height = 'medium') {
        this.x = canvas.width;

        // Different platform heights
        const heights = {
            low: 0.55,
            medium: 0.45,
            high: 0.35
        };

        this.yPercent = heights[height] || heights.medium;
        this.y = canvas.height * this.yPercent;
        this.width = 100 + Math.random() * 50; // Random width between 100-150
        this.height = 20;
        this.speed = CONFIG.GAME_SPEED;
    }

    update(deltaTime) {
        this.x -= this.speed * gameState.gameSpeed * (deltaTime / 16.67);
    }

    draw() {
        // Platform body - bright wooden plank style
        const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        gradient.addColorStop(0, '#ff8c42');
        gradient.addColorStop(1, '#d2691e');
        ctx.fillStyle = gradient;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Strong border
        ctx.strokeStyle = '#8b4513';
        ctx.lineWidth = 3;
        ctx.strokeRect(this.x, this.y, this.width, this.height);

        // Wood grain lines
        ctx.strokeStyle = '#a0522d';
        ctx.lineWidth = 2;
        for (let i = 1; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(this.x, this.y + (i * this.height / 4));
            ctx.lineTo(this.x + this.width, this.y + (i * this.height / 4));
            ctx.stroke();
        }

        // Shadow below
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(this.x, this.y + this.height, this.width, 8);
    }

    getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }

    // Check if player can land on platform
    checkLanding(playerBounds, playerVelocityY) {
        // Player must be falling and coming from above
        if (playerVelocityY <= 0) return false;

        const wasAbove = playerBounds.y + playerBounds.height <= this.y + 10;
        const isNowColliding = playerBounds.x < this.x + this.width &&
            playerBounds.x + playerBounds.width > this.x &&
            playerBounds.y + playerBounds.height >= this.y &&
            playerBounds.y + playerBounds.height <= this.y + this.height;

        return wasAbove && isNowColliding;
    }
}

// Particle Effect
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 5;
        this.vy = (Math.random() - 0.5) * 5;
        this.life = 1.0;
        this.decay = 0.02;
        this.color = color;
        this.size = 5 + Math.random() * 5;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    isDead() {
        return this.life <= 0;
    }
}

// Game Arrays
let backgroundLayers = [];
let equalizerBars = [];
let notes = [];
let obstacles = [];
let platforms = [];
let particles = [];

// Timers
let lastNoteSpawn = 0;
let lastObstacleSpawn = 0;
let lastPlatformSpawn = 0;
let lastFrameTime = 0;

// Initialize game
function init() {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Create background layers
    backgroundLayers = [
        new ParallaxLayer(1, 0, '#1a1a1a', canvas.height, true), // Image background
    ];

    // Input handlers
    window.addEventListener('keydown', handleKeyDown);
    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('touchstart', handleTouch);

    // UI handlers
    document.getElementById('start-btn').addEventListener('click', startGame);
    document.getElementById('restart-btn').addEventListener('click', restartGame);
    document.getElementById('share-btn').addEventListener('click', shareScore);

    // Display high score
    updateHighScoreDisplay();
}

function resizeCanvas() {
    const container = document.getElementById('game-container');
    const rect = container.getBoundingClientRect();

    // Maintain 16:9 aspect ratio
    const aspectRatio = 16 / 9;
    let width = rect.width;
    let height = width / aspectRatio;

    if (height > rect.height) {
        height = rect.height;
        width = height * aspectRatio;
    }

    canvas.width = width;
    canvas.height = height;
}

// Input handling
function handleKeyDown(e) {
    if (!gameState.isRunning) return;

    if (e.code === 'Space') {
        e.preventDefault();
        player.jump();
    }
}

function handleClick(e) {
    if (gameState.isRunning) {
        player.jump();
    }
}

function handleTouch(e) {
    e.preventDefault();
    if (gameState.isRunning) {
        player.jump();
    }
}

// Game loop
function gameLoop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const deltaTime = timestamp - lastFrameTime;
    lastFrameTime = timestamp;

    if (gameState.isRunning && !gameState.isPaused) {
        update(deltaTime);
        draw();
    }

    requestAnimationFrame(gameLoop);
}

function update(deltaTime) {
    // Update background
    backgroundLayers.forEach(layer => layer.update(deltaTime));

    // Update player
    player.update(deltaTime);

    // Get current time for spawning
    const currentTime = performance.now();

    // Spawn notes
    if (currentTime - lastNoteSpawn > CONFIG.NOTE_SPAWN_INTERVAL) {
        spawnNote();
        lastNoteSpawn = currentTime;
    }

    // Spawn obstacles
    if (currentTime - lastObstacleSpawn > CONFIG.OBSTACLE_SPAWN_INTERVAL) {
        spawnObstacle();
        lastObstacleSpawn = currentTime;
    }

    // Spawn platforms
    if (currentTime - lastPlatformSpawn > CONFIG.PLATFORM_SPAWN_INTERVAL) {
        spawnPlatform();
        lastPlatformSpawn = currentTime;
    }

    // Update platforms
    platforms = platforms.filter(platform => {
        platform.update(deltaTime);

        // Check if player lands on platform
        if (platform.checkLanding(player.getBounds(), player.velocityY)) {
            player.y = platform.y - player.height;
            player.velocityY = 0;
            player.isJumping = false;
            player.jumpsRemaining = player.maxJumps; // Reset jumps when landing on platform
        }

        return !platform.isOffScreen();
    });

    // Update notes
    notes = notes.filter(note => {
        note.update(deltaTime);

        // Collision detection
        if (!note.collected && checkCollision(player.getBounds(), note.getBounds())) {
            collectNote(note);
            return false;
        }

        // Remove if off screen and reduce combo
        if (note.isOffScreen() && !note.collected) {
            resetCombo();
        }

        return !note.isOffScreen();
    });

    // Update obstacles
    obstacles = obstacles.filter(obstacle => {
        obstacle.update(deltaTime);

        // Collision detection
        if (!player.isInvincible && checkCollision(player.getBounds(), obstacle.getBounds())) {
            gameOver();
            return false;
        }

        return !obstacle.isOffScreen();
    });

    // Update particles
    particles = particles.filter(particle => {
        particle.update();
        return !particle.isDead();
    });

    // Update UI
    updateUI();
}

function draw() {
    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw background layers
    backgroundLayers.forEach(layer => layer.draw());

    // Draw game objects
    platforms.forEach(platform => platform.draw());
    notes.forEach(note => note.draw());
    obstacles.forEach(obstacle => obstacle.draw());
    player.draw();
    particles.forEach(particle => particle.draw());
}

function spawnNote() {
    const types = Object.keys(CONFIG.NOTES);
    const randomType = types[Math.floor(Math.random() * types.length)];
    notes.push(new Note(randomType));
}

function spawnObstacle() {
    obstacles.push(new Obstacle());
}

function spawnPlatform() {
    const heights = ['low', 'medium', 'high'];
    const randomHeight = heights[Math.floor(Math.random() * heights.length)];
    platforms.push(new Platform(randomHeight));
}

function collectNote(note) {
    note.collected = true;

    // Add score with combo multiplier
    const points = note.config.points * gameState.combo;
    gameState.score += points;

    // Increase combo
    gameState.consecutiveNotes++;
    if (gameState.consecutiveNotes % 5 === 0) {
        gameState.combo = Math.min(gameState.combo + 1, 5);
        playSound('combo');
    }

    // Create particles
    createParticles(note.x + note.width / 2, note.y + note.height / 2, note.config.color);

    playSound('collect');
}

function resetCombo() {
    gameState.combo = 1;
    gameState.consecutiveNotes = 0;
}

function createParticles(x, y, color) {
    for (let i = 0; i < 10; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
        rect1.x + rect1.width > rect2.x &&
        rect1.y < rect2.y + rect2.height &&
        rect1.y + rect1.height > rect2.y;
}

// Game state functions
function startGame() {
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-ui').classList.remove('hidden');

    gameState.isRunning = true;
    gameState.score = 0;
    gameState.combo = 1;
    gameState.consecutiveNotes = 0;

    notes = [];
    obstacles = [];
    platforms = [];
    particles = [];

    player.y = canvas.height * CONFIG.GROUND_Y - player.height;
    player.velocityY = 0;
    player.isJumping = false;
    player.jumpsRemaining = player.maxJumps;

    const now = performance.now();
    lastNoteSpawn = now;
    lastObstacleSpawn = now;
    lastPlatformSpawn = now;
}

function gameOver() {
    gameState.isRunning = false;

    // Update high score
    if (gameState.score > gameState.highScore) {
        gameState.highScore = gameState.score;
        localStorage.setItem('vinylRunnerHighScore', gameState.highScore);
        document.getElementById('new-high-score').classList.remove('hidden');
    } else {
        document.getElementById('new-high-score').classList.add('hidden');
    }

    document.getElementById('final-score').textContent = gameState.score;
    document.getElementById('game-over-screen').classList.remove('hidden');
    document.getElementById('game-ui').classList.add('hidden');
}

function restartGame() {
    document.getElementById('game-over-screen').classList.add('hidden');
    startGame();
}

function shareScore() {
    const text = `I scored ${gameState.score} points in Vinyl Runner! 🎵`;

    if (navigator.share) {
        navigator.share({
            title: 'Vinyl Runner',
            text: text
        });
    } else {
        // Fallback: copy to clipboard
        navigator.clipboard.writeText(text).then(() => {
            alert('Score copied to clipboard!');
        });
    }
}

function updateUI() {
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('combo').textContent = `x${gameState.combo}`;
}

function updateHighScoreDisplay() {
    document.getElementById('display-high-score').textContent = gameState.highScore;
}

// Simple sound system (placeholder)
function playSound(type) {
    // Audio context would go here
    // For now, this is a placeholder for future sound integration
    console.log(`Playing sound: ${type}`);
}

// Start the game
let timestamp = Date.now();
init();
gameLoop(timestamp);