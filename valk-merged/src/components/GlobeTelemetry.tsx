import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Lang } from '../i18n';
import type { DiscordGuildInfo, GuildDetailsResponse, MinistryId } from '../types/dashboard';

export interface MinistryMeta {
  id: MinistryId;
  lat: number;
  lon: number;
  titleAr: string;
  titleEn: string;
  subAr: string;
  subEn: string;
  code: string;
}

export const MINISTRY_NODES: MinistryMeta[] = [
  {
    id: 'protection',
    lat: 26,
    lon: 18,
    titleAr: 'وزارة الحماية',
    titleEn: 'Ministry of Protection',
    subAr: 'مانع السب، منع الانقلاب، AutoMod',
    subEn: 'Anti-Swear, Anti-Raid & AutoMod',
    code: 'M-01',
  },
  {
    id: 'entertainment',
    lat: 16,
    lon: 82,
    titleAr: 'وزارة الترفيه وأونو',
    titleEn: 'Ministry of Fun & UNO',
    subAr: 'أونو، ملصقات الأوراق، التحديات والمستويات',
    subEn: 'UNO Cards, Stickers, Quiz & XP',
    code: 'M-02',
  },
  {
    id: 'welcome',
    lat: -14,
    lon: 48,
    titleAr: 'وزارة الترحيب والهوية',
    titleEn: 'Ministry of Welcome',
    subAr: 'بطاقات الترحيب والقنوات الرسمية',
    subEn: 'Welcome Cards & Channels',
    code: 'M-03',
  },
  {
    id: 'roles',
    lat: 34,
    lon: -48,
    titleAr: 'وزارة الرتب والإدارة',
    titleEn: 'Ministry of Roles',
    subAr: 'الرتب التلقائية وصلاحيات الإدارة',
    subEn: 'Auto-Roles & Server Hierarchy',
    code: 'M-04',
  },
  {
    id: 'logs',
    lat: -22,
    lon: -30,
    titleAr: 'وزارة السجلات والبيانات',
    titleEn: 'Ministry of Logs',
    subAr: 'سجلات الرقابة وإحصائيات السيرفر',
    subEn: 'Audit Logs & Telemetry',
    code: 'M-05',
  },
];

function latLonToVec3(lat: number, lon: number, radius: number, out = new THREE.Vector3()): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

function buildMinistryMesh(id: MinistryId): {
  group: THREE.Group;
  mat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
  hitbox: THREE.Mesh;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.35,
    metalness: 0.25,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.5,
    metalness: 0.3,
  });

  // Base plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.32), darkMat);
  plinth.position.y = 0.022;
  group.add(plinth);

  if (id === 'protection') {
    // Classical Ministry Citadel with 4 columns + pediment + spire
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.24), mat);
    floor.position.y = 0.06;
    group.add(floor);
    const colGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.14, 10);
    [
      [-0.075, -0.075],
      [0.075, -0.075],
      [-0.075, 0.075],
      [0.075, 0.075],
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(colGeo, mat);
      col.position.set(cx, 0.145, cz);
      group.add(col);
    });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.09, 4), mat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.255;
    group.add(roof);
  } else if (id === 'entertainment') {
    // Twin towers + floating crystal diamond
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, 0.085), mat);
    t1.position.set(-0.06, 0.15, 0);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.17, 0.085), mat);
    t2.position.set(0.06, 0.125, 0.02);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.05), darkMat);
    bridge.position.set(0, 0.16, 0.01);
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), mat);
    prism.position.set(0, 0.31, 0);
    group.add(t1, t2, bridge, prism);
  } else if (id === 'welcome') {
    // Grand Triumphal Arch / Gateway
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), mat);
    pL.position.set(-0.075, 0.15, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), mat);
    pR.position.set(0.075, 0.15, 0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.095), mat);
    lintel.position.set(0, 0.275, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.05, 12), mat);
    crown.position.set(0, 0.325, 0);
    group.add(pL, pR, lintel, crown);
  } else if (id === 'roles') {
    // Stepped Ziggurat / Council Pyramid
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.24), mat);
    step1.position.y = 0.075;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.065, 0.17), darkMat);
    step2.position.y = 0.135;
    const step3 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), mat);
    step3.position.y = 0.205;
    const obelisk = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 4), mat);
    obelisk.rotation.y = Math.PI / 4;
    obelisk.position.y = 0.29;
    group.add(step1, step2, step3, obelisk);
  } else {
    // Observatory Dome + Telemetry Tower
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.14, 18), mat);
    baseCyl.position.y = 0.115;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      mat
    );
    dome.position.y = 0.185;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.13, 8), mat);
    mast.position.y = 0.31;
    group.add(baseCyl, dome, mast);
  }

  // Selection base ring
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.32,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.245, 24), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.008;
  group.add(halo);

  // Generous clickable raycast hitbox on Layer 1
  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.42, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.2;
  hitbox.layers.enable(1);
  hitbox.userData.ministryId = id;
  group.add(hitbox);

  return { group, mat, haloMat, hitbox };
}

