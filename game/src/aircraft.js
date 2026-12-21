/**
 * KESTREL DUSK — High-Detail Sculpted Low-Poly KF-24 Kestrel Twin-Tail Fighter Jet
 * Engineered with multi-station lofted chined fuselage, procedural panel-line & squadron
 * livery textures (KF-24 / 024), prominent reflective teardrop canopy, recessed twin
 * rectangular side intakes, razor-thin swept cropped-delta wings, 6 detailed multi-color
 * intercept missiles on underwing pylons & wingtip rails, metallic convergent nozzles,
 * converging blue-orange afterburner with Mach shock diamonds, airbrake, antennas & fine contrails.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  /**
   * Build a clean lofted multi-station low-poly fuselage along Z with octagonal chine cross-sections.
   * Each station: { z, rx, ryTop, ryBot, yOff, chineY }
   */
  function buildLoftedHull(stations) {
    // 8-point fighter cross-section (flat-shaded hard chine profile)
    const profileAngles = [
      [0.0, 1.0],      // top spine
      [0.58, 0.72],    // upper-right shoulder
      [1.0, 0.06],     // right chine edge
      [0.72, -0.78],   // lower-right belly
      [0.0, -1.0],     // bottom keel
      [-0.72, -0.78],  // lower-left belly
      [-1.0, 0.06],    // left chine edge
      [-0.58, 0.72],   // upper-left shoulder
    ];
    const ringN = profileAngles.length;
    const positions = [];
    const uvs = [];

    const ringPoint = (st, k) => {
      const [px, py] = profileAngles[k];
      const ry = py >= 0 ? st.ryTop : st.ryBot;
      const x = px * st.rx;
      const y = st.yOff + py * ry;
      return [x, y, st.z];
    };

    const zMin = stations[0].z;
    const zSpan = Math.max(0.001, stations[stations.length - 1].z - zMin);

    for (let s = 0; s < stations.length - 1; s++) {
      const stA = stations[s];
      const stB = stations[s + 1];
      const vA = (stA.z - zMin) / zSpan;
      const vB = (stB.z - zMin) / zSpan;

      for (let k = 0; k < ringN; k++) {
        const kn = (k + 1) % ringN;
        const p00 = ringPoint(stA, k);
        const p10 = ringPoint(stA, kn);
        const p01 = ringPoint(stB, k);
        const p11 = ringPoint(stB, kn);

        const u0 = k / ringN;
        const u1 = (k + 1) / ringN;

        // Triangle 1 & Triangle 2 (outward winding for +Z progression)
        positions.push(...p00, ...p01, ...p10);
        uvs.push(u0, vA, u0, vB, u1, vA);

        positions.push(...p10, ...p01, ...p11);
        uvs.push(u1, vA, u0, vB, u1, vB);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  }

  /** Extrude a razor-thin beveled flat-shaded airfoil surface with normalized UVs */
  function makeThinAirfoil(points2D, thickness) {
    const shape = new THREE.Shape();
    shape.moveTo(points2D[0][0], points2D[0][1]);
    for (let i = 1; i < points2D.length; i++) {
      shape.lineTo(points2D[i][0], points2D[i][1]);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: thickness * 0.42,
      bevelSize: thickness * 0.55,
      bevelSegments: 1,
    });
    geo.translate(0, 0, -thickness * 0.5);

    // Normalize UV coordinates cleanly across bounding box so panel textures map accurately
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const dx = Math.max(0.001, bb.max.x - bb.min.x);
    const dy = Math.max(0.001, bb.max.y - bb.min.y);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) - bb.min.x) / dx;
      const v = (pos.getY(i) - bb.min.y) / dy;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    return geo;
  }

  /** Procedural matte blue-slate fuselage texture with dark dorsal spine, panel lines & rivets */
  function createFuselageTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Main matte light blue-slate tactical base
    ctx.fillStyle = '#73879e';
    ctx.fillRect(0, 0, 512, 512);

    // Darker charcoal-slate dorsal spine band (UV u around 0.0 / 1.0 = top spine)
    ctx.fillStyle = '#3c4859';
    ctx.fillRect(0, 0, 74, 512);
    ctx.fillRect(438, 0, 74, 512);

    // Subtle belly gunmetal tone (UV u around 0.5 = bottom keel)
    ctx.fillStyle = '#475466';
    ctx.fillRect(190, 0, 132, 512);

    // Warm dusk-coral tactical accent stripe flanking dorsal spine
    ctx.fillStyle = '#e55c38';
    ctx.fillRect(72, 135, 10, 290);
    ctx.fillRect(430, 135, 10, 290);

    // Crisp recessed bulkhead & access panel seam lines
    ctx.strokeStyle = 'rgba(26, 33, 44, 0.52)';
    ctx.lineWidth = 2;
    for (let y = 48; y < 490; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (const x of [74, 152, 256, 360, 438]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    // Airbrake hatch & refueling slipway rectangle on dorsal spine
    ctx.strokeStyle = 'rgba(220, 232, 244, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 240, 40, 82);
    ctx.strokeRect(468, 240, 40, 82);

    // Subtle maintenance hatches & fasteners
    ctx.fillStyle = 'rgba(34, 42, 54, 0.45)';
    ctx.fillRect(102, 180, 32, 24);
    ctx.fillRect(378, 180, 32, 24);
    ctx.fillRect(110, 320, 26, 38);
    ctx.fillRect(376, 320, 26, 38);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  /** Procedural wing panel-line & original Kestrel squadron chevron texture */
  function createWingTexture(isRight) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Matte light blue-slate wing upper skin
    ctx.fillStyle = '#7589a0';
    ctx.fillRect(0, 0, 512, 512);

    // Darker slate tactical camouflage/structural spar zone
    ctx.fillStyle = '#53657a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(512, 0);
    ctx.lineTo(512, 150);
    ctx.lineTo(0, 220);
    ctx.closePath();
    ctx.fill();

    // Panel grid seams & control-surface hinge lines
    ctx.strokeStyle = 'rgba(24, 31, 42, 0.56)';
    ctx.lineWidth = 2.5;
    for (const x of [95, 195, 295, 395]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (const y of [110, 225, 345, 420]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Dusk-coral & amber tactical wingtip trim bands
    const tipX = isRight ? 430 : 28;
    ctx.fillStyle = '#e55a36';
    ctx.fillRect(tipX, 180, 44, 290);
    ctx.fillStyle = '#f2ae49';
    ctx.fillRect(isRight ? 412 : 76, 195, 14, 260);

    // Original Kestrel geometric falcon-wing roundel stencil (mid-wing)
    const cx = isRight ? 270 : 242;
    const cy = 280;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(235, 242, 250, 0.72)';
    ctx.fillStyle = 'rgba(38, 48, 62, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(44, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(-44, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner coral diamond flash
    ctx.fillStyle = '#e55a36';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(18, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Subtle NO-STEP walkway stencil line
    ctx.strokeStyle = 'rgba(235, 240, 246, 0.35)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 125, 120, 200);
    ctx.setLineDash([]);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  /** Procedural twin-tail texture with dark fin cap, coral-amber flash, Kestrel crest & "KF-24 / 024" */
  function createTailFinTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Main matte slate-blue tail skin
    ctx.fillStyle = '#6c8098';
    ctx.fillRect(0, 0, 512, 512);

    // Dark gunmetal upper fin cap
    ctx.fillStyle = '#2c3442';
    ctx.fillRect(0, 0, 512, 118);

    // Coral-red & warm amber diagonal tactical squadron flash beneath cap
    ctx.fillStyle = '#e55734';
    ctx.fillRect(0, 118, 512, 42);
    ctx.fillStyle = '#f5b046';
    ctx.fillRect(0, 160, 512, 16);

    // Panel lines & rudder hinge seam
    ctx.strokeStyle = 'rgba(22, 28, 38, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(372, 0);
    ctx.lineTo(372, 512);
    ctx.moveTo(0, 295);
    ctx.lineTo(512, 295);
    ctx.moveTo(0, 415);
    ctx.lineTo(512, 415);
    ctx.stroke();

    // Original Kestrel winged emblem + crisp "KF-24" & "024" tail codes
    ctx.fillStyle = '#f2f5f9';
    ctx.font = 'bold 54px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('024', 256, 266);

    ctx.fillStyle = '#ffd699';
    ctx.font = 'bold 30px Consolas, monospace';
    ctx.fillText('KF-24', 256, 354);

    // Minimalist geometric kestrel wing badge below code
    ctx.strokeStyle = '#f0f4f8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(196, 400);
    ctx.lineTo(256, 378);
    ctx.lineTo(316, 400);
    ctx.lineTo(256, 392);
    ctx.closePath();
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  /** Smooth converging blue-to-orange-to-transparent afterburner flame texture */
  function createFlameTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Vertical gradient: v=0 base near nozzle (bottom of cone) -> v=1 tip (top of cone)
    const grad = ctx.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0.0, 'rgba(130, 215, 255, 0.96)'); // Hot electric blue nozzle throat
    grad.addColorStop(0.18, 'rgba(255, 245, 200, 0.96)'); // Incandescent white-gold core
    grad.addColorStop(0.48, 'rgba(255, 145, 48, 0.85)');  // Fiery amber-orange plume
    grad.addColorStop(0.78, 'rgba(255, 86, 28, 0.42)');   // Converging dusk flame tail
    grad.addColorStop(1.0, 'rgba(255, 65, 20, 0.0)');     // Smooth feathered tip fade
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);

    // Subtle luminous Mach striations
    ctx.fillStyle = 'rgba(255, 252, 232, 0.45)';
    for (const y of [210, 168, 128, 92]) {
      ctx.fillRect(0, y, 64, 7);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  class AircraftModel {
    constructor(scene) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.group.name = 'KF24_Kestrel';
      this.scene.add(this.group);

      this.externalGroup = new THREE.Group();
      this.externalGroup.name = 'ExternalAirframe';
      this.group.add(this.externalGroup);

      this.gearDeploy = 0;
      this.airbrakeDeploy = 0;
      this.maxTrailPts = 46;
      this.explosionParticles = [];
      this.exploded = false;
      this.clock = 0;

      this._buildMaterials();
      this._buildFuselageAndIntakes();
      this._buildCanopyAndCockpitStub();
      this._buildWingsAndTail();
      this._buildOrdnance();
      this._buildEnginesAndAfterburner();
      this._buildFineDetails();
      this._buildLandingGear();
      this._buildContrails();
      this._buildExplosionPool();
    }

    _buildMaterials() {
      const hullTex = createFuselageTexture();
      const wingTexL = createWingTexture(false);
      const wingTexR = createWingTexture(true);
      const tailTex = createTailFinTexture();

      // Matte tactical airframe surfaces (low specular, crisp flat-shaded facets!)
      this.matHullTextured = new THREE.MeshPhongMaterial({
        map: hullTex,
        specular: 0x3b4554,
        shininess: 22,
        flatShading: true,
      });
      this.matWingL = new THREE.MeshPhongMaterial({
        map: wingTexL,
        specular: 0x424d5e,
        shininess: 24,
        flatShading: true,
      });
      this.matWingR = new THREE.MeshPhongMaterial({
        map: wingTexR,
        specular: 0x424d5e,
        shininess: 24,
        flatShading: true,
      });
      this.matTailFin = new THREE.MeshPhongMaterial({
        map: tailTex,
        specular: 0x424d5e,
        shininess: 24,
        flatShading: true,
      });

      // Horizontal stabilator matching matte blue-slate panel tone
      this.matTailPlane = new THREE.MeshPhongMaterial({
        color: 0x5c6f85,
        specular: 0x3b4757,
        shininess: 22,
        flatShading: true,
      });
      this.matSlateDark = new THREE.MeshPhongMaterial({
        color: 0x364152,
        specular: 0x465264,
        shininess: 28,
        flatShading: true,
      });
      this.matRadome = new THREE.MeshPhongMaterial({
        color: 0x202630,
        specular: 0x4a5566,
        shininess: 32,
        flatShading: true,
      });
      this.matAccentCoral = new THREE.MeshPhongMaterial({
        color: 0xe65532,
        specular: 0x804230,
        shininess: 32,
        flatShading: true,
      });
      this.matAccentAmber = new THREE.MeshPhongMaterial({
        color: 0xf4ae44,
        specular: 0x806232,
        shininess: 32,
        flatShading: true,
      });

      // Prominent streamlined dark tinted canopy glass with crisp dusk reflection
      this.matCanopy = new THREE.MeshPhongMaterial({
        color: 0x1e2a3a,
        emissive: 0x161b24,
        specular: 0xfff2d6,
        shininess: 210,
        transparent: true,
        opacity: 0.78,
        flatShading: true,
      });

      // High-gloss dark metallic titanium exhaust nozzles & probes
      this.matMetalNozzle = new THREE.MeshPhongMaterial({
        color: 0x262930,
        specular: 0xd9bfa0,
        shininess: 145,
        flatShading: true,
      });
      this.matMetalInner = new THREE.MeshPhongMaterial({
        color: 0x4b423b,
        specular: 0xffc285,
        shininess: 120,
        flatShading: true,
      });
      this.matMissileBody = new THREE.MeshPhongMaterial({
        color: 0xe8edf2,
        specular: 0x7a8594,
        shininess: 48,
        flatShading: true,
      });
      this.matRubber = new THREE.MeshLambertMaterial({
        color: 0x14161a,
        flatShading: true,
      });
      this.matStrut = new THREE.MeshPhongMaterial({
        color: 0xb0bac7,
        specular: 0xffffff,
        shininess: 110,
        flatShading: true,
      });
    }

    _buildFuselageAndIntakes() {
      const ext = this.externalGroup;

      // 1. Dark sculpted nose radome (z = -10.8 to -7.8) — long needle-fighter profile!
      const radomeStations = [
        { z: -10.75, rx: 0.04, ryTop: 0.04, ryBot: 0.04, yOff: -0.06 },
        { z: -9.65, rx: 0.34, ryTop: 0.28, ryBot: 0.24, yOff: -0.05 },
        { z: -8.55, rx: 0.62, ryTop: 0.48, ryBot: 0.40, yOff: -0.03 },
        { z: -7.75, rx: 0.78, ryTop: 0.58, ryBot: 0.48, yOff: -0.02 },
      ];
      const radomeMesh = new THREE.Mesh(buildLoftedHull(radomeStations), this.matRadome);
      radomeMesh.castShadow = true;
      ext.add(radomeMesh);

      // 2. Elongated sculpted forward -> center -> rear twin-engine fuselage (z = -7.75 to +7.15)
      const bodyStations = [
        { z: -7.75, rx: 0.78, ryTop: 0.58, ryBot: 0.48, yOff: -0.02 }, // Radome collar
        { z: -6.10, rx: 0.94, ryTop: 0.66, ryBot: 0.54, yOff: 0.02 },  // Cockpit nose sill
        { z: -3.60, rx: 1.08, ryTop: 0.72, ryBot: 0.58, yOff: 0.04 },  // Cockpit aft / LERX start
        { z: -1.40, rx: 1.18, ryTop: 0.78, ryBot: 0.60, yOff: 0.06 },  // Forward avionics shoulder
        { z: 1.25, rx: 1.24, ryTop: 0.74, ryBot: 0.58, yOff: 0.05 },   // Wasp-waist wing centerbody
        { z: 4.10, rx: 1.32, ryTop: 0.66, ryBot: 0.54, yOff: 0.03 },   // Twin engine housing swell
        { z: 6.35, rx: 1.26, ryTop: 0.56, ryBot: 0.46, yOff: 0.01 },   // Rear engine shroud
        { z: 7.25, rx: 0.42, ryTop: 0.22, ryBot: 0.20, yOff: 0.00 },   // Tail stinger between nozzles
      ];
      const bodyMesh = new THREE.Mesh(buildLoftedHull(bodyStations), this.matHullTextured);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      ext.add(bodyMesh);

      // Dorsal spine ridge fairing smoothly behind canopy to twin nozzles
      const spineStations = [
        { z: -2.10, rx: 0.60, ryTop: 0.56, ryBot: 0.06, yOff: 0.58 },
        { z: -0.20, rx: 0.54, ryTop: 0.46, ryBot: 0.06, yOff: 0.56 },
        { z: 2.60, rx: 0.48, ryTop: 0.36, ryBot: 0.06, yOff: 0.52 },
        { z: 5.50, rx: 0.38, ryTop: 0.24, ryBot: 0.06, yOff: 0.42 },
        { z: 6.80, rx: 0.16, ryTop: 0.10, ryBot: 0.04, yOff: 0.26 },
      ];
      const spineMesh = new THREE.Mesh(buildLoftedHull(spineStations), this.matSlateDark);
      spineMesh.castShadow = true;
      ext.add(spineMesh);

      // Animated recessed dorsal speedbrake door (opens visibly when holding B!)
      this.airbrakePivot = new THREE.Group();
      this.airbrakePivot.position.set(0, 0.94, 1.35);
      const brakeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 1.55), this.matSlateDark);
      brakeDoor.position.set(0, 0.02, 0.78);
      this.airbrakePivot.add(brakeDoor);
      const brakeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.12), this.matAccentCoral);
      brakeTrim.position.set(0, 0.02, 1.48);
      this.airbrakePivot.add(brakeTrim);
      ext.add(this.airbrakePivot);

      // 3. Sculpted Twin Rectangular Side Air Intakes with splitter plates & dark interior ducts
      for (const side of [-1, 1]) {
        // Outer angled intake duct trunk running along mid-body into rear nacelle
        const duct = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.74, 7.6), this.matTailPlane);
        duct.position.set(side * 1.18, -0.14, 1.35);
        duct.castShadow = true;
        ext.add(duct);

        // Chiseled dark upper-outer intake lip cowl (angled swept intake face!)
        const lipOuter = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.52), this.matSlateDark);
        lipOuter.position.set(side * 1.18, -0.14, -2.52);
        lipOuter.rotation.y = side * -0.22;
        lipOuter.rotation.x = 0.16;
        ext.add(lipOuter);

        // Recessed pitch-black rectangular intake throat interior (DoubleSide so 360° front orbit never sees through!)
        const throat = new THREE.Mesh(
          new THREE.PlaneGeometry(0.68, 0.64),
          new THREE.MeshBasicMaterial({ color: 0x07090d, side: THREE.DoubleSide })
        );
        throat.position.set(side * 1.19, -0.14, -2.79);
        throat.rotation.y = Math.PI + side * -0.22;
        ext.add(throat);

        // Boundary-layer splitter plate between fuselage side & intake lip
        const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.1), this.matRadome);
        splitter.position.set(side * 0.84, -0.12, -2.55);
        ext.add(splitter);

        // Intake warning coral chevron stripe on side trunk
        const warnMark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.85), this.matAccentCoral);
        warnMark.position.set(side * 1.58, -0.06, -1.55);
        ext.add(warnMark);

        // Rear twin engine nacelle shrouds
        const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.58, 3.8, 8), this.matSlateDark);
        nac.rotation.x = Math.PI / 2;
        nac.position.set(side * 0.62, -0.02, 5.1);
        nac.castShadow = true;
        ext.add(nac);
      }
    }

    _buildCanopyAndCockpitStub() {
      const ext = this.externalGroup;
      const canopyGroup = new THREE.Group();
      canopyGroup.position.set(0, 0.54, -4.45);
      ext.add(canopyGroup);

      // Large, prominent, streamlined 5-station teardrop bubble canopy (4.6 m long!)
      const glassStations = [
        { z: -2.35, rx: 0.16, ryTop: 0.10, ryBot: 0.02, yOff: 0.04 },
        { z: -1.45, rx: 0.54, ryTop: 0.52, ryBot: 0.04, yOff: 0.08 },
        { z: -0.25, rx: 0.64, ryTop: 0.74, ryBot: 0.04, yOff: 0.10 },
        { z: 1.05, rx: 0.58, ryTop: 0.64, ryBot: 0.04, yOff: 0.08 },
        { z: 2.35, rx: 0.36, ryTop: 0.34, ryBot: 0.04, yOff: 0.06 },
      ];
      const glassMesh = new THREE.Mesh(buildLoftedHull(glassStations), this.matCanopy);
      canopyGroup.add(glassMesh);

      // Crisp specular highlight glass sheen ribbon along upper canopy crest
      const glareMat = new THREE.MeshBasicMaterial({
        color: 0xffe8c4,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      });
      const glare = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 2.35), glareMat);
      glare.position.set(-0.22, 0.74, -0.15);
      glare.rotation.z = 0.42;
      canopyGroup.add(glare);

      // Dark structural canopy frame bows (front windscreen arch + central bow)
      const bowFront = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 5, 10, Math.PI), this.matRadome);
      bowFront.position.set(0, 0.14, -1.12);
      bowFront.rotation.x = 0.32;
      canopyGroup.add(bowFront);

      const bowMid = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.045, 5, 10, Math.PI), this.matRadome);
      bowMid.position.set(0, 0.16, 0.55);
      bowMid.rotation.x = -0.15;
      canopyGroup.add(bowMid);

      // Canopy sill frame rails
      for (const side of [-1, 1]) {
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.35), this.matRadome);
        sill.position.set(side * 0.58, 0.06, 0.0);
        canopyGroup.add(sill);
      }

      // Visible Cockpit Interior Details beneath tinted glass (seat, glare shield, HUD glass, pilot!)
      const tub = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 2.8), this.matRadome);
      tub.position.set(0, 0.06, -0.2);
      canopyGroup.add(tub);

      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.55), this.matRadome);
      dash.position.set(0, 0.24, -1.15);
      canopyGroup.add(dash);

      // Glowing emerald HUD glass visible inside canopy
      const miniHud = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.22),
        new THREE.MeshBasicMaterial({ color: 0x52ff9a, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
      );
      miniHud.position.set(0, 0.45, -1.12);
      miniHud.rotation.x = -0.24;
      canopyGroup.add(miniHud);

      // Ejection seat + headrest + pilot helmet
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.24), this.matSlateDark);
      seat.position.set(0, 0.34, 0.22);
      seat.rotation.x = -0.24;
      canopyGroup.add(seat);

      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.14), this.matAccentAmber);
      headrest.position.set(0, 0.64, 0.26);
      canopyGroup.add(headrest);

      const helmet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 1), this.matMissileBody);
      helmet.position.set(0, 0.52, -0.08);
      canopyGroup.add(helmet);

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.30, 0.14, 0.16),
        new THREE.MeshBasicMaterial({ color: 0x10141c })
      );
      visor.position.set(0, 0.51, -0.22);
      canopyGroup.add(visor);
    }

    _buildWingsAndTail() {
      const ext = this.externalGroup;
      this.aileronL = null;
      this.aileronR = null;
      this.flapL = null;
      this.flapR = null;

      // 1. Razor-thin, high-sweep Cropped-Delta Main Wings + sculpted LERX strakes!
      for (const side of [-1, 1]) {
        const wingPts = [
          [side * 0.92, -4.35],  // Long sleek LERX strake root
          [side * 1.92, -1.55],  // Swept wing leading root kink
          [side * 6.85, 2.35],   // Sharp ~42 deg swept wingtip leading edge
          [side * 6.70, 3.45],   // Clean cropped wingtip trailing edge
          [side * 1.25, 3.55],   // Wing trailing root
        ];
        const wingGeo = makeThinAirfoil(wingPts, 0.065);
        wingGeo.rotateX(Math.PI / 2);
        const wingMesh = new THREE.Mesh(wingGeo, side < 0 ? this.matWingL : this.matWingR);
        wingMesh.position.y = -0.05;
        wingMesh.castShadow = true;
        wingMesh.receiveShadow = true;
        ext.add(wingMesh);

        // Dark charcoal leading-edge maneuver slat strip along wing leading edge
        const slatLen = 5.95;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(slatLen, 0.075, 0.26), this.matSlateDark);
        slat.position.set(side * 4.32, -0.04, 0.42);
        slat.rotation.y = side * -0.66;
        ext.add(slat);

        // Detailed wingtip missile rail launcher + bracket
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 2.45), this.matRadome);
        rail.position.set(side * 6.88, -0.05, 2.85);
        ext.add(rail);
        const railCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.42), this.matAccentCoral);
        railCap.position.set(side * 6.88, -0.05, 1.65);
        ext.add(railCap);

        // Animated outer aileron
        const aileronPivot = new THREE.Group();
        aileronPivot.position.set(side * 5.05, -0.05, 3.48);
        const aileronMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.065, 0.46), this.matSlateDark);
        aileronMesh.position.z = 0.23;
        aileronPivot.add(aileronMesh);
        ext.add(aileronPivot);
        if (side < 0) this.aileronL = aileronPivot;
        else this.aileronR = aileronPivot;

        // Animated inner trailing-edge flap
        const flapPivot = new THREE.Group();
        flapPivot.position.set(side * 2.75, -0.05, 3.52);
        const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.07, 0.56), this.matRadome);
        flapMesh.position.z = 0.28;
        flapPivot.add(flapMesh);
        ext.add(flapPivot);
        if (side < 0) this.flapL = flapPivot;
        else this.flapR = flapPivot;
      }

      // 2. Sleek, thin, sharply swept Twin Canted Vertical Stabilizers with KF-24 / 024 markings!
      this.rudderL = null;
      this.rudderR = null;
      for (const side of [-1, 1]) {
        const finGroup = new THREE.Group();
        finGroup.position.set(side * 1.12, 0.34, 4.95);
        finGroup.rotation.z = side * -0.36; // Sleek ~21 deg outward cant
        ext.add(finGroup);

        const finPts = [
          [-2.05, 0.0],   // Long swept dorsal fin root leading edge
          [0.15, 2.15],   // Sharp swept fin tip leading corner
          [1.08, 2.15],   // Fin tip trailing corner
          [1.42, 0.0],    // Fin root trailing edge
        ];
        const finGeo = makeThinAirfoil(finPts, 0.055);
        finGeo.rotateY(-Math.PI / 2);
        const finMesh = new THREE.Mesh(finGeo, this.matTailFin);
        finMesh.castShadow = true;
        finGroup.add(finMesh);

        // Top RWR radar warning fairing pod on fin tip
        const tipPod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.18, 6), this.matRadome);
        tipPod.rotation.x = Math.PI / 2;
        tipPod.position.set(0, 2.17, 0.62);
        finGroup.add(tipPod);

        // Animated rudder on trailing edge
        const rudPivot = new THREE.Group();
        rudPivot.position.set(0, 0.92, 1.32);
        const rudMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.52, 0.36), this.matSlateDark);
        rudMesh.position.z = 0.18;
        rudPivot.add(rudMesh);
        finGroup.add(rudPivot);
        if (side < 0) this.rudderL = rudPivot;
        else this.rudderR = rudPivot;

        // Ventral stability strake fin underneath each engine nacelle
        const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 1.65), this.matSlateDark);
        vFin.position.set(side * 1.05, -0.58, 4.95);
        vFin.rotation.z = side * 0.28;
        ext.add(vFin);
      }

      // 3. Razor-thin Swept All-Moving Horizontal Stabilators
      this.elevPivot = new THREE.Group();
      this.elevPivot.position.set(0, -0.04, 5.95);
      ext.add(this.elevPivot);

      for (const side of [-1, 1]) {
        const tailPts = [
          [side * 1.05, -0.82],
          [side * 3.85, 0.62],
          [side * 3.72, 1.36],
          [side * 1.12, 1.18],
        ];
        const tailGeo = makeThinAirfoil(tailPts, 0.052);
        tailGeo.rotateX(Math.PI / 2);
        const tailMesh = new THREE.Mesh(tailGeo, this.matTailPlane);
        tailMesh.castShadow = true;
        this.elevPivot.add(tailMesh);

        // Dark leading-edge trim on stabilator
        const tEdge = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.06, 0.18), this.matSlateDark);
        tEdge.position.set(side * 2.45, 0.0, -0.06);
        tEdge.rotation.y = side * -0.48;
        this.elevPivot.add(tEdge);
      }
    }

    /** Helper to build one detailed multi-color intercept missile (body, seeker head, bands, cruciform fins) */
    _createMissileMesh(length, radius) {
      const m = new THREE.Group();

      // White sleek missile fuselage
      const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 7), this.matMissileBody);
      body.rotation.x = Math.PI / 2;
      m.add(body);

      // Coral-orange infrared seeker nosecone
      const nose = new THREE.Mesh(new THREE.ConeGeometry(radius, length * 0.18, 7), this.matAccentCoral);
      nose.rotation.x = -Math.PI / 2;
      nose.position.z = -length * 0.59;
      m.add(nose);

      // Dark metallic tactical warhead & motor bands
      const band1 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 0.16, 7), this.matRadome);
      band1.rotation.x = Math.PI / 2;
      band1.position.z = -length * 0.28;
      m.add(band1);

      const band2 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 0.12, 7), this.matAccentAmber);
      band2.rotation.x = Math.PI / 2;
      band2.position.z = length * 0.12;
      m.add(band2);

      // Forward cruciform steering canards
      const fwdFinH = new THREE.Mesh(new THREE.BoxGeometry(radius * 4.4, 0.025, 0.24), this.matSlateDark);
      fwdFinH.position.z = -length * 0.34;
      m.add(fwdFinH);
      const fwdFinV = new THREE.Mesh(new THREE.BoxGeometry(0.025, radius * 4.4, 0.24), this.matSlateDark);
      fwdFinV.position.z = -length * 0.34;
      m.add(fwdFinV);

      // Rear cruciform stabilizer fins
      const rearFinH = new THREE.Mesh(new THREE.BoxGeometry(radius * 5.6, 0.03, 0.38), this.matRadome);
      rearFinH.position.z = length * 0.42;
      m.add(rearFinH);
      const rearFinV = new THREE.Mesh(new THREE.BoxGeometry(0.03, radius * 5.6, 0.38), this.matRadome);
      rearFinV.position.z = length * 0.42;
      m.add(rearFinV);

      return m;
    }

    _buildOrdnance() {
      const ext = this.externalGroup;

      // Sleek contoured ventral external fuel drop tank
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 3.85, 8), this.matSlateDark);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(0, -0.92, 0.55);
      ext.add(tank);

      const tankNose = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 8), this.matAccentCoral);
      tankNose.rotation.x = -Math.PI / 2;
      tankNose.position.set(0, -0.92, -1.84);
      ext.add(tankNose);

      const tankTail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 8), this.matSlateDark);
      tankTail.rotation.x = Math.PI / 2;
      tankTail.position.set(0, -0.92, 2.84);
      ext.add(tankTail);

      // 4 Swept Underwing Pylons + 4 Medium-Range Intercept Missiles
      const underwingStations = [
        { x: -4.25, z: 2.15, len: 2.65, rad: 0.082 },
        { x: -2.65, z: 1.35, len: 2.95, rad: 0.092 },
        { x: 2.65, z: 1.35, len: 2.95, rad: 0.092 },
        { x: 4.25, z: 2.15, len: 2.65, rad: 0.082 },
      ];

      for (const st of underwingStations) {
        // Swept pylon fin + launcher shoe
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 1.55), this.matSlateDark);
        pylon.position.set(st.x, -0.30, st.z);
        ext.add(pylon);

        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 1.75), this.matRadome);
        shoe.position.set(st.x, -0.52, st.z - 0.05);
        ext.add(shoe);

        const missile = this._createMissileMesh(st.len, st.rad);
        missile.position.set(st.x, -0.64, st.z - 0.18);
        ext.add(missile);
      }

      // 2 Wingtip Rail Short-Range Intercept Missiles (signature fighter silhouette!)
      for (const side of [-1, 1]) {
        const tipMissile = this._createMissileMesh(2.45, 0.072);
        tipMissile.position.set(side * 7.02, -0.05, 2.62);
        ext.add(tipMissile);
      }
    }

    _buildEnginesAndAfterburner() {
      const ext = this.externalGroup;
      this.afterburnerFlames = [];
      this.afterburnerCores = [];
      this.machRings = [];

      const flameTex = createFlameTexture();
      this.outerFlameMat = new THREE.MeshBasicMaterial({
        map: flameTex,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.innerCoreMat = new THREE.MeshBasicMaterial({
        color: 0x8cd8ff,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.machRingMat = new THREE.MeshBasicMaterial({
        color: 0xfff3cc,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      for (const side of [-1, 1]) {
        const nx = side * 0.62;

        // Metallic outer exhaust collar
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.54, 0.45, 10), this.matMetalInner);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(nx, -0.02, 7.05);
        ext.add(collar);

        // Convergent metallic turkey-feather nozzle petals (tapers cleanly inward toward exit!)
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.36, 0.92, 10), this.matMetalNozzle);
        nozzle.rotation.x = Math.PI / 2;
        nozzle.position.set(nx, -0.02, 7.68);
        ext.add(nozzle);

        // Recessed glowing hot interior turbine ring
        const innerGlow = new THREE.Mesh(
          new THREE.CircleGeometry(0.34, 10),
          new THREE.MeshBasicMaterial({ color: 0xffa842 })
        );
        innerGlow.position.set(nx, -0.02, 8.08);
        ext.add(innerGlow);

        // Converging blue-orange tapered afterburner lance (tapers cleanly inside chase frame!)
        const flameGeo = new THREE.ConeGeometry(0.30, 4.4, 10, 1, true);
        flameGeo.translate(0, 2.2, 0);
        flameGeo.rotateX(Math.PI / 2);
        const flame = new THREE.Mesh(flameGeo, this.outerFlameMat);
        flame.position.set(nx, -0.02, 8.05);
        ext.add(flame);
        this.afterburnerFlames.push(flame);

        // Inner converging electric-blue core near nozzle exit
        const coreGeo = new THREE.ConeGeometry(0.16, 1.75, 8);
        coreGeo.translate(0, 0.875, 0);
        coreGeo.rotateX(Math.PI / 2);
        const core = new THREE.Mesh(coreGeo, this.innerCoreMat);
        core.position.set(nx, -0.02, 8.06);
        ext.add(core);
        this.afterburnerCores.push(core);

        // 4 glowing Mach shock-diamond rings spaced cleanly inside the converging cone
        const engineRings = [];
        for (let r = 0; r < 4; r++) {
          const rad = 0.20 * (1 - r * 0.19);
          const ringMesh = new THREE.Mesh(new THREE.RingGeometry(rad * 0.35, rad, 8), this.machRingMat);
          ringMesh.position.set(nx, -0.02, 8.45 + r * 0.62);
          ext.add(ringMesh);
          engineRings.push(ringMesh);
        }
        this.machRings.push(engineRings);
      }

      // Warm metallic exhaust light illuminating stabilators & tailfins in AB
      this.engineLight = new THREE.PointLight(0xff8e3c, 1.4, 24);
      this.engineLight.position.set(0, 0.15, 9.2);
      ext.add(this.engineLight);
    }

    _buildFineDetails() {
      const ext = this.externalGroup;

      // 1. Needle nose Pitot tube (z = -10.75 to -12.05)
      const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.042, 1.35, 6), this.matStrut);
      pitot.rotation.x = Math.PI / 2;
      pitot.position.set(0, -0.06, -11.35);
      ext.add(pitot);

      // 2. Twin angled AoA sensor probes on forward nose sides
      for (const side of [-1, 1]) {
        const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.45, 5), this.matStrut);
        probe.rotation.z = side * (Math.PI / 2 - 0.18);
        probe.position.set(side * 0.68, -0.08, -8.35);
        ext.add(probe);
      }

      // 3. Swept dorsal & ventral IFF/UHF blade antennas
      const dorsalAnt = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.34), this.matRadome);
      dorsalAnt.position.set(0, 1.12, -1.65);
      dorsalAnt.rotation.x = -0.35;
      ext.add(dorsalAnt);

      const ventralAnt = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.32), this.matRadome);
      ventralAnt.position.set(0, -0.78, -5.85);
      ventralAnt.rotation.x = 0.32;
      ext.add(ventralAnt);

      // 4. Navigation lights (Port Red, Starboard Green) & Twin Tail Anti-Collision Strobes
      const bulbGeo = new THREE.OctahedronGeometry(0.14, 0);
      const portLight = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      portLight.position.set(-6.95, 0.02, 1.75);
      ext.add(portLight);

      const stbdLight = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0x3bff88 }));
      stbdLight.position.set(6.95, 0.02, 1.75);
      ext.add(stbdLight);

      this.strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const strobeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), this.strobeMat);
      strobeL.position.set(-1.90, 2.38, 5.55);
      ext.add(strobeL);

      const strobeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), this.strobeMat);
      strobeR.position.set(1.90, 2.38, 5.55);
      ext.add(strobeR);
    }

    _buildLandingGear() {
      this.gearGroup = new THREE.Group();
      this.gearGroup.name = 'LandingGear';
      this.externalGroup.add(this.gearGroup);

      // Nose gear strut, torque link & twin tire
      const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.38, 6), this.matStrut);
      noseStrut.position.set(0, -1.16, -6.25);
      this.gearGroup.add(noseStrut);

      const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.24, 8), this.matRubber);
      noseWheel.rotation.z = Math.PI / 2;
      noseWheel.position.set(0, -1.80, -6.25);
      this.gearGroup.add(noseWheel);

      // Main gear struts & tires
      for (const side of [-1, 1]) {
        const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.48, 6), this.matStrut);
        mainStrut.position.set(side * 1.88, -1.14, 1.45);
        mainStrut.rotation.z = side * 0.14;
        this.gearGroup.add(mainStrut);

        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.28, 8), this.matRubber);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(side * 2.02, -1.78, 1.45);
        this.gearGroup.add(tire);
      }

      // Forward-pointing nose landing light beam (-Z)
      const beamGeo = new THREE.ConeGeometry(5.2, 46, 8, 1, true);
      beamGeo.translate(0, -23, 0);
      beamGeo.rotateX(Math.PI / 2);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfff4cf,
        transparent: true,
        opacity: 0.11,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.landingBeam = new THREE.Mesh(beamGeo, beamMat);
      this.landingBeam.position.set(0, -1.25, -6.4);
      this.landingBeam.rotation.x = -0.14;
      this.gearGroup.add(this.landingBeam);
    }

    _buildContrails() {
      const createRibbon = () => {
        const verts = new Float32Array(this.maxTrailPts * 2 * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        const indices = [];
        for (let i = 0; i < this.maxTrailPts - 1; i++) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
        geo.setIndex(indices);
        const mat = new THREE.MeshBasicMaterial({
          color: 0xfff6ee,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return { mesh, geo, mat, history: [] };
      };

      this.trailL = createRibbon();
      this.trailR = createRibbon();
      this._tmpTipL = new THREE.Vector3();
      this._tmpTipR = new THREE.Vector3();
      this._tmpRight = new THREE.Vector3();
    }

    _buildExplosionPool() {
      this.explosionGroup = new THREE.Group();
      this.explosionGroup.visible = false;
      this.scene.add(this.explosionGroup);

      const shardGeo = new THREE.DodecahedronGeometry(1.0, 0);
      const colors = [0xff6b2b, 0xffb347, 0xffe88c, 0x3b3d44, 0x22242a];
      for (let i = 0; i < 34; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: colors[i % colors.length],
          transparent: true,
          opacity: 1,
        });
        const m = new THREE.Mesh(shardGeo, mat);
        this.explosionGroup.add(m);
        this.explosionParticles.push({
          mesh: m,
          vel: new THREE.Vector3(),
          rotSpeed: new THREE.Vector3(),
          baseScale: 1.0,
        });
      }
    }

    triggerExplosion(worldPos) {
      this.exploded = true;
      this.explosionTimer = 0;
      this.externalGroup.visible = false;
      this.explosionGroup.visible = true;
      this.explosionGroup.position.copy(worldPos);

      for (let i = 0; i < this.explosionParticles.length; i++) {
        const p = this.explosionParticles[i];
        const a1 = (i * 2.39996) % (Math.PI * 2);
        const speed = 16 + (i % 7) * 9.5;
        p.mesh.position.set(0, 0, 0);
        p.vel.set(Math.cos(a1) * speed, 10 + (i % 5) * 8.5, Math.sin(a1) * speed);
        p.rotSpeed.set((i % 3) * 2, ((i + 1) % 3) * 2.5, 1.5);
        p.baseScale = i < 16 ? 2.4 + (i % 4) * 1.1 : 0.8 + (i % 3) * 0.5;
        p.mesh.scale.setScalar(p.baseScale);
        p.mesh.material.opacity = 1;
      }
    }

    resetVisuals() {
      this.exploded = false;
      this.externalGroup.visible = true;
      this.explosionGroup.visible = false;
      this.trailL.history.length = 0;
      this.trailR.history.length = 0;
    }

    setExternalVisible(visible) {
      if (!this.exploded) {
        this.externalGroup.visible = visible;
      }
    }

    update(dt, state) {
      this.clock += dt;
      this.group.position.copy(state.position);
      this.group.quaternion.copy(state.quaternion);

      if (this.exploded) {
        this.explosionTimer += dt;
        for (let i = 0; i < this.explosionParticles.length; i++) {
          const p = this.explosionParticles[i];
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= 14 * dt;
          p.mesh.rotation.x += p.rotSpeed.x * dt;
          p.mesh.rotation.y += p.rotSpeed.y * dt;
          const fade = KD.clamp(1 - this.explosionTimer * 0.36, 0, 1);
          p.mesh.material.opacity = fade;
          p.mesh.scale.setScalar(p.baseScale * (1 + this.explosionTimer * 1.25));
        }
        return;
      }

      // Animate ailerons, flaps, elevators, rudders & dorsal speedbrake
      const rollDefl = state.rollInput * 0.42;
      const pitchDefl = state.pitchInput * 0.34;
      const yawDefl = state.yawInput * 0.38;
      const flapTarget = state.flaps ? 0.55 : 0;
      const brakeTarget = state.brakes ? 0.52 : 0;

      if (this.aileronL) this.aileronL.rotation.x = KD.lerp(this.aileronL.rotation.x, -rollDefl, dt * 12);
      if (this.aileronR) this.aileronR.rotation.x = KD.lerp(this.aileronR.rotation.x, rollDefl, dt * 12);
      if (this.flapL) this.flapL.rotation.x = KD.lerp(this.flapL.rotation.x, flapTarget, dt * 6);
      if (this.flapR) this.flapR.rotation.x = KD.lerp(this.flapR.rotation.x, flapTarget, dt * 6);
      if (this.elevPivot) this.elevPivot.rotation.x = KD.lerp(this.elevPivot.rotation.x, -pitchDefl, dt * 12);
      if (this.rudderL) this.rudderL.rotation.y = KD.lerp(this.rudderL.rotation.y, yawDefl, dt * 10);
      if (this.rudderR) this.rudderR.rotation.y = KD.lerp(this.rudderR.rotation.y, yawDefl, dt * 10);
      if (this.airbrakePivot) this.airbrakePivot.rotation.x = KD.lerp(this.airbrakePivot.rotation.x, brakeTarget, dt * 8);

      // Retract/deploy landing gear
      const gearTarget = state.gear ? 1 : 0;
      this.gearDeploy = KD.lerp(this.gearDeploy, gearTarget, dt * 4.5);
      this.gearGroup.visible = this.gearDeploy > 0.05;
      this.gearGroup.scale.set(1, Math.max(0.05, this.gearDeploy), 1);
      this.gearGroup.position.y = (1 - this.gearDeploy) * 0.85;

      // Converging blue-orange afterburner & Mach shock-diamond pulse
      const throttle = state.fuel > 0 ? state.throttle : 0;
      const isAB = throttle > 0.8;
      const flicker = 0.93 + Math.sin(this.clock * 68) * 0.05 + Math.cos(this.clock * 119) * 0.03;
      const flameLen = (0.10 + throttle * 0.44 + (isAB ? (throttle - 0.8) * 3.1 : 0)) * flicker;
      const flameRad = 0.72 + (isAB ? 0.24 : 0.08) * throttle;

      for (let i = 0; i < this.afterburnerFlames.length; i++) {
        const f = this.afterburnerFlames[i];
        const c = this.afterburnerCores[i];
        f.visible = throttle > 0.08;
        c.visible = throttle > 0.35;
        f.scale.set(flameRad, flameRad, flameLen);
        c.scale.set(flameRad * 0.9, flameRad * 0.9, flameLen * (isAB ? 1.05 : 0.55));

        const rings = this.machRings[i];
        for (let r = 0; r < rings.length; r++) {
          const ring = rings[r];
          ring.visible = isAB;
          if (isAB) {
            const zDist = 8.40 + r * (0.48 + (throttle - 0.8) * 1.55) * flicker;
            ring.position.z = zDist;
            const pulse = 0.85 + Math.sin(this.clock * 45 - r * 1.2) * 0.18;
            ring.scale.setScalar(pulse);
          }
        }
      }

      this.outerFlameMat.opacity = isAB ? 0.88 : 0.40 * throttle;
      this.machRingMat.opacity = isAB ? 0.85 : 0;
      this.engineLight.intensity = throttle * (isAB ? 1.85 : 0.5) * flicker;

      // Twin tail anti-collision strobe pulse
      const strobeOn = Math.sin(this.clock * 6.5) > 0.82;
      this.strobeMat.color.setHex(strobeOn ? 0xffffff : 0x551818);

      // Update slender wingtip vortex contrail filaments
      this._updateContrails(state);
    }

    _updateContrails(state) {
      const showTrail = state.airspeedKts > 165 && !state.onGround;
      const intensity = KD.clamp((state.airspeedKts - 165) / 220 + Math.abs(state.gLoad - 1) * 0.35, 0, 1);

      this.group.updateMatrixWorld();
      this._tmpTipL.set(-7.02, -0.05, 3.85).applyMatrix4(this.group.matrixWorld);
      this._tmpTipR.set(7.02, -0.05, 3.85).applyMatrix4(this.group.matrixWorld);
      this._tmpRight.set(1, 0, 0).applyQuaternion(this.group.quaternion);

      const updateOne = (trail, tipPos) => {
        if (showTrail) {
          trail.history.unshift({ pos: tipPos.clone(), right: this._tmpRight.clone() });
          if (trail.history.length > this.maxTrailPts) trail.history.pop();
        } else if (trail.history.length > 0) {
          trail.history.pop();
        }

        const n = trail.history.length;
        trail.mesh.visible = n >= 2;
        trail.mat.opacity = 0.14 + intensity * 0.34;
        if (n < 2) return;

        const attr = trail.geo.attributes.position;
        for (let i = 0; i < this.maxTrailPts; i++) {
          const sample = trail.history[Math.min(i, n - 1)];
          const frac = i / (this.maxTrailPts - 1);
          // Finer, sleeker wingtip vortex ribbon width!
          const halfW = 0.085 * (1 - frac * 0.82) * (0.65 + intensity * 0.75);
          const idx = i * 2;
          attr.setXYZ(
            idx,
            sample.pos.x - sample.right.x * halfW,
            sample.pos.y - sample.right.y * halfW,
            sample.pos.z - sample.right.z * halfW
          );
          attr.setXYZ(
            idx + 1,
            sample.pos.x + sample.right.x * halfW,
            sample.pos.y + sample.right.y * halfW,
            sample.pos.z + sample.right.z * halfW
          );
        }
        attr.needsUpdate = true;
      };

      updateOne(this.trailL, this._tmpTipL);
      updateOne(this.trailR, this._tmpTipR);
    }

    seedContrails(state) {
      this.group.position.copy(state.position);
      this.group.quaternion.copy(state.quaternion);
      this.group.updateMatrixWorld();

      const back = new THREE.Vector3(0, 0, 1).applyQuaternion(state.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(state.quaternion);
      const tipL = new THREE.Vector3(-7.02, -0.05, 3.85).applyMatrix4(this.group.matrixWorld);
      const tipR = new THREE.Vector3(7.02, -0.05, 3.85).applyMatrix4(this.group.matrixWorld);

      this.trailL.history = [];
      this.trailR.history = [];
      for (let i = 0; i < 32; i++) {
        this.trailL.history.push({ pos: tipL.clone().addScaledVector(back, i * 2.1), right: right.clone() });
        this.trailR.history.push({ pos: tipR.clone().addScaledVector(back, i * 2.1), right: right.clone() });
      }
      this._updateContrails(state);
    }
  }

  KD.AircraftModel = AircraftModel;
})(window);
