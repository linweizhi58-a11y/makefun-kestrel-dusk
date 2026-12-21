/**
 * KESTREL DUSK — Sculpted 3D Bubble-Canopy Fighter Cockpit (KF-24 Kestrel)
 * Layered fighter avionics architecture:
 * - Wide-open bubble canopy vista with thick riveted side sills & angled side consoles
 * - Upper tier: Curved collimated emerald HUD glass combiner, RWR scope, DED & caution lamps
 * - Center tier: Tactile 3D UFC keypad matrix, Left MFD (full-color moving Solara Archipelago map),
 *   Right MFD (phosphor-green sweeping sector radar)
 * - Lower tier: Live animated round mechanical gauges (Airspeed, Altimeter, RPM/Fuel/Temp),
 *   3D-shaded Standby ADI ball & yellow-black ejection pull handle
 * - Pilot & HOTAS: Olive-drab flight suit legs/knees, flight boots, left sliding throttle & right side-stick
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  /** Procedural dark avionics panel texture with switches, rotary knobs & crisp backlit labels */
  function createSideConsoleTexture(isRight) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#232830';
    ctx.fillRect(0, 0, 256, 512);

    // Sub-panel divider plates
    ctx.strokeStyle = '#12151a';
    ctx.lineWidth = 4;
    for (let y = 12; y < 490; y += 116) {
      ctx.fillStyle = '#2b313b';
      ctx.fillRect(14, y, 228, 104);
      ctx.strokeRect(14, y, 228, 104);

      // Corner fastener screws
      ctx.fillStyle = '#6c7685';
      for (const [sx, sy] of [[24, y + 10], [232, y + 10], [24, y + 94], [232, y + 94]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Backlit green panel labels & toggle switch rows
    const labels = isRight
      ? ['AVIONICS', 'SNSR PWR', 'EXT LGTS', 'ECS / OXY']
      : ['ENG CTRL', 'FUEL SYS', 'COMM / IFF', 'ECM POD'];

    ctx.font = 'bold 13px Consolas, monospace';
    for (let p = 0; p < 4; p++) {
      const y0 = 12 + p * 116;
      ctx.fillStyle = '#7de8b0';
      ctx.fillText(labels[p], 36, y0 + 24);

      // Rotary selector dial on left side of panel
      ctx.fillStyle = '#171b21';
      ctx.beginPath();
      ctx.arc(62, y0 + 64, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9aa8b8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(62, y0 + 64);
      ctx.lineTo(75, y0 + 50);
      ctx.stroke();

      // Row of metallic toggle switches + green/amber status LEDs
      for (let s = 0; s < 3; s++) {
        const sx = 122 + s * 36;
        ctx.fillStyle = '#15191f';
        ctx.fillRect(sx - 8, y0 + 44, 16, 36);
        ctx.fillStyle = '#b4c0cf';
        ctx.fillRect(sx - 3, y0 + 48 + (s % 2) * 14, 6, 14);

        ctx.fillStyle = s === 0 ? '#4eff9c' : s === 1 ? '#ffbe45' : '#4a5564';
        ctx.fillRect(sx - 5, y0 + 34, 10, 5);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /** Procedural tactile UFC (Up-Front Controller) keypad texture */
  function createUfcTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#1d222a';
    ctx.fillRect(0, 0, 256, 256);

    // Top backlit green UFC scratchpad line
    ctx.fillStyle = '#071a14';
    ctx.fillRect(14, 12, 228, 34);
    ctx.strokeStyle = '#3f5060';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 12, 228, 34);
    ctx.fillStyle = '#5dffaa';
    ctx.font = 'bold 18px Consolas, monospace';
    ctx.fillText('KF-24  CH09  NAV', 26, 35);

    // 3x4 keypad buttons with crisp legends
    const keys = [
      '1', '2', '3', 'COM',
      '4', '5', '6', 'NAV',
      '7', '8', '9', 'IFF',
      'CLR', '0', 'ENT', 'D/L',
    ];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        const kx = 16 + col * 58;
        const ky = 58 + r * 46;
        const isFn = col === 3;
        ctx.fillStyle = isFn ? '#2a323e' : '#353e4c';
        ctx.fillRect(kx, ky, 48, 38);
        ctx.strokeStyle = '#596578';
        ctx.lineWidth = 2;
        ctx.strokeRect(kx, ky, 48, 38);
        // Subtle bevel shadow
        ctx.fillStyle = '#151920';
        ctx.fillRect(kx, ky + 34, 48, 4);

        ctx.fillStyle = isFn ? '#ffd27a' : '#eaf2f8';
        ctx.font = isFn ? 'bold 13px Consolas, monospace' : 'bold 17px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(keys[r * 4 + col], kx + 24, ky + 24);
      }
    }
    ctx.textAlign = 'left';

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  class CockpitView {
    constructor(aircraftGroup) {
      this.parent = aircraftGroup;
      this.group = new THREE.Group();
      this.group.name = 'Cockpit3D';
      this.group.visible = false;
      this.parent.add(this.group);

      // Pilot eye position high inside the open bubble canopy for panoramic vista + full instrument stack
      this.eyeOffset = new THREE.Vector3(0, 1.18, -2.06);

      this._mfdTimer = 0;
      this._mfdSlot = 0;
      this._clock = 0;
      this._gearLeverAnim = 0;
      this._flapsLeverAnim = 0;
      this.mapStaticCanvas = null;

      this._buildMaterials();
      this._buildCockpitTubAndSills();
      this._buildExteriorWingVis();
      this._buildMainInstrumentShroud();
      this._buildHudCombiner();
      this._buildUpperAvionicsAndUfc();
      this._buildPrimaryMfds();
      this._buildAnalogGaugesAndAdi();
      this._buildMovableControls();
      this._buildPilotAndHotas();
    }

    _buildMaterials() {
      this.matDarkGraphite = new THREE.MeshPhongMaterial({
        color: 0x161920,
        specular: 0x323945,
        shininess: 22,
        flatShading: true,
      });
      this.matMidPanel = new THREE.MeshPhongMaterial({
        color: 0x222731,
        specular: 0x454f5e,
        shininess: 26,
        flatShading: true,
      });
      this.matLightBevel = new THREE.MeshPhongMaterial({
        color: 0x3c4554,
        specular: 0x707d91,
        shininess: 42,
        flatShading: true,
      });
      this.matSillOuter = new THREE.MeshPhongMaterial({
        color: 0x3b4452,
        specular: 0x7c8a9e,
        shininess: 44,
        flatShading: true,
      });
      this.matRivet = new THREE.MeshPhongMaterial({
        color: 0x99a6b5,
        specular: 0xffffff,
        shininess: 110,
        flatShading: true,
      });
      this.matBezel = new THREE.MeshPhongMaterial({
        color: 0x161920,
        specular: 0x4f5968,
        shininess: 55,
        flatShading: true,
      });
      this.matFlightSuit = new THREE.MeshLambertMaterial({
        color: 0x45543a, // Military olive-drab flight suit
        flatShading: true,
      });
      this.matFlightSuitShade = new THREE.MeshLambertMaterial({
        color: 0x333f2b,
        flatShading: true,
      });
      this.matBoot = new THREE.MeshPhongMaterial({
        color: 0x1a1c21,
        specular: 0x3a3f4a,
        shininess: 32,
        flatShading: true,
      });
      this.matCautionYellow = new THREE.MeshLambertMaterial({
        color: 0xf2b830,
        flatShading: true,
      });
      this.matScreenGlint = new THREE.MeshPhongMaterial({
        color: 0xffffff,
        specular: 0xffe4c4,
        shininess: 180,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      });
    }

    /**
     * Enclosed fighter cockpit tub, deep recessed footwell, and thick riveted canopy sills
     * sweeping gracefully backward to frame the panoramic bubble-canopy view.
     */
    _buildCockpitTubAndSills() {
      // Solid lower floor pan, rear armored bulkhead & ejection seat backrest (360° free-look safe — zero void!)
      const floor = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.14, 2.75), this.matDarkGraphite);
      floor.position.set(0, 0.14, -2.75);
      this.group.add(floor);

      // Rear cockpit avionics bulkhead & canopy sill arch behind pilot head
      const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.92, 0.16), this.matDarkGraphite);
      rearBulkhead.position.set(0, 0.56, -1.32);
      this.group.add(rearBulkhead);

      const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.52), this.matMidPanel);
      rearDeck.position.set(0, 0.92, -1.52);
      this.group.add(rearDeck);

      // Rear arched canopy bow behind ejection seat (visible when checking six!)
      const rearArch = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.048, 6, 14, Math.PI), this.matDarkGraphite);
      rearArch.position.set(0, 0.72, -1.58);
      rearArch.rotation.x = -0.18;
      this.group.add(rearArch);

      // Armored ejection seat backrest, side bolsters & headrest behind pilot
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.84, 0.14), this.matMidPanel);
      seatBack.position.set(0, 0.68, -1.70);
      seatBack.rotation.x = -0.22;
      this.group.add(seatBack);

      const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.58), this.matDarkGraphite);
      seatCushion.position.set(0, 0.24, -2.06);
      this.group.add(seatCushion);

      for (const side of [-1, 1]) {
        const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.24), this.matDarkGraphite);
        bolster.position.set(side * 0.30, 0.58, -1.78);
        bolster.rotation.x = -0.22;
        this.group.add(bolster);
      }

      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.16), this.matDarkGraphite);
      headrest.position.set(0, 1.12, -1.62);
      this.group.add(headrest);

      const headrestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.17), this.matCautionYellow);
      headrestStripe.position.set(0, 1.21, -1.62);
      this.group.add(headrestStripe);

      // Sleek forward nosecone & chined fuselage visible over the nose & sides when looking around!
      const noseGeo = new THREE.ConeGeometry(0.64, 4.2, 6);
      noseGeo.rotateX(-Math.PI / 2);
      noseGeo.scale(1.04, 0.58, 1.0);
      const nose = new THREE.Mesh(noseGeo, this.matSillOuter);
      nose.position.set(0, 0.42, -5.85);
      this.group.add(nose);

      // Subtle dark nose radome tip visible when looking slightly down-forward
      const radomeTip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6, 6), this.matDarkGraphite);
      radomeTip.rotation.x = -Math.PI / 2;
      radomeTip.position.set(0, 0.42, -8.55);
      this.group.add(radomeTip);

      // Left & Right wrap-around canopy sills (thick faceted fighter rails extending past camera!)
      const leftConsoleTex = createSideConsoleTexture(false);
      const rightConsoleTex = createSideConsoleTexture(true);

      for (const side of [-1, 1]) {
        // Outer angled fuselage sill rail catching golden dusk sunlight (extended rearward for 360° free-look!)
        const outerRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 2.75), this.matSillOuter);
        outerRail.position.set(side * 0.68, 0.64, -2.48);
        outerRail.rotation.y = side * -0.13;
        outerRail.rotation.z = side * -0.18;
        this.group.add(outerRail);

        // Dark padded inner sill liner rail
        const innerLiner = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 2.68), this.matDarkGraphite);
        innerLiner.position.set(side * 0.60, 0.60, -2.48);
        innerLiner.rotation.y = side * -0.13;
        this.group.add(innerLiner);

        // 22 rivets across both canopy sills combined into a single InstancedMesh (1 draw call!)
        if (!this._rivetMatrices) this._rivetMatrices = [];
        const rDummy = new THREE.Object3D();
        for (let r = 0; r < 11; r++) {
          const zPos = -3.48 + r * 0.21;
          const xShift = side * (0.55 + r * 0.026);
          rDummy.position.set(xShift, 0.70, zPos);
          rDummy.updateMatrix();
          this._rivetMatrices.push(rDummy.matrix.clone());
        }

        // Angled lower cockpit side wall + textured avionics side console deck (extended back past seat!)
        const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.50, 2.65), this.matMidPanel);
        sideWall.position.set(side * 0.63, 0.38, -2.50);
        sideWall.rotation.y = side * -0.13;
        this.group.add(sideWall);

        // Exterior fuselage shoulder fairing outside sill so looking down-left/down-right never sees a thin slab!
        const outerFuselage = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 3.2), this.matSillOuter);
        outerFuselage.position.set(side * 0.86, 0.36, -2.65);
        outerFuselage.rotation.y = side * -0.10;
        this.group.add(outerFuselage);

        const consoleDeck = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.10, 1.85),
          new THREE.MeshPhongMaterial({
            map: side < 0 ? leftConsoleTex : rightConsoleTex,
            specular: 0x445060,
            shininess: 32,
            flatShading: true,
          })
        );
        consoleDeck.position.set(side * 0.45, 0.44, -2.48);
        consoleDeck.rotation.z = side * 0.26;
        consoleDeck.rotation.y = side * -0.12;
        this.group.add(consoleDeck);
      }

      if (this._rivetMatrices && this._rivetMatrices.length > 0) {
        const rivetInst = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.011, 0.011, 0.015, 6),
          this.matRivet,
          this._rivetMatrices.length
        );
        this._rivetMatrices.forEach((m, idx) => rivetInst.setMatrixAt(idx, m));
        rivetInst.instanceMatrix.needsUpdate = true;
        this.group.add(rivetInst);
      }
    }

    /**
     * Swept KF-24 exterior wings, coral tip bands, connected wingtip missiles & rear twin tailfins
     * visible outside the bubble canopy when the pilot looks left, right, or checks six!
     */
    _buildExteriorWingVis() {
      const wingMat = new THREE.MeshPhongMaterial({
        color: 0x6c8098,
        specular: 0x424d5e,
        shininess: 24,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      const finMat = new THREE.MeshPhongMaterial({
        color: 0x3b4758,
        specular: 0x424d5e,
        shininess: 24,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      const coralMat = new THREE.MeshLambertMaterial({ color: 0xe65532, flatShading: true });
      const amberMat = new THREE.MeshLambertMaterial({ color: 0xf4ae44, flatShading: true });
      const missileMat = new THREE.MeshLambertMaterial({ color: 0xe8edf2, flatShading: true });

      for (const side of [-1, 1]) {
        // Swept main wing connected cleanly from fuselage shoulder (x=±1.05) out to wingtip rail (x=±6.65)
        const shape = new THREE.Shape();
        shape.moveTo(side * 1.05, -2.55);
        shape.lineTo(side * 1.95, -1.25);
        shape.lineTo(side * 6.65, 1.35);
        shape.lineTo(side * 6.55, 2.45);
        shape.lineTo(side * 1.15, 2.55);
        shape.closePath();

        const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
        wingGeo.rotateX(Math.PI / 2);
        const wing = new THREE.Mesh(wingGeo, wingMat);
        wing.position.set(0, 0.34, 0);
        this.group.add(wing);

        // Tactical coral + amber wingtip stripe flush on top of wing
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.15, 1.08), coralMat);
        stripe.position.set(side * 5.75, 0.35, 1.85);
        stripe.rotation.y = side * -0.40;
        this.group.add(stripe);

        // Wingtip launch rail solidly attached along outer cropped wingtip (z = 0.85..2.95)
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.2), this.matBezel);
        rail.position.set(side * 6.68, 0.32, 1.85);
        this.group.add(rail);

        // Wingtip short-range intercept missile mounted directly onto the rail
        const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 2.25, 6), missileMat);
        mBody.rotation.x = Math.PI / 2;
        mBody.position.set(side * 6.82, 0.32, 1.75);
        this.group.add(mBody);

        const mNose = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.42, 6), coralMat);
        mNose.rotation.x = -Math.PI / 2;
        mNose.position.set(side * 6.82, 0.32, 0.42);
        this.group.add(mNose);

        // Twin canted vertical stabilizers behind the rear fuselage deck (visible when checking six!)
        const finGroup = new THREE.Group();
        finGroup.position.set(side * 1.12, 0.58, 3.6);
        finGroup.rotation.z = side * -0.34;
        const finShape = new THREE.Shape();
        finShape.moveTo(-1.8, 0);
        finShape.lineTo(0.2, 2.05);
        finShape.lineTo(1.1, 2.05);
        finShape.lineTo(1.35, 0);
        finShape.closePath();
        const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.08, bevelEnabled: false });
        finGeo.rotateY(-Math.PI / 2);
        finGroup.add(new THREE.Mesh(finGeo, finMat));

        const finBand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.95), coralMat);
        finBand.position.set(0, 1.72, 0.65);
        finGroup.add(finBand);
        const finBand2 = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.12, 0.96), amberMat);
        finBand2.position.set(0, 1.48, 0.66);
        finGroup.add(finBand2);
        this.group.add(finGroup);
      }

      // Rear dorsal fuselage spine extending back from cockpit bulkhead to twin tails
      const rearSpine = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.58, 4.8), this.matSillOuter);
      rearSpine.position.set(0, 0.48, 1.25);
      this.group.add(rearSpine);
    }

    /**
     * Sculpted multi-tiered trapezoidal glareshield shroud & center instrument pedestal.
     */
    _buildMainInstrumentShroud() {
      // Main stepped bulkhead backing plate (tapered fighter dash silhouette)
      const shape = new THREE.Shape();
      shape.moveTo(-0.56, 0.24);
      shape.lineTo(-0.52, 0.56);
      shape.lineTo(-0.36, 0.86);
      shape.lineTo(-0.18, 0.94);
      shape.lineTo(0.18, 0.94);
      shape.lineTo(0.36, 0.86);
      shape.lineTo(0.52, 0.56);
      shape.lineTo(0.56, 0.24);
      shape.closePath();

      const dashGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.024,
        bevelSize: 0.022,
        bevelSegments: 1,
      });
      const dashMesh = new THREE.Mesh(dashGeo, this.matMidPanel);
      dashMesh.position.set(0, 0, -3.48);
      this.group.add(dashMesh);

      // Thick contoured glareshield coaming hood overhanging top & angled cheeks!
      const topHood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.34), this.matDarkGraphite);
      topHood.position.set(0, 0.96, -3.34);
      topHood.rotation.x = 0.08;
      this.group.add(topHood);

      for (const side of [-1, 1]) {
        // Slanted shoulder coaming wings matching reference pyramid outline
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.052, 0.32), this.matDarkGraphite);
        cheek.position.set(side * 0.35, 0.80, -3.34);
        cheek.rotation.z = side * -0.78;
        cheek.rotation.x = 0.06;
        this.group.add(cheek);

        // Lower slanted instrument cheek extensions down to side consoles (flush, never blocks side dials!)
        const lowerCheek = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.044, 0.28), this.matDarkGraphite);
        lowerCheek.position.set(side * 0.51, 0.57, -3.32);
        lowerCheek.rotation.z = side * -1.16;
        this.group.add(lowerCheek);
      }

      // Recessed center console pedestal sitting cleanly BEHIND the ADI ball & analog dials (never obscures gauges!)
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.16), this.matDarkGraphite);
      pedestal.position.set(0, 0.36, -3.28);
      this.group.add(pedestal);
    }

    /**
     * Curved-top collimated reflective emerald HUD glass combiner mounted cleanly atop glareshield.
     */
    _buildHudCombiner() {
      // Twin dark angled mounting posts + HUD camera lens housing
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.26, 0.036), this.matBezel);
        post.position.set(side * 0.145, 1.07, -3.26);
        post.rotation.x = -0.14;
        this.group.add(post);

        // Side HUD sensor/caution pod flanking combiner base (matches reference!)
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.09, 0.045), this.matDarkGraphite);
        pod.position.set(side * 0.185, 1.00, -3.24);
        this.group.add(pod);
      }

      // Curved-top glass HUD combiner silhouette
      const hudShape = new THREE.Shape();
      hudShape.moveTo(-0.14, -0.15);
      hudShape.lineTo(-0.14, 0.12);
      hudShape.quadraticCurveTo(0, 0.175, 0.14, 0.12);
      hudShape.lineTo(0.14, -0.15);
      hudShape.closePath();

      const backingGeo = new THREE.ShapeGeometry(hudShape, 12);
      const backingMat = new THREE.MeshBasicMaterial({
        color: 0x052216,
        transparent: true,
        opacity: 0.28,
        fog: false,
        depthWrite: false,
      });
      const glassBacking = new THREE.Mesh(backingGeo, backingMat);
      glassBacking.position.set(0, 1.11, -3.265);
      glassBacking.rotation.x = -0.08;
      this.group.add(glassBacking);

      // Crisp sRGB-encoded live collimated HUD glass texture (un-fogged, non-glare neon aviation green!)
      const hudCanvas = document.createElement('canvas');
      hudCanvas.width = 512;
      hudCanvas.height = 512;
      this.hudCanvas = hudCanvas;
      this.hudCtx = hudCanvas.getContext('2d');
      this.hudTex = new THREE.CanvasTexture(hudCanvas);
      this.hudTex.encoding = THREE.sRGBEncoding;

      const combiner = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.30),
        new THREE.MeshBasicMaterial({
          map: this.hudTex,
          transparent: true,
          opacity: 0.98,
          fog: false,
          toneMapped: false,
          depthWrite: false,
        })
      );
      combiner.position.set(0, 1.11, -3.258);
      combiner.rotation.x = -0.08;
      this.group.add(combiner);
    }

    /**
     * Upper tier directly beneath HUD: Central 3D UFC keypad matrix,
     * left RWR threat circle & caution LEDs, right green DED status strip & mini dial.
     */
    _buildUpperAvionicsAndUfc() {
      // Center UFC (Up-Front Controller) keypad block with recessed 3D depth
      const ufcBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.06), this.matBezel);
      ufcBox.position.set(0, 0.84, -3.24);
      this.group.add(ufcBox);

      const ufcFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.235, 0.18),
        new THREE.MeshBasicMaterial({ map: createUfcTexture() })
      );
      ufcFace.position.set(0, 0.84, -3.208);
      this.group.add(ufcFace);

      // Left upper cheek: Small circular green RWR threat indicator + 3 physical caution annunciators
      const rwrBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.025, 12), this.matBezel);
      rwrBezel.rotation.x = Math.PI / 2;
      rwrBezel.position.set(-0.20, 0.83, -3.24);
      this.group.add(rwrBezel);

      this.rwrCanvas = document.createElement('canvas');
      this.rwrCanvas.width = 128;
      this.rwrCanvas.height = 128;
      this.rwrCtx = this.rwrCanvas.getContext('2d');
      this.rwrTex = new THREE.CanvasTexture(this.rwrCanvas);
      const rwrScreen = new THREE.Mesh(
        new THREE.CircleGeometry(0.048, 14),
        new THREE.MeshBasicMaterial({ map: this.rwrTex })
      );
      rwrScreen.position.set(-0.20, 0.83, -3.225);
      this.group.add(rwrScreen);

      // Right upper cheek: Glowing green DED (Data Entry Display) telemetry strip
      const dedFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.065, 0.03), this.matBezel);
      dedFrame.position.set(0.23, 0.87, -3.24);
      this.group.add(dedFrame);

      this.dedCanvas = document.createElement('canvas');
      this.dedCanvas.width = 256;
      this.dedCanvas.height = 96;
      this.dedCtx = this.dedCanvas.getContext('2d');
      this.dedTex = new THREE.CanvasTexture(this.dedCanvas);
      const dedScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.135, 0.052),
        new THREE.MeshBasicMaterial({ map: this.dedTex })
      );
      dedScreen.position.set(0.23, 0.87, -3.223);
      this.group.add(dedScreen);

      // Physical glowing warning annunciator LEDs on left & right glareshield cheeks
      this.annunciators = {};
      const lampSpecs = [
        { key: 'stall', x: -0.30, y: 0.84, color: 0xff3b3b },
        { key: 'fuel', x: -0.30, y: 0.79, color: 0xffaa33 },
        { key: 'gear', x: 0.21, y: 0.81, color: 0x3dff9a },
        { key: 'flaps', x: 0.27, y: 0.81, color: 0x45d4ff },
      ];
      for (const spec of lampSpecs) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.024), this.matBezel);
        housing.position.set(spec.x, spec.y, -3.24);
        this.group.add(housing);

        const mat = new THREE.MeshBasicMaterial({ color: 0x20252d });
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.038, 0.016), mat);
        lens.position.set(spec.x, spec.y, -3.226);
        this.group.add(lens);
        this.annunciators[spec.key] = { mat, onColor: spec.color };
      }
    }

    /**
     * Mid tier: Left MFD (Full-Color Moving Solara Archipelago Map) &
     * Right MFD (Phosphor-Green Sweeping Fighter Radar Sector) with thick OSB bezels!
     */
    _buildPrimaryMfds() {
      const btnMat = new THREE.MeshLambertMaterial({ color: 0x46505e, flatShading: true });

      const makeMfd = (xPos, yPos, zPos, size, rotY) => {
        const holder = new THREE.Group();
        holder.position.set(xPos, yPos, zPos);
        holder.rotation.y = rotY;
        this.group.add(holder);

        // Thick 3D beveled tactical bezel
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(size + 0.042, size + 0.042, 0.042), this.matBezel);
        holder.add(bezel);

        // 4 tactile OSB button bars combined into 1 InstancedMesh per MFD (1 draw call instead of 16!)
        const btnInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.012, 0.016), btnMat, 16);
        const bDummy = new THREE.Object3D();
        let bi = 0;
        for (let b = -1.5; b <= 1.5; b += 1) {
          const offset = b * size * 0.21;
          bDummy.rotation.set(0, 0, 0);
          bDummy.position.set(offset, size * 0.5 + 0.013, 0.022);
          bDummy.updateMatrix();
          btnInst.setMatrixAt(bi++, bDummy.matrix);

          bDummy.position.set(offset, -size * 0.5 - 0.013, 0.022);
          bDummy.updateMatrix();
          btnInst.setMatrixAt(bi++, bDummy.matrix);

          bDummy.rotation.set(0, 0, Math.PI / 2);
          bDummy.position.set(-size * 0.5 - 0.013, offset, 0.022);
          bDummy.updateMatrix();
          btnInst.setMatrixAt(bi++, bDummy.matrix);

          bDummy.position.set(size * 0.5 + 0.013, offset, 0.022);
          bDummy.updateMatrix();
          btnInst.setMatrixAt(bi++, bDummy.matrix);
        }
        btnInst.instanceMatrix.needsUpdate = true;
        holder.add(btnInst);

        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;

        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(size, size),
          new THREE.MeshBasicMaterial({ map: tex })
        );
        screen.position.z = 0.022;
        holder.add(screen);

        const glint = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.matScreenGlint);
        glint.position.z = 0.025;
        holder.add(glint);

        return { canvas, ctx, tex };
      };

      // Left MFD: Full-Color Moving Archipelago Map
      this.mfdMap = makeMfd(-0.245, 0.655, -3.24, 0.175, 0.11);
      // Right MFD: Phosphor-Green Sector Radar Sweep
      this.mfdRadar = makeMfd(0.245, 0.655, -3.24, 0.175, -0.11);
    }

    /**
     * Lower tier: Live animated round mechanical gauges (Airspeed, Altimeter, 3 side Engine/Fuel/Temp dials),
     * central 3D-shaded Standby ADI ball, and yellow-black striped ejection handle.
     */
    _buildAnalogGaugesAndAdi() {
      const createDial = (x, y, z, radius, rotY) => {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        g.rotation.y = rotY || 0;
        this.group.add(g);

        const housing = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.012, radius + 0.014, 0.028, 16), this.matBezel);
        housing.rotation.x = Math.PI / 2;
        g.add(housing);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.005, 0.0045, 6, 18), this.matLightBevel);
        rim.position.z = 0.015;
        g.add(rim);

        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext('2d');
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;

        const face = new THREE.Mesh(
          new THREE.CircleGeometry(radius, 18),
          new THREE.MeshBasicMaterial({ map: tex })
        );
        face.position.z = 0.016;
        g.add(face);

        return { canvas, ctx, tex };
      };

      // Two primary round mechanical instruments centered directly under the UFC keypad!
      this.dialAirspeed = createDial(-0.068, 0.625, -3.21, 0.056, 0);
      this.dialAltitude = createDial(0.068, 0.625, -3.21, 0.056, 0);

      // Center-lower recessed Standby Attitude Director Indicator (3D-shaded ADI Horizon Ball, 100% clear!)
      this.dialAdi = createDial(0.0, 0.475, -3.18, 0.068, 0);

      // Three stacked smaller Engine / Fuel / Hull round gauges along the right instrument cheek
      this.dialRpm = createDial(0.405, 0.695, -3.21, 0.036, -0.18);
      this.dialFuel = createDial(0.422, 0.610, -3.19, 0.036, -0.18);
      this.dialEgt = createDial(0.440, 0.525, -3.17, 0.036, -0.18);

      // Ejection Seat Yellow-and-Black Striped Pull Handle centered below ADI between pilot knees
      const ejectGroup = new THREE.Group();
      ejectGroup.position.set(0, 0.345, -3.02);
      ejectGroup.rotation.x = 0.38;
      const loopMat = this.matCautionYellow;
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 6, 12), loopMat);
      ejectGroup.add(loop);
      const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.026, 0.026), this.matBezel);
      stripeL.position.set(-0.036, 0.02, 0);
      ejectGroup.add(stripeL);
      const stripeR = stripeL.clone();
      stripeR.position.x = 0.036;
      ejectGroup.add(stripeR);
      this.group.add(ejectGroup);
    }

    /**
     * Movable 3D Cockpit Controls & Indicators driven by real flight state:
     * - Left HUD post: 3-light AoA Landing Indexer (Fast Amber / On-Speed Green / Slow Red)
     * - Right HUD post: 3D Rotating Standby Whiskey Compass Drum
     * - Left cheek: Physical Flip-Action Landing Gear Lever & Flaps Toggle Switch
     * - Side console live status LEDs (Afterburner / Airbrake / Radar Lock)
     */
    _buildMovableControls() {
      // 1. Live 3-Lamp AoA Landing Indexer on Left HUD Combiner Post
      const aoaBox = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.095, 0.028), this.matBezel);
      aoaBox.position.set(-0.185, 1.06, -3.22);
      this.group.add(aoaBox);

      this.aoaLamps = {
        fast: new THREE.MeshBasicMaterial({ color: 0x262014 }),
        onSpeed: new THREE.MeshBasicMaterial({ color: 0x12261a }),
        slow: new THREE.MeshBasicMaterial({ color: 0x2a1414 }),
      };
      const mkAoa = (y, mat) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.018), mat);
        m.position.set(-0.185, y, -3.204);
        this.group.add(m);
      };
      mkAoa(1.092, this.aoaLamps.fast);
      mkAoa(1.060, this.aoaLamps.onSpeed);
      mkAoa(1.028, this.aoaLamps.slow);

      // 2. Physical 3D Rotating Standby Compass Drum on Right HUD Post
      const compFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.044, 10), this.matBezel);
      compFrame.position.set(0.185, 1.05, -3.22);
      this.group.add(compFrame);

      const compCanvas = document.createElement('canvas');
      compCanvas.width = 256;
      compCanvas.height = 48;
      const cCtx = compCanvas.getContext('2d');
      cCtx.fillStyle = '#12161d';
      cCtx.fillRect(0, 0, 256, 48);
      cCtx.fillStyle = '#f2f6fa';
      cCtx.font = 'bold 22px Consolas, monospace';
      cCtx.textAlign = 'center';
      const marks = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
      for (let i = 0; i < marks.length; i++) {
        cCtx.fillText(marks[i], (i / marks.length) * 256 + 10, 32);
      }
      const compTex = new THREE.CanvasTexture(compCanvas);
      compTex.encoding = THREE.sRGBEncoding;
      compTex.wrapS = THREE.RepeatWrapping;

      this.compassDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.028, 12, 1, true),
        new THREE.MeshBasicMaterial({ map: compTex })
      );
      this.compassDrum.position.set(0.185, 1.05, -3.22);
      this.group.add(this.compassDrum);

      // 3. Movable 3D Landing Gear Lever (flips UP/DOWN when pressing G!)
      this.gearLeverPivot = new THREE.Group();
      this.gearLeverPivot.position.set(-0.375, 0.62, -3.19);
      this.group.add(this.gearLeverPivot);

      const gShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.075, 6), this.matRivet);
      gShaft.rotation.x = Math.PI / 2;
      gShaft.position.z = 0.036;
      this.gearLeverPivot.add(gShaft);

      this.gearKnobMat = new THREE.MeshBasicMaterial({ color: 0x3b4450 });
      const gKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 8), this.gearKnobMat);
      gKnob.rotation.z = Math.PI / 2;
      gKnob.position.z = 0.074;
      this.gearLeverPivot.add(gKnob);

      // 4. Movable 3D Flaps Toggle Switch (flips UP/DOWN when pressing F!)
      this.flapsLeverPivot = new THREE.Group();
      this.flapsLeverPivot.position.set(-0.395, 0.54, -3.17);
      this.group.add(this.flapsLeverPivot);

      const fShaft = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.010, 0.058), this.matLightBevel);
      fShaft.position.z = 0.028;
      this.flapsLeverPivot.add(fShaft);

      this.flapsKnobMat = new THREE.MeshBasicMaterial({ color: 0x3b4450 });
      const fTip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.016), this.flapsKnobMat);
      fTip.position.z = 0.056;
      this.flapsLeverPivot.add(fTip);

      // 5. Dynamic Side-Console Status Annunciator LEDs (Afterburner / Airbrake / Radar Lock)
      this.consoleLeds = {
        ab: new THREE.MeshBasicMaterial({ color: 0x2a1c14 }),
        brake: new THREE.MeshBasicMaterial({ color: 0x262014 }),
        lock: new THREE.MeshBasicMaterial({ color: 0x14261c }),
      };
      const addLed = (x, y, z, mat) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.026), mat);
        m.position.set(x, y, z);
        this.group.add(m);
      };
      addLed(-0.42, 0.51, -2.56, this.consoleLeds.ab);
      addLed(-0.42, 0.51, -2.48, this.consoleLeds.brake);
      addLed(0.42, 0.50, -2.52, this.consoleLeds.lock);
    }

    /**
     * Pilot flight-suit legs/knees, animated rudder pedals & boots,
     * left HOTAS throttle lever & right side-stick controller.
     */
    _buildPilotAndHotas() {
      this.bootL = null;
      this.bootR = null;
      this.pedalL = null;
      this.pedalR = null;

      for (const side of [-1, 1]) {
        const legGroup = new THREE.Group();
        legGroup.position.set(side * 0.21, 0.28, -2.48);
        this.group.add(legGroup);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.115, 0.68, 7), this.matFlightSuit);
        thigh.rotation.x = Math.PI / 2 - 0.18;
        thigh.rotation.z = side * 0.06;
        thigh.position.set(0, 0.07, 0.06);
        legGroup.add(thigh);

        const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.104, 0.055, 7), this.matFlightSuitShade);
        strap.rotation.x = Math.PI / 2 - 0.18;
        strap.position.set(0, 0.085, -0.02);
        legGroup.add(strap);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.086, 0.48, 7), this.matFlightSuitShade);
        shin.rotation.x = Math.PI / 2 + 0.26;
        shin.position.set(side * 0.012, 0.09, -0.35);
        legGroup.add(shin);

        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.15, 0.23), this.matBoot);
        boot.position.set(side * 0.015, 0.15, -0.58);
        boot.rotation.x = 0.24;
        legGroup.add(boot);

        const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.025), this.matLightBevel);
        pedal.position.set(side * 0.015, 0.16, -0.71);
        pedal.rotation.x = 0.22;
        legGroup.add(pedal);

        if (side < 0) {
          this.bootL = boot;
          this.pedalL = pedal;
        } else {
          this.bootR = boot;
          this.pedalR = pedal;
        }
      }

      // Left-hand sliding HOTAS Throttle Quadrant on left side console
      this.throttlePivot = new THREE.Group();
      this.throttlePivot.position.set(-0.46, 0.51, -2.84);
      this.group.add(this.throttlePivot);

      const thrRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.34), this.matBezel);
      thrRail.position.set(0, -0.02, 0);
      this.throttlePivot.add(thrRail);

      this.throttleGrip = new THREE.Group();
      this.throttlePivot.add(this.throttleGrip);
      const thrArm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.12, 0.04), this.matLightBevel);
      thrArm.position.y = 0.05;
      this.throttleGrip.add(thrArm);
      const thrHandle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.052, 0.082), this.matBezel);
      thrHandle.position.set(0.02, 0.11, 0);
      this.throttleGrip.add(thrHandle);
      const thrRedSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.024), new THREE.MeshLambertMaterial({ color: 0xe65532 }));
      thrRedSwitch.position.set(0.05, 0.135, -0.02);
      this.throttleGrip.add(thrRedSwitch);

      // Right-hand Fighter Side-Stick Controller (F-16 style!) on right side console
      this.stickPivot = new THREE.Group();
      this.stickPivot.position.set(0.45, 0.49, -2.76);
      this.group.add(this.stickPivot);

      const stickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.05, 8), this.matBezel);
      this.stickPivot.add(stickBase);
      const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.16, 6), this.matMidPanel);
      stickShaft.position.y = 0.09;
      this.stickPivot.add(stickShaft);
      const stickGrip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.09, 0.055), this.matBezel);
      stickGrip.position.y = 0.18;
      this.stickPivot.add(stickGrip);
      const trimHat = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.015, 6), this.matCautionYellow);
      trimHat.position.set(-0.01, 0.23, 0);
      this.stickPivot.add(trimHat);
    }

    setVisible(visible) {
      this.group.visible = visible;
    }

    update(dt, state, missionState, terrain) {
      if (!this.group.visible) return;
      this._clock += dt;

      // Animate HOTAS side-stick, sliding throttle grip, rudder pedals & physical gear/flaps levers!
      this.stickPivot.rotation.x = KD.lerp(this.stickPivot.rotation.x, -state.pitchInput * 0.28, dt * 14);
      this.stickPivot.rotation.z = KD.lerp(this.stickPivot.rotation.z, -state.rollInput * 0.32, dt * 14);
      this.throttleGrip.position.z = 0.11 - state.throttle * 0.22;

      const pedalShift = state.yawInput * 0.045;
      if (this.bootL && this.bootR) {
        this.bootL.position.z = KD.lerp(this.bootL.position.z, -0.58 - pedalShift, dt * 12);
        this.bootR.position.z = KD.lerp(this.bootR.position.z, -0.58 + pedalShift, dt * 12);
        this.pedalL.position.z = this.bootL.position.z - 0.13;
        this.pedalR.position.z = this.bootR.position.z - 0.13;
      }

      if (this.compassDrum) {
        this.compassDrum.rotation.y = state.headingDeg * KD.DEG_TO_RAD;
      }

      this._gearLeverAnim = KD.lerp(this._gearLeverAnim, state.gear ? 1 : 0, dt * 9);
      this._flapsLeverAnim = KD.lerp(this._flapsLeverAnim, state.flaps ? 1 : 0, dt * 10);
      if (this.gearLeverPivot) {
        this.gearLeverPivot.rotation.x = KD.lerp(-0.42, 0.42, this._gearLeverAnim);
        this.gearKnobMat.color.setHex(state.gear ? 0x4eff9c : 0x3f4957);
      }
      if (this.flapsLeverPivot) {
        this.flapsLeverPivot.rotation.x = KD.lerp(-0.45, 0.45, this._flapsLeverAnim);
        this.flapsKnobMat.color.setHex(state.flaps ? 0x5ee3ff : 0x3f4957);
      }

      if (this.aoaLamps) {
        const isSlow = state.isStalling || state.aoaDeg > 11;
        const isOnSpeed = !isSlow && state.aoaDeg >= 5 && state.aoaDeg <= 11;
        const isFast = !isSlow && !isOnSpeed;
        this.aoaLamps.fast.color.setHex(isFast ? 0xffbe42 : 0x262014);
        this.aoaLamps.onSpeed.color.setHex(isOnSpeed ? 0x4dff98 : 0x12261a);
        this.aoaLamps.slow.color.setHex(isSlow ? 0xff4538 : 0x2a1414);
      }

      if (this.consoleLeds) {
        this.consoleLeds.ab.color.setHex(state.isAfterburner ? 0xff7b29 : 0x2a1c14);
        this.consoleLeds.brake.color.setHex(state.brakes ? 0xffd24d : 0x262014);
        const locked = missionState && missionState.lockProgress >= 0.85;
        this.consoleLeds.lock.color.setHex(locked ? 0x5effa8 : 0x14261c);
      }

      // Update physical 3D glareshield warning lamps
      const blink = Math.sin(this._clock * 12) > 0;
      const setLamp = (key, active, flash) => {
        const a = this.annunciators[key];
        const lit = active && (!flash || blink);
        a.mat.color.setHex(lit ? a.onColor : 0x1b2028);
      };
      setLamp('stall', state.isStalling, true);
      setLamp('fuel', state.fuel < KD.FLIGHT.BINGO_FUEL_PCT, true);
      setLamp('gear', state.gear, false);
      setLamp('flaps', state.flaps, false);

      // Stagger live instrument canvas uploads across 3 slots (smooth + zero frame-time spikes!)
      const forceAll = this._mfdTimer >= 0.9;
      this._mfdTimer += dt;
      if (forceAll || this._mfdTimer >= 0.045) {
        this._mfdTimer = 0;
        const slot = this._mfdSlot;
        this._mfdSlot = (this._mfdSlot + 1) % 3;

        if (forceAll || slot === 0) {
          this._renderHudCombiner(state, missionState);
          this._renderMfdSectorRadar(state, missionState);
        }
        if (forceAll || slot === 1) {
          this._renderMfdColorMap(state, missionState, terrain);
          this._renderStandbyAdi(state);
        }
        if (forceAll || slot === 2) {
          this._renderRwrAndDed(state, missionState);
          this._renderAnalogDial(this.dialAirspeed, 'KTS', state.airspeedKts, 500, '#5effa8', 100);
          this._renderAnalogDial(this.dialAltitude, 'ALT', (state.altitudeFt % 1000), 1000, '#5ee3ff', 200, Math.round(state.altitudeFt));
          this._renderAnalogDial(this.dialRpm, 'RPM', state.throttle * 100, 100, state.isAfterburner ? '#ff8b3d' : '#5effa8', 25);
          this._renderAnalogDial(this.dialFuel, 'FUEL', state.fuel, 100, state.bingoFuel ? '#ff4b3e' : '#5ee3ff', 25);
          this._renderAnalogDial(this.dialEgt, 'HULL', state.health, 100, state.health < 50 ? '#ff684d' : '#ffd257', 25);
        }
      }
    }

    _renderHudCombiner(state, missionState) {
      const ctx = this.hudCtx;
      const w = 512, h = 512;
      ctx.clearRect(0, 0, w, h);

      const green = state.isStalling && Math.sin(this._clock * 14) > 0 ? '#ff593d' : '#58ff9c';
      ctx.strokeStyle = green;
      ctx.fillStyle = green;
      ctx.lineWidth = 5;
      ctx.font = 'bold 31px Consolas, monospace';

      // Top heading compass tape
      const hdg = Math.round(state.headingDeg) % 360;
      ctx.textAlign = 'center';
      ctx.strokeRect(w / 2 - 48, 30, 96, 38);
      ctx.fillText(String(hdg).padStart(3, '0'), w / 2, 59);

      // Rotating horizon pitch ladder
      ctx.save();
      ctx.translate(w / 2, h / 2 + 10);
      ctx.rotate(state.rollRad);
      const pxPerDeg = 5.4;
      const hy = state.pitchRad * KD.RAD_TO_DEG * pxPerDeg;

      ctx.beginPath();
      ctx.moveTo(-140, hy);
      ctx.lineTo(-34, hy);
      ctx.moveTo(34, hy);
      ctx.lineTo(140, hy);
      ctx.stroke();

      ctx.lineWidth = 2.6;
      ctx.font = 'bold 19px Consolas, monospace';
      for (let deg = -20; deg <= 20; deg += 10) {
        if (deg === 0) continue;
        const y = hy - deg * pxPerDeg;
        if (y < -145 || y > 145) continue;
        ctx.setLineDash(deg < 0 ? [8, 6] : []);
        ctx.beginPath();
        ctx.moveTo(-64, y);
        ctx.lineTo(-26, y);
        ctx.lineTo(-26, y + (deg > 0 ? 8 : -8));
        ctx.moveTo(64, y);
        ctx.lineTo(26, y);
        ctx.lineTo(26, y + (deg > 0 ? 8 : -8));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(Math.abs(deg), -86, y + 6);
        ctx.fillText(Math.abs(deg), 86, y + 6);
      }
      ctx.restore();

      // Center velocity vector & boresight pipper
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 + 10, 14, 0, Math.PI * 2);
      ctx.moveTo(w / 2 - 34, h / 2 + 10);
      ctx.lineTo(w / 2 - 14, h / 2 + 10);
      ctx.moveTo(w / 2 + 14, h / 2 + 10);
      ctx.lineTo(w / 2 + 34, h / 2 + 10);
      ctx.moveTo(w / 2, h / 2 - 4);
      ctx.lineTo(w / 2, h / 2 - 16);
      ctx.stroke();

      // Left Airspeed & Right Altitude brackets
      ctx.font = 'bold 30px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.strokeRect(18, h / 2 - 14, 96, 44);
      ctx.fillText(String(Math.round(state.airspeedKts)), 106, h / 2 + 18);

      ctx.textAlign = 'left';
      ctx.strokeRect(w - 118, h / 2 - 14, 100, 44);
      ctx.fillText(String(Math.round(state.altitudeFt)), w - 110, h / 2 + 18);

      // Bottom G-load / AoA / Thrust telemetry
      ctx.font = 'bold 21px Consolas, monospace';
      ctx.fillText(`G ${state.gLoad.toFixed(1)}`, 24, h - 42);
      ctx.textAlign = 'right';
      ctx.fillText(`THR ${Math.round(state.throttle * 100)}%`, w - 22, h - 42);

      if (state.isStalling) {
        ctx.fillStyle = '#ff4b3e';
        ctx.font = 'bold 34px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('STALL — NOSE DOWN', w / 2, h - 94);
      }

      this.hudTex.needsUpdate = true;
    }

    _renderRwrAndDed(state, missionState) {
      // Dynamic green RWR threat scope showing live directional bearing blips to drones & active waypoint!
      const rCtx = this.rwrCtx;
      rCtx.fillStyle = '#06150f';
      rCtx.fillRect(0, 0, 128, 128);
      rCtx.strokeStyle = 'rgba(84, 255, 160, 0.45)';
      rCtx.lineWidth = 1.8;
      for (const rad of [20, 40, 58]) {
        rCtx.beginPath();
        rCtx.arc(64, 64, rad, 0, Math.PI * 2);
        rCtx.stroke();
      }
      rCtx.beginPath();
      rCtx.moveTo(6, 64);
      rCtx.lineTo(122, 64);
      rCtx.moveTo(64, 6);
      rCtx.lineTo(64, 122);
      rCtx.stroke();

      if (missionState && missionState.radarContacts) {
        const hdgRad = state.headingDeg * KD.DEG_TO_RAD;
        const sinH = Math.sin(hdgRad), cosH = Math.cos(hdgRad);
        for (const c of missionState.radarContacts) {
          if (!c.active && c.type !== 'drone') continue;
          const dx = c.x - state.position.x;
          const dz = c.z - state.position.z;
          const fwd = dx * sinH - dz * cosH;
          const right = dx * cosH + dz * sinH;
          const ang = Math.atan2(right, fwd);
          const dist = Math.min(50, (Math.hypot(dx, dz) / 2400) * 52 + 12);
          rCtx.fillStyle = c.type === 'drone' ? '#ff5c4a' : '#ffd84d';
          rCtx.beginPath();
          rCtx.arc(64 + Math.sin(ang) * dist, 64 - Math.cos(ang) * dist, 4.2, 0, Math.PI * 2);
          rCtx.fill();
        }
      }
      rCtx.fillStyle = '#62ffaa';
      rCtx.fillRect(61, 61, 6, 6);
      this.rwrTex.needsUpdate = true;

      // Right cheek green DED status lines
      const dCtx = this.dedCtx;
      dCtx.fillStyle = '#06150f';
      dCtx.fillRect(0, 0, 256, 96);
      dCtx.fillStyle = '#62ffaa';
      dCtx.font = 'bold 18px Consolas, monospace';
      dCtx.fillText(`FUEL ${Math.round(state.fuel)}%  AOA ${state.aoaDeg.toFixed(0)}`, 10, 28);
      dCtx.fillText(`G ${state.gLoad.toFixed(1)}  VSI ${Math.round(state.verticalSpeedFpm)}`, 10, 56);
      dCtx.fillStyle = state.gear || state.flaps ? '#ffd262' : '#4fb882';
      dCtx.fillText(`GEAR:${state.gear ? 'DN' : 'UP'} FLAP:${state.flaps ? 'DN' : 'UP'}`, 10, 84);
      this.dedTex.needsUpdate = true;
    }

    /**
     * Left MFD: Full-color moving topographical map of Solara Archipelago
     * (turquoise lagoons, sandy beaches, green terraced islands, Cape Vernal Runway 09,
     * active gate route line, and ownship jet rotating live with heading!).
     */
    _renderMfdColorMap(state, missionState, terrain) {
      const ctx = this.mfdMap.ctx;
      const w = 256, h = 256;
      const cx = 128, cy = 132;
      const rangeM = 2100;
      const scale = 118 / rangeM;

      // Deep ocean blue base
      ctx.fillStyle = '#1b5575';
      ctx.fillRect(0, 0, w, h);

      const hdgRad = state.headingDeg * KD.DEG_TO_RAD;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-hdgRad); // Heading-up moving map!

      // Draw Solara Archipelago islands in vivid layered topographic colors
      if (terrain && terrain.islandSpecs) {
        for (const isl of terrain.islandSpecs) {
          const ix = (isl.x - state.position.x) * scale;
          const iz = (isl.z - state.position.z) * scale;
          const rx = isl.rx * scale * 0.88;
          const rz = isl.rz * scale * 0.88;
          if (Math.hypot(ix, iz) > 260) continue;

          // Shallow turquoise lagoon ring
          ctx.fillStyle = '#369499';
          ctx.beginPath();
          ctx.ellipse(ix, iz, rx * 1.18, rz * 1.18, 0, 0, Math.PI * 2);
          ctx.fill();

          // Warm golden sand beach coast
          ctx.fillStyle = '#e8c48e';
          ctx.beginPath();
          ctx.ellipse(ix, iz, rx * 1.0, rz * 1.0, 0, 0, Math.PI * 2);
          ctx.fill();

          // Lush olive-green lower island terrace
          ctx.fillStyle = '#5e8c48';
          ctx.beginPath();
          ctx.ellipse(ix, iz, rx * 0.86, rz * 0.86, 0, 0, Math.PI * 2);
          ctx.fill();

          // Highland ochre peak contour
          ctx.fillStyle = '#8fa652';
          ctx.beginPath();
          ctx.ellipse(ix, iz, rx * 0.54, rz * 0.54, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Cape Vernal Airbase Runway 09/27 strip
      const rw = KD.WORLD.RUNWAY;
      const rwx = (rw.CENTER_X - state.position.x) * scale;
      const rwz = (rw.CENTER_Z - state.position.z) * scale;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rwx - rw.LENGTH * 0.5 * scale, rwz);
      ctx.lineTo(rwx + rw.LENGTH * 0.5 * scale, rwz);
      ctx.stroke();

      // Draw navigation track line to active target gate/drone
      if (missionState && missionState.activeTargetPos) {
        const tx = (missionState.activeTargetPos.x - state.position.x) * scale;
        const tz = (missionState.activeTargetPos.z - state.position.z) * scale;
        ctx.strokeStyle = '#ffe052';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, tz);
        ctx.stroke();
        ctx.setLineDash([]);

        // Waypoint marker ring
        ctx.strokeStyle = '#ff6242';
        ctx.fillStyle = '#ffe052';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(tx, tz, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Crisp ownship aircraft symbol fixed at center pointing up
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#11161d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11);
      ctx.lineTo(cx - 8, cy + 8);
      ctx.lineTo(cx, cy + 4);
      ctx.lineTo(cx + 8, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle MFD header bar
      ctx.fillStyle = 'rgba(10, 18, 26, 0.72)';
      ctx.fillRect(0, 0, w, 24);
      ctx.fillStyle = '#7dffbe';
      ctx.font = 'bold 14px Consolas, monospace';
      ctx.fillText('HSD MAP', 8, 17);
      ctx.textAlign = 'right';
      ctx.fillText(`HDG ${String(Math.round(state.headingDeg) % 360).padStart(3, '0')}`, w - 8, 17);
      ctx.textAlign = 'left';

      this.mfdMap.tex.needsUpdate = true;
    }

    /**
     * Right MFD: Crisp phosphor-green Fighter Sector Radar (pie-wedge scan fan + sweeping beam + target contacts).
     */
    _renderMfdSectorRadar(state, missionState) {
      const ctx = this.mfdRadar.ctx;
      const w = 256, h = 256;
      const ox = 128, oy = 224;
      const maxR = 192;
      const halfCone = 0.72; // +/- 41 deg forward radar cone

      ctx.fillStyle = '#05140e';
      ctx.fillRect(0, 0, w, h);

      // Draw glowing emerald sector grid arcs & radial lines
      ctx.strokeStyle = 'rgba(72, 255, 152, 0.42)';
      ctx.lineWidth = 1.6;
      for (const frac of [0.33, 0.66, 1.0]) {
        ctx.beginPath();
        ctx.arc(ox, oy, maxR * frac, -Math.PI / 2 - halfCone, -Math.PI / 2 + halfCone);
        ctx.stroke();
      }

      for (const a of [-halfCone, -halfCone * 0.5, 0, halfCone * 0.5, halfCone]) {
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.sin(a) * maxR, oy - Math.cos(a) * maxR);
        ctx.stroke();
      }

      // Sweeping phosphor scan beam oscillating cleanly left <-> right inside radar cone
      const sweepAngle = Math.sin(this._clock * 2.3) * halfCone;
      ctx.save();
      const beamGrad = ctx.createLinearGradient(ox, oy, ox + Math.sin(sweepAngle) * maxR, oy - Math.cos(sweepAngle) * maxR);
      beamGrad.addColorStop(0, 'rgba(92, 255, 168, 0.08)');
      beamGrad.addColorStop(1, 'rgba(92, 255, 168, 0.48)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, maxR, -Math.PI / 2 + sweepAngle - 0.16, -Math.PI / 2 + sweepAngle + 0.04);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#7dffb8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.sin(sweepAngle) * maxR, oy - Math.cos(sweepAngle) * maxR);
      ctx.stroke();
      ctx.restore();

      // Plot live forward contacts (gates, drones, runway) inside sector
      const hdgRad = state.headingDeg * KD.DEG_TO_RAD;
      const sinH = Math.sin(hdgRad), cosH = Math.cos(hdgRad);
      const rangeM = 2500;

      if (missionState && missionState.radarContacts) {
        for (const c of missionState.radarContacts) {
          const dx = c.x - state.position.x;
          const dz = c.z - state.position.z;
          const fwd = dx * sinH - dz * cosH;
          const right = dx * cosH + dz * sinH;
          if (fwd < 20) continue;

          const dist = Math.hypot(fwd, right);
          const bearing = Math.atan2(right, fwd);
          if (Math.abs(bearing) > halfCone) continue;

          const rr = Math.min(1, dist / rangeM) * maxR;
          const px = ox + Math.sin(bearing) * rr;
          const py = oy - Math.cos(bearing) * rr;

          ctx.fillStyle = c.type === 'drone' ? '#ff5c4a' : c.type === 'runway' ? '#5ee3ff' : '#ffd84d';
          ctx.fillRect(px - 4, py - 4, 8, 8);
          if (c.active) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(px - 8, py - 8, 16, 16);
          }
        }
      }

      // Header & range readout
      ctx.fillStyle = '#62ffaa';
      ctx.font = 'bold 14px Consolas, monospace';
      ctx.fillText('FCR  A/A', 10, 20);
      ctx.textAlign = 'right';
      ctx.fillText('2.5 KM', w - 10, 20);
      ctx.textAlign = 'left';
      ctx.fillText(`THR ${Math.round(state.throttle * 100)}%`, 10, h - 10);

      this.mfdRadar.tex.needsUpdate = true;
    }

    /**
     * Render one crisp backlit analog round dial with tick marks, numerals, and live rotating needle.
     */
    _renderAnalogDial(dial, label, value, maxVal, accentColor, step, digitalOverride) {
      const ctx = dial.ctx;
      const cx = 80, cy = 80, r = 72;

      ctx.fillStyle = '#10141a';
      ctx.fillRect(0, 0, 160, 160);

      // Subtle radial face depth
      const g = ctx.createRadialGradient(cx - 10, cy - 12, 8, cx, cy, r);
      g.addColorStop(0, '#1e2530');
      g.addColorStop(1, '#0b0e13');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Tick marks around 270 deg sweep (-225 deg to +45 deg)
      const startAng = Math.PI * 0.75;
      const sweep = Math.PI * 1.5;
      const majorCount = Math.max(4, Math.round(maxVal / step));

      for (let i = 0; i <= majorCount * 2; i++) {
        const frac = i / (majorCount * 2);
        const ang = startAng + frac * sweep;
        const isMajor = i % 2 === 0;
        const rIn = isMajor ? r - 18 : r - 11;
        ctx.strokeStyle = isMajor ? '#e5eef5' : '#6c7a8a';
        ctx.lineWidth = isMajor ? 2.6 : 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang) * (r - 4), cy + Math.sin(ang) * (r - 4));
        ctx.stroke();
      }

      // Label & digital readout drum
      ctx.fillStyle = accentColor;
      ctx.font = 'bold 17px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy - 22);

      const shown = digitalOverride !== undefined ? digitalOverride : Math.round(value);
      ctx.fillStyle = '#070a0e';
      ctx.fillRect(cx - 28, cy + 20, 56, 22);
      ctx.strokeStyle = '#485464';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 28, cy + 20, 56, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px Consolas, monospace';
      ctx.fillText(String(shown), cx, cy + 37);

      // Rotating crisp white/amber indicator needle
      const norm = KD.clamp(value / maxVal, 0, 1);
      const needleAng = startAng + norm * sweep;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(needleAng);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(r - 14, 0);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      dial.tex.needsUpdate = true;
    }

    /** Center-lower 3D-shaded Standby Attitude Director Indicator (ADI Horizon Ball) */
    _renderStandbyAdi(state) {
      const ctx = this.dialAdi.ctx;
      const cx = 80, cy = 80, r = 72;

      ctx.fillStyle = '#0c1016';
      ctx.fillRect(0, 0, 160, 160);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
      ctx.clip();

      ctx.translate(cx, cy);
      ctx.rotate(state.rollRad);
      const shift = KD.clamp(state.pitchRad * KD.RAD_TO_DEG * 2.1, -68, 68);

      const skyG = ctx.createLinearGradient(0, -r, 0, shift);
      skyG.addColorStop(0, '#134a8c');
      skyG.addColorStop(1, '#3b9be0');
      ctx.fillStyle = skyG;
      ctx.fillRect(-100, -110, 200, 110 + shift);

      const gndG = ctx.createLinearGradient(0, shift, 0, r);
      gndG.addColorStop(0, '#a86532');
      gndG.addColorStop(1, '#4a2614');
      ctx.fillStyle = gndG;
      ctx.fillRect(-100, shift, 200, 110);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-90, shift);
      ctx.lineTo(90, shift);
      ctx.stroke();

      ctx.lineWidth = 1.6;
      for (const deg of [-20, -10, 10, 20]) {
        const y = shift - deg * 2.1;
        ctx.beginPath();
        ctx.moveTo(-22, y);
        ctx.lineTo(22, y);
        ctx.stroke();
      }
      ctx.restore();

      // Spherical gloss shading
      const shade = ctx.createRadialGradient(cx - 16, cy - 18, 8, cx, cy, r);
      shade.addColorStop(0, 'rgba(255,255,255,0.22)');
      shade.addColorStop(0.75, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,0.68)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
      ctx.fill();

      // Fixed golden aircraft miniature wings
      ctx.strokeStyle = '#ffbe3d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy);
      ctx.lineTo(cx - 10, cy);
      ctx.lineTo(cx - 10, cy + 7);
      ctx.moveTo(cx + 34, cy);
      ctx.lineTo(cx + 10, cy);
      ctx.lineTo(cx + 10, cy + 7);
      ctx.stroke();

      this.dialAdi.tex.needsUpdate = true;
    }
  }

  KD.CockpitView = CockpitView;
})(window);
