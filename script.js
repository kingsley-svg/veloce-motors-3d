(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Year ---------- */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ============================================================
     THREE.JS SCENE — stylised low-poly sports car
     ============================================================ */
  var paintMat = null;
  var glowLight = null;
  var ringMat = null;

  // Exposed for the configurator; safe no-op until the scene exists.
  window.setCarColour = function (hex) {
    document.documentElement.style.setProperty('--car', hex);
    if (paintMat && window.THREE) paintMat.color.set(hex);
    if (glowLight && window.THREE) glowLight.color.set(hex);
    if (ringMat && window.THREE) ringMat.color.set(hex);
  };

  function roundedBox(THREE, w, h, d, color, opts) {
    opts = opts || {};
    var geo = new THREE.BoxGeometry(w, h, d, 4, 2, 4);
    // Soften the silhouette by pulling top vertices inward.
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i);
      if (y > 0) {
        pos.setX(i, pos.getX(i) * 0.94);
        pos.setZ(i, pos.getZ(i) * 0.9);
      }
    }
    geo.computeVertexNormals();
    var mat = new THREE.MeshStandardMaterial(Object.assign({
      color: color, metalness: 0.65, roughness: 0.32
    }, opts.material || {}));
    var mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function initThree() {
    var canvas = document.getElementById('webgl');
    if (!canvas || !window.THREE) {
      // Fallback: CSS gradients + configurator silhouette carry the page.
      if (canvas) canvas.style.display = 'none';
      document.body.classList.add('no-webgl');
      return;
    }
    var THREE = window.THREE;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) {
      canvas.style.display = 'none';
      document.body.classList.add('no-webgl');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07080b, 0.028);

    var camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.position.set(7.5, 2.6, 8.5);

    /* Lights */
    scene.add(new THREE.AmbientLight(0x8890b0, 0.55));
    var key = new THREE.DirectionalLight(0xfff2d0, 1.35);
    key.position.set(6, 9, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xe8c15a, 0.8);
    rim.position.set(-7, 3.5, -6);
    scene.add(rim);
    var fill = new THREE.PointLight(0x4a6cff, 0.55, 30);
    fill.position.set(-5, 2.5, 6);
    scene.add(fill);
    glowLight = new THREE.PointLight(0xe8c15a, 1.1, 12);
    glowLight.position.set(0, 0.35, 0);
    scene.add(glowLight);

    /* Car group */
    var car = new THREE.Group();
    scene.add(car);

    paintMat = new THREE.MeshStandardMaterial({
      color: 0xe8c15a, metalness: 0.85, roughness: 0.24
    });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x11141c, metalness: 0.6, roughness: 0.35 });
    var glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2233, metalness: 0.95, roughness: 0.08 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: 0xd7dae2, metalness: 1, roughness: 0.18 });

    // Main body: low, wide, tapered nose via scaled boxes.
    var body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.62, 1.95, 6, 2, 4), paintMat);
    (function taper(geo) {
      var p = geo.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        var t = (x + 2.3) / 4.6; // 0 rear -> 1 nose
        if (y > 0) p.setY(i, y - Math.pow(t, 2) * 0.34);       // sloping nose
        p.setZ(i, z * (1 - Math.pow(t, 3) * 0.22));            // narrower nose
        if (y < 0) p.setY(i, y + Math.pow(t, 4) * 0.18);       // lifted chin
      }
      geo.computeVertexNormals();
    })(body.geometry);
    body.position.y = 0.52;
    body.castShadow = true;
    car.add(body);

    // Lower skirt / diffuser
    var skirt = roundedBox(THREE, 4.45, 0.22, 1.86, 0x0b0d12, { material: { metalness: 0.5, roughness: 0.5 } });
    skirt.position.y = 0.24;
    car.add(skirt);

    // Cabin (glass canopy)
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.58, 1.58, 6, 3, 4), glassMat);
    (function taperCabin(geo) {
      var p = geo.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        var t = (x + 1.025) / 2.05;
        if (y > 0) {
          p.setY(i, y * (1 - Math.abs(t - 0.42) * 0.85));
          p.setZ(i, z * 0.78);
        }
      }
      geo.computeVertexNormals();
    })(cabin.geometry);
    cabin.position.set(-0.28, 1.02, 0);
    cabin.castShadow = true;
    car.add(cabin);

    // Roof spine in paint colour
    var spine = roundedBox(THREE, 1.5, 0.09, 0.5, 0xe8c15a);
    spine.material = paintMat;
    spine.position.set(-0.38, 1.3, 0);
    car.add(spine);

    // Side blades
    [-1, 1].forEach(function (side) {
      var blade = roundedBox(THREE, 1.7, 0.3, 0.08, 0x0b0d12);
      blade.position.set(-0.55, 0.55, side * 0.99);
      blade.rotation.x = side * 0.12;
      car.add(blade);
      var stripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.045, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xe8c15a, emissive: 0xe8c15a, emissiveIntensity: 0.85 })
      );
      stripe.position.set(0.15, 0.78, side * 0.985);
      car.add(stripe);
    });

    // Spoiler
    var wing = roundedBox(THREE, 0.52, 0.07, 1.95, 0x11141c);
    wing.material = darkMat;
    wing.position.set(-2.32, 1.12, 0);
    wing.rotation.z = 0.1;
    car.add(wing);
    [-0.62, 0.62].forEach(function (z) {
      var strut = roundedBox(THREE, 0.34, 0.42, 0.07, 0x11141c);
      strut.material = darkMat;
      strut.position.set(-2.24, 0.88, z);
      strut.rotation.z = -0.18;
      car.add(strut);
    });

    // Headlights: emissive boxes + point lights
    var headMat = new THREE.MeshStandardMaterial({
      color: 0xfff6d8, emissive: 0xffeeb8, emissiveIntensity: 2.4
    });
    [-0.62, 0.62].forEach(function (z) {
      var lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.52), headMat);
      lamp.position.set(2.26, 0.62, z);
      lamp.rotation.y = z > 0 ? -0.28 : 0.28;
      car.add(lamp);
      var beam = new THREE.PointLight(0xffe9b0, 0.9, 7);
      beam.position.set(2.7, 0.6, z);
      car.add(beam);
    });
    // Full-width rear light bar
    var tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.09, 1.66),
      new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xd80f33, emissiveIntensity: 1.9 })
    );
    tail.position.set(-2.32, 0.72, 0);
    car.add(tail);

    // Wheels: cylinders with chrome hubs + gold caliper hint
    var wheels = [];
    var tyreMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0f, metalness: 0.25, roughness: 0.85 });
    var wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.34, 36);
    var hubGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.36, 24);
    [[1.52, 0.92], [1.52, -0.92], [-1.52, 0.92], [-1.52, -0.92]].forEach(function (p) {
      var wheel = new THREE.Group();
      var tyre = new THREE.Mesh(wheelGeo, tyreMat);
      tyre.castShadow = true;
      var hub = new THREE.Mesh(hubGeo, chromeMat);
      wheel.add(tyre);
      wheel.add(hub);
      for (var s = 0; s < 5; s++) {
        var spoke = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.37), darkMat);
        spoke.rotation.z = (s / 5) * Math.PI * 2;
        wheel.add(spoke);
      }
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(p[0], 0.4, p[1]);
      car.add(wheel);
      wheels.push(wheel);
    });

    car.position.set(1.15, 0, 0);
    car.rotation.y = -0.42;

    /* Ground: reflective dark disc + grid */
    var disc = new THREE.Mesh(
      new THREE.CircleGeometry(6.4, 64),
      new THREE.MeshStandardMaterial({ color: 0x0b0d13, metalness: 0.85, roughness: 0.28 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(1.15, -0.01, 0);
    disc.receiveShadow = true;
    scene.add(disc);

    var grid = new THREE.GridHelper(44, 44, 0xe8c15a, 0x232733);
    grid.material.transparent = true;
    grid.material.opacity = 0.16;
    grid.position.y = -0.03;
    scene.add(grid);

    // Gold ring around the car
    ringMat = new THREE.MeshStandardMaterial({
      color: 0xe8c15a, emissive: 0xe8c15a, emissiveIntensity: 0.55, metalness: 0.8, roughness: 0.3
    });
    var ring = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.028, 12, 140), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(1.15, 0.03, 0);
    scene.add(ring);
    var ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.016, 10, 120), ringMat);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.set(1.15, 0.02, 0);
    scene.add(ring2);

    /* Particles */
    var count = 650;
    var positions = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0xe8c15a, size: 0.045, transparent: true, opacity: 0.65, depthWrite: false
    }));
    scene.add(particles);

    /* Interaction: mouse parallax + drag to orbit, idle auto-rotate */
    var targetRotY = -0.42, rotY = -0.42;
    var targetTilt = 0, tilt = 0;
    var mouseX = 0, mouseY = 0;
    var dragging = false, lastX = 0, lastY = 0, lastInteract = 0;

    window.addEventListener('pointermove', function (e) {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      if (dragging) {
        targetRotY += (e.clientX - lastX) * 0.008;
        targetTilt = Math.max(-0.16, Math.min(0.16, targetTilt + (e.clientY - lastY) * 0.002));
        lastX = e.clientX; lastY = e.clientY;
        lastInteract = performance.now();
      }
    }, { passive: true });

    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      lastInteract = performance.now();
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      }
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      canvas.addEventListener(ev, function () {
        dragging = false;
        lastInteract = performance.now();
      });
    });

    /* Resize */
    function onResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      // Keep the car clear of the hero copy on narrow screens.
      car.position.x = window.innerWidth < 760 ? 0 : 1.15;
      disc.position.x = car.position.x;
      ring.position.x = car.position.x;
      ring2.position.x = car.position.x;
      glowLight.position.x = car.position.x;
    }
    window.addEventListener('resize', onResize);
    onResize();

    /* Render loop with visibility pause */
    var running = true;
    var rafId = null;
    var clock = new THREE.Clock();

    function frame() {
      if (!running) return;
      rafId = requestAnimationFrame(frame);
      var t = clock.getElapsedTime();

      if (!prefersReduced) {
        if (!dragging && performance.now() - lastInteract > 2600) targetRotY += 0.0022;
        rotY += (targetRotY - rotY) * 0.055;
        tilt += (targetTilt - tilt) * 0.055;
        car.rotation.y = rotY + mouseX * 0.07;
        car.rotation.z = tilt;
        car.position.y = Math.sin(t * 1.4) * 0.035;
        wheels.forEach(function (w) { w.rotation.y += 0.012; });
        particles.rotation.y = t * 0.018;
        ring.rotation.z = t * 0.12;
        ring2.rotation.z = -t * 0.08;
        glowLight.intensity = 1.05 + Math.sin(t * 2.1) * 0.18;
        camera.position.x = 7.5 + mouseX * 0.55;
        camera.position.y = 2.6 - mouseY * 0.35;
      }
      camera.lookAt(car.position.x, 0.62, 0);
      renderer.render(scene, camera);
    }
    frame();

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        clock.getDelta();
        frame();
      }
    });
  }

  /* ============================================================
     GSAP — reveals, count-ups, bars (with no-GSAP fallback)
     ============================================================ */
  function setFinalValues() {
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
      el.textContent = parseFloat(el.getAttribute('data-count')).toFixed(dec);
    });
    document.querySelectorAll('.bar i').forEach(function (el) {
      el.style.width = el.getAttribute('data-w') + '%';
    });
    document.body.classList.add('no-anim');
  }

  function initGsap() {
    if (!window.gsap || prefersReduced) { setFinalValues(); return; }
    var gsap = window.gsap;
    if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

    gsap.utils.toArray('.reveal').forEach(function (el) {
      gsap.to(el, {
        opacity: 1, y: 0, duration: 1, ease: 'power3.out',
        scrollTrigger: window.ScrollTrigger ? { trigger: el, start: 'top 86%' } : undefined
      });
    });

    document.querySelectorAll('[data-count]').forEach(function (el) {
      var end = parseFloat(el.getAttribute('data-count'));
      var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var obj = { v: 0 };
      gsap.to(obj, {
        v: end, duration: 1.8, ease: 'power2.out',
        scrollTrigger: window.ScrollTrigger ? { trigger: el, start: 'top 92%' } : undefined,
        onUpdate: function () { el.textContent = obj.v.toFixed(dec); }
      });
    });

    document.querySelectorAll('.bar i').forEach(function (el) {
      gsap.to(el, {
        width: el.getAttribute('data-w') + '%', duration: 1.4, ease: 'power3.out',
        scrollTrigger: window.ScrollTrigger ? { trigger: el, start: 'top 92%' } : undefined
      });
    });
  }

  /* ---------- Scroll progress ---------- */
  function initProgress() {
    var bar = document.getElementById('progressBar');
    if (!bar) return;
    function update() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- Magnetic buttons + tilt cards ---------- */
  function initPointerFx() {
    if (prefersReduced || !window.matchMedia('(hover: hover)').matches) return;

    document.querySelectorAll('.magnetic').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - r.left - r.width / 2;
        var y = e.clientY - r.top - r.height / 2;
        el.style.transform = 'translate(' + x * 0.18 + 'px,' + y * 0.28 + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });

    document.querySelectorAll('.tilt').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / r.height - 0.5) * -7;
        var ry = ((e.clientX - r.left) / r.width - 0.5) * 9;
        card.style.transform = 'perspective(900px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateY(-4px)';
      });
      card.addEventListener('pointerleave', function () { card.style.transform = ''; });
    });
  }

  /* ============================================================
     CONFIGURATOR
     ============================================================ */
  var config = { model: 'VELOCE GT', colour: 'Aurum Gold', hex: '#e8c15a' };

  function applyConfig() {
    var summary = document.getElementById('configSummary');
    var name = document.getElementById('configName');
    var glow = document.getElementById('configGlow');
    var select = document.getElementById('tdModel');
    if (summary) {
      summary.textContent = 'Your ' + config.model + ' in ' + config.colour +
        ' — concept configuration, demo only.';
    }
    if (name) name.textContent = config.model;
    if (glow) glow.style.background = config.hex;
    if (select) select.value = config.model;
    window.setCarColour(config.hex);
  }

  function selectModel(modelName) {
    config.model = modelName;
    document.querySelectorAll('.pill[data-model-name]').forEach(function (pill) {
      var active = pill.getAttribute('data-model-name') === modelName;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    applyConfig();
  }

  function initConfigurator() {
    document.querySelectorAll('.pill[data-model-name]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        selectModel(pill.getAttribute('data-model-name'));
      });
    });

    document.querySelectorAll('.swatch[data-colour]').forEach(function (sw) {
      sw.addEventListener('click', function () {
        config.colour = sw.getAttribute('data-colour');
        config.hex = sw.getAttribute('data-hex');
        document.querySelectorAll('.swatch').forEach(function (s) {
          var active = s === sw;
          s.classList.toggle('is-active', active);
          s.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        applyConfig();
      });
    });

    document.querySelectorAll('[data-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectModel(btn.getAttribute('data-pick'));
        var target = document.getElementById('configure');
        if (target) target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
      });
    });

    applyConfig();
  }

  /* ============================================================
     TEST DRIVE FORM — front-end only
     ============================================================ */
  function initForm() {
    var form = document.getElementById('tdForm');
    if (!form) return;
    var msg = document.getElementById('formMsg');
    var dateInput = document.getElementById('tdDate');
    if (dateInput) {
      var today = new Date();
      var iso = today.getFullYear() + '-' +
        String(today.getMonth() + 1).padStart(2, '0') + '-' +
        String(today.getDate()).padStart(2, '0');
      dateInput.min = iso;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('tdName').value.trim();
      var email = document.getElementById('tdEmail').value.trim();
      var model = document.getElementById('tdModel').value;
      var date = dateInput ? dateInput.value : '';

      function fail(text) {
        msg.textContent = text;
        msg.className = 'form-msg error';
      }

      if (!name) { fail('Please enter your name.'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        fail('Please enter a valid email address.');
        return;
      }
      if (!model) { fail('Please choose a model.'); return; }
      if (!date) { fail('Please choose a preferred date.'); return; }

      var pretty = date;
      try {
        pretty = new Date(date + 'T00:00:00').toLocaleDateString(undefined, {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });
      } catch (err) { /* keep ISO date */ }

      msg.textContent = 'Thank you, ' + name.split(' ')[0] + '. Your fictional ' + model +
        ' test drive is pencilled in for ' + pretty +
        ' (demo only — nothing was sent).';
      msg.className = 'form-msg success';
      form.reset();
      var select = document.getElementById('tdModel');
      if (select) select.value = config.model;
    });
  }


  /* ============================================================
     LIQUID HERO SEQUENCE — puddle -> arm grabs emblem -> burst
     -> chassis assembles -> SUV panels -> final hero
     ============================================================ */
  function initLiquidHero() {
    var stage = document.getElementById('heroStage');
    if (!stage) return;
    var label = document.getElementById('heroStageLabel');
    var nav = document.querySelector('.nav');
    var hero = document.querySelector('.hero-liquid');
    if (nav && hero && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        nav.classList.toggle('nav-light', es[0].isIntersecting && es[0].intersectionRatio > 0.35);
      }, { threshold: [0, 0.35, 0.6] }).observe(hero);
    }
    // build spikes
    var spikes = stage.querySelector('.seq-spikes');
    if (spikes) {
      var ns = 'http://www.w3.org/2000/svg';
      for (var i = 0; i < 42; i++) {
        var a = Math.PI * (0.08 + 0.84 * (i / 41));
        var len = 90 + ((i * 53) % 150);
        var line = document.createElementNS(ns, 'line');
        line.setAttribute('x1', 470); line.setAttribute('y1', 462);
        line.setAttribute('x2', 470 + Math.cos(a) * len * 1.7);
        line.setAttribute('y2', 462 - Math.sin(a) * len);
        line.setAttribute('stroke-width', 3 + (i % 5));
        spikes.appendChild(line);
      }
    }
    // particles
    var canvas = document.getElementById('heroParticles');
    var ctx = canvas && canvas.getContext('2d');
    var parts = [], raf = null;
    function sizeCanvas() {
      if (!canvas) return;
      canvas.width = stage.clientWidth; canvas.height = stage.clientHeight;
    }
    sizeCanvas(); window.addEventListener('resize', sizeCanvas);
    function burst() {
      if (!ctx || prefersReduced) return;
      var cx = canvas.width * 0.52, cy = canvas.height * 0.72;
      for (var j = 0; j < 130; j++) {
        var ang = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 6;
        parts.push({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 3, r: 1 + Math.random() * 4, life: 1 });
      }
      if (!raf) tick();
    }
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts = parts.filter(function (p) { return p.life > 0; });
      parts.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.014;
        ctx.globalAlpha = Math.max(p.life, 0); ctx.fillStyle = '#0b0b0d';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      });
      ctx.globalAlpha = 1;
      raf = parts.length ? requestAnimationFrame(tick) : null;
      if (!parts.length) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    function setLabel(t) { if (label) label.textContent = t; }

    if (!window.gsap || prefersReduced) {
      // final state fallback
      stage.classList.add('hero-final');
      ['.seq-puddle', '.seq-arm', '.seq-spikes', '.seq-chassis'].forEach(function (s) {
        var el = stage.querySelector(s); if (el) el.style.opacity = 0;
      });
      var em = stage.querySelector('.seq-emblem');
      if (em) em.setAttribute('transform', 'translate(194 376) scale(.55)');
      setLabel('VELOCE X concept');
      return;
    }
    var gsap = window.gsap;
    gsap.set('.seq-arm', { y: 260, opacity: 0, transformOrigin: '470px 470px' });
    gsap.set('.seq-emblem', { x: 650, y: 452, scale: 0.55, svgOrigin: '0 0' });
    gsap.set('.seq-spikes line', { scaleY: 0, transformOrigin: '470px 462px', opacity: 0 });
    gsap.set('.seq-chassis', { opacity: 0, y: 46 });
    gsap.set('.panel-cabin', { opacity: 0, y: -90 });
    gsap.set('.panel-body', { opacity: 0, x: -110 });
    gsap.set('.panel-wheels', { opacity: 0, y: 70 });
    gsap.set('.seq-shine', { x: -260, opacity: 0 });
    gsap.set('.hero-copy > *', { opacity: 0, y: 26 });

    var tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.25 });
    tl.call(setLabel, ['Liquid black'])
      .to('.hero-copy > *', { opacity: 1, y: 0, stagger: 0.09, duration: 0.7 }, 0)
      .fromTo('.seq-puddle', { scaleX: 0.25, scaleY: 0.4, opacity: 0, transformOrigin: '470px 470px' },
        { scaleX: 1, scaleY: 1, opacity: 1, duration: 0.9 }, 0.1)
      .to('.seq-puddle', { scaleX: 1.05, scaleY: 0.92, duration: 0.45, yoyo: true, repeat: 1, transformOrigin: '470px 470px' })
      .call(setLabel, ['It reaches'])
      .to('.seq-arm', { y: 0, opacity: 1, duration: 1.05, ease: 'power2.out' }, '-=0.25')
      .to('.seq-emblem', { scale: 0.62, duration: 0.25 }, '-=0.15')
      .call(setLabel, ['The emblem rises'])
      .to('.seq-emblem', { x: 575, y: 258, scale: 1, duration: 0.95, ease: 'power2.inOut' })
      .to('.seq-arm', { y: 300, opacity: 0, duration: 0.8, ease: 'power2.in' }, '-=0.55')
      .to('.seq-emblem', { y: 238, duration: 0.4, yoyo: true, repeat: 1, ease: 'sine.inOut' })
      .call(setLabel, ['Assembly begins'])
      .call(burst)
      .to('.seq-spikes line', { scaleY: 1, opacity: 1, duration: 0.38, stagger: 0.008, ease: 'power4.out' }, '<')
      .to('.seq-spikes line', { scaleY: 0.15, opacity: 0, duration: 0.65, stagger: 0.006, ease: 'power2.in' })
      .to('.seq-puddle', { scaleX: 0.55, opacity: 0.35, duration: 0.7, transformOrigin: '470px 470px' }, '<')
      .to('.seq-chassis', { opacity: 1, y: 0, duration: 0.85 }, '-=0.45')
      .call(setLabel, ['Chassis · engine · radiator'])
      .to('.seq-emblem', { x: 470, y: 205, scale: 0.8, duration: 0.8, ease: 'power2.inOut' }, '<')
      .to('.seq-chassis', { opacity: 0.18, duration: 0.7, delay: 0.55 })
      .call(setLabel, ['Body forms'])
      .to('.panel-body', { opacity: 1, x: 0, duration: 0.85 }, '<')
      .to('.panel-cabin', { opacity: 1, y: 0, duration: 0.85 }, '-=0.55')
      .to('.panel-wheels', { opacity: 1, y: 0, duration: 0.7 }, '-=0.45')
      .to('.seq-chassis', { opacity: 0, duration: 0.5 }, '<')
      .to('.seq-puddle', { opacity: 0, duration: 0.5 }, '<')
      .call(setLabel, ['VELOCE X concept'])
      .to('.seq-emblem', { x: 194, y: 376, scale: 0.55, duration: 0.9, ease: 'power3.inOut' })
      .fromTo('.seq-shine', { x: -260, opacity: 0 }, { x: 980, opacity: 1, duration: 1.05, ease: 'power2.inOut' }, '-=0.35')
      .to('.seq-suv', { y: -6, duration: 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }, '-=0.6');
    var replay = document.getElementById('replayHero');
    if (replay) replay.addEventListener('click', function () { tl.restart(); });
  }

  /* ---------- Boot ---------- */
  function boot() {
    initLiquidHero();
    initThree();
    initGsap();
    initProgress();
    initPointerFx();
    initConfigurator();
    initForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