interface GlobeTelemetryProps {
  lang: Lang;
  selectedGuild: DiscordGuildInfo | null;
  guildDetails: GuildDetailsResponse | null;
  activeMinistry: MinistryId | null;
  onSelectMinistry: (id: MinistryId) => void;
}

export const GlobeTelemetry: React.FC<GlobeTelemetryProps> = ({
  lang,
  selectedGuild,
  guildDetails,
  activeMinistry,
  onSelectMinistry,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeMinistryRef = useRef<MinistryId | null>(activeMinistry);
  const onSelectMinistryRef = useRef(onSelectMinistry);

  activeMinistryRef.current = activeMinistry;
  onSelectMinistryRef.current = onSelectMinistry;

  const [livePingMs, setLivePingMs] = useState<number | null>(null);
  const [localClock, setLocalClock] = useState<string>('');
  const [hoveredMinistry, setHoveredMinistry] = useState<MinistryId | null>(null);

  useEffect(() => {
    const updateClock = () => {
      setLocalClock(
        new Date().toLocaleTimeString(lang === 'ar' ? 'ar-IQ' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    updateClock();
    const clockTimer = window.setInterval(updateClock, 1000);

    const measurePing = async () => {
      const start = performance.now();
      try {
        await fetch(window.location.origin + '/?ping=' + Date.now(), {
          method: 'HEAD',
          cache: 'no-store',
        });
        setLivePingMs(Math.max(1, Math.round(performance.now() - start)));
      } catch {
        setLivePingMs(null);
      }
    };
    measurePing();
    const pingTimer = window.setInterval(measurePing, 7000);

    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(pingTimer);
    };
  }, [lang]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0d);
    scene.fog = new THREE.FogExp2(0x0a0a0d, 0.065);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.48, 5.0);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Pure Monochrome Studio Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x09090d, 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(4.5, 4.5, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xd4d4d8, 0.85);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const RADIUS = 1.48;

    // 1. Monochrome Black Obsidian Sphere
    const coreGeo = new THREE.SphereGeometry(RADIUS, 48, 36);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0f0f13,
      roughness: 0.78,
      metalness: 0.22,
    });
    globeGroup.add(new THREE.Mesh(coreGeo, coreMat));

    // 2. White Architectural Geodesic Grid
    const wireGeo = new THREE.IcosahedronGeometry(RADIUS + 0.012, 3);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.13,
    });
    globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

    // 3. White Dot-Matrix Nodes
    const dotCount = 260;
    const dotGeo = new THREE.SphereGeometry(0.014, 6, 6);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const dotsInstanced = new THREE.InstancedMesh(dotGeo, dotMat, dotCount);
    const _dummy = new THREE.Object3D();
    for (let i = 0; i < dotCount; i++) {
      const y = 1 - (i / (dotCount - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = i * 2.39996323;
      _dummy.position
        .set(Math.cos(theta) * r, y, Math.sin(theta) * r)
        .multiplyScalar(RADIUS + 0.015);
      _dummy.scale.setScalar(0.7 + (i % 3) * 0.25);
      _dummy.updateMatrix();
      dotsInstanced.setMatrixAt(i, _dummy.matrix);
    }
    dotsInstanced.instanceMatrix.needsUpdate = true;
    dotsInstanced.computeBoundingSphere();
    globeGroup.add(dotsInstanced);

    // 4. Monochrome Orbital Rings
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(RADIUS + 0.44, 0.006, 8, 96), ringMat);
    ring1.rotation.x = Math.PI * 0.4;
    ring1.rotation.y = Math.PI * 0.12;
    globeGroup.add(ring1);

    // 5. Place 5 Architectural Ministry Buildings Standing Radially on Globe
    const UP = new THREE.Vector3(0, 1, 0);
    const _pos = new THREE.Vector3();
    const _normal = new THREE.Vector3();
    const hitboxes: THREE.Mesh[] = [];
    const ministryHandles: Array<{
      id: MinistryId;
      mat: THREE.MeshStandardMaterial;
      haloMat: THREE.MeshBasicMaterial;
      group: THREE.Group;
    }> = [];

    MINISTRY_NODES.forEach((node) => {
      const built = buildMinistryMesh(node.id);
      latLonToVec3(node.lat, node.lon, RADIUS, _pos);
      _normal.copy(_pos).normalize();

      built.group.position.copy(_pos);
      built.group.quaternion.setFromUnitVectors(UP, _normal);

      globeGroup.add(built.group);
      hitboxes.push(built.hitbox);
      ministryHandles.push({
        id: node.id,
        mat: built.mat,
        haloMat: built.haloMat,
        group: built.group,
      });
    });

    // Pointer drag + raycast click on buildings
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let rotVelY = 0;
    let rotVelX = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const mouse = new THREE.Vector2();

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';

    const updateHover = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0 && hits[0].object.userData.ministryId) {
        const id = hits[0].object.userData.ministryId as MinistryId;
        setHoveredMinistry(id);
        if (!isDragging) dom.style.cursor = 'pointer';
        return id;
      }
      setHoveredMinistry(null);
      if (!isDragging) dom.style.cursor = 'grab';
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) {
        updateHover(e.clientX, e.clientY);
        return;
      }
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      rotVelY = dx * 0.0065;
      rotVelX = dy * 0.005;
      globeGroup.rotation.y += rotVelY;
      globeGroup.rotation.x = THREE.MathUtils.clamp(
        globeGroup.rotation.x + rotVelX,
        -0.85,
        0.85
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId);
      }

      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) < 7) {
        const hitId = updateHover(e.clientX, e.clientY);
        if (hitId) {
          onSelectMinistryRef.current(hitId);
        }
      } else {
        dom.style.cursor = 'grab';
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      if (!isDragging) {
        globeGroup.rotation.y += delta * 0.16 + rotVelY * 0.5;
        rotVelY *= 0.92;
        rotVelX *= 0.92;
      }

      // Highlight selected ministry building cleanly in crisp white
      const activeId = activeMinistryRef.current;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4);
      ministryHandles.forEach((item) => {
        const isSelected = item.id === activeId;
        item.mat.emissive.setHex(isSelected ? 0xffffff : 0x000000);
        item.mat.emissiveIntensity = isSelected ? 0.42 + pulse * 0.22 : 0;
        item.haloMat.opacity = isSelected ? 0.68 + pulse * 0.28 : 0.25;
        const scale = isSelected ? 1.14 : 1.0;
        item.group.scale.lerp(new THREE.Vector3(scale, scale, scale), 0.12);
      });

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      ringMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  const serverName =
    guildDetails?.guildInfo.name ||
    selectedGuild?.name ||
    (lang === 'ar' ? 'سيرفر Valk الافتراضي' : 'Valk Demo Server');
  const serverIconUrl = selectedGuild?.icon
    ? `https://cdn.discordapp.com/icons/${encodeURIComponent(
        selectedGuild.id
      )}/${encodeURIComponent(selectedGuild.icon)}.png?size=128`
    : null;
  const roleLabel = guildDetails?.roleLabel || selectedGuild?.roleLabel;
  const roleText =
    roleLabel === 'owner'
      ? lang === 'ar'
        ? 'مالك السيرفر (Owner)'
        : 'Server Owner'
      : roleLabel === 'administrator'
      ? lang === 'ar'
        ? 'أدمن كامل (Administrator)'
        : 'Administrator'
      : roleLabel === 'manage_server'
      ? lang === 'ar'
        ? 'صلاحية إدارة السيرفر'
        : 'Manage Server'
      : lang === 'ar'
      ? 'عرض عام'
      : 'Preview';

  const hoveredMeta = hoveredMinistry
    ? MINISTRY_NODES.find((m) => m.id === hoveredMinistry)
    : null;

  return (
    <div
      style={{
        backgroundColor: '#0A0A0D',
        color: '#FFFFFF',
        border: '1px solid rgba(255,255,255,0.16)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Monochrome Server Identity & Telemetry Bar */}
      <div
        style={{
          padding: '1.8rem 2.4rem',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.4rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
          {serverIconUrl ? (
            <img
              src={serverIconUrl}
              alt={serverName}
              style={{
                width: '4.2rem',
                height: '4.2rem',
                borderRadius: '50%',
                border: '1px solid rgba(255,255,255,0.35)',
                filter: 'grayscale(100%) contrast(1.15)',
                objectFit: 'cover',
              }}
            />
          ) : (
            <span
              style={{
                width: '4.2rem',
                height: '4.2rem',
                borderRadius: '50%',
                backgroundColor: '#FFFFFF',
                color: '#0A0A0D',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '1.7rem',
              }}
            >
              V
            </span>
          )}
          <div>
            <div style={{ fontSize: '1.9rem', fontWeight: 600 }}>{serverName}</div>
            <div style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.72)' }}>
              {roleText}
              {guildDetails?.guildInfo.memberCount != null
                ? ` · ${guildDetails.guildInfo.memberCount.toLocaleString()} ${
                    lang === 'ar' ? 'عضو' : 'members'
                  }`
                : ''}
              {guildDetails?.guildInfo.onlineCount != null
                ? ` · ${guildDetails.guildInfo.onlineCount.toLocaleString()} ${
                    lang === 'ar' ? 'متصل' : 'online'
                  }`
                : ''}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1.4rem',
            fontSize: '1.15rem',
            color: 'rgba(255,255,255,0.82)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span>
            {lang === 'ar' ? 'اضغط أي مبنى وزارة على الكوكب' : 'Click any Ministry Building on Planet'}
          </span>
          <span>
            Ping: <strong>{livePingMs !== null ? `${livePingMs} ms` : '--'}</strong>
          </span>
          <span>
            <strong>{localClock || '--:--'}</strong>
          </span>
        </div>
      </div>

      {/* 3D Black & White Planet Viewport with Ministry Buildings */}
      <div style={{ position: 'relative', width: '100%', height: '38rem', backgroundColor: '#0A0A0D' }}>
        <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

        {hoveredMeta && (
          <div
            style={{
              position: 'absolute',
              bottom: '1.6rem',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#FFFFFF',
              color: '#0A0A0D',
              padding: '0.6rem 1.4rem',
              fontSize: '1.25rem',
              fontWeight: 600,
              pointerEvents: 'none',
              border: '1px solid #0A0A0D',
              whiteSpace: 'nowrap',
            }}
          >
            {hoveredMeta.code} · {lang === 'ar' ? hoveredMeta.titleAr : hoveredMeta.titleEn}
          </div>
        )}
      </div>

      {/* Quick Ministry Building Dock Below Planet (100% Black & White) */}
      <div
        style={{
          borderTop: '1px solid rgba(255,255,255,0.12)',
          padding: '1.6rem 2.2rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(17rem, 1fr))',
          gap: '1rem',
        }}
      >
        {MINISTRY_NODES.map((m) => {
          const active = activeMinistry === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMinistry(m.id)}
              style={{
                textAlign: lang === 'ar' ? 'right' : 'left',
                padding: '1.1rem 1.3rem',
                border: active ? '1px solid #FFFFFF' : '1px solid rgba(255,255,255,0.18)',
                backgroundColor: active ? '#FFFFFF' : 'transparent',
                color: active ? '#0A0A0D' : '#FFFFFF',
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'all 0.18s ease',
              }}
            >
              <div style={{ fontSize: '1.05rem', opacity: 0.72, fontVariantNumeric: 'tabular-nums' }}>
                {m.code}
              </div>
              <div style={{ fontSize: '1.42rem', fontWeight: 600, margin: '0.25rem 0' }}>
                {lang === 'ar' ? m.titleAr : m.titleEn}
              </div>
              <div style={{ fontSize: '1.12rem', opacity: 0.78 }}>
                {lang === 'ar' ? m.subAr : m.subEn}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
