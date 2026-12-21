/**
 * KESTREL DUSK — Mission Director & 3 Distinct Combat/Recon Sorties
 * Sortie 01: Dusk Archipelago Patrol (aerial rings + radar-lock target drones + runway landing)
 * Sortie 02: Basalt Canyon Intercept (timed low-altitude canyon gates + fuel management / RTB decision)
 * Sortie 03: Vespera Night Recon (lighthouse/harbor night beacons + crosswinds + IFR night landing)
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  const SORTIE_DEFS = [
    {
      id: 0,
      code: 'SORTIE 01',
      title: 'Dusk Archipelago Patrol',
      subtitle: 'Golden dusk patrol over Saffron Ridge & Aurelia Atoll. Clear patrol gates, radar-lock 3 target drones, and land on Runway 09.',
      themeId: 'dusk',
      spawn: { x: -1380, y: 175, z: -320, headingDeg: 58, pitchDeg: 0, rollDeg: 0, speedKts: 265, throttle: 0.72, fuel: 100 },
      rings: [
        { x: -1020, y: 180, z: -560, rotY: 0.75, radius: 42 },
        { x: -560, y: 205, z: -780, rotY: 1.15, radius: 42 },
        { x: -60, y: 165, z: -690, rotY: 1.65, radius: 42 },
        { x: 580, y: 155, z: -360, rotY: 2.35, radius: 42 },
        { x: 1020, y: 145, z: 220, rotY: 3.05, radius: 42 },
      ],
      drones: [
        { cx: 640, cy: 175, cz: 620, rx: 240, rz: 190, speed: 0.55, phase: 0.0 },
        { cx: -260, cy: 165, cz: 780, rx: 260, rz: 200, speed: 0.62, phase: 2.1 },
        { cx: -920, cy: 185, cz: 460, rx: 210, rz: 220, speed: 0.58, phase: 4.2 },
      ],
      hasTimer: false,
      allowRtbAtBingo: false,
    },
    {
      id: 1,
      code: 'SORTIE 02',
      title: 'Basalt Canyon Intercept',
      subtitle: 'High-speed low-level canyon run through Basalt Narrows with limited tactical fuel (64%). Manage afterburner or call RTB at Bingo Fuel.',
      themeId: 'canyon',
      spawn: { x: 865, y: 135, z: -310, headingDeg: 0, pitchDeg: -2, rollDeg: 0, speedKts: 285, throttle: 0.74, fuel: 64 },
      rings: [
        { x: 870, y: 92, z: -680, rotY: 0.05, radius: 38, timed: true },
        { x: 925, y: 74, z: -960, rotY: -0.25, radius: 36, timed: true },
        { x: 965, y: 66, z: -1240, rotY: 0.12, radius: 36, timed: true },
        { x: 855, y: 70, z: -1520, rotY: 0.35, radius: 36, timed: true },
        { x: 760, y: 95, z: -1780, rotY: 0.85, radius: 38, timed: true },
        { x: 320, y: 155, z: -1620, rotY: 1.95, radius: 42, timed: true },
        { x: -340, y: 155, z: -1150, rotY: 2.55, radius: 42, timed: true },
        { x: -1020, y: 120, z: -480, rotY: 3.1, radius: 44, timed: true },
      ],
      drones: [],
      hasTimer: true,
      timeLimitSec: 125,
      allowRtbAtBingo: true,
    },
    {
      id: 2,
      code: 'SORTIE 03',
      title: 'Vespera Night Recon',
      subtitle: 'Nighttime coastal recon through gusting crosswinds & rain. Overfly Vespera Harbor & Caldera Lighthouse beacons, then execute an IFR night landing.',
      themeId: 'night',
      spawn: { x: -420, y: 195, z: 1280, headingDeg: 295, pitchDeg: 0, rollDeg: 0, speedKts: 245, throttle: 0.68, fuel: 88 },
      rings: [
        { x: -840, y: 145, z: 1010, rotY: -0.95, radius: 44, beacon: 'Vespera South Pier' },
        { x: -1060, y: 125, z: 690, rotY: -0.45, radius: 44, beacon: 'Caldera Lighthouse' },
        { x: -1240, y: 155, z: 160, rotY: -0.1, radius: 44, beacon: 'West Shoal Buoy' },
        { x: -1160, y: 185, z: -480, rotY: 0.35, radius: 44, beacon: 'Saffron Outpost' },
        { x: -1480, y: 145, z: -260, rotY: 2.35, radius: 46, beacon: 'IFR Final Fix' },
      ],
      drones: [],
      hasTimer: false,
      allowRtbAtBingo: true,
    },
  ];

  // Shared Runway 09 Approach Corridor Gates leading straight into touchdown
  const APPROACH_GATES = [
    { x: -1280, y: 108, z: 0, rotY: Math.PI / 2, radius: 44 },
    { x: -940, y: 78, z: 0, rotY: Math.PI / 2, radius: 38 },
    { x: -640, y: 50, z: 0, rotY: Math.PI / 2, radius: 32 },
  ];

  class MissionManager {
    constructor(scene) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.group.name = 'MissionObjects';
      this.scene.add(this.group);

      this.sorties = SORTIE_DEFS;
      this.activeSortie = SORTIE_DEFS[0];
      this.rings = [];
      this.drones = [];
      this.approachGates = [];
      this.pulseEffects = [];
      this.clock = 0;

      this.state = {
        sortieIndex: 0,
        phase: 'RINGS', // RINGS | DRONES | APPROACH | COMPLETE
        ringsCleared: 0,
        ringsTotal: 0,
        dronesCleared: 0,
        dronesTotal: 0,
        score: 0,
        elapsedSec: 0,
        timeRemainingSec: null,
        objectiveTitle: '',
        objectiveDetail: '',
        activeTargetPos: null,
        activeTargetLabel: '',
        lockTarget: null,
        lockProgress: 0,
        rtbAvailable: false,
        rtbActive: false,
        radarContacts: [],
        bannerText: '',
        bannerTimer: 0,
      };
    }

    loadSortie(index) {
      this._clearObjects();
      const def = SORTIE_DEFS[KD.clamp(index, 0, SORTIE_DEFS.length - 1)];
      this.activeSortie = def;

      this.state.sortieIndex = def.id;
      this.state.phase = 'RINGS';
      this.state.ringsCleared = 0;
      this.state.ringsTotal = def.rings.length;
      this.state.dronesCleared = 0;
      this.state.dronesTotal = def.drones.length;
      this.state.score = 0;
      this.state.elapsedSec = 0;
      this.state.timeRemainingSec = def.hasTimer ? def.timeLimitSec : null;
      this.state.lockTarget = null;
      this.state.lockProgress = 0;
      this.state.rtbAvailable = false;
      this.state.rtbActive = false;
      this.state.bannerText = `${def.code} — ${def.title.toUpperCase()}`;
      this.state.bannerTimer = 3.2;

      // Build glowing faceted low-poly aerial rings
      def.rings.forEach((rDef, idx) => {
        const ringObj = this._createRingMesh(rDef.radius, idx === 0, def.themeId === 'night' ? 0x4df2ff : 0xffbe42);
        ringObj.mesh.position.set(rDef.x, rDef.y, rDef.z);
        ringObj.mesh.rotation.y = rDef.rotY;
        this.group.add(ringObj.mesh);
        this.rings.push({
          ...rDef,
          ...ringObj,
          cleared: false,
          index: idx,
        });
      });

      // Build autonomous low-poly target drones for Sortie 01
      def.drones.forEach((dDef, idx) => {
        const droneMesh = this._createDroneMesh();
        this.group.add(droneMesh);
        this.drones.push({
          ...dDef,
          mesh: droneMesh,
          pos: new THREE.Vector3(dDef.cx, dDef.cy, dDef.cz),
          destroyed: false,
          index: idx,
        });
      });

      // Build Runway 09 Approach Corridor Gates (appear during APPROACH phase or RTB)
      APPROACH_GATES.forEach((gDef, idx) => {
        const gateObj = this._createRingMesh(gDef.radius, false, 0x4bffb5);
        gateObj.mesh.position.set(gDef.x, gDef.y, gDef.z);
        gateObj.mesh.rotation.y = gDef.rotY;
        gateObj.mesh.visible = false;
        this.group.add(gateObj.mesh);
        this.approachGates.push({
          ...gDef,
          ...gateObj,
          cleared: false,
          index: idx,
        });
      });

      this._refreshObjectiveState();
      return def;
    }

    _clearObjects() {
      while (this.group.children.length > 0) {
        this.group.remove(this.group.children[0]);
      }
      this.rings = [];
      this.drones = [];
      this.approachGates = [];
      this.pulseEffects = [];
    }

    _createRingMesh(radius, isActive, colorHex) {
      const holder = new THREE.Group();

      // Octagonal low-poly glowing hoop
      const torusGeo = new THREE.TorusGeometry(radius, 1.45, 5, 16);
      const torusMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: isActive ? 0.94 : 0.34,
      });
      const outerRing = new THREE.Mesh(torusGeo, torusMat);
      holder.add(outerRing);

      // Inner spinning chevron/energy frame
      const innerGeo = new THREE.TorusGeometry(radius * 0.88, 0.55, 4, 8);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: isActive ? 0.72 : 0.16,
      });
      const innerRing = new THREE.Mesh(innerGeo, innerMat);
      holder.add(innerRing);

      // Vertical light beacon pillar for night / distance visibility
      const beaconGeo = new THREE.CylinderGeometry(0.65, 2.2, 42, 5, 1, true);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: isActive ? 0.22 : 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pillar = new THREE.Mesh(beaconGeo, beaconMat);
      pillar.position.y = -radius - 20;
      holder.add(pillar);

      return { mesh: holder, outerMat: torusMat, innerRing, innerMat, beaconMat };
    }

    _createDroneMesh() {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshPhongMaterial({ color: 0xff4c3b, shininess: 50, flatShading: true });
      const wingMat = new THREE.MeshPhongMaterial({ color: 0xf0eee9, shininess: 40, flatShading: true });

      const body = new THREE.Mesh(new THREE.ConeGeometry(1.1, 7.5, 5), bodyMat);
      body.rotation.x = -Math.PI / 2;
      g.add(body);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.28, 2.2), wingMat);
      wing.position.z = 0.6;
      g.add(wing);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.4, 1.6), bodyMat);
      tail.position.set(0, 1.1, 2.5);
      g.add(tail);

      // High-visibility pulsing target halo around drone
      const halo = new THREE.Mesh(
        new THREE.OctahedronGeometry(7.2, 0),
        new THREE.MeshBasicMaterial({ color: 0xff5a45, wireframe: true, transparent: true, opacity: 0.7 })
      );
      g.add(halo);
      g.userData.halo = halo;
      return g;
    }

    _spawnBurst(pos, colorHex) {
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(8, 0),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9, wireframe: false })
      );
      mesh.position.copy(pos);
      this.group.add(mesh);
      this.pulseEffects.push({ mesh, age: 0 });
    }

    /** Player pressed Space: fire radar-locked intercept pulse! */
    fireInterceptPulse(aircraftState) {
      const st = this.state;
      if (!st.lockTarget || st.lockProgress < 0.85) return false;
      const drone = st.lockTarget;
      if (drone.destroyed) return false;

      drone.destroyed = true;
      drone.mesh.visible = false;
      this._spawnBurst(drone.pos, 0xff8b3d);

      st.dronesCleared += 1;
      st.score += 600;
      st.lockTarget = null;
      st.lockProgress = 0;
      st.bannerText = `TARGET DRONE INTERCEPTED (${st.dronesCleared}/${st.dronesTotal}) +600`;
      st.bannerTimer = 2.4;

      if (st.dronesCleared >= st.dronesTotal) {
        this._enterApproachPhase();
      } else {
        this._refreshObjectiveState();
      }
      return true;
    }

    /** Player chooses Emergency RTB at Bingo Fuel during Sortie 02/03 */
    triggerEmergencyRtb() {
      if (!this.state.rtbAvailable || this.state.phase === 'APPROACH') return false;
      this.state.rtbActive = true;
      this._enterApproachPhase('BINGO RTB — RETURN TO CAPE VERNAL RWY 09');
      return true;
    }

    _enterApproachPhase(customBanner) {
      this.state.phase = 'APPROACH';
      this.approachGates.forEach((g) => {
        g.mesh.visible = !g.cleared;
      });
      this.state.bannerText = customBanner || 'ALL OBJECTIVES CLEAR — APPROACH CAPE VERNAL RWY 09';
      this.state.bannerTimer = 3.5;
      this._refreshObjectiveState();
    }

    update(dt, aircraftState) {
      const events = [];
      const st = this.state;
      this.clock += dt;

      if (st.bannerTimer > 0) {
        st.bannerTimer = Math.max(0, st.bannerTimer - dt);
      }

      if (aircraftState.crashed || aircraftState.landed) {
        return events;
      }

      st.elapsedSec += dt;
      if (st.timeRemainingSec !== null && st.phase !== 'COMPLETE') {
        st.timeRemainingSec = Math.max(0, st.timeRemainingSec - dt);
      }

      // Check Bingo Fuel RTB tactical option
      if (this.activeSortie.allowRtbAtBingo && aircraftState.bingoFuel && st.ringsCleared >= 3 && st.phase === 'RINGS') {
        st.rtbAvailable = true;
      }

      // Animate & test Patrol / Canyon / Recon Rings
      const nextRing = this.rings.find((r) => !r.cleared);
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        if (r.cleared) {
          r.mesh.visible = false;
          continue;
        }
        const isCurrent = nextRing && r.index === nextRing.index;
        r.mesh.visible = true;
        r.innerRing.rotation.z += dt * (isCurrent ? 1.8 : 0.5);
        const pulse = isCurrent ? 1 + Math.sin(this.clock * 5.2) * 0.05 : 1;
        r.mesh.scale.setScalar(pulse);
        r.outerMat.opacity = isCurrent ? 0.95 : 0.28;
        r.innerMat.opacity = isCurrent ? 0.78 : 0.14;
        r.beaconMat.opacity = isCurrent ? 0.24 : 0.05;

        if (isCurrent) {
          const dist = aircraftState.position.distanceTo(r.mesh.position);
          if (dist < r.radius + 12) {
            r.cleared = true;
            r.mesh.visible = false;
            this._spawnBurst(r.mesh.position, 0x5effa8);
            st.ringsCleared += 1;
            const speedBonus = r.timed ? Math.round(aircraftState.airspeedKts * 0.8) : 0;
            const pts = 350 + speedBonus;
            st.score += pts;
            st.bannerText = r.beacon
              ? `RECON BEACON LOGGED: ${r.beacon.toUpperCase()} +${pts}`
              : `GATE ${st.ringsCleared}/${st.ringsTotal} CLEARED +${pts}`;
            st.bannerTimer = 2.0;
            events.push({ type: 'ring_cleared', index: r.index, pts });

            if (st.ringsCleared >= st.ringsTotal) {
              if (this.drones.length > 0) {
                st.phase = 'DRONES';
                st.bannerText = 'PATROL COMPLETE — LOCK & INTERCEPT 3 TARGET DRONES';
                st.bannerTimer = 3.2;
              } else {
                this._enterApproachPhase();
              }
            }
            this._refreshObjectiveState();
          }
        }
      }

      // Animate & radar-lock Target Drones
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(aircraftState.quaternion);
      let bestDrone = null;
      let bestAlign = 0.92; // ~23 deg cone for radar acquisition

      for (let i = 0; i < this.drones.length; i++) {
        const d = this.drones[i];
        if (d.destroyed) continue;
        const t = this.clock * d.speed + d.phase;
        const nx = d.cx + Math.cos(t) * d.rx;
        const nz = d.cz + Math.sin(t) * d.rz;
        const ny = d.cy + Math.sin(t * 1.7) * 18;
        const vx = -Math.sin(t) * d.rx * d.speed;
        const vz = Math.cos(t) * d.rz * d.speed;

        d.pos.set(nx, ny, nz);
        d.mesh.position.copy(d.pos);
        d.mesh.lookAt(nx + vx, ny, nz + vz);
        d.mesh.userData.halo.rotation.y += dt * 2.2;
        d.mesh.userData.halo.rotation.x += dt * 1.4;

        // Close fly-by intercept OR radar lock inside forward cone
        const toDrone = d.pos.clone().sub(aircraftState.position);
        const dist = toDrone.length();
        if (dist < 42) {
          d.destroyed = true;
          d.mesh.visible = false;
          this._spawnBurst(d.pos, 0xff8b3d);
          st.dronesCleared += 1;
          st.score += 650;
          st.bannerText = `CLOSE-PASS INTERCEPT (${st.dronesCleared}/${st.dronesTotal}) +650`;
          st.bannerTimer = 2.4;
          events.push({ type: 'drone_intercepted' });
          if (st.dronesCleared >= st.dronesTotal) this._enterApproachPhase();
          this._refreshObjectiveState();
          continue;
        }

        if (dist < 1450) {
          const align = toDrone.divideScalar(dist).dot(fwd);
          if (align > bestAlign) {
            bestAlign = align;
            bestDrone = d;
          }
        }
      }

      if (bestDrone) {
        if (st.lockTarget !== bestDrone) {
          st.lockTarget = bestDrone;
          st.lockProgress = Math.max(0.1, st.lockProgress * 0.4);
        } else {
          const prev = st.lockProgress;
          st.lockProgress = Math.min(1.0, st.lockProgress + dt * 0.85);
          if (prev < 1.0 && st.lockProgress >= 1.0) {
            events.push({ type: 'radar_locked' });
          }
        }
      } else {
        st.lockTarget = null;
        st.lockProgress = Math.max(0, st.lockProgress - dt * 1.4);
      }

      // Approach corridor gates during APPROACH phase
      if (st.phase === 'APPROACH') {
        const nextGate = this.approachGates.find((g) => !g.cleared);
        for (let i = 0; i < this.approachGates.length; i++) {
          const g = this.approachGates[i];
          if (g.cleared) {
            g.mesh.visible = false;
            continue;
          }
          g.mesh.visible = true;
          g.innerRing.rotation.z += dt * 1.5;
          const isCur = nextGate && g.index === nextGate.index;
          g.outerMat.opacity = isCur ? 0.92 : 0.32;
          g.innerMat.opacity = isCur ? 0.72 : 0.16;

          if (aircraftState.position.distanceTo(g.mesh.position) < g.radius + 14) {
            g.cleared = true;
            g.mesh.visible = false;
            this._spawnBurst(g.mesh.position, 0x4bffb5);
            st.score += 200;
            events.push({ type: 'ring_cleared', index: g.index, pts: 200 });
            this._refreshObjectiveState();
          }
        }
      }

      // Animate burst effects
      for (let i = this.pulseEffects.length - 1; i >= 0; i--) {
        const fx = this.pulseEffects[i];
        fx.age += dt;
        const s = 1 + fx.age * 4.5;
        fx.mesh.scale.setScalar(s);
        fx.mesh.material.opacity = KD.clamp(0.9 - fx.age * 1.4, 0, 1);
        if (fx.age > 0.7) {
          this.group.remove(fx.mesh);
          this.pulseEffects.splice(i, 1);
        }
      }

      this._refreshObjectiveState();
      return events;
    }

    finalizeLandingScore(touchdownStats, fuelPct, healthPct) {
      const st = this.state;
      st.phase = 'COMPLETE';
      const landingBonus = touchdownStats && touchdownStats.grade ? touchdownStats.grade.score * 10 : 500;
      const fuelBonus = Math.round(fuelPct * 6);
      const hullBonus = Math.round(healthPct * 5);
      const timeBonus = st.timeRemainingSec !== null ? Math.round(st.timeRemainingSec * 8) : 0;
      st.score += landingBonus + fuelBonus + hullBonus + timeBonus;
      return {
        landingBonus,
        fuelBonus,
        hullBonus,
        timeBonus,
        totalScore: st.score,
        rtbEmergency: st.rtbActive,
      };
    }

    _refreshObjectiveState() {
      const st = this.state;
      const contacts = [];

      // Collect radar contacts
      const nextRing = this.rings.find((r) => !r.cleared);
      for (const r of this.rings) {
        if (!r.cleared) {
          contacts.push({ x: r.x, z: r.z, type: 'ring', active: nextRing && r.index === nextRing.index });
        }
      }
      for (const d of this.drones) {
        if (!d.destroyed) {
          contacts.push({ x: d.pos.x, z: d.pos.z, type: 'drone', active: st.phase === 'DRONES' });
        }
      }

      const rw = KD.WORLD.RUNWAY;
      contacts.push({ x: rw.CENTER_X - rw.LENGTH * 0.45, z: rw.CENTER_Z, type: 'runway', active: st.phase === 'APPROACH' });
      st.radarContacts = contacts;

      if (st.phase === 'RINGS' && nextRing) {
        st.objectiveTitle = this.activeSortie.id === 1 ? 'CANYON SPEED GATES' : this.activeSortie.id === 2 ? 'NIGHT RECON BEACONS' : 'PATROL GATES';
        st.objectiveDetail = `${st.ringsCleared} / ${st.ringsTotal} CLEARED` + (st.rtbAvailable ? ' — [T] BINGO RTB' : '');
        st.activeTargetPos = nextRing.mesh.position;
        st.activeTargetLabel = nextRing.beacon ? nextRing.beacon.toUpperCase() : `GATE ${nextRing.index + 1}`;
      } else if (st.phase === 'DRONES') {
        const nextDrone = this.drones.find((d) => !d.destroyed);
        st.objectiveTitle = 'INTERCEPT TARGET DRONES';
        st.objectiveDetail = `${st.dronesCleared} / ${st.dronesTotal} DOWN — LOCK + [SPACE]`;
        st.activeTargetPos = nextDrone ? nextDrone.pos : null;
        st.activeTargetLabel = nextDrone ? `DRONE-${nextDrone.index + 1}` : '';
      } else {
        const nextGate = this.approachGates.find((g) => !g.cleared);
        st.objectiveTitle = 'LAND CAPE VERNAL RWY 09';
        st.objectiveDetail = 'DEPLOY GEAR [G] & FLAPS [F] — FOLLOW PAPI';
        st.activeTargetPos = nextGate
          ? nextGate.mesh.position
          : new THREE.Vector3(rw.CENTER_X - rw.LENGTH * 0.35, rw.ELEVATION + 6, rw.CENTER_Z);
        st.activeTargetLabel = nextGate ? `APP GATE ${nextGate.index + 1}` : 'RWY 09';
      }
    }
  }

  KD.MissionManager = MissionManager;
})(window);
