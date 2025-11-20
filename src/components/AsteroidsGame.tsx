import React, { useRef, useEffect, useState } from 'react';

const AsteroidsGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameRunning, setGameRunning] = useState(true);
  const [finalScore, setFinalScore] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    
    let animationFrameId: number;
    let gameInitialized = false;

    // Audio context for sound effects
    let audioContext: AudioContext | null = null;
    
    const initAudio = () => {
      if (!audioContext) {
        audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
    };

    const playShootSound = () => {
      initAudio();
      if (!audioContext) return;
      
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.1);
    };

    const playHitSound = () => {
      initAudio();
      if (!audioContext) return;
      
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(200, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(50, audioContext.currentTime + 0.3);
      
      gainNode.gain.setValueAtTime(0.4, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    };;

    // Game state
    let gameRunning = true;
    let score = 0;
    let lives = 3;
    
    // Input handling
    const keys: { [key: string]: boolean } = {};
    
    const handleKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
    };
    
    const handleKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
      if (e.code === 'Space' && !gameRunning) {
        restartGame();
      }
    };

    // Prevent spacebar scrolling
    const preventSpaceScroll = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    window.addEventListener('keydown', preventSpaceScroll);

    // Stars for galaxy background
    const stars: Array<{x: number, y: number, size: number, brightness: number}> = [];
    for (let i = 0; i < 300; i++) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 2,
        brightness: Math.random()
      });
    }

    // Player ship
    const player = {
      x: canvas.width / 2,
      y: canvas.height / 2,
      angle: 0,
      vx: 0,
      vy: 0,
      size: 10,
      thrust: 0.2,
      friction: 0.98,
      maxSpeed: 8
    };

    // Bullets array
    const bullets: Array<{x: number, y: number, vx: number, vy: number, life: number}> = [];
    let lastShot = 0;
    const shotCooldown = 150;

    // Asteroids array
    const asteroids: Array<{x: number, y: number, vx: number, vy: number, size: number, angle: number, rotation: number}> = [];

    // Create initial asteroids
    function createAsteroid(x?: number, y?: number, size?: number) {
      return {
        x: x || Math.random() * canvas.width,
        y: y || Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        size: size || (Math.random() * 30 + 20),
        angle: 0,
        rotation: (Math.random() - 0.5) * 0.1
      };
    }

    // Initialize asteroids
    for (let i = 0; i < 8; i++) {
      let asteroid;
      do {
        asteroid = createAsteroid();
      } while (Math.hypot(asteroid.x - player.x, asteroid.y - player.y) < 100);
      asteroids.push(asteroid);
    }

    function drawStars() {
      ctx.fillStyle = 'white';
      stars.forEach(star => {
        ctx.globalAlpha = star.brightness;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      });
      ctx.globalAlpha = 1;
    }

    function drawPlayer() {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(player.size, 0);
      ctx.lineTo(-player.size, player.size / 2);
      ctx.lineTo(-player.size / 2, 0);
      ctx.lineTo(-player.size, -player.size / 2);
      ctx.closePath();
      ctx.stroke();
      
      // Thrust effect
      if (keys['ArrowUp']) {
        ctx.strokeStyle = 'orange';
        ctx.beginPath();
        ctx.moveTo(-player.size, 0);
        ctx.lineTo(-player.size * 1.5, 0);
        ctx.stroke();
      }
      
      ctx.restore();
    }

    function drawBullets() {
      ctx.fillStyle = 'yellow';
      bullets.forEach(bullet => {
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, 2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function drawAsteroids() {
      ctx.strokeStyle = 'gray';
      ctx.lineWidth = 2;
      asteroids.forEach(asteroid => {
        ctx.save();
        ctx.translate(asteroid.x, asteroid.y);
        ctx.rotate(asteroid.angle);
        
        ctx.beginPath();
        const points = 8;
        for (let i = 0; i < points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const radius = asteroid.size + Math.sin(angle * 3) * (asteroid.size * 0.2);
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.closePath();
        ctx.stroke();
        
        ctx.restore();
      });
    }

    function updatePlayer() {
      if (keys['ArrowLeft']) {
        player.angle -= 0.15;
      }
      if (keys['ArrowRight']) {
        player.angle += 0.15;
      }
      if (keys['ArrowUp']) {
        player.vx += Math.cos(player.angle) * player.thrust;
        player.vy += Math.sin(player.angle) * player.thrust;
      }

      // Apply friction
      player.vx *= player.friction;
      player.vy *= player.friction;

      // Limit speed
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > player.maxSpeed) {
        player.vx = (player.vx / speed) * player.maxSpeed;
        player.vy = (player.vy / speed) * player.maxSpeed;
      }

      // Update position
      player.x += player.vx;
      player.y += player.vy;

      // Wrap around screen
      if (player.x < 0) player.x = canvas.width;
      if (player.x > canvas.width) player.x = 0;
      if (player.y < 0) player.y = canvas.height;
      if (player.y > canvas.height) player.y = 0;
    }

    function updateBullets() {
      // Shoot bullets
      if (keys['Space'] && Date.now() - lastShot > shotCooldown) {
        bullets.push({
          x: player.x + Math.cos(player.angle) * player.size,
          y: player.y + Math.sin(player.angle) * player.size,
          vx: Math.cos(player.angle) * 10 + player.vx,
          vy: Math.sin(player.angle) * 10 + player.vy,
          life: 60
        });
        playShootSound();
        lastShot = Date.now();
      }

      // Update bullet positions
      for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i];
        bullet.x += bullet.vx;
        bullet.y += bullet.vy;
        bullet.life--;

        // Remove bullets that go off screen or are too old
        if (bullet.life <= 0 || bullet.x < 0 || bullet.x > canvas.width || 
            bullet.y < 0 || bullet.y > canvas.height) {
          bullets.splice(i, 1);
        }
      }
    }

    function updateAsteroids() {
      asteroids.forEach(asteroid => {
        asteroid.x += asteroid.vx;
        asteroid.y += asteroid.vy;
        asteroid.angle += asteroid.rotation;

        // Wrap around screen
        if (asteroid.x < 0) asteroid.x = canvas.width;
        if (asteroid.x > canvas.width) asteroid.x = 0;
        if (asteroid.y < 0) asteroid.y = canvas.height;
        if (asteroid.y > canvas.height) asteroid.y = 0;
      });
    }

    function checkCollisions() {
      // Bullet-asteroid collisions
      for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i];
        for (let j = asteroids.length - 1; j >= 0; j--) {
          const asteroid = asteroids[j];
          const distance = Math.hypot(bullet.x - asteroid.x, bullet.y - asteroid.y);
          
          if (distance < asteroid.size) {
            // Remove bullet
            bullets.splice(i, 1);
            
            // Play hit sound
            playHitSound();
            
            // Split asteroid or remove it
            if (asteroid.size > 15) {
              // Create two smaller asteroids
              const newSize = asteroid.size * 0.6;
              asteroids.push(createAsteroid(asteroid.x, asteroid.y, newSize));
              asteroids.push(createAsteroid(asteroid.x, asteroid.y, newSize));
              score += 20;
            } else {
              score += 50;
            }
            
            // Remove original asteroid
            asteroids.splice(j, 1);
            break;
          }
        }
      }

      // Player-asteroid collisions
      for (const asteroid of asteroids) {
        const distance = Math.hypot(player.x - asteroid.x, player.y - asteroid.y);
        if (distance < asteroid.size + player.size) {
          lives--;
          
          // Reset player position
          player.x = canvas.width / 2;
          player.y = canvas.height / 2;
          player.vx = 0;
          player.vy = 0;
          
          if (lives <= 0) {
            gameOver();
          }
          break; // Exit the loop after first collision
        }
      }
    }

    function gameOver() {
      gameRunning = false;
      setFinalScore(score);
      setGameRunning(false);
    }

    function restartGame() {
      gameRunning = true;
      score = 0;
      lives = 3;
      bullets.length = 0;
      asteroids.length = 0;
      
      // Reset player
      player.x = canvas.width / 2;
      player.y = canvas.height / 2;
      player.vx = 0;
      player.vy = 0;
      player.angle = 0;
      
      // Create new asteroids
      for (let i = 0; i < 8; i++) {
        let asteroid;
        do {
          asteroid = createAsteroid();
        } while (Math.hypot(asteroid.x - player.x, asteroid.y - player.y) < 100);
        asteroids.push(asteroid);
      }
      
      setGameRunning(true);
    }

    function gameLoop() {
      if (!gameInitialized) return;
      
      // Clear canvas completely
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      drawStars();
      
      if (gameRunning) {
        updatePlayer();
        updateBullets();
        updateAsteroids();
        checkCollisions();
        
        // Spawn new asteroids if all destroyed
        if (asteroids.length === 0) {
          for (let i = 0; i < Math.min(8 + Math.floor(score / 1000), 15); i++) {
            let asteroid;
            do {
              asteroid = createAsteroid();
            } while (Math.hypot(asteroid.x - player.x, asteroid.y - player.y) < 100);
            asteroids.push(asteroid);
          }
        }
      }
      
      drawPlayer();
      drawBullets();
      drawAsteroids();
      
      // Update UI only when values change
      setScore(prevScore => prevScore !== score ? score : prevScore);
      setLives(prevLives => prevLives !== lives ? lives : prevLives);
      
      animationFrameId = requestAnimationFrame(gameLoop);
    }

    // Start the game
    gameInitialized = true;
    gameLoop();

    return () => {
      gameInitialized = false;
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('keydown', preventSpaceScroll);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  const handleRestart = () => {
    setGameRunning(true);
    setScore(0);
    setLives(3);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center relative">
      {/* Background glow effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 via-purple-600/20 to-pink-600/20 blur-3xl"></div>
      
      <canvas
        ref={canvasRef}
        width={1200}
        height={800}
        className="border border-cyan-400/50 bg-black shadow-2xl shadow-cyan-500/25 rounded-lg relative z-10"
      />
      
      {/* Modern HUD - Score and Lives */}
      <div style={{
        position: 'absolute',
        top: '24px',
        left: '24px',
        zIndex: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        border: '2px solid #00bcd4',
        borderRadius: '12px',
        padding: '16px',
        boxShadow: '0 8px 32px rgba(0, 188, 212, 0.3)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#00bcd4', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>SCORE</div>
            <div style={{ color: '#ffffff', fontSize: '24px', fontWeight: 'bold', fontFamily: 'monospace' }}>{score.toLocaleString()}</div>
          </div>
          <div style={{ width: '1px', height: '48px', backgroundColor: '#00bcd4' }}></div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#00bcd4', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>LIVES</div>
            <div style={{ display: 'flex', gap: '4px' }}>
              {Array.from({ length: 3 }, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    backgroundColor: i < lives ? '#4caf50' : '#666666',
                    boxShadow: i < lives ? '0 0 8px #4caf50' : 'none'
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modern Controls */}
      <div style={{
        position: 'absolute',
        bottom: '24px',
        left: '24px',
        zIndex: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        border: '2px solid #00bcd4',
        borderRadius: '12px',
        padding: '16px',
        boxShadow: '0 8px 32px rgba(0, 188, 212, 0.3)'
      }}>
        <div style={{ color: '#00bcd4', fontSize: '12px', fontWeight: 'bold', marginBottom: '8px' }}>CONTROLS</div>
        <div style={{ display: 'flex', gap: '16px', color: '#ffffff', fontSize: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '4px' }}>
              <span style={{ padding: '4px 8px', backgroundColor: '#333333', color: '#ffffff', borderRadius: '4px', fontSize: '12px' }}>↑</span>
              <span style={{ padding: '4px 8px', backgroundColor: '#333333', color: '#ffffff', borderRadius: '4px', fontSize: '12px' }}>←</span>
              <span style={{ padding: '4px 8px', backgroundColor: '#333333', color: '#ffffff', borderRadius: '4px', fontSize: '12px' }}>→</span>
            </div>
            <span>Move</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ padding: '4px 12px', backgroundColor: '#333333', color: '#ffffff', borderRadius: '4px', fontSize: '12px' }}>SPACE</span>
            <span>Shoot</span>
          </div>
        </div>
      </div>

      {/* Status indicator */}
      <div style={{
        position: 'absolute',
        top: '24px',
        right: '24px',
        zIndex: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        border: '2px solid #00bcd4',
        borderRadius: '12px',
        padding: '12px',
        boxShadow: '0 8px 32px rgba(0, 188, 212, 0.3)'
      }}>
        <div style={{ color: '#00bcd4', fontSize: '12px', fontWeight: 'bold', marginBottom: '8px' }}>STATUS</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ 
            width: '8px', 
            height: '8px', 
            backgroundColor: '#4caf50', 
            borderRadius: '50%',
            boxShadow: '0 0 8px #4caf50',
            animation: 'pulse 2s infinite'
          }}></div>
          <span style={{ color: '#ffffff', fontSize: '14px' }}>Active</span>
        </div>
      </div>

      {/* Modern Game Over Screen */}
      {!gameRunning && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 30
        }}>
          <div style={{
            backgroundColor: 'rgba(0, 0, 0, 0.95)',
            border: '2px solid #00bcd4',
            borderRadius: '16px',
            padding: '32px',
            boxShadow: '0 16px 64px rgba(0, 188, 212, 0.3)',
            textAlign: 'center',
            maxWidth: '400px',
            margin: '16px'
          }}>
            <div style={{ marginBottom: '24px' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>💥</div>
              <h2 style={{ 
                fontSize: '36px', 
                fontWeight: 'bold', 
                color: '#ff5722', 
                marginBottom: '8px',
                textShadow: '0 0 20px rgba(255, 87, 34, 0.5)'
              }}>
                Game Over
              </h2>
              <div style={{ 
                width: '64px', 
                height: '4px', 
                background: 'linear-gradient(90deg, #00bcd4, #9c27b0)', 
                borderRadius: '2px', 
                margin: '0 auto' 
              }}></div>
            </div>
            
            <div style={{ marginBottom: '32px' }}>
              <div style={{ color: '#00bcd4', fontSize: '14px', fontWeight: 'bold', marginBottom: '8px' }}>FINAL SCORE</div>
              <div style={{ color: '#ffffff', fontSize: '48px', fontWeight: 'bold', fontFamily: 'monospace', marginBottom: '16px' }}>
                {finalScore.toLocaleString()}
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', fontSize: '14px', color: '#cccccc' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#00bcd4', fontWeight: 'bold' }}>Accuracy</div>
                  <div>Great!</div>
                </div>
                <div style={{ width: '1px', height: '48px', backgroundColor: '#666666' }}></div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#00bcd4', fontWeight: 'bold' }}>Time</div>
                  <div>Epic Run</div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <button
                onClick={handleRestart}
                style={{
                  width: '100%',
                  background: 'linear-gradient(90deg, #00bcd4, #2196f3)',
                  color: '#ffffff',
                  fontWeight: 'bold',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '16px',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                  boxShadow: '0 4px 16px rgba(0, 188, 212, 0.3)'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 188, 212, 0.5)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 188, 212, 0.3)';
                }}
              >
                🚀 Play Again
              </button>
              
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: '#cccccc', fontSize: '14px' }}>
                <span style={{ padding: '4px 8px', backgroundColor: '#333333', color: '#ffffff', borderRadius: '4px', fontSize: '12px' }}>SPACE</span>
                <span>Quick Restart</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AsteroidsGame;