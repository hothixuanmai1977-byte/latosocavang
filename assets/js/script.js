// Khởi tạo các phần tử DOM
const gridBoard = document.getElementById('grid-board');
const gridCells = document.querySelectorAll('.grid-cell');
const progressFill = document.getElementById('progress-fill');
const victoryModal = document.getElementById('victory-modal');
const btnReplay = document.getElementById('btn-replay');
const bubbleContainer = document.getElementById('bubble-container');

// Các phần tử âm thanh
const audioBg = document.getElementById('audio-bg');
const audioVictory = document.getElementById('audio-victory');
const btnToggleMusic = document.getElementById('btn-toggle-music');

// Trạng thái nhạc nền
let isMusicPlaying = false;
let gameFinished = false;

// 1. Quản lý Âm Thanh bằng Web Audio API để phát âm thanh click sinh động
let audioCtx = null;

function initAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// Hàm tổng hợp tiếng "Ting" vui nhộn khi lật mở ô
function playFlipSound() {
  try {
    initAudioContext();
    if (!audioCtx) return;
    
    // Tạo Oscillator và GainNode
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    // Thiết lập kiểu sóng âm thanh dễ thương (triangle hoặc sine)
    osc.type = 'triangle';
    
    // Tần số chạy từ nốt thấp lên nốt cao để tạo tiếng vui tai
    const now = audioCtx.currentTime;
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.15);
    
    // Điều khiển âm lượng nhỏ dần
    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    
    osc.start(now);
    osc.stop(now + 0.2);
  } catch (error) {
    console.log("Không thể phát âm thanh Web Audio API:", error);
  }
}

// Hàm tổng hợp tiếng reo hò khi thắng cuộc (fanfare)
function playTriumphFanfare() {
  try {
    initAudioContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // Hợp âm Đô trưởng leo cao
    
    notes.forEach((freq, index) => {
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.1);
      
      gainNode.gain.setValueAtTime(0.2, now + index * 0.1);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + index * 0.1 + 0.4);
      
      osc.start(now + index * 0.1);
      osc.stop(now + index * 0.1 + 0.45);
    });
  } catch (error) {
    console.log(error);
  }
}

// Xử lý bật/tắt nhạc nền
function toggleMusic() {
  initAudioContext();
  if (isMusicPlaying) {
    audioBg.pause();
    isMusicPlaying = false;
    btnToggleMusic.querySelector('.icon').textContent = '🔇';
    btnToggleMusic.querySelector('.text').textContent = 'Tắt Nhạc';
    btnToggleMusic.classList.add('muted');
  } else {
    // Chỉ phát nhạc nền nếu game chưa kết thúc
    if (!gameFinished) {
      audioBg.play().then(() => {
        isMusicPlaying = true;
        btnToggleMusic.querySelector('.icon').textContent = '🎵';
        btnToggleMusic.querySelector('.text').textContent = 'Bật Nhạc';
        btnToggleMusic.classList.remove('muted');
      }).catch(err => {
        console.log("Yêu cầu tương tác của người dùng trước khi phát nhạc:", err);
      });
    }
  }
}

btnToggleMusic.addEventListener('click', toggleMusic);

// Tự động phát nhạc nền khi click lần đầu tiên vào bất kỳ ô nào (để tránh chính sách chặn autoplay của trình duyệt)
function tryStartMusicOnInteraction() {
  if (!isMusicPlaying && !gameFinished) {
    audioBg.play().then(() => {
      isMusicPlaying = true;
      btnToggleMusic.querySelector('.icon').textContent = '🎵';
      btnToggleMusic.querySelector('.text').textContent = 'Bật Nhạc';
    }).catch(() => {});
  }
}


// 2. Logic của Game đoán ô
let revealedCount = 0;

// Hàm cập nhật thanh tiến trình dưới footer
function updateProgress() {
  const percent = Math.round((revealedCount / 9) * 100);
  progressFill.style.width = `${percent}%`;
  progressFill.textContent = `${revealedCount}/9`;
}

// Lật ngẫu nhiên 1 ô lúc bắt đầu
function revealRandomCell() {
  const unrevealedCells = Array.from(gridCells).filter(cell => !cell.classList.contains('revealed'));
  if (unrevealedCells.length > 0) {
    const randomIndex = Math.floor(Math.random() * unrevealedCells.length);
    const chosenCell = unrevealedCells[randomIndex];
    chosenCell.classList.add('revealed');
    revealedCount = 1;
    updateProgress();
  }
}

