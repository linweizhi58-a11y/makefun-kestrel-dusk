/**
 * KESTREL DUSK — Main Application Controller, Camera Rig, Input Manager & Render Loop
 * Connects Three.js renderer, Sky, Ocean, Terrain, KF-24 Aircraft, 3D Cockpit,
 * FlightPhysics, MissionManager, SoundEngine, and Desktop Avionics HUD.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  class KestrelGame {
    constructor() {
      this.mode = 'MENU'; // MENU | PLAYING | PAUSED | DEBRIEF | CRASHED
      this.camModeIndex = 0; // 0 = CHASE, 1 = COCKPIT, 2 = CINEMATIC
      this.invertPitch = false;
      this.currentSortieIndex = 0;
      this.keys = Object.create(null);
      // Free-look camera orbit / pilot head-look state (smooth drag, X or double-click recenter)
      this.freeLook = {
        dragging: false,
        lastX: 0,
        lastY: 0,
        targetYaw: 0,
        targetPitch: 0,
        yaw: 0,
        pitch: 0,
      };

      this.fpsSmooth = 60;
      this.menuOrbitAngle = 0.55;
      this.lastTime = performance.now();

      // Camera smoothing state
      this.camPos = new THREE.Vector3();
      this.camLook = new THREE.Vector3();
      this.camRoll = 0;

      this._initRenderer();
      this._initWorld();
      this._initInputs();
      this._setupMenuShowcase();
      this._exposeDebugHooks();

      requestAnimationFrame((t) => this._loop(t));
    }

    _initRenderer() {
      const container = document.getElementById('viewport');
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      container.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      // Near plane 0.08 prevents any cockpit bezel/sill clipping when rotating head in 3D cockpit
      this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 18000);

      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });
    }

    _initWorld() {
      this.sky = new KD.SkySystem(this.scene);
      this.ocean = new KD.OceanSystem(this.scene);
      this.terrain = new KD.TerrainSystem(this.scene);
      this.aircraft = new KD.AircraftModel(this.scene);
      this.cockpit = new KD.CockpitView(this.aircraft.group);
      this.physics = new KD.FlightPhysics(this.terrain);
      this.missions = new KD.MissionManager(this.scene);
      this.audio = new KD.SoundEngine();

      this.hud = new KD.HudController({
        onStartSortie: (idx) => this.startSortie(idx),
        onResume: () => this.setPaused(false),
        onRestart: () => this.startSortie(this.currentSortieIndex),
        onNextSortie: () => this.startSortie((this.currentSortieIndex + 1) % this.missions.sorties.length),
        onReturnMenu: () => this.returnToMenu(),
      });
    }

    _initInputs() {
      window.addEventListener('keydown', (e) => {
        this.audio.unlock();
        const code = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }
        this.keys[code] = true;

        if (code === 'Escape' || code === 'KeyP') {
          if (this.mode === 'PLAYING') this.setPaused(true);
          else if (this.mode === 'PAUSED') this.setPaused(false);
        }

        if (this.mode !== 'PLAYING') return;

        if (code === 'KeyC' || code === 'KeyV') {
          this.setCameraMode((this.camModeIndex + 1) % KD.CAMERA_MODES.length);
          this.audio.playToggleClick(true);
        } else if (code === 'KeyF') {
          this.physics.state.flaps = !this.physics.state.flaps;
          this.audio.playToggleClick(this.physics.state.flaps);
        } else if (code === 'KeyG') {
          this.physics.state.gear = !this.physics.state.gear;
          this.audio.playToggleClick(this.physics.state.gear);
        } else if (code === 'Space') {
          if (this.missions.fireInterceptPulse(this.physics.state)) {
            this.audio.playInterceptPulse();
          }
        } else if (code === 'KeyT') {
          if (this.missions.triggerEmergencyRtb()) {
            this.audio.playBingoWarning();
          }
        } else if (code === 'KeyM') {
          this.audio.toggleMute();
        } else if (code === 'KeyI') {
          this.invertPitch = !this.invertPitch;
        } else if (code === 'KeyX') {
          this.resetFreeLook();
        } else if (code === 'KeyR') {
          this.startSortie(this.currentSortieIndex);
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // Mouse-drag Free-Look (360° orbit in Chase/Cinematic; ±115° pilot head-look in 3D Cockpit!)
      const vp = document.getElementById('viewport');
      vp.addEventListener('mousedown', (e) => {
        if (this.mode !== 'PLAYING') return;
        this.audio.unlock();
        if (e.button === 0 || e.button === 2) {
          this.freeLook.dragging = true;
          this.freeLook.lastX = e.clientX;
          this.freeLook.lastY = e.clientY;
        }
      });
      window.addEventListener('mousemove', (e) => {
        if (!this.freeLook.dragging || this.mode !== 'PLAYING') return;
        const dx = e.clientX - this.freeLook.lastX;
        const dy = e.clientY - this.freeLook.lastY;
        this.freeLook.lastX = e.clientX;
        this.freeLook.lastY = e.clientY;

        const modeName = KD.CAMERA_MODES[this.camModeIndex];
        this.freeLook.targetYaw -= dx * 0.0065;
        this.freeLook.targetPitch -= dy * 0.0055;

        if (modeName === 'COCKPIT') {
          // Safe pilot head-look bounds: look left/right over wings & down at consoles without clipping seat/canopy!
          this.freeLook.targetYaw = KD.clamp(this.freeLook.targetYaw, -2.0, 2.0);
          this.freeLook.targetPitch = KD.clamp(this.freeLook.targetPitch, -0.45, 0.92);
        } else {
          // Full 360° horizontal orbit around KF-24 + safe vertical pitch
          this.freeLook.targetPitch = KD.clamp(this.freeLook.targetPitch, -0.58, 1.15);
        }
      });
      window.addEventListener('mouseup', () => {
        this.freeLook.dragging = false;
      });
      vp.addEventListener('dblclick', () => this.resetFreeLook());
      vp.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('wheel', (e) => {
        if (this.mode !== 'PLAYING') return;
        const delta = e.deltaY < 0 ? 0.06 : -0.06;
        this.physics.state.throttle = KD.clamp(this.physics.state.throttle + delta, 0, 1);
      }, { passive: true });
    }

    _setupMenuShowcase() {
      const def = this.missions.loadSortie(0);
      this.currentTheme = KD.THEMES[def.themeId];
      this.sky.applyTheme(this.currentTheme);
      this.ocean.applyTheme(this.currentTheme);
      this.terrain.applyTheme(this.currentTheme);

      // Place jet in a dramatic dusk banking silhouette over Saffron Ridge for the live menu backdrop
      this.physics.reset({
        x: -1180,
        y: 185,
        z: -410,
        headingDeg: 52,
        pitchDeg: 4,
        rollDeg: -26,
        speedKts: 295,
        throttle: 0.88,
        fuel: 94,
      });
      this.aircraft.resetVisuals();
      this.aircraft.update(0.016, this.physics.state);
      this.aircraft.seedContrails(this.physics.state);
      this.hud.setMode('MENU');
    }

    startSortie(index) {
      this.audio.unlock();
      this.currentSortieIndex = index;
      const def = this.missions.loadSortie(index);
      this.currentTheme = KD.THEMES[def.themeId];
      this.sky.applyTheme(this.currentTheme);
      this.ocean.applyTheme(this.currentTheme);
      this.terrain.applyTheme(this.currentTheme);

      this.physics.reset(def.spawn);
      this.aircraft.resetVisuals();
      this.aircraft.update(0.016, this.physics.state);
      this.aircraft.seedContrails(this.physics.state);

      this.setCameraMode(0);
      this._snapCameraToAircraft();
      this.mode = 'PLAYING';
      this.hud.setMode('PLAYING');
    }

    setPaused(paused) {
      this.mode = paused ? 'PAUSED' : 'PLAYING';
      this.hud.setMode(this.mode);
    }

    returnToMenu() {
      this.mode = 'MENU';
      this.setCameraMode(0);
      this._setupMenuShowcase();
    }

    resetFreeLook() {
      this.freeLook.targetYaw = 0;
      this.freeLook.targetPitch = 0;
    }

    setCameraMode(idx) {
      this.camModeIndex = idx;
      this.resetFreeLook();
      this.freeLook.yaw = 0;
      this.freeLook.pitch = 0;
      const modeName = KD.CAMERA_MODES[idx];
      const isCockpit = modeName === 'COCKPIT';
      this.cockpit.setVisible(isCockpit);
      this.aircraft.setExternalVisible(!isCockpit);
      if (isCockpit) {
        this.camera.fov = 64;
        this.camera.updateProjectionMatrix();
      }
    }

    _readControls() {
      const k = this.keys;
      // Standard flight-stick pitch: S / ArrowDown pulls nose UP (+1), W / ArrowUp pushes nose DOWN (-1)
      let pitch = 0;
      if (k.KeyS || k.ArrowDown) pitch += 1;
      if (k.KeyW || k.ArrowUp) pitch -= 1;
      if (this.invertPitch) pitch = -pitch;

      let roll = 0;
      if (k.KeyD || k.ArrowRight) roll += 1;
      if (k.KeyA || k.ArrowLeft) roll -= 1;

      let yaw = 0;
      if (k.KeyQ) yaw += 1;
      if (k.KeyE) yaw -= 1;

      let throttleDelta = 0;
      if (k.ShiftLeft || k.ShiftRight || k.Equal) throttleDelta += 1;
      if (k.ControlLeft || k.ControlRight || k.Minus) throttleDelta -= 1;

      return {
        pitch,
        roll,
        yaw,
        throttleDelta,
        brakes: !!(k.KeyB),
      };
    }

    _snapCameraToAircraft() {
      const st = this.physics.state;
      const offset = new THREE.Vector3(0, 4.0, 17.5).applyQuaternion(st.quaternion);
      this.camPos.copy(st.position).add(offset);
      const ahead = new THREE.Vector3(0, 0.8, -32).applyQuaternion(st.quaternion);
      this.camLook.copy(st.position).add(ahead);
      this.camRoll = st.rollRad * 0.35;
    }

    _updateCamera(dt) {
      const st = this.physics.state;
      const modeName = KD.CAMERA_MODES[this.camModeIndex];

      if (this.mode === 'MENU') {
        this.menuOrbitAngle += dt * 0.14;
        const radius = 24.5;
        const cx = st.position.x + Math.cos(this.menuOrbitAngle) * radius;
        const cz = st.position.z + Math.sin(this.menuOrbitAngle) * radius;
        const cy = st.position.y + 6.2 + Math.sin(this.menuOrbitAngle * 0.7) * 2.0;
        this.camera.position.set(cx, cy, cz);
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(st.position.x + 12, st.position.y - 2, st.position.z - 16);
        return;
      }

      if (st.crashed) {
        // Pull back gently to show crash explosion & terrain context
        this.camera.position.y = Math.max(this.camera.position.y + 4 * dt, st.position.y + 18);
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(st.position);
        return;
      }

      // Micro-shake for stall buffet or high-G maneuvers
      const shakeAmp = st.buffetAmount * (modeName === 'COCKPIT' ? 0.032 : 0.22);
      const sx = (Math.random() - 0.5) * shakeAmp;
      const sy = (Math.random() - 0.5) * shakeAmp;

      // Smoothly interpolate free-look yaw & pitch
      this.freeLook.yaw = KD.lerp(this.freeLook.yaw, this.freeLook.targetYaw, KD.clamp(dt * 12, 0, 1));
      this.freeLook.pitch = KD.lerp(this.freeLook.pitch, this.freeLook.targetPitch, KD.clamp(dt * 12, 0, 1));

      if (modeName === 'COCKPIT') {
        this.aircraft.group.updateMatrixWorld();
        const eyeLocal = this.cockpit.eyeOffset.clone();
        eyeLocal.x += sx - st.rollInput * 0.032;
        eyeLocal.y += sy - Math.max(0, st.gLoad - 1) * 0.014;
        const worldEye = eyeLocal.applyMatrix4(this.aircraft.group.matrixWorld);
        this.camera.position.copy(worldEye);
        // Base -13.5 deg glance + smooth pilot free-look yaw/pitch (order YXZ prevents roll twist!)
        const headQuat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(-0.235 + this.freeLook.pitch, this.freeLook.yaw, 0, 'YXZ')
        );
        this.camera.quaternion.copy(st.quaternion).multiply(headQuat);
        return;
      }

      if (modeName === 'CINEMATIC') {
        const orbitDist = 19.5;
        const az = 0.65 + this.freeLook.yaw;
        const el = 0.22 + this.freeLook.pitch;
        const localOff = new THREE.Vector3(
          Math.sin(az) * Math.cos(el) * orbitDist,
          Math.sin(el) * orbitDist,
          Math.cos(az) * Math.cos(el) * orbitDist
        ).applyQuaternion(st.quaternion);
        const desiredPos = st.position.clone().add(localOff);
        const groundH = Math.max(KD.WORLD.SEA_LEVEL, this.terrain.getHeightAt(desiredPos.x, desiredPos.z));
        desiredPos.y = Math.max(desiredPos.y, groundH + 5);
        this.camPos.lerp(desiredPos, KD.clamp(dt * 7.5, 0, 1));
        this.camera.position.copy(this.camPos);
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(st.position);
        return;
      }

      // CHASE CAMERA — supports full 360° mouse-drag orbit around KF-24 while staying terrain-safe!
      const abPull = st.isAfterburner ? 2.4 : 0;
      const speedRatio = KD.clamp((st.airspeedKts - 160) / 300, 0, 1);
      const targetFov = 58 + speedRatio * 10 + (st.isAfterburner ? 3.5 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = KD.lerp(this.camera.fov, targetFov, dt * 4.5);
        this.camera.updateProjectionMatrix();
      }

      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(st.quaternion);
      const flatFwd = new THREE.Vector3(fwd.x, fwd.y * 0.68, fwd.z).normalize();
      const isOrbiting = Math.abs(this.freeLook.yaw) > 0.01 || Math.abs(this.freeLook.pitch) > 0.01;
      let desiredPos;
      let targetLook;

      if (isOrbiting) {
        // 360° spherical orbit anchored around the KF-24 centerbody (inspect nose, intakes, underside, missiles!)
        const dist = 17.5 + abPull;
        const el = KD.clamp(0.24 + this.freeLook.pitch, -0.52, 1.15);
        const localOrbit = new THREE.Vector3(
          Math.sin(this.freeLook.yaw) * Math.cos(el) * dist,
          Math.sin(el) * dist,
          Math.cos(this.freeLook.yaw) * Math.cos(el) * dist
        );
        // Rotate relative to aircraft horizontal heading so orbit stays intuitive while flying
        const hdgQuat = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          -st.headingDeg * KD.DEG_TO_RAD
        );
        localOrbit.applyQuaternion(hdgQuat);
        desiredPos = st.position.clone().add(localOrbit);
        targetLook = st.position.clone();
      } else {
        desiredPos = st.position
          .clone()
          .addScaledVector(flatFwd, -(16.8 + abPull))
          .add(new THREE.Vector3(0, 4.2, 0));
        targetLook = st.position.clone().addScaledVector(fwd, 48).add(new THREE.Vector3(0, 1.4, 0));
      }

      // Prevent chase/orbit camera from ever dipping below water or hillside!
      const camGround = Math.max(KD.WORLD.SEA_LEVEL, this.terrain.getHeightAt(desiredPos.x, desiredPos.z));
      if (desiredPos.y < camGround + 4.5) {
        desiredPos.y = camGround + 4.5;
      }

      this.camPos.lerp(desiredPos, KD.clamp(dt * (isOrbiting ? 14 : 8.5), 0, 1));
      this.camLook.lerp(targetLook, KD.clamp(dt * (isOrbiting ? 16 : 10.5), 0, 1));

      this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);

      this.camRoll = KD.lerp(this.camRoll, isOrbiting ? 0 : st.rollRad * 0.32, dt * 6.0);
      const upVec = new THREE.Vector3(Math.sin(this.camRoll), Math.cos(this.camRoll), 0);
      this.camera.up.copy(upVec);
      this.camera.lookAt(this.camLook);
    }

    _processEvents(physEvents, missEvents) {
      const st = this.physics.state;

      for (const ev of physEvents) {
        if (ev.type === 'bingo_fuel') {
          this.audio.playBingoWarning();
          this.missions.state.bannerText = 'BINGO FUEL — MANAGE THROTTLE OR RETURN TO BASE';
          this.missions.state.bannerTimer = 3.2;
        } else if (ev.type === 'touchdown') {
          this.audio.playTouchdown();
          this.missions.state.bannerText = `TOUCHDOWN ${ev.stats.fpm} FPM — APPLY BRAKES [B] TO STOP`;
          this.missions.state.bannerTimer = 3.0;
        } else if (ev.type === 'damage') {
          this.audio.playDamageScrape();
          this.missions.state.bannerText = `${ev.reason} (-${ev.amount}% HULL)`;
          this.missions.state.bannerTimer = 2.2;
        } else if (ev.type === 'crash') {
          this.audio.playCrashBoom();
          this.aircraft.triggerExplosion(st.position);
          this.mode = 'CRASHED';
          this.hud.showCrash(this.missions.activeSortie, ev.reason, this.missions.state);
        } else if (ev.type === 'landed_complete') {
          this.audio.playRingChime();
          const breakdown = this.missions.finalizeLandingScore(ev.stats, st.fuel, st.health);
          this.mode = 'DEBRIEF';
          this.hud.showDebrief(this.missions.activeSortie, ev.stats, breakdown, this.missions.state.elapsedSec);
        }
      }

      for (const ev of missEvents) {
        if (ev.type === 'ring_cleared') this.audio.playRingChime();
        else if (ev.type === 'drone_intercepted') this.audio.playInterceptPulse();
      }
    }

    _loop(now) {
      requestAnimationFrame((t) => this._loop(t));

      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = KD.clamp(rawDt, 0.001, 0.05);
      if (rawDt > 0.0005) {
        this.fpsSmooth = KD.lerp(this.fpsSmooth, Math.min(240, 1 / rawDt), 0.08);
      }

      if (this.mode === 'PLAYING') {
        const controls = this._readControls();
        const physEvents = this.physics.update(dt, controls, this.currentTheme);
        const missEvents = this.missions.update(dt, this.physics.state);
        this._processEvents(physEvents, missEvents);
      }

      const st = this.physics.state;
      if (this.mode !== 'PAUSED') {
        this.aircraft.update(dt, st);
        this.sky.update(dt, st.position);
        this.ocean.update(dt);
        this.terrain.update(dt, st.position);
        this.cockpit.update(dt, st, this.missions.state, this.terrain);
        this._updateCamera(dt);
      }

      this.audio.update(dt, st, this.missions.state, this.mode === 'PLAYING');

      if (this.mode !== 'MENU') {
        this.hud.update(
          dt,
          st,
          this.missions.state,
          this.missions.activeSortie,
          this.terrain,
          this.camera,
          KD.CAMERA_MODES[this.camModeIndex],
          this.fpsSmooth
        );
      }

      this.renderer.render(this.scene, this.camera);
    }

    /**
     * Clean programmatic inspection/capture interface for automated QA & screenshot verification.
     */
    _exposeDebugHooks() {
      global.KestrelDebug = {
        getFps: () => Math.round(this.fpsSmooth),
        getState: () => ({
          mode: this.mode,
          camMode: KD.CAMERA_MODES[this.camModeIndex],
          airspeedKts: Math.round(this.physics.state.airspeedKts),
          altitudeFt: Math.round(this.physics.state.altitudeFt),
          headingDeg: Math.round(this.physics.state.headingDeg),
          fuel: Math.round(this.physics.state.fuel),
          health: Math.round(this.physics.state.health),
          isStalling: this.physics.state.isStalling,
          score: this.missions.state.score,
          phase: this.missions.state.phase,
        }),
        setupScene: (opts) => {
          this.startSortie(opts.sortie || 0);
          if (opts.phase === 'APPROACH') {
            this.missions._enterApproachPhase();
            this.missions.state.bannerTimer = 0;
          }
          if (opts.banner === false) {
            this.missions.state.bannerTimer = 0;
          }
          if (opts.pose) {
            this.physics.reset(opts.pose);
            if (opts.pose.isStalling) {
              this.physics.state.isStalling = true;
            }
          }
          if (opts.camMode !== undefined) {
            this.setCameraMode(opts.camMode);
          }
          this.aircraft.update(0.016, this.physics.state);
          this.aircraft.seedContrails(this.physics.state);
          this.sky.update(0.016, this.physics.state.position);
          this.ocean.update(0.016);
          this.terrain.update(0.016, this.physics.state.position);
          this.cockpit._mfdTimer = 1.0;
          this.cockpit.update(0.016, this.physics.state, this.missions.state, this.terrain);
          this._snapCameraToAircraft();
          if (opts.customChaseOffset) {
            const st = this.physics.state;
            const off = new THREE.Vector3(
              opts.customChaseOffset[0],
              opts.customChaseOffset[1],
              opts.customChaseOffset[2]
            ).applyQuaternion(st.quaternion);
            this.camPos.copy(st.position).add(off);
            this.camera.position.copy(this.camPos);
            const look = new THREE.Vector3(0, 1.0, -55).applyQuaternion(st.quaternion).add(st.position);
            this.camera.up.set(Math.sin(st.rollRad * 0.22), Math.cos(st.rollRad * 0.22), 0);
            this.camera.lookAt(look);
          } else {
            this._updateCamera(0.016);
          }
          this.hud.update(
            0.016,
            this.physics.state,
            this.missions.state,
            this.missions.activeSortie,
            this.terrain,
            this.camera,
            KD.CAMERA_MODES[this.camModeIndex],
            60
          );
          this.renderer.render(this.scene, this.camera);
        },
        setFreeLook: (yaw, pitch) => {
          this.freeLook.targetYaw = yaw;
          this.freeLook.targetPitch = pitch;
          this.freeLook.yaw = yaw;
          this.freeLook.pitch = pitch;
          this._updateCamera(0.016);
          this.renderer.render(this.scene, this.camera);
        },
        pauseSimulation: () => {
          this.mode = 'PAUSED';
          this.hud.el.pauseScreen.classList.add('hidden');
        },
      };
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.kestrelGame = new KestrelGame();
  });
})(window);
