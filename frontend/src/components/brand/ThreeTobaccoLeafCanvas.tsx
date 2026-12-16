'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

function createLeafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich golden-emerald base gradient along the tobacco leaf blade
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#1B6E43');
  grad.addColorStop(0.35, '#2A8F52');
  grad.addColorStop(0.68, '#7AA83B');
  grad.addColorStop(1, '#D4AF5A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Fine organic leaf cellular mottling
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1.5 + Math.random() * 5;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(232, 200, 118, 0.08)' : 'rgba(11, 43, 32, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central midrib & lateral golden-green veins
  ctx.strokeStyle = 'rgba(234, 208, 134, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(256, 48);
  ctx.lineTo(256, 472);
  ctx.stroke();

  ctx.lineWidth = 2.2;
  for (let i = 0; i < 9; i++) {
    const y = 95 + i * 38;
    const spread = Math.sin((i / 8) * Math.PI) * 145 + 32;
    ctx.strokeStyle = 'rgba(218, 192, 116, 0.34)';
    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.quadraticCurveTo(256 - spread * 0.55, y - 14, 256 - spread, y - 34);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.quadraticCurveTo(256 + spread * 0.55, y - 14, 256 + spread, y - 34);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createParticleSprite(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const radial = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  radial.addColorStop(0, 'rgba(255, 240, 194, 1)');
  radial.addColorStop(0.35, 'rgba(212, 175, 90, 0.72)');
  radial.addColorStop(1, 'rgba(212, 175, 90, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function buildTobaccoLeafGroup(leafTexture: THREE.CanvasTexture): THREE.Group {
  const leafGroup = new THREE.Group();

  // Organic broad tobacco leaf contour
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -1.55);
  leafShape.bezierCurveTo(0.22, -1.35, 0.92, -0.78, 1.02, -0.05);
  leafShape.bezierCurveTo(1.06, 0.62, 0.56, 1.25, 0, 1.68);
  leafShape.bezierCurveTo(-0.56, 1.25, -1.06, 0.62, -1.02, -0.05);
  leafShape.bezierCurveTo(-0.92, -0.78, -0.22, -1.35, 0, -1.55);

  const bladeGeom = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 36,
  });
  bladeGeom.center();

  // Gentle organic curl / wave along leaf blade so reflections catch at multiple angles
  const posAttr = bladeGeom.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const arch = Math.sin(y * 1.15) * 0.14 - Math.abs(x) * 0.18 + Math.cos(x * 2.4) * 0.05;
    posAttr.setZ(i, z + arch);
  }
  bladeGeom.computeVertexNormals();

  // Remap UVs cleanly over [-1.1..1.1] x [-1.7..1.7]
  const uvAttr = bladeGeom.attributes.uv;
  if (uvAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const u = (posAttr.getX(i) + 1.1) / 2.2;
      const v = (posAttr.getY(i) + 1.7) / 3.4;
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
  }

  const bladeMat = new THREE.MeshStandardMaterial({
    map: leafTexture,
    color: new THREE.Color('#E6F5DB'),
    emissive: new THREE.Color('#143B24'),
    emissiveIntensity: 0.25,
    metalness: 0.26,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });

  const bladeMesh = new THREE.Mesh(bladeGeom, bladeMat);
  bladeMesh.castShadow = true;
  bladeMesh.receiveShadow = true;
  leafGroup.add(bladeMesh);

  // Sculpted golden-tinted midrib stem & tapered petiole
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.86, -0.11),
    new THREE.Vector3(0, -1.0, 0.05),
    new THREE.Vector3(0, 0.0, 0.12),
    new THREE.Vector3(0, 0.95, 0.09),
    new THREE.Vector3(0, 1.58, -0.02),
  ]);
  const stemGeom = new THREE.TubeGeometry(stemCurve, 28, 0.028, 8, false);
  const veinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#CFA858'),
    emissive: new THREE.Color('#4F3B12'),
    emissiveIntensity: 0.22,
    metalness: 0.48,
    roughness: 0.28,
  });
  const stemMesh = new THREE.Mesh(stemGeom, veinMat);
  leafGroup.add(stemMesh);

  // Raised symmetrical lateral ribs
  for (let i = 0; i < 6; i++) {
    const baseY = -0.88 + i * 0.38;
    const span = 0.78 - Math.abs(i - 2.3) * 0.12;
    const zBase = Math.sin(baseY * 1.15) * 0.14;
    [-1, 1].forEach((dir) => {
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, baseY, zBase + 0.04),
        new THREE.Vector3(dir * span * 0.5, baseY + 0.16, zBase + 0.01),
        new THREE.Vector3(dir * span * 0.88, baseY + 0.34, zBase - 0.12),
      ]);
      const ribGeom = new THREE.TubeGeometry(ribCurve, 12, 0.011, 6, false);
      const ribMesh = new THREE.Mesh(ribGeom, veinMat);
      leafGroup.add(ribMesh);
    });
  }

  leafGroup.rotation.z = -0.12;
  leafGroup.rotation.x = 0.18;
  return leafGroup;
}

