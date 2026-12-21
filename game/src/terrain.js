/**
 * KESTREL DUSK — Procedural Low-Poly Terraced Archipelago, Airbase Runway & Instanced Props
 * Generates stepped islands, Cape Vernal Airbase (Runway 09/27 with live PAPI glideslope lights),
 * Basalt Narrows canyon mesas, Vespera Harbor town, Caldera Lighthouse searchlight, and instanced forests.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  // Island definitions for Solara Archipelago (100% original layout)
  const ISLAND_SPECS = [
    // Cape Vernal Airbase Island (broad terraced mesa hosting Runway 09/27)
    { name: 'Cape Vernal', x: 0, z: 45, rx: 690, rz: 430, peak: 88, ridge: 1.0, terrace: 18, base: true },
    // Saffron Ridge (hero dramatic stepped volcanic peak NW of airbase)
    { name: 'Saffron Ridge', x: -940, z: -840, rx: 640, rz: 520, peak: 255, ridge: 1.35, terrace: 28 },
    // Basalt Narrows West Wall (canyon western cliff mesa)
    { name: 'Basalt West', x: 420, z: -1280, rx: 520, rz: 660, peak: 278, ridge: 1.45, terrace: 30 },
    // Basalt Narrows East Wall (canyon eastern cliff mesa — forms dramatic ~210m channel!)
    { name: 'Basalt East', x: 1290, z: -1160, rx: 470, rz: 640, peak: 265, ridge: 1.4, terrace: 30 },
    // Aurelia Atoll (crescent tropical eastern island)
    { name: 'Aurelia Atoll', x: 1420, z: 680, rx: 560, rz: 420, peak: 145, ridge: 1.15, terrace: 20 },
    // Vespera Harbor Peninsula (SW coastal town & lighthouse headland)
    { name: 'Vespera Harbor', x: -1240, z: 820, rx: 610, rz: 480, peak: 162, ridge: 1.2, terrace: 22 },
    // Ochre Mesa (far East silhouette island)
    { name: 'Ochre Mesa', x: 2050, z: -140, rx: 430, rz: 360, peak: 195, ridge: 1.25, terrace: 26 },
    // Solara Outer Stacks (West & South silhouettes)
    { name: 'West Spire', x: -1920, z: -220, rx: 380, rz: 320, peak: 210, ridge: 1.35, terrace: 26 },
    { name: 'South Atoll', x: 240, z: 1580, rx: 470, rz: 340, peak: 128, ridge: 1.1, terrace: 18 },
  ];

  class TerrainSystem {
    constructor(scene) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.group.name = 'TerrainSystem';
      this.scene.add(this.group);

      this.runway = KD.WORLD.RUNWAY;
      this.nightEmissives = [];
      this.papiMaterials = [];
      this.beaconLights = [];
      this.lighthousePivot = null;
      this.radarDish = null;
      this.clock = 0;

      // Pre-compute island outlines for tactical radar minimap
      this.islandSpecs = ISLAND_SPECS;

      this._buildTerrainMesh();
      this._buildAirbase();
      this._buildLighthouseAndTown();
      this._buildInstancedTreesAndRocks();
      this.applyTheme(KD.THEMES.dusk);
    }

    /**
     * Analytic terrain height function (meters) used both for mesh generation and exact collision/landing!
     */
    getHeightAt(x, z) {
      let h = -18.0;

      for (let i = 0; i < ISLAND_SPECS.length; i++) {
        const isl = ISLAND_SPECS[i];
        const dx = (x - isl.x) / isl.rx;
        const dz = (z - isl.z) / isl.rz;
        const d2 = dx * dx + dz * dz;
        if (d2 > 2.35) continue;

        const dist = Math.sqrt(d2);
        // Gentle, clean coastline contour (low-frequency smooth curve — no jagged sawtooth!)
        const warp = KD.fbm2D(x * 0.00072 + i * 7.3, z * 0.00072 - i * 4.1, 2) * 0.16;
        const effDist = Math.max(0, dist + warp);
        if (effDist >= 1.16) continue;

        // Broad coastal beach apron smoothly rising into sweeping, serene low-poly hills
        const falloff = Math.pow(KD.clamp(1.0 - effDist / 1.14, 0, 1), 1.45);
        const gentleRoll = KD.fbm2D(x * 0.00105 + i * 13.7, z * 0.00105 + i * 9.2, 2);
        let rawH = falloff * isl.peak * (0.88 + 0.16 * gentleRoll);

        // Soft sculpted rolling plateau contours on higher ridges (smooth, never jagged!)
        if (rawH > 14.0) {
          const step = isl.terrace * 1.15;
          const tLevel = Math.floor(rawH / step) * step;
          const frac = (rawH - tLevel) / step;
          const terraced = tLevel + KD.smoothstep(0.42, 0.92, frac) * step;
          rawH = KD.lerp(rawH, terraced, 0.38);
        }

        // Gentle wide coastal beach shelf right above sea level before climbing into meadows
        if (rawH > 0.5 && rawH < 12.0) {
          rawH = KD.lerp(rawH, 3.2 + (rawH - 0.5) * 0.45, 0.35);
        }

        const candidate = rawH - 6.5 * (1 - falloff);
        if (candidate > h) h = candidate;
      }

      // Carve Basalt Narrows Canyon straight through the twin mesas (water channel + sheer cliffs)
      const canyonCenterX = 870 + Math.sin(z * 0.0034) * 115;
      if (z < -620 && z > -1880) {
        const cDist = Math.abs(x - canyonCenterX);
        if (cDist < 200) {
          const carve = 1.0 - KD.smoothstep(68, 195, cDist);
          h = KD.lerp(h, -4.5, carve);
        }
      }

      // Flatten Cape Vernal Airbase runway plateau cleanly at y = 22.0m
      const rx = Math.abs(x - this.runway.CENTER_X);
      const rz = Math.abs(z - this.runway.CENTER_Z);
      const padHalfL = this.runway.LENGTH * 0.5 + 85;
      const padHalfW = this.runway.WIDTH * 0.5 + 78;
      if (rx < padHalfL + 150 && rz < padHalfW + 150) {
        const bx = 1.0 - KD.smoothstep(padHalfL, padHalfL + 145, rx);
        const bz = 1.0 - KD.smoothstep(padHalfW, padHalfW + 140, rz);
        const blend = bx * bz;
        if (blend > 0.001) {
          h = KD.lerp(h, this.runway.ELEVATION, blend);
        }
      }

      // Carve small scenic plateau for Vespera Harbor waterfront & lighthouse headland
      const lhDx = x - (-985);
      const lhDz = z - 660;
      const lhDist = Math.sqrt(lhDx * lhDx + lhDz * lhDz);
      if (lhDist < 95) {
        const blend = 1.0 - KD.smoothstep(38, 92, lhDist);
        h = KD.lerp(h, 46.0, blend);
      }

      return h;
    }

    _buildTerrainMesh() {
      const size = KD.WORLD.TERRAIN_SIZE;
      const segs = KD.WORLD.TERRAIN_SEGMENTS;
      const indexedGeo = new THREE.PlaneGeometry(size, size, segs, segs);
      indexedGeo.rotateX(-Math.PI / 2);

      const pos = indexedGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(i, this.getHeightAt(x, z));
      }

      // Convert to non-indexed so every triangle gets crisp flat shading + individual low-poly facet color
      const geo = indexedGeo.toNonIndexed();
      indexedGeo.dispose();
      geo.computeVertexNormals();

      const gPos = geo.attributes.position;
      const gNorm = geo.attributes.normal;
      const colors = new Float32Array(gPos.count * 3);
      const cTmp = new THREE.Color();

      // Clean, serene 4-band painterly island palette (ZERO random mosaic speckles!)
      // Shallow lagoon shoal -> crisp cream sand beach -> smooth sunlit meadow -> soft highland sage -> sculpted warm rock cliffs
      const cShoal = new THREE.Color(0x5daaa6);
      const cSand = new THREE.Color(0xebd0a3);
      const cMeadow = new THREE.Color(0x768f42);
      const cUpland = new THREE.Color(0x8ea04b);
      const cRidge = new THREE.Color(0xa9a266);
      const cCliffWarm = new THREE.Color(0x9b7a62);
      const cCliffSlate = new THREE.Color(0x776258);
      const cAirbaseApron = new THREE.Color(0x697a4f);

      for (let i = 0; i < gPos.count; i += 3) {
        const ax = gPos.getX(i), ay = gPos.getY(i), az = gPos.getZ(i);
        const bx = gPos.getX(i + 1), by = gPos.getY(i + 1), bz = gPos.getZ(i + 1);
        const cx = gPos.getX(i + 2), cy = gPos.getY(i + 2), cz = gPos.getZ(i + 2);

        const avgX = (ax + bx + cx) / 3;
        const avgY = (ay + by + cy) / 3;
        const avgZ = (az + bz + cz) / 3;
        const ny = gNorm.getY(i);

        // Beach band widens naturally on gentle slopes and narrows cleanly on steep headlands!
        const beachTop = ny > 0.93 ? 8.8 : ny > 0.85 ? 5.6 : 2.8;

        if (avgY < -1.2) {
          cTmp.copy(cShoal);
        } else if (avgY < 0.8) {
          cTmp.copy(cShoal).lerp(cSand, KD.smoothstep(-1.2, 0.8, avgY));
        } else if (avgY < beachTop) {
          cTmp.copy(cSand).lerp(cMeadow, KD.smoothstep(beachTop * 0.62, beachTop, avgY));
        } else if (avgY < 72) {
          cTmp.copy(cMeadow).lerp(cUpland, KD.smoothstep(18, 72, avgY));
        } else {
          cTmp.copy(cUpland).lerp(cRidge, KD.smoothstep(72, 220, avgY));
        }

        // Only genuinely steep cliffs & canyon walls transition smoothly into sculpted warm stone
        if (avgY > 2.5 && ny < 0.86) {
          const cliffAmt = KD.smoothstep(0.86, 0.62, ny);
          const cliffCol = cCliffSlate.clone().lerp(cCliffWarm, KD.smoothstep(20, 140, avgY));
          cTmp.lerp(cliffCol, cliffAmt * 0.88);
        }

        // Airbase plateau smooth trimmed grass field
        if (Math.abs(avgX) < 485 && Math.abs(avgZ) < 110 && Math.abs(avgY - this.runway.ELEVATION) < 1.5) {
          cTmp.lerp(cAirbaseApron, 0.72);
        }

        // Convert sRGB palette cleanly to linear space (NO random per-triangle noise speckles!)
        cTmp.convertSRGBToLinear();

        for (let k = 0; k < 3; k++) {
          colors[(i + k) * 3] = cTmp.r;
          colors[(i + k) * 3 + 1] = cTmp.g;
          colors[(i + k) * 3 + 2] = cTmp.b;
        }
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.MeshLambertMaterial({
        vertexColors: true,
        flatShading: true,
      });

      this.terrainMesh = new THREE.Mesh(geo, mat);
      this.terrainMesh.receiveShadow = true;
      this.terrainMesh.castShadow = false;
      this.terrainMesh.name = 'ArchipelagoTerrain';
      this.group.add(this.terrainMesh);
    }

    _buildAirbase() {
      const rw = this.runway;
      const baseGroup = new THREE.Group();
      baseGroup.name = 'CapeVernalAirbase';
      baseGroup.position.set(rw.CENTER_X, rw.ELEVATION + 0.18, rw.CENTER_Z);
      this.group.add(baseGroup);

      // Painted runway asphalt texture via CanvasTexture (zero external assets!)
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');

      // Dark slate tarmac with subtle tire rubber touchdown zones
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(0, 0, 1024, 128);
      ctx.fillStyle = '#383d45';
      ctx.fillRect(0, 10, 1024, 108);

      // Tire skid marks at both touchdown zones
      const gradL = ctx.createRadialGradient(185, 64, 8, 185, 64, 95);
      gradL.addColorStop(0, 'rgba(18,20,24,0.62)');
      gradL.addColorStop(1, 'rgba(18,20,24,0)');
      ctx.fillStyle = gradL;
      ctx.fillRect(85, 22, 200, 84);

      const gradR = ctx.createRadialGradient(839, 64, 8, 839, 64, 95);
      gradR.addColorStop(0, 'rgba(18,20,24,0.62)');
      gradR.addColorStop(1, 'rgba(18,20,24,0)');
      ctx.fillStyle = gradR;
      ctx.fillRect(739, 22, 200, 84);

      // Crisp white edge lines
      ctx.fillStyle = '#ece8df';
      ctx.fillRect(14, 12, 996, 4);
      ctx.fillRect(14, 112, 996, 4);

      // Threshold piano keys (both ends)
      for (let i = 0; i < 6; i++) {
        const y = 20 + i * 16;
        ctx.fillRect(22, y, 36, 9);
        ctx.fillRect(966, y, 36, 9);
      }

      // Aiming point blocks
      ctx.fillRect(160, 26, 42, 16);
      ctx.fillRect(160, 86, 42, 16);
      ctx.fillRect(822, 26, 42, 16);
      ctx.fillRect(822, 86, 42, 16);

      // Centerline dashes
      for (let x = 130; x <= 870; x += 48) {
        ctx.fillRect(x, 61, 26, 6);
      }

      // Runway numbers "09" and "27"
      ctx.save();
      ctx.fillStyle = '#f2ede3';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.translate(92, 64);
      ctx.rotate(Math.PI / 2);
      ctx.fillText('09', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#f2ede3';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.translate(932, 64);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('27', 0, 0);
      ctx.restore();

      const rwTex = new THREE.CanvasTexture(canvas);
      rwTex.anisotropy = 8;

      const rwGeo = new THREE.BoxGeometry(rw.LENGTH, 0.4, rw.WIDTH);
      const rwMat = new THREE.MeshLambertMaterial({ map: rwTex });
      const rwMesh = new THREE.Mesh(rwGeo, rwMat);
      rwMesh.receiveShadow = true;
      baseGroup.add(rwMesh);

      // Concrete taxiway & apron on north side (-Z)
      const apronMat = new THREE.MeshLambertMaterial({ color: 0x4b5159, flatShading: true });
      const apron = new THREE.Mesh(new THREE.BoxGeometry(240, 0.34, 64), apronMat);
      apron.position.set(-40, -0.04, -56);
      apron.receiveShadow = true;
      baseGroup.add(apron);

      const taxi1 = new THREE.Mesh(new THREE.BoxGeometry(24, 0.35, 36), apronMat);
      taxi1.position.set(-140, -0.03, -24);
      baseGroup.add(taxi1);
      const taxi2 = taxi1.clone();
      taxi2.position.set(60, -0.03, -24);
      baseGroup.add(taxi2);

      // Runway edge lights + green threshold & red end lights + approach lead-in strobes
      const edgeLightGeo = new THREE.BoxGeometry(1.1, 1.3, 1.1);
      const whiteLampMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
      const greenLampMat = new THREE.MeshBasicMaterial({ color: 0x4dff9c });
      const redLampMat = new THREE.MeshBasicMaterial({ color: 0xff4b4b });
      const amberLampMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
      this.nightEmissives.push(whiteLampMat, greenLampMat, redLampMat, amberLampMat);

      for (let x = -rw.LENGTH * 0.5; x <= rw.LENGTH * 0.5; x += 48) {
        const isEnd = Math.abs(x) > rw.LENGTH * 0.42;
        const mat = isEnd ? amberLampMat : whiteLampMat;
        for (const side of [-1, 1]) {
          const lamp = new THREE.Mesh(edgeLightGeo, mat);
          lamp.position.set(x, 0.8, side * (rw.WIDTH * 0.5 + 2.2));
          baseGroup.add(lamp);
        }
      }

      // Threshold green bars at West end (Runway 09 approach) & red/green at East end
      for (let z = -18; z <= 18; z += 6) {
        const gLamp = new THREE.Mesh(edgeLightGeo, greenLampMat);
        gLamp.position.set(-rw.LENGTH * 0.5 - 1.5, 0.8, z);
        baseGroup.add(gLamp);

        const rLamp = new THREE.Mesh(edgeLightGeo, redLampMat);
        rLamp.position.set(rw.LENGTH * 0.5 + 1.5, 0.8, z);
        baseGroup.add(rLamp);
      }

      // Animated Approach Lighting System (ALS) lead-in strobes west of Runway 09
      for (let i = 1; i <= 6; i++) {
        const strobeMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
        const strobe = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), strobeMat);
        strobe.position.set(-rw.LENGTH * 0.5 - i * 42, 1.2, 0);
        baseGroup.add(strobe);
        this.beaconLights.push({ mat: strobeMat, phase: i * 0.45, baseColor: 0xfff5d6 });
      }

      // Live PAPI (Precision Approach Path Indicator) 4-lamp bar left of Runway 09 touchdown zone!
      // Lights change white/red dynamically based on player's glideslope angle!
      for (let i = 0; i < 4; i++) {
        const pMat = new THREE.MeshBasicMaterial({ color: i < 2 ? 0xffffff : 0xff3b3b });
        const housing = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 1.8, 2.2),
          new THREE.MeshLambertMaterial({ color: 0x262a30, flatShading: true })
        );
        housing.position.set(-rw.LENGTH * 0.5 + 115, 0.9, -rw.WIDTH * 0.5 - 10 - i * 4.5);
        baseGroup.add(housing);

        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 1.6), pMat);
        lens.position.set(-1.15, 0.05, 0);
        housing.add(lens);
        this.papiMaterials.push(pMat);
      }

      // Low-poly Control Tower with angled glass cab & rotating radar dish
      const tower = new THREE.Group();
      tower.position.set(-15, 0, -82);
      const concreteMat = new THREE.MeshLambertMaterial({ color: 0xd8cfc2, flatShading: true });
      const accentMat = new THREE.MeshLambertMaterial({ color: 0xc95f44, flatShading: true });
      const glassMat = new THREE.MeshPhongMaterial({
        color: 0x3ec8b8,
        emissive: 0x1e6b62,
        emissiveIntensity: 0.55,
        shininess: 90,
        flatShading: true,
      });

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 6.2, 22, 6), concreteMat);
      shaft.position.y = 11;
      shaft.castShadow = true;
      tower.add(shaft);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 5.2, 3.2, 6), accentMat);
      collar.position.y = 22.8;
      tower.add(collar);

      const cab = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 7.2, 4.4, 6), glassMat);
      cab.position.y = 26.2;
      tower.add(cab);

      const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 9.2, 2.6, 6), concreteMat);
      roof.position.y = 29.5;
      tower.add(roof);

      // Rotating surveillance radar bar on roof
      this.radarDish = new THREE.Group();
      this.radarDish.position.y = 32.5;
      const dishBar = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.4, 1.2), accentMat);
      this.radarDish.add(dishBar);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 3.0, 5), concreteMat);
      mast.position.y = -1.2;
      this.radarDish.add(mast);
      tower.add(this.radarDish);

      // Red aviation obstruction beacon atop tower
      const obsMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
      const obsLight = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), obsMat);
      obsLight.position.y = 35.0;
      tower.add(obsLight);
      this.beaconLights.push({ mat: obsMat, phase: 0, baseColor: 0xff3b3b });

      baseGroup.add(tower);

      // Two Arch-Roof Fighter Hangars with warm interior glow
      const hangarWallMat = new THREE.MeshLambertMaterial({ color: 0xb7b5ae, flatShading: true });
      const hangarRoofMat = new THREE.MeshLambertMaterial({ color: 0x5c6875, flatShading: true });
      const hangarGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc97a });
      for (let h = 0; h < 2; h++) {
        const hg = new THREE.Group();
        hg.position.set(-105 + h * 155, 0, -90);
        const body = new THREE.Mesh(new THREE.BoxGeometry(36, 11, 28), hangarWallMat);
        body.position.y = 5.5;
        body.castShadow = true;
        hg.add(body);

        const roofArch = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 18.5, 29, 8, 1, false, 0, Math.PI), hangarRoofMat);
        roofArch.rotation.z = Math.PI / 2;
        roofArch.rotation.y = Math.PI / 2;
        roofArch.position.y = 10.5;
        hg.add(roofArch);

        const doorBay = new THREE.Mesh(new THREE.PlaneGeometry(24, 8.5), hangarGlowMat);
        doorBay.position.set(0, 4.5, 14.15);
        hg.add(doorBay);

        baseGroup.add(hg);
      }

      // Windsock pole near Runway 09 threshold
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 11, 5), concreteMat);
      pole.position.set(-rw.LENGTH * 0.5 + 32, 5.5, rw.WIDTH * 0.5 + 16);
      baseGroup.add(pole);
      const sock = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5.2, 6), accentMat);
      sock.rotation.z = -Math.PI / 2;
      sock.position.set(-rw.LENGTH * 0.5 + 35, 10.2, rw.WIDTH * 0.5 + 16);
      baseGroup.add(sock);
    }

    /**
     * Builds Vespera Harbor coastal town (warm glowing windows for Dusk & Night sorties)
     * and Caldera Beacon Lighthouse with a sweeping volumetric searchlight cone.
     */
    _buildLighthouseAndTown() {
      const lhX = -985;
      const lhZ = 660;
      const lhY = this.getHeightAt(lhX, lhZ);

      const lhGroup = new THREE.Group();
      lhGroup.name = 'CalderaLighthouse';
      lhGroup.position.set(lhX, lhY, lhZ);
      this.group.add(lhGroup);

      const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf0e8dc, flatShading: true });
      const redMat = new THREE.MeshLambertMaterial({ color: 0xd44b3e, flatShading: true });

      // Striped hexagonal lighthouse tower
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(4.2 - i * 0.55, 4.8 - i * 0.55, 7.5, 6),
          i % 2 === 0 ? whiteMat : redMat
        );
        seg.position.y = 3.75 + i * 7.5;
        seg.castShadow = true;
        lhGroup.add(seg);
      }

      const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff2b2 });
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4.2, 6), lanternMat);
      lantern.position.y = 32;
      lhGroup.add(lantern);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.5, 4.2, 6), redMat);
      cap.position.y = 36.2;
      lhGroup.add(cap);

      // Sweeping volumetric lighthouse searchlight cone (twin opposite beams)
      this.lighthousePivot = new THREE.Group();
      this.lighthousePivot.position.y = 32;
      const beamGeo = new THREE.ConeGeometry(28, 360, 10, 1, true);
      beamGeo.translate(0, -180, 0);
      beamGeo.rotateX(Math.PI / 2);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe8a3,
        transparent: true,
        opacity: 0.17,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.lighthouseBeamMat = beamMat;

      const beam1 = new THREE.Mesh(beamGeo, beamMat);
      beam1.rotation.x = 0.08;
      this.lighthousePivot.add(beam1);

      const beam2 = new THREE.Mesh(beamGeo, beamMat);
      beam2.rotation.y = Math.PI;
      beam2.rotation.x = 0.08;
      this.lighthousePivot.add(beam2);
      lhGroup.add(this.lighthousePivot);

      // Instanced Harbor Town buildings around Vespera Harbor & Cape Vernal village
      const rng = KD.createRng(3319);
      const buildingCenters = [];
      const clusters = [
        { cx: -1160, cz: 780, radius: 220, count: 46 }, // Vespera Harbor town
        { cx: 1290, cz: 640, radius: 160, count: 22 },  // Aurelia fishing settlement
        { cx: -210, cz: 195, radius: 130, count: 18 },  // Cape Vernal support quarters
      ];

      for (const cl of clusters) {
        for (let i = 0; i < cl.count; i++) {
          const ang = rng() * Math.PI * 2;
          const rad = Math.sqrt(rng()) * cl.radius;
          const bx = cl.cx + Math.cos(ang) * rad;
          const bz = cl.cz + Math.sin(ang) * rad;
          const by = this.getHeightAt(bx, bz);
          if (by < 4.5 || by > 62) continue;
          // Skip runway clearance
          if (Math.abs(bx) < 470 && Math.abs(bz) < 120) continue;
          buildingCenters.push({
            x: bx,
            y: by,
            z: bz,
            w: 7 + rng() * 11,
            h: 6 + rng() * 16,
            d: 7 + rng() * 11,
            rot: rng() * Math.PI * 2,
          });
        }
      }

      const bCount = buildingCenters.length;
      const bGeo = new THREE.BoxGeometry(1, 1, 1);
      const bMat = new THREE.MeshLambertMaterial({ color: 0xdccab8, flatShading: true });
      const bInst = new THREE.InstancedMesh(bGeo, bMat, bCount);

      // Warm lit window blocks on town buildings (bright in dusk & night!)
      const winGeo = new THREE.BoxGeometry(1.04, 0.35, 1.04);
      this.townGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc86b });
      const winInst = new THREE.InstancedMesh(winGeo, this.townGlowMat, bCount);

      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      const houseTints = [0xd4be9e, 0xc49c79, 0xb88264, 0x9fa8b2, 0xc7aa87];

      for (let i = 0; i < bCount; i++) {
        const b = buildingCenters[i];
        dummy.position.set(b.x, b.y + b.h * 0.45, b.z);
        dummy.rotation.set(0, b.rot, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);
        col.setHex(houseTints[i % houseTints.length]).convertSRGBToLinear();
        bInst.setColorAt(i, col);

        dummy.position.set(b.x, b.y + b.h * 0.58, b.z);
        dummy.scale.set(b.w * 1.03, Math.min(4.2, b.h * 0.45), b.d * 1.03);
        dummy.updateMatrix();
        winInst.setMatrixAt(i, dummy.matrix);
      }

      bInst.instanceMatrix.needsUpdate = true;
      if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
      winInst.instanceMatrix.needsUpdate = true;
      this.group.add(bInst);
      this.group.add(winInst);
    }

    /**
     * Populates the archipelago with organic clustered tree groves (7-14 trees per grove,
     * leaving serene open grassy meadows between groves!) and sparse large coastal headland rocks.
     * Keeps runways, harbor towns, and beacons cleanly unobstructed.
     */
    _buildInstancedTreesAndRocks() {
      const rng = KD.createRng(8841);
      const treePlacements = [];
      const rockPlacements = [];

      // Clear exclusion zones around runway, Vespera Harbor town, and Caldera Lighthouse
      const isExcluded = (x, z) => {
        if (Math.abs(x) < 540 && Math.abs(z) < 155) return true; // Cape Vernal Airbase
        if (Math.hypot(x - (-1160), z - 780) < 235) return true; // Vespera Harbor town
        if (Math.hypot(x - (-985), z - 660) < 110) return true;  // Caldera Lighthouse
        if (Math.hypot(x - 1290, z - 640) < 165) return true;    // Aurelia village
        return false;
      };

      const treePalette = [0x3b5928, 0x4b6b2f, 0x5c7a36, 0x45632b];

      // Build 76 intentional organic groves (7-13 trees per grove, unified color tone per grove!)
      const groveCount = 76;
      for (let g = 0; g < groveCount; g++) {
        const isl = ISLAND_SPECS[g % ISLAND_SPECS.length];
        let gx = 0, gz = 0, gy = -10, found = false;
        for (let tries = 0; tries < 28; tries++) {
          const ang = rng() * Math.PI * 2;
          const rad = 0.22 + rng() * 0.72;
          const cx = isl.x + Math.cos(ang) * isl.rx * rad;
          const cz = isl.z + Math.sin(ang) * isl.rz * rad;
          if (isExcluded(cx, cz)) continue;
          const cy = this.getHeightAt(cx, cz);
          if (cy < 9.5 || cy > 125) continue;
          const hX = this.getHeightAt(cx + 14, cz);
          const hZ = this.getHeightAt(cx, cz + 14);
          if (Math.hypot(hX - cy, hZ - cy) / 14 > 0.38) continue;
          gx = cx; gz = cz; gy = cy; found = true;
          break;
        }
        if (!found) continue;

        const groveToneIdx = Math.floor(rng() * treePalette.length);
        const groveIsBroad = rng() > 0.36; // Clean rounded groves & cypress groves
        const treesInGrove = 7 + Math.floor(rng() * 7);
        const groveRadius = 26 + rng() * 34;

        for (let t = 0; t < treesInGrove; t++) {
          const a = rng() * Math.PI * 2;
          const r = Math.sqrt(rng()) * groveRadius;
          const tx = gx + Math.cos(a) * r;
          const tz = gz + Math.sin(a) * r;
          if (isExcluded(tx, tz)) continue;
          const ty = this.getHeightAt(tx, tz);
          if (ty < 8.5 || ty > 132) continue;

          // Center trees slightly taller, outer fringe slightly smaller for natural silhouette
          const edgeFactor = 1.0 - (r / groveRadius) * 0.32;
          treePlacements.push({
            x: tx,
            y: ty,
            z: tz,
            scale: (0.78 + rng() * 0.58) * edgeFactor,
            rot: rng() * Math.PI * 2,
            toneIdx: groveToneIdx,
            broad: groveIsBroad,
          });
        }
      }

      // Only 32 large sculptural rock outcrops along dramatic rocky headlands & ridges (no small grass rubble!)
      for (let attempt = 0; attempt < 900 && rockPlacements.length < 32; attempt++) {
        const isl = ISLAND_SPECS[Math.floor(rng() * ISLAND_SPECS.length)];
        const ang = rng() * Math.PI * 2;
        const rad = 0.78 + rng() * 0.24;
        const x = isl.x + Math.cos(ang) * isl.rx * rad;
        const z = isl.z + Math.sin(ang) * isl.rz * rad;
        if (isExcluded(x, z)) continue;
        const y = this.getHeightAt(x, z);
        if (y < -2.0 || y > 24) continue;
        rockPlacements.push({
          x,
          y,
          z,
          sx: 14 + rng() * 18,
          sy: 9 + rng() * 14,
          sz: 14 + rng() * 18,
          rx: (rng() - 0.5) * 0.4,
          ry: rng() * Math.PI * 2,
        });
      }

      // Tree trunks (InstancedMesh #1)
      const trunkGeo = new THREE.CylinderGeometry(0.45, 0.85, 6.2, 5);
      trunkGeo.translate(0, 3.1, 0);
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c4330, flatShading: true });
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePlacements.length);

      // Sculpted rounded broadleaf crowns + slender cypress crowns (unified clean instanced meshes)
      const broadList = treePlacements.filter((t) => t.broad);
      const pineList = treePlacements.filter((t) => !t.broad);

      const broadGeo = new THREE.IcosahedronGeometry(4.8, 1);
      broadGeo.scale(1.06, 0.92, 1.06);
      broadGeo.translate(0, 9.2, 0);

      const pineGeo = new THREE.ConeGeometry(3.4, 14.2, 6);
      pineGeo.translate(0, 11.0, 0);

      const crownMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      const broadInst = new THREE.InstancedMesh(broadGeo, crownMat, Math.max(1, broadList.length));
      const pineInst = new THREE.InstancedMesh(pineGeo, crownMat, Math.max(1, pineList.length));

      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      let bi = 0, pi = 0;

      for (let i = 0; i < treePlacements.length; i++) {
        const t = treePlacements[i];
        dummy.position.set(t.x, t.y - 0.5, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        col.setHex(treePalette[t.toneIdx]).convertSRGBToLinear();
        if (t.broad) {
          broadInst.setMatrixAt(bi, dummy.matrix);
          broadInst.setColorAt(bi, col);
          bi++;
        } else {
          pineInst.setMatrixAt(pi, dummy.matrix);
          pineInst.setColorAt(pi, col);
          pi++;
        }
      }

      trunkInst.instanceMatrix.needsUpdate = true;
      broadInst.instanceMatrix.needsUpdate = true;
      pineInst.instanceMatrix.needsUpdate = true;
      if (broadInst.instanceColor) broadInst.instanceColor.needsUpdate = true;
      if (pineInst.instanceColor) pineInst.instanceColor.needsUpdate = true;
      this.group.add(trunkInst);
      this.group.add(broadInst);
      this.group.add(pineInst);

      // Sparse large coastal headland rocks (InstancedMesh #4)
      const rockGeo = new THREE.DodecahedronGeometry(1, 0);
      const rockMat = new THREE.MeshLambertMaterial({ color: 0x7d6558, flatShading: true });
      const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, rockPlacements.length));
      for (let i = 0; i < rockPlacements.length; i++) {
        const r = rockPlacements[i];
        dummy.position.set(r.x, r.y + r.sy * 0.12, r.z);
        dummy.rotation.set(r.rx, r.ry, 0);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      }
      rockInst.instanceMatrix.needsUpdate = true;
      this.group.add(rockInst);
    }

    applyTheme(theme) {
      const nl = theme.nightLights;
      if (this.lighthouseBeamMat) {
        this.lighthouseBeamMat.opacity = theme.id === 'night' ? 0.34 : 0.14;
      }
      if (this.townGlowMat) {
        this.townGlowMat.color.setHex(theme.id === 'night' ? 0xffd275 : 0xffb35c);
      }
      this.nightLevel = nl;
    }

    /**
     * Update live PAPI approach lights (glideslope 3.5 deg), rotating tower radar,
     * lighthouse searchlight sweep, and animated approach strobes.
     */
    update(dt, aircraftPos) {
      this.clock += dt;

      if (this.radarDish) {
        this.radarDish.rotation.y += dt * 1.45;
      }
      if (this.lighthousePivot) {
        this.lighthousePivot.rotation.y += dt * 0.55;
      }

      // Sequenced rabbit strobes along approach lead-in
      for (let i = 0; i < this.beaconLights.length; i++) {
        const b = this.beaconLights[i];
        const pulse = Math.sin(this.clock * 5.2 - b.phase);
        const bright = pulse > 0.65 ? 1.0 : 0.28;
        b.mat.color.setHex(b.baseColor).multiplyScalar(bright);
      }

      // Live PAPI Glideslope Indicator relative to Runway 09 touchdown point (-305, 22, 0)
      if (aircraftPos && this.papiMaterials.length === 4) {
        const tdX = this.runway.CENTER_X - this.runway.LENGTH * 0.5 + 115;
        const dx = tdX - aircraftPos.x;
        const dy = aircraftPos.y - (this.runway.ELEVATION + 1.5);
        // Ideal glideslope ~ 4.2 degrees; show 2 white + 2 red on glideslope
        const angleDeg = dx > 20 ? Math.atan2(dy, dx) * KD.RAD_TO_DEG : 4.2;
        const thresholds = [2.6, 3.6, 4.8, 5.8];
        for (let i = 0; i < 4; i++) {
          const isWhite = angleDeg > thresholds[i];
          this.papiMaterials[i].color.setHex(isWhite ? 0xfff8e6 : 0xff3030);
        }
      }
    }
  }

  KD.TerrainSystem = TerrainSystem;
})(window);
