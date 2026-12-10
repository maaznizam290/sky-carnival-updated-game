import * as THREE from 'three';
import { getCompanionById, getHatById, getSkinById } from '../data/customization';
import { CompanionId, HatId, SkinId } from '../types/carnival';

export interface HeroRigHandles {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  gustCrystal: THREE.Mesh;
  gustAuraRing: THREE.Mesh;
  pullAuraRing: THREE.Mesh;
  cloudboard: THREE.Group;
  hatPropeller: THREE.Group | null;
  hatHalo: THREE.Group | null;
  companionGroup: THREE.Group;
  shadowDisc: THREE.Mesh;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(10, 20, 40, 0.52)');
    grad.addColorStop(1, 'rgba(10, 20, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildHeroRig(
  skinId: SkinId,
  hatId: HatId,
  companionId: CompanionId
): HeroRigHandles {
  const skin = getSkinById(skinId);
  const hat = getHatById(hatId);
  const companion = getCompanionById(companionId);

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: skin.primaryColor,
    roughness: 0.42,
    metalness: 0.08,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: skin.secondaryColor,
    roughness: 0.5,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    roughness: 0.35,
    metalness: 0.15,
  });
  const skinToneMat = new THREE.MeshStandardMaterial({
    color: '#ffe0bd',
    roughness: 0.55,
    metalness: 0.02,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.35,
    metalness: 0.1,
  });
  const gloveGlowMat = new THREE.MeshStandardMaterial({
    color: skin.gloveGlow,
    emissive: skin.gloveGlow,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.3,
  });

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.14, 0.36, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(-0.2, 0.32, 0);
  leftLeg.castShadow = true;
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0.2, 0.32, 0);
  rightLeg.castShadow = true;
  bodyPivot.add(rightLeg);

  // Sneakers
  const shoeGeo = new THREE.BoxGeometry(0.24, 0.16, 0.34);
  const leftShoe = new THREE.Mesh(shoeGeo, accentMat);
  leftShoe.position.set(0, -0.22, 0.06);
  leftLeg.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, accentMat);
  rightShoe.position.set(0, -0.22, 0.06);
  rightLeg.add(rightShoe);

  // Torso tunic
  const torsoGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.72, 12);
  const torso = new THREE.Mesh(torsoGeo, primaryMat);
  torso.position.set(0, 0.88, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Belt & wind buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.12, 12), accentMat);
  belt.position.set(0, -0.2, 0);
  torso.add(belt);

  // Wind pack on back
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.22), secondaryMat);
  pack.position.set(0, 0.94, -0.34);
  pack.castShadow = true;
  bodyPivot.add(pack);

  // Scarf collar
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16), accentMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 1.24, 0);
  bodyPivot.add(scarf);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 16, 14), skinToneMat);
  head.position.set(0, 1.58, 0);
  head.castShadow = true;
  bodyPivot.add(head);

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.385, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    darkMat
  );
  hair.position.set(0, 0.02, -0.02);
  head.add(hair);

  // Expressive eyes
  const eyeGeo = new THREE.SphereGeometry(0.065, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, darkMat);
  eyeL.position.set(-0.14, 0.02, 0.32);
  head.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, darkMat);
  eyeR.position.set(0.14, 0.02, 0.32);
  head.add(eyeR);

  // Left arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.44, 1.15, 0);
  const armMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 4, 8), primaryMat);
  armMeshL.position.set(0, -0.2, 0);
  armMeshL.castShadow = true;
  leftArm.add(armMeshL);
  bodyPivot.add(leftArm);

  // Right arm + Magical Gust Glove
  const rightArm = new THREE.Group();
  rightArm.position.set(0.44, 1.15, 0);
  const armMeshR = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 8), primaryMat);
  armMeshR.position.set(0, -0.18, 0);
  armMeshR.castShadow = true;
  rightArm.add(armMeshR);

  const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.28, 10), secondaryMat);
  gauntlet.position.set(0, -0.4, 0.04);
  rightArm.add(gauntlet);

  const gustCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), gloveGlowMat);
  gustCrystal.position.set(0, -0.5, 0.14);
  rightArm.add(gustCrystal);
  bodyPivot.add(rightArm);

  // Gust Blast & Wind Pull FX rings attached to root
  const gustAuraRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.08, 8, 24),
    new THREE.MeshBasicMaterial({
      color: skin.gloveGlow,
      transparent: true,
      opacity: 0,
    })
  );
  gustAuraRing.position.set(0, 1.0, 0.9);
  root.add(gustAuraRing);

  const pullAuraRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.06, 8, 24),
    new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0,
    })
  );
  pullAuraRing.position.set(0, 1.0, 1.4);
  root.add(pullAuraRing);

  // Cloudboard for Cloud Surf
  const cloudboard = new THREE.Group();
  const boardDeck = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 1.1, 6, 12),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.25,
    })
  );
  boardDeck.rotation.x = Math.PI / 2;
  boardDeck.scale.set(1.2, 1, 0.35);
  cloudboard.add(boardDeck);
  cloudboard.position.set(0, 0.08, 0);
  cloudboard.visible = false;
  bodyPivot.add(cloudboard);

  // Equipped Hat
  let hatPropeller: THREE.Group | null = null;
  let hatHalo: THREE.Group | null = null;

  if (hatId === 'propeller_cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: hat.color, roughness: 0.45 });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      capMat
    );
    cap.position.set(0, 0.14, 0);
    head.add(cap);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12, 1, false, -0.8, 1.6), accentMat);
    visor.position.set(0, 0.14, 0.16);
    head.add(visor);

    hatPropeller = new THREE.Group();
    hatPropeller.position.set(0, 0.58, 0);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.04, 0.12),
      new THREE.MeshStandardMaterial({ color: hat.accentColor, roughness: 0.3 })
    );
    hatPropeller.add(blade);
    head.add(hatPropeller);
  } else if (hatId === 'pilot_goggles') {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 14), darkMat);
    strap.position.set(0, 0.18, 0);
    head.add(strap);

    const lensMat = new THREE.MeshStandardMaterial({
      color: hat.color,
      emissive: hat.color,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.5,
    });
    const goggleL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), lensMat);
    goggleL.rotation.x = Math.PI / 2;
    goggleL.position.set(-0.14, 0.2, 0.35);
    head.add(goggleL);

    const goggleR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), lensMat);
    goggleR.rotation.x = Math.PI / 2;
    goggleR.position.set(0.14, 0.2, 0.35);
    head.add(goggleR);
  } else if (hatId === 'carnival_crown') {
    const crownMat = new THREE.MeshStandardMaterial({
      color: hat.color,
      roughness: 0.28,
      metalness: 0.55,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.22, 8), crownMat);
    base.position.set(0, 0.42, 0);
    head.add(base);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: hat.accentColor,
        emissive: hat.accentColor,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      })
    );
    gem.position.set(0, 0.58, 0.05);
    head.add(gem);
  } else if (hatId === 'cloud_halo') {
    hatHalo = new THREE.Group();
    hatHalo.position.set(0, 0.62, 0);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.045, 8, 24),
      new THREE.MeshStandardMaterial({
        color: hat.accentColor,
        emissive: hat.color,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      })
    );
    ring.rotation.x = Math.PI / 2;
    hatHalo.add(ring);
    head.add(hatHalo);
  }

  // Companion 3D group hovering near left shoulder
  const companionGroup = new THREE.Group();
  companionGroup.position.set(-0.88, 1.55, -0.2);

  const compBodyMat = new THREE.MeshStandardMaterial({
    color: companion.bodyColor,
    roughness: 0.4,
    metalness: 0.1,
  });
  const compAccMat = new THREE.MeshStandardMaterial({
    color: companion.accentColor,
    emissive: companion.accentColor,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });

  if (companionId === 'starling') {
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), compBodyMat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 18), compAccMat);
    halo.rotation.x = Math.PI / 2;
    companionGroup.add(starCore, halo);
  } else if (companionId === 'pinwheel_sprite') {
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), compAccMat);
    companionGroup.add(hub);
    for (let i = 0; i < 4; i++) {
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.04), compBodyMat);
      const a = (i * Math.PI) / 2;
      sail.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.06);
      sail.rotation.z = a;
      companionGroup.add(sail);
    }
  } else if (companionId === 'balloon_pup') {
    const pupBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.2, 4, 8), compBodyMat);
    pupBody.rotation.z = Math.PI / 2;
    const pupHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), compBodyMat);
    pupHead.position.set(0.14, 0.14, 0);
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), compAccMat);
    earL.position.set(0.12, 0.28, 0.1);
    const earR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), compAccMat);
    earR.position.set(0.12, 0.28, -0.1);
    companionGroup.add(pupBody, pupHead, earL, earR);
  } else {
    // Pufflet cloud buddy
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), compBodyMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), compBodyMat);
    p2.position.set(-0.16, -0.05, 0);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), compBodyMat);
    p3.position.set(0.16, -0.05, 0);
    const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), compAccMat);
    bow.position.set(0, 0.22, 0.08);
    companionGroup.add(p1, p2, p3, bow);
  }
  root.add(companionGroup);

  // Ground contact shadow disc
  const shadowTex = createContactShadowTexture();
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 1.6),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(0, 0.03, 0);
  root.add(shadowDisc);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    gustCrystal,
    gustAuraRing,
    pullAuraRing,
    cloudboard,
    hatPropeller,
    hatHalo,
    companionGroup,
    shadowDisc,
  };
}

export function buildGhostMesh(): THREE.Group {
  const group = new THREE.Group();
  const ghostMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#22d3ee',
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.45,
    roughness: 0.2,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.75, 10), ghostMat);
  body.position.y = 0.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), ghostMat);
  head.position.y = 1.5;
  group.add(body, head);
  return group;
}
