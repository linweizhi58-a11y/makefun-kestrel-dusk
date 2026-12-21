/**
 * KESTREL DUSK — Sculpted Low-Poly KF-24 Kestrel Twin-Tail Fighter Jet
 * Built from faceted mechanical sub-assemblies: chiseled radome, side intakes,
 * tinted bubble canopy, cropped-delta wings, animated control surfaces, pylons/missiles,
 * twin afterburner plumes, retractable landing gear, wingtip contrail ribbons & crash debris.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  /** Helper to create an extruded beveled flat-shaded wing/fin airfoil shape */
  function makeSweptSurface(points2D, thickness) {
    const shape = new THREE.Shape();
    shape.moveTo(points2D[0][0], points2D[0][1]);
    for (let i = 1; i < points2D.length; i++) {
      shape.lineTo(points2D[i][0], points2D[i][1]);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: thickness * 0.45,
      bevelSize: thickness * 0.65,
      bevelSegments: 1,
    });
    geo.translate(0, 0, -thickness * 0.5);
    return geo;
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

      this.gearDeploy = 0; // 0 = retracted, 1 = deployed
      this.contrailPointsL = [];
      this.contrailPointsR = [];
      this.maxTrailPts = 42;
      this.explosionParticles = [];
      this.exploded = false;
      this.clock = 0;

      this._buildMaterials();
      this._buildFuselage();
      this._buildWingsAndTail();
      this._buildOrdnance();
      this._buildEnginesAndAfterburner();
      this._buildLandingGear();
      this._buildNavLights();
      this._buildContrails();
      this._buildExplosionPool();
    }

    _buildMaterials() {
      // Original KF-24 Kestrel sleek tactical blue-slate livery with panel-line depth & dusk highlights
      this.matHullLight = new THREE.MeshPhongMaterial({
        color: 0x5c6d82,
        specular: 0xb5c6db,
        shininess: 64,
        flatShading: true,
      });
      this.matHullMid = new THREE.MeshPhongMaterial({
        color: 0x3e4b5c,
        specular: 0x8ea0b5,
        shininess: 54,
        flatShading: true,
      });
      this.matHullDark = new THREE.MeshPhongMaterial({
        color: 0x222833,
        specular: 0x5a6575,
        shininess: 42,
        flatShading: true,
      });
      this.matAccentCoral = new THREE.MeshPhongMaterial({
        color: 0xe35634,
        specular: 0xffa885,
        shininess: 58,
        flatShading: true,
      });
      this.matAccentAmber = new THREE.MeshPhongMaterial({
        color: 0xf2a944,
        specular: 0xffd79e,
        shininess: 52,
        flatShading: true,
      });
      this.matCanopy = new THREE.MeshPhongMaterial({
        color: 0xc48b3b,
        emissive: 0x261705,
        specular: 0xfff5db,
        shininess: 180,
        transparent: true,
        opacity: 0.82,
        flatShading: true,
      });
      this.matNozzle = new THREE.MeshPhongMaterial({
        color: 0x24262c,
        specular: 0xc9a882,
        shininess: 88,
        flatShading: true,
      });
      this.matRubber = new THREE.MeshLambertMaterial({
        color: 0x15171c,
        flatShading: true,
      });
      this.matStrut = new THREE.MeshPhongMaterial({
        color: 0x9aa5b3,
        shininess: 68,
        flatShading: true,
      });
    }

    _buildFuselage() {
      const ext = this.externalGroup;

      // 1. Nose radome (forward is -Z, extends to z = -8.6)
      const radomeGeo = new THREE.ConeGeometry(0.76, 3.3, 6);
      radomeGeo.rotateX(-Math.PI / 2);
      radomeGeo.scale(1.05, 0.78, 1.0);
      const radome = new THREE.Mesh(radomeGeo, this.matHullDark);
      radome.position.set(0, -0.04, -6.95);
      radome.castShadow = true;
      ext.add(radome);

      // Pitot needle at very tip
      const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.95, 5), this.matStrut);
      pitot.rotation.x = Math.PI / 2;
      pitot.position.set(0, -0.04, -8.95);
      ext.add(pitot);

      // 2. Forward fuselage section with chiseled chines
      const fwdGeo = new THREE.CylinderGeometry(0.76, 1.12, 3.6, 6);
      fwdGeo.rotateX(-Math.PI / 2);
      fwdGeo.scale(1.12, 0.82, 1.0);
      const fwd = new THREE.Mesh(fwdGeo, this.matHullLight);
      fwd.position.set(0, 0.0, -3.55);
      fwd.castShadow = true;
      ext.add(fwd);

      // Forward dorsal coral accent stripe behind canopy
      const spineStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 4.4), this.matAccentCoral);
      spineStripe.position.set(0, 0.84, 1.55);
      ext.add(spineStripe);

      // 3. Sleek tapered center fuselage (octagonal blended body instead of boxy brick!)
      const midGeo = new THREE.CylinderGeometry(1.18, 1.05, 6.4, 8);
      midGeo.rotateX(-Math.PI / 2);
      midGeo.scale(1.16, 0.58, 1.0);
      const mid = new THREE.Mesh(midGeo, this.matHullLight);
      mid.position.set(0, 0.02, 1.2);
      mid.castShadow = true;
      ext.add(mid);

      // Sculpted dorsal avionics spine fairing tapering smoothly from canopy to nozzles
      const spineGeo = new THREE.CylinderGeometry(0.42, 0.76, 6.2, 6);
      spineGeo.rotateX(-Math.PI / 2);
      spineGeo.scale(1.15, 0.56, 1.0);
      const spine = new THREE.Mesh(spineGeo, this.matHullMid);
      spine.position.set(0, 0.46, 1.65);
      ext.add(spine);

      // Subtle painted panel seam line & refueling hatch detail on upper spine
      const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 1.05), this.matHullDark);
      hatch.position.set(0, 0.72, 0.95);
      ext.add(hatch);

      // Gunmetal lower fuselage belly
      const bellyGeo = new THREE.BoxGeometry(1.85, 0.36, 7.6);
      const belly = new THREE.Mesh(bellyGeo, this.matHullDark);
      belly.position.set(0, -0.44, 0.45);
      ext.add(belly);

      // 4. Twin sculpted side air intakes with dark recessed splitter cavities
      for (const side of [-1, 1]) {
        const intakeBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 4.9), this.matHullMid);
        intakeBody.position.set(side * 1.28, -0.14, 0.75);
        intakeBody.castShadow = true;
        ext.add(intakeBody);

        // Angled intake lip shroud
        const lip = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.92, 0.55), this.matHullDark);
        lip.position.set(side * 1.28, -0.14, -1.78);
        lip.rotation.y = side * -0.18;
        lip.rotation.x = 0.14;
        ext.add(lip);

        // Dark intake cavity interior
        const cavity = new THREE.Mesh(
          new THREE.PlaneGeometry(0.74, 0.72),
          new THREE.MeshBasicMaterial({ color: 0x0c0e12 })
        );
        cavity.position.set(side * 1.28, -0.14, -2.07);
        cavity.rotation.y = Math.PI + side * -0.18;
        ext.add(cavity);

        // Intake coral chevron marking
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 1.2), this.matAccentAmber);
        mark.position.set(side * 1.73, -0.05, -0.45);
        ext.add(mark);
      }

      // 5. Rear twin engine nacelles
      for (const side of [-1, 1]) {
        const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 4.4, 7), this.matHullMid);
        nac.rotation.x = Math.PI / 2;
        nac.position.set(side * 0.68, -0.02, 4.25);
        nac.castShadow = true;
        ext.add(nac);
      }

      // 6. Tinted golden-amber bubble canopy + structural bow + interior pilot silhouette
      const canopyGroup = new THREE.Group();
      canopyGroup.position.set(0, 0.56, -2.85);
      ext.add(canopyGroup);

      const canopyGeo = new THREE.CylinderGeometry(0.32, 0.68, 3.65, 7, 2);
      canopyGeo.rotateX(-Math.PI / 2);
      canopyGeo.scale(0.94, 0.85, 1.0);
      const canopyMesh = new THREE.Mesh(canopyGeo, this.matCanopy);
      canopyMesh.position.set(0, 0.22, 0.15);
      canopyGroup.add(canopyMesh);

      const frontGlass = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.55, 6), this.matCanopy);
      frontGlass.rotation.x = -Math.PI / 2;
      frontGlass.scale.set(1.02, 0.82, 1.0);
      frontGlass.position.set(0, 0.14, -2.25);
      canopyGroup.add(frontGlass);

      // Canopy structural metal bow arch
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 5, 10, Math.PI), this.matHullDark);
      bow.position.set(0, 0.16, -0.95);
      canopyGroup.add(bow);

      // Ejection seat & pilot helmet visible through translucent canopy
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), this.matHullDark);
      seat.position.set(0, 0.12, 0.05);
      seat.rotation.x = -0.22;
      canopyGroup.add(seat);

      const helmet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), this.matHullLight);
      helmet.position.set(0, 0.42, -0.22);
      canopyGroup.add(helmet);

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.18),
        new THREE.MeshBasicMaterial({ color: 0x161b24 })
      );
      visor.position.set(0, 0.42, -0.36);
      canopyGroup.add(visor);
    }

    _buildWingsAndTail() {
      const ext = this.externalGroup;

      // Blended Leading-Edge Root Extensions (LERX) & Cropped-Delta Main Wings
      this.aileronL = null;
      this.aileronR = null;
      this.flapL = null;
      this.flapR = null;

      for (const side of [-1, 1]) {
        // Main swept delta wing profile (in XY plane, then rotated flat into XZ)
        const wingPts = [
          [side * 1.1, -2.85],   // LERX forward root
          [side * 2.15, -1.05],  // wing root leading kink
          [side * 6.35, 1.85],   // outer wingtip leading edge
          [side * 6.25, 3.05],   // cropped wingtip trailing edge
          [side * 1.25, 3.25],   // inner trailing edge root
        ];
        const wingGeo = makeSweptSurface(wingPts, 0.16);
        wingGeo.rotateX(Math.PI / 2);
        const wingMesh = new THREE.Mesh(wingGeo, this.matHullLight);
        wingMesh.position.y = -0.06;
        wingMesh.castShadow = true;
        wingMesh.receiveShadow = true;
        ext.add(wingMesh);

        // Tactical coral/amber wingtip stripe panels (bold enough to read at chase & thumbnail scale)
        const tipStripe = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 1.32), this.matAccentCoral);
        tipStripe.position.set(side * 5.25, -0.03, 2.38);
        tipStripe.rotation.y = side * -0.42;
        ext.add(tipStripe);

        const amberBand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.225, 1.38), this.matAccentAmber);
        amberBand.position.set(side * 4.35, -0.03, 2.08);
        amberBand.rotation.y = side * -0.42;
        ext.add(amberBand);

        // Wingtip missile rail launcher
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 2.1), this.matHullDark);
        rail.position.set(side * 6.38, -0.05, 2.35);
        ext.add(rail);

        // Animated outer aileron
        const aileronPivot = new THREE.Group();
        aileronPivot.position.set(side * 4.75, -0.06, 3.12);
        const aileronMesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.11, 0.52), this.matHullMid);
        aileronMesh.position.z = 0.26;
        aileronPivot.add(aileronMesh);
        ext.add(aileronPivot);
        if (side < 0) this.aileronL = aileronPivot;
        else this.aileronR = aileronPivot;

        // Animated inner flap
        const flapPivot = new THREE.Group();
        flapPivot.position.set(side * 2.65, -0.06, 3.22);
        const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.62), this.matHullDark);
        flapMesh.position.z = 0.31;
        flapPivot.add(flapMesh);
        ext.add(flapPivot);
        if (side < 0) this.flapL = flapPivot;
        else this.flapR = flapPivot;
      }

      // Twin Canted Vertical Stabilizers (signature twin-tail silhouette!)
      this.rudderL = null;
      this.rudderR = null;
      for (const side of [-1, 1]) {
        const finGroup = new THREE.Group();
        finGroup.position.set(side * 1.18, 0.38, 4.35);
        finGroup.rotation.z = side * -0.32; // Canted outward ~18 deg
        ext.add(finGroup);

        // Sleek swept twin vertical tailfins (sculpted lower-profile fighter proportions!)
        const finPts = [
          [-1.65, 0.0],
          [0.25, 2.08],
          [1.22, 2.08],
          [1.32, 0.0],
        ];
        const finGeo = makeSweptSurface(finPts, 0.085);
        finGeo.rotateY(-Math.PI / 2);
        const finMesh = new THREE.Mesh(finGeo, this.matHullMid);
        finMesh.castShadow = true;
        finGroup.add(finMesh);

        // Sleek squadron tail flash
        const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 1.02), this.matAccentCoral);
        finStripe.position.set(0, 1.78, 0.68);
        finGroup.add(finStripe);
        const finAmber = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.14, 1.06), this.matAccentAmber);
        finAmber.position.set(0, 1.48, 0.70);
        finGroup.add(finAmber);

        // Animated rudder on trailing edge
        const rudPivot = new THREE.Group();
        rudPivot.position.set(0, 0.96, 1.28);
        const rudMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.4), this.matHullDark);
        rudMesh.position.z = 0.2;
        rudPivot.add(rudMesh);
        finGroup.add(rudPivot);
        if (side < 0) this.rudderL = rudPivot;
        else this.rudderR = rudPivot;
      }

      // All-moving horizontal tailplanes (stabilators)
      this.elevPivot = new THREE.Group();
      this.elevPivot.position.set(0, -0.05, 5.15);
      ext.add(this.elevPivot);

      for (const side of [-1, 1]) {
        const tailPts = [
          [side * 1.15, -0.65],
          [side * 3.55, 0.55],
          [side * 3.45, 1.35],
          [side * 1.15, 1.25],
        ];
        const tailGeo = makeSweptSurface(tailPts, 0.1);
        tailGeo.rotateX(Math.PI / 2);
        const tailMesh = new THREE.Mesh(tailGeo, this.matHullMid);
        tailMesh.castShadow = true;
        this.elevPivot.add(tailMesh);
      }
    }

    _buildOrdnance() {
      const ext = this.externalGroup;

      // Centerline external fuel drop tank
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.6, 6), this.matHullMid);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(0, -1.04, 0.5);
      ext.add(tank);

      const tankNose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 6), this.matAccentCoral);
      tankNose.rotation.x = -Math.PI / 2;
      tankNose.position.set(0, -1.04, -1.72);
      ext.add(tankNose);

      // 4 Underwing pylons + sleek intercept training missiles
      const stations = [-3.9, -2.55, 2.55, 3.9];
      for (let i = 0; i < stations.length; i++) {
        const x = stations[i];
        const z = Math.abs(x) > 3.2 ? 1.8 : 1.05;

        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 1.35), this.matHullDark);
        pylon.position.set(x, -0.34, z);
        ext.add(pylon);

        const missileBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 2.25, 6), this.matHullLight);
        missileBody.rotation.x = Math.PI / 2;
        missileBody.position.set(x, -0.58, z - 0.12);
        ext.add(missileBody);

        const mTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 6), this.matAccentCoral);
        mTip.rotation.x = -Math.PI / 2;
        mTip.position.set(x, -0.58, z - 1.42);
        ext.add(mTip);

        const mFins = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.28), this.matHullDark);
        mFins.position.set(x, -0.58, z + 0.82);
        ext.add(mFins);
      }
    }

    _buildEnginesAndAfterburner() {
      const ext = this.externalGroup;
      this.afterburnerFlames = [];
      this.afterburnerCores = [];

      // Fiery golden-orange luminous outer plume + white-gold plasma inner lance
      const outerFlameMat = new THREE.MeshBasicMaterial({
        color: 0xff7b24,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const innerCoreMat = new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.outerFlameMat = outerFlameMat;
      this.innerCoreMat = innerCoreMat;

      for (const side of [-1, 1]) {
        // Segmented exhaust nozzle petals
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.98, 8), this.matNozzle);
        nozzle.rotation.x = Math.PI / 2;
        nozzle.position.set(side * 0.65, -0.02, 6.65);
        ext.add(nozzle);

        // Glowing hot interior turbine ring
        const glowRing = new THREE.Mesh(
          new THREE.CircleGeometry(0.38, 8),
          new THREE.MeshBasicMaterial({ color: 0xffb84d })
        );
        glowRing.position.set(side * 0.65, -0.02, 7.09);
        ext.add(glowRing);

        // Long sleek tapered fiery orange-gold afterburner flame lance
        const flameGeo = new THREE.ConeGeometry(0.32, 5.2, 8);
        flameGeo.translate(0, 2.6, 0);
        flameGeo.rotateX(Math.PI / 2);
        const flame = new THREE.Mesh(flameGeo, outerFlameMat);
        flame.position.set(side * 0.65, -0.02, 7.06);
        ext.add(flame);
        this.afterburnerFlames.push(flame);

        // Incandescent white-gold core lance
        const coreGeo = new THREE.ConeGeometry(0.16, 3.1, 7);
        coreGeo.translate(0, 1.55, 0);
        coreGeo.rotateX(Math.PI / 2);
        const core = new THREE.Mesh(coreGeo, innerCoreMat);
        core.position.set(side * 0.65, -0.02, 7.07);
        ext.add(core);
        this.afterburnerCores.push(core);
      }

      // Subtle warm glow illuminating tailplanes on afterburner
      this.engineLight = new THREE.PointLight(0xff8e3c, 1.2, 26);
      this.engineLight.position.set(0, 0.1, 8.2);
      ext.add(this.engineLight);
    }

    _buildLandingGear() {
      this.gearGroup = new THREE.Group();
      this.gearGroup.name = 'LandingGear';
      this.externalGroup.add(this.gearGroup);

      // Nose gear strut & twin wheel
      const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 6), this.matStrut);
      noseStrut.position.set(0, -1.15, -4.45);
      this.gearGroup.add(noseStrut);

      const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.24, 8), this.matRubber);
      noseWheel.rotation.z = Math.PI / 2;
      noseWheel.position.set(0, -1.78, -4.45);
      this.gearGroup.add(noseWheel);

      // Main gear struts & tires
      for (const side of [-1, 1]) {
        const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.45, 6), this.matStrut);
        mainStrut.position.set(side * 1.95, -1.12, 1.25);
        mainStrut.rotation.z = side * 0.14;
        this.gearGroup.add(mainStrut);

        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 8), this.matRubber);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(side * 2.1, -1.75, 1.25);
        this.gearGroup.add(tire);
      }

      // Nose landing light beam pointing FORWARD (-Z) toward runway
      const beamGeo = new THREE.ConeGeometry(5.5, 48, 8, 1, true);
      beamGeo.translate(0, -24, 0);
      beamGeo.rotateX(Math.PI / 2);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfff4cf,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.landingBeam = new THREE.Mesh(beamGeo, beamMat);
      this.landingBeam.position.set(0, -1.25, -4.7);
      this.landingBeam.rotation.x = -0.14;
      this.gearGroup.add(this.landingBeam);
    }

    _buildNavLights() {
      const ext = this.externalGroup;
      const bulbGeo = new THREE.OctahedronGeometry(0.16, 0);

      // Port (left) red navigation light
      const port = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      port.position.set(-6.4, -0.02, 2.25);
      ext.add(port);

      // Starboard (right) green navigation light
      const stbd = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0x3bff88 }));
      stbd.position.set(6.4, -0.02, 2.25);
      ext.add(stbd);

      // Anti-collision white/red strobe atop left tailfin
      this.strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const strobe = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), this.strobeMat);
      strobe.position.set(-1.92, 2.76, 5.12);
      ext.add(strobe);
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
          color: 0xfff5eb,
          transparent: true,
          opacity: 0.48,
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
        p.vel.set(
          Math.cos(a1) * speed,
          10 + (i % 5) * 8.5,
          Math.sin(a1) * speed
        );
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

    /**
     * Synchronize 3D airframe pose, animated control surfaces, afterburner flicker,
     * landing gear deployment, and wingtip vortex ribbons.
     */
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

      // Animate ailerons, flaps, elevators, and twin rudders smoothly
      const rollDefl = state.rollInput * 0.42;
      const pitchDefl = state.pitchInput * 0.34;
      const yawDefl = state.yawInput * 0.38;
      const flapTarget = state.flaps ? 0.55 : 0;

      if (this.aileronL) this.aileronL.rotation.x = KD.lerp(this.aileronL.rotation.x, -rollDefl, dt * 12);
      if (this.aileronR) this.aileronR.rotation.x = KD.lerp(this.aileronR.rotation.x, rollDefl, dt * 12);
      if (this.flapL) this.flapL.rotation.x = KD.lerp(this.flapL.rotation.x, flapTarget, dt * 6);
      if (this.flapR) this.flapR.rotation.x = KD.lerp(this.flapR.rotation.x, flapTarget, dt * 6);
      if (this.elevPivot) this.elevPivot.rotation.x = KD.lerp(this.elevPivot.rotation.x, -pitchDefl, dt * 12);
      if (this.rudderL) this.rudderL.rotation.y = KD.lerp(this.rudderL.rotation.y, yawDefl, dt * 10);
      if (this.rudderR) this.rudderR.rotation.y = KD.lerp(this.rudderR.rotation.y, yawDefl, dt * 10);

      // Retract/deploy landing gear visually
      const gearTarget = state.gear ? 1 : 0;
      this.gearDeploy = KD.lerp(this.gearDeploy, gearTarget, dt * 4.5);
      this.gearGroup.visible = this.gearDeploy > 0.05;
      this.gearGroup.scale.set(1, Math.max(0.05, this.gearDeploy), 1);
      this.gearGroup.position.y = (1 - this.gearDeploy) * 0.85;

      // Dynamic afterburner plume scaling & high-frequency plasma flicker
      const throttle = state.fuel > 0 ? state.throttle : 0;
      const isAB = throttle > 0.8;
      const flicker = 0.91 + Math.sin(this.clock * 65) * 0.07 + Math.cos(this.clock * 113) * 0.04;
      const flameLen = (0.14 + throttle * 0.52 + (isAB ? (throttle - 0.8) * 3.1 : 0)) * flicker;
      const flameRad = 0.72 + (isAB ? 0.28 : 0.08) * throttle;

      for (let i = 0; i < this.afterburnerFlames.length; i++) {
        const f = this.afterburnerFlames[i];
        const c = this.afterburnerCores[i];
        f.visible = throttle > 0.08;
        c.visible = throttle > 0.25;
        f.scale.set(flameRad, flameRad, flameLen);
        c.scale.set(flameRad * 0.88, flameRad * 0.88, flameLen * (isAB ? 1.05 : 0.65));
      }
      this.outerFlameMat.opacity = isAB ? 0.82 : 0.42 * throttle;
      this.engineLight.intensity = throttle * (isAB ? 1.8 : 0.55) * flicker;

      // Tail anti-collision strobe pulse
      const strobeOn = Math.sin(this.clock * 6.5) > 0.82;
      this.strobeMat.color.setHex(strobeOn ? 0xffffff : 0x551818);

      // Update wingtip vortex contrail ribbons
      this._updateContrails(state);
    }

    _updateContrails(state) {
      const showTrail = state.airspeedKts > 165 && !state.onGround;
      const intensity = KD.clamp((state.airspeedKts - 165) / 210 + Math.abs(state.gLoad - 1) * 0.35, 0, 1);

      this.group.updateMatrixWorld();
      this._tmpTipL.set(-6.35, -0.05, 3.05).applyMatrix4(this.group.matrixWorld);
      this._tmpTipR.set(6.35, -0.05, 3.05).applyMatrix4(this.group.matrixWorld);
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
          const halfW = 0.16 * (1 - frac * 0.85) * (0.6 + intensity * 0.8);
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

    /** Seed contrail ribbons smoothly behind the aircraft (useful for instant scenic shots / mission starts) */
    seedContrails(state) {
      this.group.position.copy(state.position);
      this.group.quaternion.copy(state.quaternion);
      this.group.updateMatrixWorld();

      const back = new THREE.Vector3(0, 0, 1).applyQuaternion(state.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(state.quaternion);
      const tipL = new THREE.Vector3(-6.35, -0.05, 3.05).applyMatrix4(this.group.matrixWorld);
      const tipR = new THREE.Vector3(6.35, -0.05, 3.05).applyMatrix4(this.group.matrixWorld);

      this.trailL.history = [];
      this.trailR.history = [];
      for (let i = 0; i < 24; i++) {
        this.trailL.history.push({ pos: tipL.clone().addScaledVector(back, i * 2.2), right: right.clone() });
        this.trailR.history.push({ pos: tipR.clone().addScaledVector(back, i * 2.2), right: right.clone() });
      }
      this._updateContrails(state);
    }
  }

  KD.AircraftModel = AircraftModel;
})(window);
