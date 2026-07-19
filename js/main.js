document.addEventListener('DOMContentLoaded', () => {

  // ──── Hero brick grid ────
  const grid = document.getElementById('heroGrid');
  for (let i = 0; i < 84; i++) {
    const brick = document.createElement('div');
    brick.className = 'hero__brick';
    brick.style.animationDelay = `${(i * 0.035).toFixed(2)}s`;
    grid.appendChild(brick);
  }

  // ──── Counter animation ────
  const animateCounter = (el) => {
    const target = parseInt(el.getAttribute('data-target'), 10);
    const duration = 2000;
    const start = performance.now();
    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.floor(eased * target).toLocaleString();
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = target.toLocaleString();
    };
    requestAnimationFrame(step);
  };

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const stat = entry.target;
        setTimeout(() => {
          animateCounter(stat.querySelector('.stat__number'));
        }, parseInt(stat.getAttribute('data-delay')) || 0);
        counterObserver.unobserve(stat);
      }
    });
  }, { threshold: 0.5 });

  document.querySelectorAll('.stat').forEach(s => counterObserver.observe(s));

  // ──── Stat reveal ────
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });

  document.querySelectorAll('.stat, .set-card').forEach(el => revealObserver.observe(el));

  // ──── Nav background ────
  const nav = document.querySelector('.nav');
  window.addEventListener('scroll', () => {
    if (window.scrollY > window.innerHeight - 100) {
      nav.style.mixBlendMode = 'normal';
      nav.style.background = 'rgba(15, 27, 51, 0.95)';
    } else {
      nav.style.mixBlendMode = 'difference';
      nav.style.background = 'transparent';
    }
  });

  // ──── Interactive brick builder ────
  const tower = document.getElementById('tower');
  const addBtn = document.getElementById('addBrick');
  const resetBtn = document.getElementById('resetBrick');
  const brickCount = document.getElementById('brickCount');
  let selectedColor = 'red';
  let brickCounter = 0;

  document.querySelectorAll('.palette__swatch').forEach(swatch => {
    swatch.addEventListener('click', () => {
      document.querySelector('.palette__swatch.active').classList.remove('active');
      swatch.classList.add('active');
      selectedColor = swatch.getAttribute('data-color');
    });
  });

  function updateBrickCount() {
    const label = t ? t('builder.bricks') : 'bricks';
    brickCount.textContent = `${brickCounter} ${label}`;
  }

  addBtn.addEventListener('click', () => {
    brickCounter++;
    const brick = document.createElement('div');
    brick.className = `tower-brick color-${selectedColor}`;
    tower.appendChild(brick);
    updateBrickCount();
    brick.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  resetBtn.addEventListener('click', () => {
    tower.querySelectorAll('.tower-brick').forEach(b => b.remove());
    brickCounter = 0;
    updateBrickCount();
  });

  window.onLangChange = () => { updateBrickCount(); };

  // ──── Falling bricks ────
  const fallingContainer = document.getElementById('fallingBricks');
  const colors = ['#DA291C', '#FFD500', '#00A651', '#0055BF', '#F5F0E8'];
  let fallInterval;

  function startFallingBricks() {
    if (fallInterval) return;
    fallInterval = setInterval(() => {
      const brick = document.createElement('div');
      brick.className = 'falling-brick';
      brick.style.left = `${Math.random() * 100}%`;
      brick.style.background = colors[Math.floor(Math.random() * colors.length)];
      brick.style.animationDuration = `${3 + Math.random() * 4}s`;
      brick.style.animationDelay = '0s';
      brick.style.width = `${14 + Math.random() * 16}px`;
      brick.style.height = `${8 + Math.random() * 6}px`;
      fallingContainer.appendChild(brick);
      setTimeout(() => brick.remove(), 7000);
    }, 800);
  }

  function stopFallingBricks() {
    clearInterval(fallInterval);
    fallInterval = null;
  }

  let fallingActive = false;
  document.addEventListener('mousemove', () => {
    if (!fallingActive) {
      fallingActive = true;
      startFallingBricks();
    }
  });

  // Also start on scroll
  let scrolled = false;
  window.addEventListener('scroll', () => {
    if (!scrolled) {
      scrolled = true;
      startFallingBricks();
    }
  }, { once: true });

  // ──── Newsletter falling bricks ────
  const nlBricks = document.getElementById('newsletterBricks');
  if (nlBricks) {
    for (let i = 0; i < 30; i++) {
      const b = document.createElement('div');
      b.style.cssText = `
        position: absolute;
        width: ${10 + Math.random() * 20}px;
        height: ${6 + Math.random() * 10}px;
        border-radius: 2px;
        background: ${colors[Math.floor(Math.random() * colors.length)]};
        top: ${Math.random() * 100}%;
        left: ${Math.random() * 100}%;
        opacity: ${0.05 + Math.random() * 0.1};
        transform: rotate(${Math.random() * 360}deg);
        pointer-events: none;
      `;
      nlBricks.appendChild(b);
    }
  }

  // Keyboard shortcuts for builder
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && document.activeElement?.tagName !== 'INPUT') {
      addBtn.click();
    }
    if (e.key === 'r' || e.key === 'R') {
      resetBtn.click();
    }
  });

});