// Lắng nghe sự kiện click vào các ô
gridCells.forEach(cell => {
  cell.addEventListener('click', () => {
    // Nếu ô đã được lật hoặc game đã kết thúc thì bỏ qua
    if (cell.classList.contains('revealed') || gameFinished) return;

    // Cố gắng phát nhạc nền khi trẻ tương tác lần đầu
    tryStartMusicOnInteraction();
    
    // Phát tiếng "Ting" lật ô
    playFlipSound();

    // Thêm class để ẩn ô đi, lộ ảnh cá vàng ở dưới
    cell.classList.add('revealed');
    revealedCount++;
    updateProgress();

    // Kiểm tra xem đã lật hết 9 ô chưa
    if (revealedCount === 9) {
      triggerVictory();
    }
  });
});

// Xử lý khi Bé chiến thắng
function triggerVictory() {
  gameFinished = true;
  gridBoard.classList.add('all-revealed');
  
  // Phát hợp âm reo vui
  playTriumphFanfare();

  // Dừng bài nhạc nền chơi game
  audioBg.pause();
  
  // Phát bài hát chiến thắng (Cá Vàng Tung Tăng.mp3)
  audioVictory.currentTime = 0;
  audioVictory.play().catch(err => console.log("Không thể tự động phát nhạc chiến thắng:", err));

  // Bắt đầu hiệu ứng pháo hoa
  startFireworks();

  // Hiện màn hình chúc mừng sau 1 giây để bé ngắm chú cá vàng hoàn chỉnh một chút
  setTimeout(() => {
    victoryModal.classList.add('show');
  }, 1200);
}

// Hàm Chơi Lại
function resetGame() {
  // Dừng vẽ pháo hoa
  stopFireworks();
  
  // Ẩn bảng chúc mừng
  victoryModal.classList.remove('show');
  
  // Dừng nhạc chiến thắng
  audioVictory.pause();
  audioVictory.currentTime = 0;
  
  // Reset trạng thái bảng game
  gridBoard.classList.remove('all-revealed');
  gameFinished = false;
  revealedCount = 0;
  
  // Khôi phục tất cả các ô che
  gridCells.forEach(cell => {
    cell.classList.remove('revealed');
  });
  
  // Lật ngẫu nhiên lại 1 ô
  revealRandomCell();
  
  // Tiếp tục phát nhạc nền nếu cài đặt nhạc đang bật
  if (isMusicPlaying) {
    audioBg.play().catch(() => {});
  }
}

btnReplay.addEventListener('click', resetGame);


// 3. Hiệu ứng tạo Bong bóng nước dưới hồ cá sinh động
function createBubbles() {
  const count = 15;
  for (let i = 0; i < count; i++) {
    const bubble = document.createElement('div');
    bubble.classList.add('bubble');
    
    // Kích thước ngẫu nhiên từ 10px đến 40px
    const size = Math.random() * 30 + 10;
    bubble.style.width = `${size}px`;
    bubble.style.height = `${size}px`;
    
    // Vị trí nằm ngang ngẫu nhiên
    bubble.style.left = `${Math.random() * 100}%`;
    
    // Thời gian bay và độ trễ ngẫu nhiên để tạo sự tự nhiên
    bubble.style.animationDuration = `${Math.random() * 6 + 6}s`;
    bubble.style.animationDelay = `${Math.random() * 5}s`;
    
    bubbleContainer.appendChild(bubble);
  }
}


// 4. Lập trình Hiệu ứng Pháo Hoa Canvas (Fireworks System)
const canvas = document.getElementById('canvas-fireworks');
const ctx = canvas.getContext('2d');

let fireworks = [];
let particles = [];
let animationFrameId = null;

