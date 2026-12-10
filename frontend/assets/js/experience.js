/* AIGC Experience — Lusion-inspired motion system */
(() => {
  const STAGE_ORDER = ['home', 'capture', 'style', 'result'];
  const DEFAULT_SUBJECT = 'this person';
  const $ = (id) => document.getElementById(id);
  const qs = (s, el = document) => el.querySelector(s);
  const qsa = (s, el = document) => Array.from(el.querySelectorAll(s));

  const I18N = {
    zh: {
      tagline: '一张照片，百种风格',
      'hero.line': '一张照片 · 百种风格',
      'hero.sub': '上传或拍照，翻开蓝色扑克牌选择风格，进入平行宇宙。',
      'cta.start': '开始体验',
      'cta.pickup': '我要取图',
      'nav.back': '← 返回',
      'nav.reselectPhoto': '← 重新选取照片',
      'capture.kicker': 'Step 01',
      'capture.title': '准备你的照片',
      'capture.sub': '上传图片，或调用系统摄像头。确认后进入风格选择。',
      'capture.nextTitle': '下一步',
      'capture.nextSub': '确认照片后，蓝色扑克牌会自动翻开。',
      'capture.continue': '确认照片，选取风格',
      'upload.title': '拖拽照片到这里',
      'upload.hint': 'JPG / PNG / WebP · 建议正面人像',
      'upload.or': '或者',
      'upload.camera': '打开摄像头拍照',
      'upload.retake': '重拍',
      'camera.title': '摄像头',
      'camera.switch': '切换',
      'camera.capture': '拍照',
      'camera.retake': '重拍',
      'camera.use': '使用这张',
      'camera.starting': '正在打开摄像头…',
      'camera.denied': '无法访问摄像头，请允许权限后重试',
      'camera.unsupported': '当前浏览器不支持摄像头',
      'styles.kicker': 'Step 02',
      'styles.title': '翻开一张风格牌',
      'styles.sub': '扑克牌自动翻开，点「就这个」开始生成。',
      'styles.pickHint': '尚未选择风格',
      'styles.picked': '已选',
      'styles.generate': '就这个',
      'styles.pick': '就这个',
      'styles.prev': '上一页',
      'styles.next': '下一页',
      'cat.all': '全部',
      'load.kicker': 'IS YOUR BIG IDEA READY TO GO WILD?',
      'load.title': '正在穿越风格宇宙',
      'load.sub': '请稍候，约 10–30 秒',
      'result.kicker': 'Complete',
      'result.title': '生成完成',
      'result.sub': '保存照片编号，之后可在取图页查询。',
      'result.codeHint': '你的照片编号',
      'result.codeLabel': 'Photo Code',
      'result.copy': '复制编号',
      'result.download': '下载照片',
      'result.copied': '编号已复制',
      'result.again': '再生成一次',
      'result.home': '回到首页',
      'mode.demo': '演示模式',
      'mode.ark': 'Seedream 生成',
      'scroll': 'SCROLL',
      'footer.disclosure': 'AI 生成内容，发布请按平台要求标注。',
    },
    en: {
      tagline: 'One photo, every style',
      'hero.line': 'One photo · every style',
      'hero.sub': 'Upload or capture, flip a blue card, enter a parallel universe.',
      'cta.start': 'Start',
      'cta.pickup': 'Get my photo',
      'nav.back': '← Back',
      'nav.reselectPhoto': '← Reselect photo',
      'capture.kicker': 'Step 01',
      'capture.title': 'Prepare your photo',
      'capture.sub': 'Upload an image or use the camera, then continue.',
      'capture.nextTitle': 'Next',
      'capture.nextSub': 'After confirm, poker cards flip open automatically.',
      'capture.continue': 'Confirm photo, pick a style',
      'upload.title': 'Drag & drop your photo',
      'upload.hint': 'JPG / PNG / WebP · front portrait works best',
      'upload.or': 'or',
      'upload.camera': 'Open camera',
      'upload.retake': 'Retake',
      'camera.title': 'Camera',
      'camera.switch': 'Switch',
      'camera.capture': 'Capture',
      'camera.retake': 'Retake',
      'camera.use': 'Use photo',
      'camera.starting': 'Opening camera…',
      'camera.denied': 'Camera denied. Allow permission and retry.',
      'camera.unsupported': 'Camera unsupported in this browser',
      'styles.kicker': 'Step 02',
      'styles.title': 'Flip a style card',
      'styles.sub': 'Cards flip open automatically — tap “This one” to generate.',
      'styles.pickHint': 'No style selected',
      'styles.picked': 'Selected',
      'styles.generate': 'This one',
      'styles.pick': 'This one',
      'styles.prev': 'Prev',
      'styles.next': 'Next',
      'cat.all': 'All',
      'load.kicker': 'IS YOUR BIG IDEA READY TO GO WILD?',
      'load.title': 'Crossing the styleverse',
      'load.sub': 'Please wait 10–30 seconds',
      'result.kicker': 'Complete',
      'result.title': 'Done',
      'result.sub': 'Save your photo code for later pickup.',
      'result.codeHint': 'Your photo code',
      'result.codeLabel': 'Photo Code',
      'result.copy': 'Copy code',
      'result.download': 'Download',
      'result.copied': 'Code copied',
      'result.again': 'Generate again',
      'result.home': 'Back home',
      'mode.demo': 'Demo mode',
      'mode.ark': 'Seedream',
      'scroll': 'SCROLL',
      'footer.disclosure': 'AI-generated content. Label as required when publishing.',
    },
  };

  let LANG = 'zh';
  const t = (k) => (I18N[LANG] && I18N[LANG][k]) || I18N.zh[k] || k;

  let STYLES = [];
  let CATEGORIES = [];
  let imageFile = null;
  let imageUrl = null;
  let activeCategory = 'all';
  let selectedStyle = null;
  let serverMode = 'demo';
  let currentStage = 'home';
  let transitioning = false;
  let loadTimer = null;
  let cardTween = null;

  let cameraStream = null;
  let cameraFacing = 'user';
  let cameraBlob = null;

  /* ---------- i18n / split text ---------- */
  function splitText(el) {
    if (!el || el.dataset.split === '1') return;
    const text = el.textContent;
    el.textContent = '';
    el.classList.add('split');
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.textContent = ch === ' ' ? '\u00A0' : ch;
      s.style.animationDelay = `${i * 0.018}s`;
      el.appendChild(s);
    });
    el.dataset.split = '1';
  }

  function applyLang() {
    const saved = localStorage.getItem('aigc_experience_lang');
    LANG = saved || ((navigator.language || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en');
    document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';
    qsa('[data-i18n]').forEach((el) => {
      el.dataset.split = '0';
      el.textContent = t(el.dataset.i18n);
      if (el.classList.contains('js-split')) splitText(el);
    });
    $('langZh').classList.toggle('on', LANG === 'zh');
    $('langEn').classList.toggle('on', LANG === 'en');
    document.title = `AIGC Experience · ${t('tagline')}`;
    updateModeBadge();
    renderCategoryChips();
    renderStyles(false);
    updatePickedInfo();
  }

  function updateModeBadge() {
    const b = $('modeBadge');
    const live = serverMode === 'ark';
    b.textContent = t(live ? 'mode.ark' : 'mode.demo');
  }

  /* ---------- Preloader ---------- */
  // Per tab/session only — new browser open shows preloader again
  const PRELOADER_SEEN_KEY = 'aigc_experience_preloader_seen';

  function hasSeenPreloader() {
    try { return sessionStorage.getItem(PRELOADER_SEEN_KEY) === '1'; }
    catch { return false; }
  }

  function markPreloaderSeen() {
    try {
      sessionStorage.setItem(PRELOADER_SEEN_KEY, '1');
      localStorage.removeItem(PRELOADER_SEEN_KEY); // drop old "once forever" flag
    } catch { /* ignore */ }
  }

  function runPreloader() {
    return new Promise((resolve) => {
      const bar = qs('#preloader .bar > i');
      const digits = qsa('#preloader .digit span');
      if (!bar || !digits.length) { resolve(); return; }
      const obj = { p: 0 };
      gsap.to(obj, {
        p: 100,
        duration: 2.2,
        ease: 'power2.inOut',
        onUpdate: () => {
          const v = Math.floor(obj.p);
          bar.style.width = `${v}%`;
          const str = String(v).padStart(3, '0');
          digits.forEach((d, i) => {
            const n = Number(str[i]);
            gsap.to(d, { yPercent: -n * 10, duration: 0.18, ease: 'power2.out', overwrite: true });
          });
        },
        onComplete: () => resolve(),
      });
    });
  }

  function revealApp({ skipPreloader = false } = {}) {
    return new Promise((resolve) => {
      const pre = document.getElementById('preloader');
      document.body.classList.add('is-ready');

      // Returning visits (e.g. from /pickup): show immediately, no second load/entrance
      if (skipPreloader) {
        if (pre) pre.remove();
        gsap.set('.app, .topbar, #stage-home .hero-brand, #stage-home .hero-line, #stage-home .stage-sub, #stage-home .cta-row', {
          clearProps: 'opacity,transform,y',
          opacity: 1,
          y: 0,
        });
        resolve();
        return;
      }

      // First visit: prepare entrance from covered state — avoid gsap.from flash after paint
      gsap.set('.topbar', { y: -12, opacity: 0 });
      gsap.set('#stage-home .hero-brand', { y: 28, opacity: 0 });
      gsap.set('#stage-home .hero-line, #stage-home .stage-sub, #stage-home .cta-row', { y: 18, opacity: 0 });

      if (pre) pre.classList.add('hide');
      gsap.to('.app', { opacity: 1, duration: 0.55, ease: 'power2.out' });
      gsap.to('.topbar', { y: 0, opacity: 1, duration: 0.65, ease: 'power3.out', delay: 0.05 });
      gsap.to('#stage-home .hero-brand', { y: 0, opacity: 1, duration: 0.8, ease: 'power4.out', delay: 0.08 });
      gsap.to('#stage-home .hero-line, #stage-home .stage-sub, #stage-home .cta-row', {
        y: 0, opacity: 1, duration: 0.7, ease: 'power3.out', delay: 0.16, stagger: 0.06,
      });

      setTimeout(() => {
        if (pre && pre.isConnected) pre.remove();
        resolve();
      }, 720);
    });
  }

  function setupHeroBrandFlip() {
    const letters = qsa('#stage-home .hero-brand-word').flatMap((word) => {
      const spans = Array.from(word.textContent, (letter) => {
        const span = document.createElement('span');
        span.className = 'hero-brand-letter';
        span.textContent = letter;
        return span;
      });
      word.replaceChildren(...spans);
      return spans;
    });

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let lastIndex = -1;
    window.setInterval(() => {
      if (currentStage !== 'home' || transitioning || document.hidden || reducedMotion.matches) return;

      const choices = letters.length - Number(lastIndex >= 0);
      let index = Math.floor(Math.random() * choices);
      if (lastIndex >= 0 && index >= lastIndex) index += 1;
      lastIndex = index;
      letters[index].animate([
        {
          transform: 'perspective(2.5em) translateY(0) rotateX(0deg)',
          opacity: 1,
          easing: 'cubic-bezier(.55, 0, .85, .6)',
        },
        { offset: .46, transform: 'perspective(2.5em) translateY(-.38em) rotateX(55deg)', opacity: 0 },
        {
          offset: .46,
          transform: 'perspective(2.5em) translateY(.38em) rotateX(-55deg)',
          opacity: 0,
          easing: 'cubic-bezier(.18, .65, .35, 1)',
        },
        { transform: 'perspective(2.5em) translateY(0) rotateX(0deg)', opacity: 1 },
      ], { duration: 460 });
    }, 2200);
  }

  /* ---------- Cursor ---------- */
  function setupCursor() {
    if (matchMedia('(pointer: coarse)').matches) {
      document.body.classList.add('touch');
      return;
    }
    const dot = qs('.cursor');
    const ring = qs('.cursor-ring');
    const pos = { x: innerWidth / 2, y: innerHeight / 2 };
    const ringPos = { x: pos.x, y: pos.y };
    window.addEventListener('mousemove', (e) => {
      pos.x = e.clientX; pos.y = e.clientY;
      gsap.to(dot, { x: pos.x, y: pos.y, duration: 0.01 });
    });
    gsap.ticker.add(() => {
      ringPos.x += (pos.x - ringPos.x) * 0.15;
      ringPos.y += (pos.y - ringPos.y) * 0.15;
      gsap.set(ring, { x: ringPos.x, y: ringPos.y });
    });
    document.addEventListener('mousedown', () => document.body.classList.add('cursor-down'));
    document.addEventListener('mouseup', () => document.body.classList.remove('cursor-down'));
    qsa('a, button, .poker, .dropzone, .cat').forEach((el) => {
      el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
      el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
    });
  }

  /* ---------- Magnetic buttons ---------- */
  function setupMagnetic() {
    qsa('.magnetic').forEach((wrap) => {
      const btn = wrap.querySelector('.btn') || wrap;
      wrap.addEventListener('mousemove', (e) => {
        const r = wrap.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        gsap.to(btn, { x: x * 0.25, y: y * 0.25, duration: 0.35, ease: 'power3.out' });
      });
      wrap.addEventListener('mouseleave', () => {
        gsap.to(btn, { x: 0, y: 0, duration: 0.55, ease: 'elastic.out(1,0.4)' });
      });
    });
  }

  /* ---------- Three.js background ---------- */
  function setupWebGL() {
    const canvas = $('webgl');
    if (!window.THREE || !canvas) return null;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (_) {
      return null;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
    camera.position.set(0, 0, 8);

    const group = new THREE.Group();
    scene.add(group);

    // particles
    const count = 500;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x2af5ff, size: 0.02, transparent: true, opacity: 0.7 })
    );
    group.add(points);

    // soft orbital rings only (no blue card planes — source art has solid blue mats)
    const torusMats = [
      { r: 2.8, opacity: 0.12, x: 2.2, y: 1.4, z: -2 },
      { r: 3.6, opacity: 0.07, x: -1.4, y: -0.2, z: -3 },
    ];
    const toruses = torusMats.map((cfg) => {
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.r, 0.012, 16, 120),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: cfg.opacity })
      );
      torus.rotation.x = Math.PI / 2.6;
      torus.position.set(cfg.x, cfg.y, cfg.z);
      group.add(torus);
      return torus;
    });

    const mouse = { x: 0, y: 0 };
    window.addEventListener('mousemove', (e) => {
      mouse.x = (e.clientX / innerWidth) * 2 - 1;
      mouse.y = (e.clientY / innerHeight) * 2 - 1;
    });

    const state = { stageBoost: 0 };
    function setStageIndex(idx) {
      gsap.to(state, { stageBoost: idx * 0.35, duration: 1.1, ease: 'power3.inOut' });
      gsap.to(camera.position, { z: 8 - idx * 0.35, duration: 1.1, ease: 'power3.inOut' });
      gsap.to(group.rotation, { y: idx * 0.12, duration: 1.1, ease: 'power3.inOut' });
    }

    function onResize() {
      renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', onResize);

    gsap.ticker.add((time) => {
      const tsec = time;
      toruses.forEach((torus, i) => {
        torus.rotation.z = tsec * (0.12 + i * 0.04) * (i % 2 ? -1 : 1);
      });
      points.rotation.y = tsec * 0.03;
      group.position.x += ((mouse.x * 0.4) - group.position.x) * 0.04;
      group.position.y += ((-mouse.y * 0.25 + state.stageBoost) - group.position.y) * 0.04;
      renderer.render(scene, camera);
    });

    return { setStageIndex };
  }

  /* ---------- Stages ---------- */
  function updateStageFlags() {
    document.body.classList.toggle('on-home-stage', currentStage === 'home');
    document.body.classList.toggle('on-style-stage', currentStage === 'style');
    document.body.classList.toggle('on-result-stage', currentStage === 'result');
    $('brandHome').inert = currentStage === 'capture';
    const styleEl = $('stage-style');
    if (currentStage !== 'style' && styleEl) styleEl.scrollTop = 0;
  }

  function syncRail(animate = true) {
    const rail = $('stageRail');
    const y = -$(`stage-${currentStage}`).offsetTop;
    gsap.killTweensOf(rail);
    updateStageFlags();
    if (!animate) {
      transitioning = false;
      document.body.classList.remove('is-transitioning');
      gsap.set(rail, { y });
    } else {
      transitioning = true;
      document.body.classList.add('is-transitioning');
      gsap.to(rail, {
        y,
        duration: 1.15,
        ease: 'power4.inOut',
        onComplete: () => {
          transitioning = false;
          document.body.classList.remove('is-transitioning');
          updateStageFlags();
        },
      });
    }
  }

  function goTo(stage, { animate = true, fromBackButton = false } = {}) {
    if (!STAGE_ORDER.includes(stage) || (animate && transitioning && !fromBackButton)) return;
    if (currentStage === 'capture' && stage === 'home' && !fromBackButton) return;
    // Result is only reachable after a successful generation
    if (stage === 'result' && !window.__hasGeneratedResult) return;
    if (stage === currentStage) {
      if (stage === 'style') playCardEntrance();
      return;
    }
    const moveFocus = $(`stage-${currentStage}`).contains(document.activeElement);
    const toIdx = STAGE_ORDER.indexOf(stage);
    currentStage = stage;
    qsa('.stage').forEach((el) => {
      const active = el.dataset.stage === stage;
      el.inert = !active;
      el.classList.toggle('active', active);
    });
    const nextStage = $(`stage-${stage}`);
    nextStage.scrollTop = 0;
    if (moveFocus) nextStage.focus({ preventScroll: true });
    syncRail(animate);
    if (window.__webgl) window.__webgl.setStageIndex(toIdx);
    qsa(`.stage[data-stage="${stage}"] .js-split`).forEach((el) => {
      if (el.dataset.split !== '1') splitText(el);
      qsa('span', el).forEach((s, i) => { s.style.animationDelay = `${0.08 + i * 0.018}s`; });
    });
    if (stage === 'style') {
      setTimeout(() => renderStyles(true), animate ? 420 : 0);
    }
  }

  function setupWheelNav() {
    let cool = 0;
    window.addEventListener('wheel', (e) => {
      // Style page: only scroll cards inside the stage; never change step
      if (currentStage === 'style' || currentStage === 'result') return;
      if (transitioning || Date.now() < cool) return;
      if ($('stage-loading')?.classList.contains('active')) return;
      if ($('cameraModal')?.classList.contains('open')) return;
      if (e.deltaY <= 40) return;
      if (currentStage === 'home') { cool = Date.now() + 1200; goTo('capture'); }
      else if (currentStage === 'capture' && imageFile) { cool = Date.now() + 1200; goTo('style'); }
    }, { passive: true });
  }

  /* ---------- Upload / camera (same API contract) ---------- */
  function setupUpload() {
    const dz = $('dropzone');
    const fi = $('fileInput');
    fi.addEventListener('change', () => {
      if (fi.files[0]) handleFile(fi.files[0]);
      fi.value = '';
    });
    ['dragenter', 'dragover'].forEach((ev) => {
      dz.addEventListener(ev, (e) => {
        e.preventDefault(); e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        dz.classList.add('hot');
      });
    });
    dz.addEventListener('dragleave', (e) => {
      e.preventDefault();
      if (!dz.contains(e.relatedTarget)) dz.classList.remove('hot');
    });
    dz.addEventListener('drop', (e) => {
      e.preventDefault(); e.stopPropagation();
      dz.classList.remove('hot');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFile(file);
    });
    ['dragover', 'drop'].forEach((ev) => {
      document.addEventListener(ev, (e) => {
        if (dz.contains(e.target)) return;
        e.preventDefault();
      });
    });
    $('removeBtn').addEventListener('click', (e) => { e.stopPropagation(); clearImage(); });
    $('retakeBtn').addEventListener('click', (e) => { e.stopPropagation(); openCamera(); });
    $('cameraOpenBtn').addEventListener('click', (e) => { e.preventDefault(); openCamera(); });
    $('toStyleBtn').addEventListener('click', () => { if (imageFile) goTo('style'); });
  }

  function handleFile(file) {
    const name = (file.name || '').toLowerCase();
    const looksImage = (file.type && file.type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|bmp)$/i.test(name);
    if (!looksImage) { alert('请上传图片 / Please upload an image'); return; }
    if (file.size > 15 * 1024 * 1024) { alert('图片过大 / max 15MB'); return; }
    imageFile = file;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(file);
    $('preview').src = imageUrl;
    $('uploadActions').classList.add('hidden');
    $('editor').classList.remove('hidden');
    $('toStyleBtn').disabled = false;
    gsap.fromTo('#editor', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' });
  }

  function clearImage() {
    imageFile = null;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null;
    $('editor').classList.add('hidden');
    $('uploadActions').classList.remove('hidden');
    $('toStyleBtn').disabled = true;
  }

  function setupCamera() {
    $('cameraCloseBtn').addEventListener('click', closeCamera);
    $('cameraModal').addEventListener('click', (e) => {
      if (e.target === $('cameraModal')) closeCamera();
    });
    $('cameraSwitchBtn').addEventListener('click', async () => {
      cameraFacing = cameraFacing === 'user' ? 'environment' : 'user';
      await startCameraStream();
    });
    $('cameraCaptureBtn').addEventListener('click', captureCameraFrame);
    $('cameraRetakeBtn').addEventListener('click', () => {
      cameraBlob = null;
      $('cameraShot').classList.add('hidden');
      $('cameraVideo').classList.remove('hidden');
      $('cameraCaptureBtn').classList.remove('hidden');
      $('cameraRetakeBtn').classList.add('hidden');
      $('cameraUseBtn').classList.add('hidden');
    });
    $('cameraUseBtn').addEventListener('click', () => {
      if (!cameraBlob) return;
      const file = new File([cameraBlob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
      closeCamera();
      handleFile(file);
    });
  }

  async function openCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      alert(t('camera.unsupported')); return;
    }
    const modal = $('cameraModal');
    modal.classList.add('open');
    modal.append($('pointerWave'));
    cameraBlob = null;
    $('cameraShot').classList.add('hidden');
    $('cameraVideo').classList.remove('hidden');
    $('cameraCaptureBtn').classList.remove('hidden');
    $('cameraRetakeBtn').classList.add('hidden');
    $('cameraUseBtn').classList.add('hidden');
    $('cameraStatus').textContent = t('camera.starting');
    $('cameraStatus').classList.remove('hidden');
    try {
      await startCameraStream();
      $('cameraStatus').classList.add('hidden');
    } catch (err) {
      console.error(err);
      $('cameraStatus').textContent = t('camera.denied');
    }
  }

  async function startCameraStream() {
    stopCameraStream();
    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: cameraFacing }, width: { ideal: 1280 }, height: { ideal: 960 } },
    });
    const video = $('cameraVideo');
    video.srcObject = cameraStream;
    await video.play();
    const mirror = cameraFacing === 'user';
    video.style.transform = mirror ? 'scaleX(-1)' : 'none';
  }

  function stopCameraStream() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((tr) => tr.stop());
      cameraStream = null;
    }
    const video = $('cameraVideo');
    if (video) video.srcObject = null;
  }

  function closeCamera() {
    stopCameraStream();
    cameraBlob = null;
    $('cameraModal').classList.remove('open');
    $('webgl').after($('pointerWave'));
  }

  function captureCameraFrame() {
    const video = $('cameraVideo');
    if (!video.videoWidth) return;
    const canvas = $('cameraCanvas');
    const w = video.videoWidth; const h = video.videoHeight;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (cameraFacing === 'user') { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, w, h);
    canvas.toBlob((blob) => {
      if (!blob) return;
      cameraBlob = blob;
      const url = URL.createObjectURL(blob);
      const shot = $('cameraShot');
      shot.style.transform = 'none';
      shot.onload = () => URL.revokeObjectURL(url);
      shot.src = url;
      shot.classList.remove('hidden');
      video.classList.add('hidden');
      $('cameraCaptureBtn').classList.add('hidden');
      $('cameraRetakeBtn').classList.remove('hidden');
      $('cameraUseBtn').classList.remove('hidden');
    }, 'image/jpeg', 0.92);
  }

  /* ---------- Poker cards ---------- */
  function cardBackSVG(uid) {
    const id = `p-${uid}`;
    return `<svg viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0H12" stroke="rgba(255,255,255,.28)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="120" height="180" fill="#1a3cff"/>
      <rect x="8" y="8" width="104" height="164" fill="none" stroke="#fff" stroke-width="2"/>
      <rect x="14" y="14" width="92" height="152" fill="url(#${id})" opacity=".55"/>
      <circle cx="60" cy="90" r="28" fill="none" stroke="#fff" stroke-width="2"/>
      <rect x="42" y="72" width="36" height="36" rx="4" fill="none" stroke="#fff" stroke-width="1.5"/>
      <text x="60" y="96" text-anchor="middle" fill="#fff" font-family="Syne,sans-serif" font-size="22" font-weight="800">AE</text>
      <path d="M60 40 L68 56 L60 52 L52 56 Z" fill="#fff"/>
      <path d="M60 140 L68 124 L60 128 L52 124 Z" fill="#fff"/>
    </svg>`;
  }

  function filteredStyles() {
    return STYLES.filter((s) => activeCategory === 'all' || s.category === activeCategory);
  }

  function renderCategoryChips() {
    const wrap = $('categoryChips');
    if (!wrap) return;
    const cats = [{ key: 'all', name_zh: t('cat.all'), name_en: t('cat.all') }, ...CATEGORIES];
    wrap.innerHTML = '';
    cats.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat' + (activeCategory === c.key ? ' on' : '');
      btn.textContent = LANG === 'zh' ? c.name_zh : c.name_en;
      btn.addEventListener('click', () => {
        activeCategory = c.key;
        renderCategoryChips();
        renderStyles(true);
        const styleEl = $('stage-style');
        if (styleEl) styleEl.scrollTop = 0;
      });
      wrap.appendChild(btn);
    });
  }

  function renderStyles(animate) {
    const deck = $('styleDeck');
    if (!deck) return;
    if (cardTween) cardTween.kill();
    deck.innerHTML = '';
    const list = filteredStyles();
    const meta = $('styleCount');
    if (meta) meta.textContent = `${list.length} / ${STYLES.length}`;
    list.forEach((s, i) => {
      const card = document.createElement('div');
      card.className = 'poker' + (selectedStyle && selectedStyle.id === s.id ? ' selected' : '');
      card.dataset.styleId = s.id;
      card.innerHTML = `
        <div class="poker-inner">
          <div class="face face-back">${cardBackSVG(s.id || i)}</div>
          <div class="face face-front">
            <div>
              <div class="emoji">${s.emoji || '✨'}</div>
              <div class="name">${s.name}</div>
              <div class="desc">${s.desc || ''}</div>
              <div class="code">${s.code || String(i + 1).padStart(3, '0')}</div>
            </div>
            <button type="button" class="pick-btn" data-pick="${s.id}">${t('styles.pick')}</button>
          </div>
        </div>`;
      const pick = card.querySelector('.pick-btn');
      pick.addEventListener('click', (e) => {
        e.stopPropagation();
        chooseAndGenerate(s);
      });
      pick.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
      pick.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
      deck.appendChild(card);
    });
    if (animate || currentStage === 'style') playCardEntrance();
    else {
      qsa('#styleDeck .poker').forEach((el) => {
        el.style.opacity = '1';
        el.classList.add('revealed');
      });
    }
  }

  function playCardEntrance() {
    const cards = qsa('#styleDeck .poker');
    if (!cards.length) return;
    if (cardTween) cardTween.kill();
    cards.forEach((el) => el.classList.remove('revealed'));
    if (!window.gsap) {
      cards.forEach((el) => { el.style.opacity = '1'; el.classList.add('revealed'); });
      return;
    }
    gsap.set(cards, { opacity: 0, y: 40, scale: 0.94 });
    gsap.set(qsa('#styleDeck .poker-inner'), { rotateY: 0 });
    const inners = qsa('#styleDeck .poker-inner');
    cardTween = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete: () => {
        gsap.set(inners, { clearProps: 'transform' });
        cards.forEach((el) => el.classList.add('revealed'));
      },
    });
    cardTween.to(cards, {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.55,
      stagger: 0.06,
    });
    cardTween.to(inners, {
      rotateY: 180,
      duration: 0.7,
      stagger: 0.07,
      ease: 'power2.inOut',
    }, '-=0.25');
  }

  async function chooseAndGenerate(s) {
    selectedStyle = s;
    qsa('#styleDeck .poker').forEach((el) => {
      el.classList.toggle('selected', el.dataset.styleId === s.id);
    });
    if (!imageFile) {
      alert(t('capture.sub'));
      goTo('capture');
      return;
    }
    try { await genOne(s); }
    catch (e) { alert('生成失败 / Generation failed: ' + e.message); }
  }

  function updatePickedInfo() {}

  /* ---------- Generate / loading / result ---------- */
  function buildForm(style) {
    const fd = new FormData();
    fd.append('image', imageFile);
    fd.append('style_id', style.id);
    fd.append('subject', DEFAULT_SUBJECT);
    fd.append('prompt', style.prompt.replaceAll('{subject}', DEFAULT_SUBJECT));
    return fd;
  }

  const TOY_EMOJIS = ['🍄', '⚡', '💎', '🍌', '👀', '🍕', '😄', '🚀', '🌙', '⭐', '🛸', '🎮', '🧊', '🌈', '👾', '🪐', '✨', '🔥', '💫', '🦄'];

  function randomToyPoint() {
    return {
      left: 3 + Math.random() * 94,
      top: 4 + Math.random() * 90,
    };
  }

  function readToyPoint(el) {
    const left = parseFloat(el.style.left);
    const top = parseFloat(el.style.top);
    return {
      left: Number.isFinite(left) ? left : 50,
      top: Number.isFinite(top) ? top : 50,
    };
  }

  function writeToyPoint(el, left, top) {
    el.style.left = `${left}%`;
    el.style.top = `${top}%`;
  }

  function stopToyMotion(el) {
    gsap.killTweensOf(el);
    el.dataset.toyBusy = '0';
  }

  function floatToy(el) {
    if (!el?.isConnected) return;
    stopToyMotion(el);
    gsap.set(el, { x: 0, y: 0, scale: 1, scaleX: 1, scaleY: 1, opacity: 1 });

    const pulse = () => {
      if (!el.isConnected || el.dataset.toyBusy === '1') return;
      gsap.to(el, {
        scale: 1.06 + Math.random() * 0.08,
        duration: 1.6 + Math.random() * 1.4,
        yoyo: true,
        repeat: 1,
        ease: 'sine.inOut',
        overwrite: false,
        onComplete: pulse,
      });
    };

    const wander = () => {
      if (!el.isConnected || el.dataset.toyBusy === '1') return;
      const next = randomToyPoint();
      const rot = (Math.random() * 2 - 1) * 22;
      gsap.to(el, {
        left: `${next.left}%`,
        top: `${next.top}%`,
        rotation: rot,
        duration: 5.5 + Math.random() * 7.5,
        ease: 'sine.inOut',
        overwrite: 'auto',
        onComplete: () => {
          writeToyPoint(el, next.left, next.top);
          wander();
        },
      });
    };

    pulse();
    wander();
  }

  function resumeToyFloat(el) {
    el.dataset.toyBusy = '0';
    // bake transform offset into left/top so they keep drifting from new spot
    const parent = el.parentElement;
    if (parent) {
      const pr = parent.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      if (pr.width > 0 && pr.height > 0) {
        const left = ((er.left + er.width / 2 - pr.left) / pr.width) * 100;
        const top = ((er.top + er.height / 2 - pr.top) / pr.height) * 100;
        const clampedLeft = Math.min(97, Math.max(3, left));
        const clampedTop = Math.min(96, Math.max(4, top));
        writeToyPoint(el, clampedLeft, clampedTop);
      }
    }
    gsap.set(el, { x: 0, y: 0, scale: 1, scaleX: 1, scaleY: 1, opacity: 1 });
    floatToy(el);
  }

  function pokeToy(el) {
    const scope = el.closest('#stage-loading, #stage-home');
    if (!scope) return;
    if (scope.id === 'stage-loading' && !scope.classList.contains('active')) return;

    const cur = readToyPoint(el);
    const modes = ['bounce', 'relocate', 'spin', 'squash', 'vanish', 'wobble', 'morph'];
    const mode = modes[Math.floor(Math.random() * modes.length)];
    const dir = Math.random() > 0.5 ? 1 : -1;
    stopToyMotion(el);
    el.dataset.toyBusy = '1';
    gsap.set(el, { left: `${cur.left}%`, top: `${cur.top}%`, x: 0, y: 0 });

    const tl = gsap.timeline({ onComplete: () => resumeToyFloat(el) });

    if (mode === 'bounce') {
      tl.to(el, {
        x: dir * (36 + Math.random() * 48),
        y: -(24 + Math.random() * 40),
        scale: 1.45,
        rotation: dir * (140 + Math.random() * 180),
        duration: 0.32,
        ease: 'power3.out',
      }).to(el, {
        x: 0,
        y: 0,
        scale: 1,
        rotation: 0,
        duration: 0.7,
        ease: 'elastic.out(1, 0.45)',
      });
      return;
    }

    if (mode === 'relocate') {
      const next = randomToyPoint();
      tl.to(el, {
        left: `${next.left}%`,
        top: `${next.top}%`,
        scale: 1.5,
        rotation: dir * (160 + Math.random() * 200),
        duration: 0.55,
        ease: 'power3.out',
      }).to(el, {
        scale: 1,
        rotation: (Math.random() * 2 - 1) * 12,
        duration: 0.3,
        ease: 'back.out(2)',
        onComplete: () => writeToyPoint(el, next.left, next.top),
      });
      return;
    }

    if (mode === 'spin') {
      tl.to(el, {
        scale: 1.35,
        rotation: dir * (360 + Math.random() * 360),
        duration: 0.55,
        ease: 'power2.inOut',
      }).to(el, {
        scale: 1,
        rotation: 0,
        duration: 0.3,
        ease: 'back.out(1.8)',
      });
      return;
    }

    if (mode === 'squash') {
      tl.to(el, {
        scaleX: 1.35,
        scaleY: 0.65,
        y: 12,
        duration: 0.14,
        ease: 'power2.in',
      }).to(el, {
        scaleX: 0.75,
        scaleY: 1.35,
        y: -40,
        duration: 0.2,
        ease: 'power2.out',
      }).to(el, {
        scaleX: 1,
        scaleY: 1,
        y: 0,
        duration: 0.5,
        ease: 'elastic.out(1, 0.4)',
      });
      return;
    }

    if (mode === 'vanish') {
      const next = randomToyPoint();
      tl.to(el, {
        scale: 0,
        rotation: dir * 140,
        opacity: 0,
        duration: 0.2,
        ease: 'power2.in',
      }).set(el, {
        left: `${next.left}%`,
        top: `${next.top}%`,
        rotation: 0,
        x: 0,
        y: 0,
      }).to(el, {
        scale: 1.3,
        opacity: 1,
        duration: 0.28,
        ease: 'back.out(2.5)',
        onComplete: () => writeToyPoint(el, next.left, next.top),
      }).to(el, {
        scale: 1,
        duration: 0.18,
      });
      return;
    }

    if (mode === 'wobble') {
      tl.to(el, { rotation: 16, x: 10, duration: 0.08 })
        .to(el, { rotation: -16, x: -10, duration: 0.1, repeat: 4, yoyo: true })
        .to(el, { rotation: 0, x: 0, duration: 0.16, ease: 'power2.out' });
      return;
    }

    if (!el.classList.contains('spark')) {
      const nextEmoji = TOY_EMOJIS[Math.floor(Math.random() * TOY_EMOJIS.length)];
      tl.to(el, {
        scale: 0.12,
        rotation: dir * 100,
        duration: 0.15,
        ease: 'power2.in',
        onComplete: () => { el.textContent = nextEmoji; },
      }).to(el, {
        scale: 1.4,
        rotation: 0,
        duration: 0.3,
        ease: 'back.out(2.6)',
      }).to(el, { scale: 1, duration: 0.16 });
      return;
    }

    const next = randomToyPoint();
    tl.to(el, {
      left: `${next.left}%`,
      top: `${next.top}%`,
      scale: 1.55,
      duration: 0.4,
      ease: 'power3.out',
      onComplete: () => writeToyPoint(el, next.left, next.top),
    }).to(el, { scale: 1, duration: 0.22, ease: 'back.out(2)' });
  }

  function startHomeToys() {
    qsa('#stage-home .sticker, #stage-home .spark').forEach((el) => floatToy(el));
  }

  function setupInteractiveToys() {
    qsa('#stage-loading .sticker, #stage-loading .spark, #stage-home .sticker, #stage-home .spark').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        pokeToy(el);
      });
      el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
      el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
    });
  }

  function showLoading(style) {
    const overlay = $('stage-loading');
    $('genOverlayStyle').textContent = style ? `${style.emoji || ''} ${style.name || ''}`.trim() : '';
    gsap.killTweensOf(overlay);
    gsap.set(overlay, { opacity: 1 });
    overlay.classList.add('active');
    overlay.append($('pointerWave'));
    gsap.fromTo('.astronaut', { y: 40, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: 1, ease: 'power3.out' });
    gsap.to('.astronaut', { y: '-=14', duration: 2.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    qsa('#stage-loading .sticker, #stage-loading .spark').forEach((el) => {
      const pnt = randomToyPoint();
      writeToyPoint(el, pnt.left, pnt.top);
      gsap.set(el, { opacity: 1, x: 0, y: 0, scale: 1, scaleX: 1, scaleY: 1, rotation: 0 });
      floatToy(el);
    });
    const obj = { p: 0 };
    clearInterval(loadTimer);
    gsap.to(obj, {
      p: 92,
      duration: 12,
      ease: 'power1.out',
      onUpdate: () => {
        $('loadCount').textContent = String(Math.floor(obj.p)).padStart(2, '0');
        qs('#genProgressBar').style.width = `${obj.p}%`;
      },
    });
  }

  function hideLoading() {
    gsap.killTweensOf('.astronaut');
    gsap.killTweensOf('#stage-loading .sticker');
    gsap.killTweensOf('#stage-loading .spark');
    $('loadCount').textContent = '99';
    qs('#genProgressBar').style.width = '100%';
    const overlay = $('stage-loading');
    return new Promise((resolve) => {
      gsap.to(overlay, {
        opacity: 0,
        duration: 0.55,
        ease: 'power2.inOut',
        onComplete: () => {
          overlay.classList.remove('active');
          $('webgl').after($('pointerWave'));
          gsap.set(overlay, { opacity: 1 });
          resolve();
        },
      });
    });
  }

  function fillResult(data) {
    const code = data.code || '';
    const url = data.image_url || '';
    $('resultCode').textContent = code;
    $('resultImage').src = url ? `${url}?t=${Date.now()}` : '';
    const styleName = data.style_name || selectedStyle?.name || data.style_id || '';
    const seq = data.seq != null ? String(data.seq).padStart(4, '0') : '';
    const styleCode = data.style_code || '';
    $('resultMeta').textContent = [styleName, styleCode ? `风格 ${styleCode}` : '', seq ? `序号 ${seq}` : ''].filter(Boolean).join(' · ');
    const dl = $('downloadBtn');
    dl.href = url || '#';
    dl.download = code ? `${code}.jpg` : 'result.jpg';
    $('resultMode').textContent = t(serverMode === 'ark' ? 'mode.ark' : 'mode.demo');
  }

  function showResult(data) {
    fillResult(data);
    window.__hasGeneratedResult = true;
    goTo('result');
    gsap.fromTo('#resultImage', { opacity: 0, y: 40, filter: 'blur(12px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1, ease: 'power3.out' });
  }

  async function genOne(style) {
    showLoading(style);
    try {
      const res = await fetch('/api/transform', { method: 'POST', body: buildForm(style) });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.detail || res.statusText);
      }
      const data = await res.json();
      await new Promise((r) => setTimeout(r, 700));
      // Stay under loading overlay: jump to result first, then fade out
      fillResult(data);
      window.__hasGeneratedResult = true;
      goTo('result', { animate: false });
      gsap.set('#resultImage', { opacity: 0, y: 40, filter: 'blur(12px)' });
      await hideLoading();
      gsap.to('#resultImage', { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1, ease: 'power3.out' });
    } catch (err) {
      await hideLoading();
      throw err;
    }
  }

  function setupResultActions() {
    $('copyCodeBtn').addEventListener('click', async () => {
      const code = $('resultCode').textContent.trim();
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        alert(t('result.copied'));
      } catch {
        prompt(t('result.copy'), code);
      }
    });
    $('againBtn').addEventListener('click', () => goTo('style'));
    $('homeBtn').addEventListener('click', () => {
      selectedStyle = null;
      goTo('home');
    });
  }

  /* ---------- Init ---------- */
  async function init() {
    // Keep app hidden under preloader while preparing to avoid post-load flash
    setupCursor();
    window.__webgl = setupWebGL();

    applyLang();
    // avoid split opacity flash on first paint — keep plain text for home line
    qsa('.js-split').forEach((el) => {
      if (!el.closest('#stage-home')) splitText(el);
    });
    setupMagnetic();
    setupUpload();
    setupCamera();
    setupResultActions();
    setupWheelNav();
    setupInteractiveToys();

    $('langZh').addEventListener('click', () => {
      localStorage.setItem('aigc_experience_lang', 'zh'); applyLang();
    });
    $('langEn').addEventListener('click', () => {
      localStorage.setItem('aigc_experience_lang', 'en'); applyLang();
    });
    $('startBtn').addEventListener('click', () => goTo('capture'));
    $('brandHome').addEventListener('click', (e) => { e.preventDefault(); goTo('home'); });
    qsa('[data-back]').forEach((btn) => {
      btn.addEventListener('click', () => goTo(btn.dataset.back, { fromBackButton: true }));
    });

    // Mark early so leaving to /pickup mid-session still skips on return
    qsa('a[href="/pickup"], a[href="/pickup.html"]').forEach((a) => {
      a.addEventListener('click', () => markPreloaderSeen());
    });

    const fromPickup = /\/pickup(?:\.html)?(?:[?#]|$)/.test(document.referrer || '');
    const skipPreloader = hasSeenPreloader()
      || document.documentElement.classList.contains('skip-preloader')
      || fromPickup;
    if (skipPreloader) markPreloaderSeen();

    const bootTasks = [
      fetch('/api/styles?lang=' + (LANG === 'zh' ? 'zh' : 'en')).then((r) => r.json()).then((data) => {
        STYLES = data.styles || [];
        CATEGORIES = data.categories || [];
      }).catch((e) => console.error(e)),
      fetch('/api/health').then((r) => r.json()).then((h) => { serverMode = h.mode; }).catch(() => {}),
    ];
    if (!skipPreloader) bootTasks.unshift(runPreloader());
    await Promise.all(bootTasks);

    renderCategoryChips();
    renderStyles(false);
    updateModeBadge();
    syncRail(false);
    window.addEventListener('resize', () => syncRail(false));

    markPreloaderSeen();
    await revealApp({ skipPreloader });
    setupHeroBrandFlip();
    startHomeToys();
  }

  window.addEventListener('DOMContentLoaded', init);
})();