export function ThreeTobaccoLeafCanvas({
  reducedMotion,
  onWebGLError,
}: {
  reducedMotion: boolean;
  onWebGLError: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      const scene = new THREE.Scene();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
      camera.position.set(0, 0.1, width < 640 ? 6.0 : 5.1);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      // Ambient & emerald rim illumination
      const ambientLight = new THREE.AmbientLight('#8BD8A5', 0.85);
      scene.add(ambientLight);

      const emeraldRim = new THREE.DirectionalLight('#34D399', 1.75);
      emeraldRim.position.set(-3.5, 2.5, -2.5);
      scene.add(emeraldRim);

      const bottomFill = new THREE.DirectionalLight('#0F5238', 1.1);
      bottomFill.position.set(2.0, -3.5, 1.5);
      scene.add(bottomFill);

      // Animated golden key light that sweeps across the leaf
      const goldenSweepLight = new THREE.PointLight('#FFD778', 5.2, 16, 1.5);
      goldenSweepLight.position.set(-3.2, 1.4, 3.2);
      goldenSweepLight.castShadow = true;
      scene.add(goldenSweepLight);

      const leafTexture = createLeafTexture();
      const leafGroup = buildTobaccoLeafGroup(leafTexture);
      scene.add(leafGroup);

      // Subtle floating golden particles
      const particleCount = reducedMotion ? 24 : 95;
      const positions = new Float32Array(particleCount * 3);
      const speeds = new Float32Array(particleCount);
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 8.5;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 5.6;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.4;
        speeds[i] = 0.2 + Math.random() * 0.45;
      }
      const particlesGeom = new THREE.BufferGeometry();
      particlesGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const particleSprite = createParticleSprite();
      const particlesMat = new THREE.PointsMaterial({
        size: 0.14,
        map: particleSprite,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const particles = new THREE.Points(particlesGeom, particlesMat);
      scene.add(particles);

      const handleResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.position.z = w < 640 ? 6.0 : 5.1;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      const startTime = performance.now();

      const animate = (now: number) => {
        const elapsed = (now - startTime) / 1000;

        if (!reducedMotion) {
          // Smooth 360° leaf rotation over ~3.6s sequence + gentle float
          leafGroup.rotation.y = elapsed * ((Math.PI * 2) / 3.6);
          leafGroup.position.y = Math.sin(elapsed * 2.1) * 0.08 + 0.25;
          leafGroup.rotation.x = 0.18 + Math.sin(elapsed * 1.4) * 0.06;

          // Golden light traveling smoothly across the leaf
          const sweepPhase = (elapsed / 2.2) * Math.PI;
          goldenSweepLight.position.x = -3.4 * Math.cos(sweepPhase);
          goldenSweepLight.position.y = 1.6 * Math.sin(sweepPhase * 0.7) + 0.5;
          goldenSweepLight.intensity = 4.5 + Math.sin(elapsed * 2.6) * 1.4;

          // Subtle camera depth drift
          camera.position.x = Math.sin(elapsed * 0.8) * 0.14;
          camera.position.y = 0.1 + Math.cos(elapsed * 0.65) * 0.08;
          camera.lookAt(0, 0.18, 0);

          // Floating golden dust particles rising smoothly
          const pAttr = particlesGeom.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < particleCount; i++) {
            let y = pAttr.getY(i) + speeds[i] * 0.008;
            if (y > 2.9) y = -2.9;
            pAttr.setY(i, y);
          }
          pAttr.needsUpdate = true;
        } else {
          leafGroup.rotation.y = 0.35;
          leafGroup.position.y = 0.22;
        }

        renderer!.render(scene, camera);
        rafId = requestAnimationFrame(animate);
      };

      rafId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
        particlesGeom.dispose();
        particlesMat.dispose();
        particleSprite.dispose();
        leafTexture.dispose();
        renderer?.dispose();
        if (renderer?.domElement && renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      onWebGLError();
    }
  }, [reducedMotion, onWebGLError]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}

