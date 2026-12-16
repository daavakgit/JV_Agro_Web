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
  grad.addColorStop(0, '#125434');
  grad.addColorStop(0.32, '#278A50');
  grad.addColorStop(0.68, '#7FAF3D');
  grad.addColorStop(1, '#E2BE66');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Fine organic leaf cellular mottling
  for (let i = 0; i < 450; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1.5 + Math.random() * 4.8;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(244, 214, 134, 0.09)' : 'rgba(9, 38, 28, 0.09)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central midrib & lateral golden-green veins
  ctx.strokeStyle = 'rgba(245, 219, 146, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(256, 44);
  ctx.lineTo(256, 474);
  ctx.stroke();

  ctx.lineWidth = 2.2;
  for (let i = 0; i < 9; i++) {
    const y = 92 + i * 38;
    const spread = Math.sin((i / 8) * Math.PI) * 148 + 30;
    ctx.strokeStyle = 'rgba(232, 204, 128, 0.4)';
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
  radial.addColorStop(0, 'rgba(255, 245, 206, 1)');
  radial.addColorStop(0.35, 'rgba(220, 182, 95, 0.78)');
  radial.addColorStop(1, 'rgba(212, 175, 90, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function buildTobaccoLeafGroup(
  leafTexture: THREE.CanvasTexture,
  geometriesToDispose: THREE.BufferGeometry[],
  materialsToDispose: THREE.Material[]
): THREE.Group {
  const leafGroup = new THREE.Group();

  // Organic broad tobacco leaf contour
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -1.55);
  leafShape.bezierCurveTo(0.22, -1.35, 0.92, -0.78, 1.02, -0.05);
  leafShape.bezierCurveTo(1.06, 0.62, 0.56, 1.25, 0, 1.68);
  leafShape.bezierCurveTo(-0.56, 1.25, -1.06, 0.62, -1.02, -0.05);
  leafShape.bezierCurveTo(-0.92, -0.78, -0.22, -1.35, 0, -1.55);

  const bladeGeom = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.034,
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
    color: new THREE.Color('#ECFAEA'),
    emissive: new THREE.Color('#133C24'),
    emissiveIntensity: 0.28,
    metalness: 0.28,
    roughness: 0.26,
    side: THREE.DoubleSide,
  });
  geometriesToDispose.push(bladeGeom);
  materialsToDispose.push(bladeMat);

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
  const stemGeom = new THREE.TubeGeometry(stemCurve, 28, 0.029, 8, false);
  const veinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#DAB463'),
    emissive: new THREE.Color('#5A4314'),
    emissiveIntensity: 0.25,
    metalness: 0.54,
    roughness: 0.25,
  });
  geometriesToDispose.push(stemGeom);
  materialsToDispose.push(veinMat);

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
      geometriesToDispose.push(ribGeom);
      const ribMesh = new THREE.Mesh(ribGeom, veinMat);
      leafGroup.add(ribMesh);
    });
  }

  leafGroup.rotation.z = -0.1;
  leafGroup.rotation.x = 0.16;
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
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];

    try {
      const scene = new THREE.Scene();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
      camera.position.set(0, 0.12, width < 640 ? 6.1 : 5.15);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      // Ambient, emerald rim, and warm under-fill lighting
      const ambientLight = new THREE.AmbientLight('#8CE0AA', 0.9);
      scene.add(ambientLight);

      const emeraldRim = new THREE.DirectionalLight('#34D399', 1.9);
      emeraldRim.position.set(-3.6, 2.6, -2.5);
      scene.add(emeraldRim);

      const warmRim = new THREE.DirectionalLight('#F3D37A', 1.15);
      warmRim.position.set(3.2, 1.8, -1.8);
      scene.add(warmRim);

      const bottomFill = new THREE.DirectionalLight('#0F5238', 1.15);
      bottomFill.position.set(2.0, -3.5, 1.5);
      scene.add(bottomFill);

      // Animated golden sweep light catching veins & orbital rings
      const goldenSweepLight = new THREE.PointLight('#FFDB80', 5.8, 16, 1.45);
      goldenSweepLight.position.set(-3.2, 1.4, 3.2);
      goldenSweepLight.castShadow = true;
      scene.add(goldenSweepLight);

      const stageGroup = new THREE.Group();
      scene.add(stageGroup);

      const leafTexture = createLeafTexture();
      const heroLeaf = buildTobaccoLeafGroup(leafTexture, geometriesToDispose, materialsToDispose);
      heroLeaf.position.set(0, 0.25, 0);
      stageGroup.add(heroLeaf);

      // Two subtle companion accent leaves orbiting in 3D depth
      const companionLeafA = buildTobaccoLeafGroup(
        leafTexture,
        geometriesToDispose,
        materialsToDispose
      );
      companionLeafA.scale.setScalar(0.32);
      companionLeafA.position.set(-2.05, 0.85, -1.1);
      companionLeafA.rotation.set(0.35, 0.4, -0.55);
      stageGroup.add(companionLeafA);

      const companionLeafB = buildTobaccoLeafGroup(
        leafTexture,
        geometriesToDispose,
        materialsToDispose
      );
      companionLeafB.scale.setScalar(0.28);
      companionLeafB.position.set(2.05, -0.25, -0.9);
      companionLeafB.rotation.set(-0.25, -0.5, 0.65);
      stageGroup.add(companionLeafB);

      // Twin thin metallic champagne-gold 3D orbital halos
      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#E8C670'),
        emissive: new THREE.Color('#6F5219'),
        emissiveIntensity: 0.3,
        metalness: 0.85,
        roughness: 0.2,
        transparent: true,
        opacity: 0.72,
      });
      materialsToDispose.push(ringMat);

      const outerHaloGeom = new THREE.TorusGeometry(2.15, 0.014, 16, 120);
      const innerHaloGeom = new THREE.TorusGeometry(1.75, 0.01, 16, 110);
      geometriesToDispose.push(outerHaloGeom, innerHaloGeom);

      const outerHalo = new THREE.Mesh(outerHaloGeom, ringMat);
      outerHalo.position.set(0, 0.25, -0.15);
      outerHalo.rotation.set(Math.PI / 2.6, 0.28, 0);
      stageGroup.add(outerHalo);

      const innerHalo = new THREE.Mesh(innerHaloGeom, ringMat);
      innerHalo.position.set(0, 0.25, -0.15);
      innerHalo.rotation.set(-Math.PI / 2.8, -0.35, 0.2);
      stageGroup.add(innerHalo);

      // Floating golden stardust particles
      const particleCount = reducedMotion ? 28 : 135;
      const positions = new Float32Array(particleCount * 3);
      const speeds = new Float32Array(particleCount);
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 9.0;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 5.8;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 4.8 - 0.5;
        speeds[i] = 0.22 + Math.random() * 0.48;
      }
      const particlesGeom = new THREE.BufferGeometry();
      particlesGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const particleSprite = createParticleSprite();
      const particlesMat = new THREE.PointsMaterial({
        size: 0.145,
        map: particleSprite,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      geometriesToDispose.push(particlesGeom);
      materialsToDispose.push(particlesMat);
      const particles = new THREE.Points(particlesGeom, particlesMat);
      scene.add(particles);

      // Subtle interactive pointer parallax target
      const pointer = { x: 0, y: 0 };
      const handlePointerMove = (ev: PointerEvent) => {
        if (reducedMotion) return;
        pointer.x = ((ev.clientX / (window.innerWidth || 1)) - 0.5) * 0.45;
        pointer.y = -((ev.clientY / (window.innerHeight || 1)) - 0.5) * 0.28;
      };
      window.addEventListener('pointermove', handlePointerMove, { passive: true });

      const handleResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.position.z = w < 640 ? 6.1 : 5.15;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      const startTime = performance.now();

      const animate = (now: number) => {
        const elapsed = (now - startTime) / 1000;

        if (!reducedMotion) {
          // Smooth cinematic depth entrance during first 1.1s
          const introProgress = Math.min(1, elapsed / 1.1);
          const easedIntro = 1 - Math.pow(1 - introProgress, 3);
          const scaleFactor = 0.58 + easedIntro * 0.42;
          heroLeaf.scale.setScalar(scaleFactor);

          // Smooth 360° hero leaf rotation + gentle float
          heroLeaf.rotation.y = elapsed * ((Math.PI * 2) / 3.8);
          heroLeaf.position.y = Math.sin(elapsed * 2.1) * 0.08 + 0.26;
          heroLeaf.rotation.x = 0.16 + Math.sin(elapsed * 1.4) * 0.06;

          // Counter-precessing 3D golden halos
          outerHalo.rotation.z = elapsed * 0.42;
          outerHalo.rotation.x = Math.PI / 2.6 + Math.sin(elapsed * 0.9) * 0.08;
          innerHalo.rotation.z = -elapsed * 0.58;
          innerHalo.rotation.y = -0.35 + Math.cos(elapsed * 0.8) * 0.1;

          // Companion leaves gentle 3D orbit drift
          companionLeafA.rotation.y = 0.4 + elapsed * 0.65;
          companionLeafA.position.y = 0.85 + Math.sin(elapsed * 1.6) * 0.12;
          companionLeafB.rotation.y = -0.5 - elapsed * 0.55;
          companionLeafB.position.y = -0.25 + Math.cos(elapsed * 1.5) * 0.11;

          // Smooth pointer-driven 3D stage tilt
          stageGroup.rotation.y += (pointer.x - stageGroup.rotation.y) * 0.05;
          stageGroup.rotation.x += (pointer.y - stageGroup.rotation.x) * 0.05;

          // Sweeping golden light traveling across the leaf & rings
          const sweepPhase = (elapsed / 2.1) * Math.PI;
          goldenSweepLight.position.x = -3.6 * Math.cos(sweepPhase);
          goldenSweepLight.position.y = 1.6 * Math.sin(sweepPhase * 0.75) + 0.5;
          goldenSweepLight.intensity = 5.0 + Math.sin(elapsed * 2.6) * 1.5;

          // Subtle camera depth drift
          camera.position.x = Math.sin(elapsed * 0.75) * 0.15;
          camera.position.y = 0.12 + Math.cos(elapsed * 0.6) * 0.08;
          camera.lookAt(0, 0.2, 0);

          // Floating golden stardust particles rising smoothly with gentle sway
          const pAttr = particlesGeom.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < particleCount; i++) {
            let y = pAttr.getY(i) + speeds[i] * 0.009;
            if (y > 3.0) y = -3.0;
            const x = pAttr.getX(i) + Math.sin(elapsed * 0.9 + i) * 0.0012;
            pAttr.setY(i, y);
            pAttr.setX(i, x);
          }
          pAttr.needsUpdate = true;
        } else {
          heroLeaf.rotation.y = 0.35;
          heroLeaf.position.y = 0.24;
        }

        renderer!.render(scene, camera);
        rafId = requestAnimationFrame(animate);
      };

      rafId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('resize', handleResize);
        geometriesToDispose.forEach((g) => g.dispose());
        materialsToDispose.forEach((m) => m.dispose());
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
