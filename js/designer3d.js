(function () {
  'use strict';

  const GRID = 8;
  const COLORS = ['#DA291C', '#FFD500', '#00A651', '#0055BF', '#EEEEEE', '#333333', '#FF9800', '#9C27B0'];
  const BRICK_TYPES = [
    { w: 2, l: 2 },
    { w: 1, l: 1 },
    { w: 2, l: 1 },
    { w: 2, l: 4 },
    { w: 4, l: 4 },
  ];

  let grid = Array.from({ length: GRID }, () => Array(GRID).fill(null));
  let placedBricks = [];
  let selectedBrickIdx = 0;
  let selectedColor = COLORS[0];
  let nextId = 0;

  const container = document.getElementById('viewport');
  const cw = container.clientWidth || 640;
  const ch = container.clientHeight || 480;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x12121f);

  const camera = new THREE.PerspectiveCamera(40, cw / ch, 0.1, 100);
  camera.position.set(10, 8, 10);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(cw, ch);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  container.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 4;
  controls.maxDistance = 25;
  controls.target.set(0, 0.5, 0);
  controls.update();

  // Lights
  scene.add(new THREE.AmbientLight(0x404060, 0.6));

  const hemi = new THREE.HemisphereLight(0x87CEEB, 0x444422, 0.8);
  scene.add(hemi);

  const mainLight = new THREE.DirectionalLight(0xFFEECC, 2.0);
  mainLight.position.set(8, 15, 6);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.width = 1024;
  mainLight.shadow.mapSize.height = 1024;
  mainLight.shadow.camera.near = 0.5;
  mainLight.shadow.camera.far = 30;
  mainLight.shadow.camera.left = -10;
  mainLight.shadow.camera.right = 10;
  mainLight.shadow.camera.top = 10;
  mainLight.shadow.camera.bottom = -10;
  scene.add(mainLight);

  const fillLight = new THREE.DirectionalLight(0x8888FF, 0.5);
  fillLight.position.set(-5, 3, -4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x4466FF, 0.3);
  rimLight.position.set(0, -2, 8);
  scene.add(rimLight);

  // Baseplate
  const baseplate = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID, GRID),
    new THREE.MeshStandardMaterial({ color: 0x2a2a3e, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide })
  );
  baseplate.rotation.x = -Math.PI / 2;
  baseplate.position.y = -0.01;
  baseplate.receiveShadow = true;
  baseplate.userData.isBaseplate = true;
  scene.add(baseplate);

  // Grid lines
  const lineMat = new THREE.LineBasicMaterial({ color: 0x444466, transparent: true, opacity: 0.4 });
  const half = GRID / 2;
  for (let i = 0; i <= GRID; i++) {
    scene.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(i - half, 0.01, -half), new THREE.Vector3(i - half, 0.01, half)]),
      lineMat
    ));
    scene.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-half, 0.01, i - half), new THREE.Vector3(half, 0.01, i - half)]),
      lineMat
    ));
  }

  // Corner dots
  const dotPos = [];
  for (let x = 0; x < GRID; x++) {
    for (let z = 0; z < GRID; z++) {
      dotPos.push(x - half + 0.5, 0.015, z - half + 0.5);
    }
  }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPos, 3));
  scene.add(new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: 0x6666aa, size: 0.06 })));

  // Shared stud geometry
  const studGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.1, 12);

  function canPlace(gx, gz, w, l) {
    if (gx < 0 || gz < 0 || gx + w > GRID || gz + l > GRID) return false;
    for (let x = gx; x < gx + w; x++) {
      for (let z = gz; z < gz + l; z++) {
        if (grid[x][z] !== null) return false;
      }
    }
    return true;
  }

  function createBrickMesh(gx, gz, w, l, color) {
    const group = new THREE.Group();
    const halfG = GRID / 2;
    const cx = gx - halfG + w / 2;
    const cz = gz - halfG + l / 2;

    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.45, l * 0.92), bodyMat);
    body.position.y = 0.225;
    body.castShadow = true;
    group.add(body);

    const studMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05 });
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < l; j++) {
        const stud = new THREE.Mesh(studGeo, studMat);
        stud.position.set(-w / 2 + 0.5 + i, 0.5, -l / 2 + 0.5 + j);
        stud.castShadow = true;
        group.add(stud);
      }
    }

    group.position.set(cx, 0, cz);
    group.userData.BRICK_ID = nextId++;
    group.userData.gridPos = { gx, gz, w, l };

    return group;
  }

  function placeBrick(gx, gz, w, l, color) {
    if (!canPlace(gx, gz, w, l)) return false;
    const mesh = createBrickMesh(gx, gz, w, l, color);
    scene.add(mesh);
    const entry = { mesh, gx, gz, w, l, color };
    placedBricks.push(entry);
    for (let x = gx; x < gx + w; x++) {
      for (let z = gz; z < gz + l; z++) {
        grid[x][z] = entry;
      }
    }
    updateCount();
    return true;
  }

  function removeBrick(gx, gz) {
    const entry = grid[gx][gz];
    if (!entry) return;
    scene.remove(entry.mesh);
    const idx = placedBricks.indexOf(entry);
    if (idx !== -1) placedBricks.splice(idx, 1);
    for (let x = entry.gx; x < entry.gx + entry.w; x++) {
      for (let z = entry.gz; z < entry.gz + entry.l; z++) {
        if (grid[x][z] === entry) grid[x][z] = null;
      }
    }
    updateCount();
  }

  function clearAll() {
    for (const entry of placedBricks) scene.remove(entry.mesh);
    placedBricks = [];
    grid = Array.from({ length: GRID }, () => Array(GRID).fill(null));
    updateCount();
  }

  function updateCount() {
    const bricksLabel = typeof t === 'function' ? t('builder.bricks') : 'bricks';
    document.getElementById('placedCount').textContent =
      placedBricks.length + ' ' + bricksLabel;
  }

  // ── Raycaster & ground plane ──
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const intersectPoint = new THREE.Vector3();

  function getIntersects(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    return raycaster.intersectObjects(scene.children, true);
  }

  function getGridPos(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    if (raycaster.ray.intersectPlane(groundPlane, intersectPoint)) {
      const gx = Math.floor(intersectPoint.x + half);
      const gz = Math.floor(intersectPoint.z + half);
      if (gx >= 0 && gx < GRID && gz >= 0 && gz < GRID) {
        return { gx, gz };
      }
    }
    return null;
  }

  let isOrbiting = false;
  controls.addEventListener('start', function () { isOrbiting = true; });
  controls.addEventListener('end', function () { isOrbiting = false; });

  renderer.domElement.addEventListener('click', function (event) {
    if (isOrbiting) return;

    // Check all intersections for bricks to remove
    const intersects = getIntersects(event);
    for (const hit of intersects) {
      let obj = hit.object;
      while (obj) {
        if (obj.userData && obj.userData.BRICK_ID !== undefined) {
          const gp = obj.userData.gridPos;
          if (gp) { removeBrick(gp.gx, gp.gz); return; }
        }
        obj = obj.parent;
      }
    }

    // Place brick using ray-plane intersection (more reliable than mesh hit)
    const gp = getGridPos(event);
    if (gp) {
      const bt = BRICK_TYPES[selectedBrickIdx];
      placeBrick(gp.gx, gp.gz, bt.w, bt.l, selectedColor);
    }
  });

  // Highlight on hover
  const highlight = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xFFFF00, transparent: true, opacity: 0.2, depthWrite: false })
  );
  highlight.rotation.x = -Math.PI / 2;
  highlight.position.y = 0.005;
  highlight.visible = false;
  scene.add(highlight);

  renderer.domElement.addEventListener('mousemove', function (event) {
    const gp = getGridPos(event);
    if (gp) {
      const bt = BRICK_TYPES[selectedBrickIdx];
      if (gp.gx >= 0 && gp.gx + bt.w <= GRID && gp.gz >= 0 && gp.gz + bt.l <= GRID) {
        highlight.position.set(gp.gx - half + bt.w / 2, 0.005, gp.gz - half + bt.l / 2);
        highlight.scale.set(bt.w, bt.l, 1);
        highlight.visible = canPlace(gp.gx, gp.gz, bt.w, bt.l);
        return;
      }
    }
    highlight.visible = false;
  });

  renderer.domElement.addEventListener('mouseleave', function () { highlight.visible = false; });

  // ── STL Export ──
  function exportSTL() {
    const status = document.getElementById('exportStatus');
    if (placedBricks.length === 0) {
      const errMsg = typeof t === 'function' ? t('designer.exportErr') : 'Place at least one brick first';
    status.textContent = errMsg;
      status.style.color = '#FF6B6B';
      setTimeout(function () { status.textContent = ''; }, 3000);
      return;
    }

    const exportingMsg = typeof t === 'function' ? t('designer.exporting') : 'Generating STL...';
    status.textContent = exportingMsg;
    status.style.color = '#FFD500';

    try {
      const exporter = new THREE.STLExporter();
      const exportGroup = new THREE.Group();

      for (const entry of placedBricks) {
        exportGroup.add(createBrickMesh(entry.gx, entry.gz, entry.w, entry.l, entry.color));
      }

      const box = new THREE.Box3().setFromObject(exportGroup);
      const center = box.getCenter(new THREE.Vector3());
      exportGroup.position.sub(center);

      scene.add(exportGroup);
      const result = exporter.parse(exportGroup, { binary: true });
      scene.remove(exportGroup);

      const blob = new Blob([result], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lego-model.stl';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const okMsg = typeof t === 'function' ? t('designer.exportOk') : 'Exported';
      status.textContent = okMsg + ' ' + placedBricks.length + ' STL';
      status.style.color = '#00A651';
      setTimeout(function () { status.textContent = ''; }, 4000);
    } catch (e) {
      console.error(e);
      status.textContent = 'Export failed';
      status.style.color = '#FF6B6B';
    }
  }

  // ── UI ──
  document.getElementById('brickOptions').addEventListener('click', function (e) {
    const btn = e.target.closest('.brick-opt');
    if (!btn) return;
    document.querySelectorAll('.brick-opt').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    selectedBrickIdx = BRICK_TYPES.findIndex(function (t) {
      return t.w === parseInt(btn.dataset.w) && t.l === parseInt(btn.dataset.l);
    });
    if (selectedBrickIdx === -1) selectedBrickIdx = 0;
  });

  document.getElementById('colorOptions').addEventListener('click', function (e) {
    const btn = e.target.closest('.color-opt');
    if (!btn) return;
    document.querySelectorAll('.color-opt').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    selectedColor = btn.dataset.color;
  });

  document.getElementById('clearBricks').addEventListener('click', clearAll);
  document.getElementById('exportSTL').addEventListener('click', exportSTL);

  // ── Resize ──
  function onResize() {
    const cw2 = container.clientWidth;
    const ch2 = container.clientHeight;
    if (cw2 > 0 && ch2 > 0) {
      camera.aspect = cw2 / ch2;
      camera.updateProjectionMatrix();
      renderer.setSize(cw2, ch2);
    }
  }

  window.addEventListener('resize', onResize);
  new ResizeObserver(onResize).observe(container);

  // ── Render loop ──
  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  // ── Initial demo ──
  placeBrick(2, 2, 2, 2, '#DA291C');
  placeBrick(2, 4, 2, 4, '#FFD500');
  placeBrick(4, 2, 2, 2, '#0055BF');
  placeBrick(4, 4, 1, 1, '#00A651');
  placeBrick(5, 4, 1, 1, '#00A651');
  placeBrick(4, 5, 1, 1, '#00A651');
  placeBrick(5, 5, 1, 1, '#00A651');

})();