// Tự động điều chỉnh kích thước Canvas
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class Firework {
  constructor(sx, sy, tx, ty) {
    this.x = sx;
    this.y = sy;
    this.sx = sx;
    this.sy = sy;
    this.tx = tx;
    this.ty = ty;
    this.distanceToTarget = calculateDistance(sx, sy, tx, ty);
    this.distanceTraveled = 0;
    this.coordinates = [];
    this.coordinateCount = 3;
    while(this.coordinateCount--) {
      this.coordinates.push([this.x, this.y]);
    }
    this.angle = Math.atan2(ty - sy, tx - sx);
    this.speed = 2.5;
    this.acceleration = 1.05;
    this.brightness = random(50, 70);
  }

  update(index) {
    this.coordinates.pop();
    this.coordinates.unshift([this.x, this.y]);
    this.speed *= this.acceleration;
    
    let vx = Math.cos(this.angle) * this.speed;
    let vy = Math.sin(this.angle) * this.speed;
    this.distanceTraveled = calculateDistance(this.sx, this.sy, this.x + vx, this.y + vy);
    
    if(this.distanceTraveled >= this.distanceToTarget) {
      createParticles(this.tx, this.ty);
      fireworks.splice(index, 1);
    } else {
      this.x += vx;
      this.y += vy;
    }
  }

  draw() {
    ctx.beginPath();
    ctx.moveTo(this.coordinates[this.coordinates.length - 1][0], this.coordinates[this.coordinates.length - 1][1]);
    ctx.lineTo(this.x, this.y);
    ctx.strokeStyle = `hsl(${random(0, 360)}, 100%, ${this.brightness}%)`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

class Particle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.coordinates = [];
    this.coordinateCount = 5;
    while(this.coordinateCount--) {
      this.coordinates.push([this.x, this.y]);
    }
    this.angle = random(0, Math.PI * 2);
    this.speed = random(1, 10);
    this.friction = 0.95;
    this.gravity = 1.2;
    this.hue = random(0, 360);
    this.brightness = random(50, 80);
    this.alpha = 1;
    this.decay = random(0.015, 0.03);
  }

  update(index) {
    this.coordinates.pop();
    this.coordinates.unshift([this.x, this.y]);
    this.speed *= this.friction;
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed + this.gravity;
    this.alpha -= this.decay;
    
    if(this.alpha <= this.decay) {
      particles.splice(index, 1);
    }
  }

  draw() {
    ctx.beginPath();
    ctx.moveTo(this.coordinates[this.coordinates.length - 1][0], this.coordinates[this.coordinates.length - 1][1]);
    ctx.lineTo(this.x, this.y);
    ctx.strokeStyle = `hsla(${this.hue}, 100%, ${this.brightness}%, ${this.alpha})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// Hàm bổ trợ cho pháo hoa
function calculateDistance(p1x, p1y, p2x, p2y) {
  return Math.sqrt(Math.pow(p1x - p2x, 2) + Math.pow(p1y - p2y, 2));
}

function random(min, max) {
  return Math.random() * (max - min) + min;
}

function createParticles(x, y) {
  let particleCount = 45;
  while(particleCount--) {
    particles.push(new Particle(x, y));
  }
}

let fireworkTimer = 0;

// Vòng lặp vẽ pháo hoa
function fireworksLoop() {
  if (!gameFinished) return;
  
  animationFrameId = requestAnimationFrame(fireworksLoop);
  
  // Tạo bóng mờ cho đuôi pháo hoa bằng cách phủ lớp đen trong suốt nhẹ
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  ctx.globalCompositeOperation = 'lighter';
  
  let i = fireworks.length;
  while(i--) {
    fireworks[i].draw();
    fireworks[i].update(i);
  }
  
  let j = particles.length;
  while(j--) {
    particles[j].draw();
    particles[j].update(j);
  }
  
  // Tự động bắn pháo hoa ngẫu nhiên
  if(fireworkTimer >= 25) {
    const startX = canvas.width / 2 + random(-100, 100);
    const startY = canvas.height;
    const targetX = random(50, canvas.width - 50);
    const targetY = random(50, canvas.height / 2 + 50);
    fireworks.push(new Firework(startX, startY, targetX, targetY));
    fireworkTimer = 0;
  } else {
    fireworkTimer++;
  }
}

function startFireworks() {
  canvas.style.display = 'block';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  fireworks = [];
  particles = [];
  fireworkTimer = 25; // bắn ngay lập tức quả đầu tiên
  fireworksLoop();
}

function stopFireworks() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  canvas.style.display = 'none';
}


// 5. Khởi chạy game khi tải trang xong
window.addEventListener('DOMContentLoaded', () => {
  createBubbles();
  revealRandomCell();
});
