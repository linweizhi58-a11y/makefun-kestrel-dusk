/**
 * KESTREL DUSK — 3D Volumetric Fighter Cockpit Interior
 * Features structural beveled canopy frame & windshield pillars, collimated reflective
 * aviation-green HUD glass combiner, glareshield caution annunciators, and 3 backlit
 * recessed 3D MFD displays (Tactical Radar, Attitude Horizon Ball, Engine/Fuel Systems)
 * with glass specular reflection so instruments feel flown rather than drawn.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  class CockpitView {
    constructor(aircraftGroup) {
      this.parent = aircraftGroup;
      this.group = new THREE.Group();
      this.group.name = 'Cockpit3D';
      this.group.visible = false;
      this.parent.add(this.group);

      // Pilot eye anchor positioned so canopy arch, collimated HUD glass AND all 3 backlit MFDs are framed cleanly!
      this.eyeOffset = new THREE.Vector3(0, 1.05, -2.32);

      // Update rate throttle for MFD canvases (30 Hz is super crisp & fast)
      this._mfdTimer = 0;
      this._clock = 0;

      this._buildCanopyStructure();
      this._buildConsoleAndGlareShield();
      this._buildHudCombiner();
      this._buildMfdScreens();
      this._buildStickAndThrottle();
    }

    _buildCanopyStructure() {
      const frameMat = new THREE.MeshPhongMaterial({
        color: 0x242830,
        specular: 0x5c6472,
        shininess: 48,
        flatShading: true,
      });
      const boltMat = new THREE.MeshPhongMaterial({
        color: 0x7c8490,
        shininess: 75,
        flatShading: true,
      });

      // Nosecone tip visible ahead of the glareshield (gives unmistakable spatial depth!)
      const noseGeo = new THREE.ConeGeometry(0.62, 3.6, 6);
      noseGeo.rotateX(-Math.PI / 2);
      noseGeo.scale(1.05, 0.62, 1.0);
      const nose = new THREE.Mesh(
        noseGeo,
        new THREE.MeshPhongMaterial({ color: 0x4b5360, specular: 0x6c7584, shininess: 40, flatShading: true })
      );
      nose.position.set(0, 0.36, -6.15);
      this.group.add(nose);

      // Coral squadron nose stripe visible from cockpit
      const noseStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.04, 1.8),
        new THREE.MeshLambertMaterial({ color: 0xe26243, flatShading: true })
      );
      noseStripe.position.set(0, 0.68, -4.8);
      this.group.add(noseStripe);

      // Main curved windshield bow arch framing top & sides of pilot view
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.046, 6, 14, Math.PI), frameMat);
      arch.position.set(0, 0.88, -3.28);
      arch.rotation.x = 0.24;
      this.group.add(arch);

      // Twin angled windshield corner pillars
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.72, 0.085), frameMat);
        pillar.position.set(side * 0.66, 1.12, -3.24);
        pillar.rotation.z = side * 0.32;
        pillar.rotation.x = 0.34;
        this.group.add(pillar);

        // Side sill canopy rails flanking the cockpit
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 1.95), frameMat);
        rail.position.set(side * 0.72, 0.72, -2.75);
        this.group.add(rail);

        // Metallic grab handle bolts along windshield arch
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.035), boltMat);
        handle.position.set(side * 0.56, 1.24, -3.18);
        handle.rotation.z = side * 0.36;
        this.group.add(handle);
      }

      // Overhead canopy spine rail + rearview mirror housing
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.25), frameMat);
      topRail.position.set(0, 1.62, -2.78);
      this.group.add(topRail);

      const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.055), frameMat);
      mirrorHousing.position.set(0, 1.54, -3.22);
      this.group.add(mirrorHousing);

      const mirrorGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.21, 0.055),
        new THREE.MeshPhongMaterial({ color: 0x89a8c4, specular: 0xffffff, shininess: 140 })
      );
      mirrorGlass.position.set(0, 1.54, -3.19);
      this.group.add(mirrorGlass);

      // Subtle curved tinted glass sheen over the windshield opening
      const glassMat = new THREE.MeshPhongMaterial({
        color: 0xffd2a6,
        specular: 0xffffff,
        shininess: 160,
        transparent: true,
        opacity: 0.075,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const windPane = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.85, 10, 1, true, -0.95, 1.9), glassMat);
      windPane.rotation.x = Math.PI / 2 + 0.38;
      windPane.rotation.y = Math.PI;
      windPane.position.set(0, 0.92, -3.42);
      this.group.add(windPane);
    }

    _buildConsoleAndGlareShield() {
      const dashMat = new THREE.MeshPhongMaterial({
        color: 0x1e2229,
        specular: 0x3b4250,
        shininess: 26,
        flatShading: true,
      });
      const panelMat = new THREE.MeshPhongMaterial({
        color: 0x282d36,
        specular: 0x4c5563,
        shininess: 35,
        flatShading: true,
      });

      // Sculpted matte-graphite glareshield shroud (compact lip directly above the 3 MFDs)
      const shroud = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.055, 0.34), dashMat);
      shroud.position.set(0, 0.87, -3.44);
      shroud.rotation.x = 0.06;
      this.group.add(shroud);

      // Main angled instrument bulkhead holding the 3 MFDs clearly visible in lower third of view
      const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.14), panelMat);
      bulkhead.position.set(0, 0.56, -3.42);
      bulkhead.rotation.x = -0.16;
      this.group.add(bulkhead);

      // Solid cockpit floor tub & lower center pedestal so no terrain ever peeks through beneath MFDs
      const floorTub = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 1.85), dashMat);
      floorTub.position.set(0, 0.30, -2.85);
      this.group.add(floorTub);

      const lowerPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.32, 0.42), dashMat);
      lowerPedestal.position.set(0, 0.38, -3.32);
      this.group.add(lowerPedestal);

      // Side avionics consoles
      for (const side of [-1, 1]) {
        const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 1.25), dashMat);
        consoleBox.position.set(side * 0.58, 0.52, -2.82);
        this.group.add(consoleBox);
      }

      // Cockpit subtle warm/green interior instrument bounce light
      this.cockpitLight = new THREE.PointLight(0x52ffaa, 0.48, 2.6);
      this.cockpitLight.position.set(0, 0.92, -2.95);
      this.group.add(this.cockpitLight);

      // Physical 3D Glareshield Warning Annunciator Lamps
      this.annunciators = {};
      const lampSpecs = [
        { key: 'stall', x: -0.36, color: 0xff3b3b },
        { key: 'fuel', x: -0.24, color: 0xffaa33 },
        { key: 'gear', x: 0.24, color: 0x3dff9a },
        { key: 'flaps', x: 0.36, color: 0x45d4ff },
      ];
      for (const spec of lampSpecs) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.032, 0.036), dashMat);
        housing.position.set(spec.x, 0.905, -3.30);
        this.group.add(housing);

        const mat = new THREE.MeshBasicMaterial({ color: 0x22262c });
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.022), mat);
        lens.position.set(spec.x, 0.905, -3.281);
        this.group.add(lens);
        this.annunciators[spec.key] = { mat, onColor: spec.color };
      }
    }

    _buildHudCombiner() {
      const strutMat = new THREE.MeshPhongMaterial({ color: 0x2e343e, shininess: 65, flatShading: true });

      // Twin sleek angled metal posts holding the collimated glass combiner
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.024), strutMat);
        post.position.set(side * 0.225, 1.03, -3.32);
        post.rotation.x = -0.26;
        this.group.add(post);
      }

      // Live holographic HUD glass texture (512x512 crisp aviation-green symbology)
      this.hudCanvas = document.createElement('canvas');
      this.hudCanvas.width = 512;
      this.hudCanvas.height = 512;
      this.hudCtx = this.hudCanvas.getContext('2d');
      this.hudTex = new THREE.CanvasTexture(this.hudCanvas);

      // NormalBlending keeps aviation green vivid even against bright peach sunset sky!
      const glassMat = new THREE.MeshBasicMaterial({
        map: this.hudTex,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });

      const combiner = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.34), glassMat);
      combiner.position.set(0, 1.08, -3.30);
      combiner.rotation.x = -0.14;
      this.group.add(combiner);

      // Subtle dark emerald-tinted physical combiner glass pane so green symbology pops against bright dusk sky
      const glassBacking = new THREE.Mesh(
        new THREE.PlaneGeometry(0.44, 0.35),
        new THREE.MeshPhongMaterial({
          color: 0x06241a,
          specular: 0xa6ffd8,
          shininess: 160,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      );
      glassBacking.position.set(0, 1.08, -3.306);
      glassBacking.rotation.x = -0.14;
      this.group.add(glassBacking);
    }

    _buildMfdScreens() {
      const bezelMat = new THREE.MeshPhongMaterial({ color: 0x16191f, specular: 0x525a66, shininess: 55, flatShading: true });
      const btnMat = new THREE.MeshLambertMaterial({ color: 0x3b424d, flatShading: true });
      const glassGlintMat = new THREE.MeshPhongMaterial({
        color: 0xffffff,
        specular: 0xdbeeff,
        shininess: 160,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      });

      const makeMfd = (xPos, yPos, zPos, width, height, rotY) => {
        const holder = new THREE.Group();
        holder.position.set(xPos, yPos, zPos);
        holder.rotation.x = -0.22;
        holder.rotation.y = rotY;
        this.group.add(holder);

        // 3D beveled frame
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(width + 0.048, height + 0.048, 0.036), bezelMat);
        holder.add(bezel);

        // Tactical OSB pushbuttons around bezel edge
        for (let b = -1; b <= 1; b++) {
          const btnTop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.014), btnMat);
          btnTop.position.set(b * width * 0.28, height * 0.5 + 0.014, 0.02);
          holder.add(btnTop);
          const btnBot = btnTop.clone();
          btnBot.position.y = -height * 0.5 - 0.014;
          holder.add(btnBot);
        }

        // Backlit live canvas screen
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const tex = new THREE.CanvasTexture(canvas);

        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(width, height),
          new THREE.MeshBasicMaterial({ map: tex })
        );
        screen.position.z = 0.02;
        holder.add(screen);

        // Specular glass cover over screen
        const glint = new THREE.Mesh(new THREE.PlaneGeometry(width, height), glassGlintMat);
        glint.position.z = 0.023;
        holder.add(glint);

        return { canvas, ctx, tex };
      };

      // Left MFD: Tactical Radar & Waypoint Scope (sits cleanly below glareshield lip!)
      this.mfdLeft = makeMfd(-0.42, 0.66, -3.30, 0.30, 0.25, 0.16);
      // Center MFD: 3D-shaded Attitude Director Indicator (ADI Horizon Ball)
      this.mfdCenter = makeMfd(0.0, 0.66, -3.33, 0.32, 0.26, 0);
      // Right MFD: Engine / Fuel / Airframe Systems Schematic
      this.mfdRight = makeMfd(0.42, 0.66, -3.30, 0.30, 0.25, -0.16);
    }

    _buildStickAndThrottle() {
      const darkMat = new THREE.MeshPhongMaterial({ color: 0x20242c, shininess: 42, flatShading: true });
      const coralMat = new THREE.MeshLambertMaterial({ color: 0xe26243, flatShading: true });

      // Animated center flight stick
      this.stickPivot = new THREE.Group();
      this.stickPivot.position.set(0, 0.22, -2.92);
      this.group.add(this.stickPivot);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.34, 6), darkMat);
      shaft.position.y = 0.17;
      this.stickPivot.add(shaft);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.065), darkMat);
      grip.position.y = 0.34;
      this.stickPivot.add(grip);
      const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.03, 0.03), coralMat);
      trigger.position.set(0, 0.37, -0.035);
      this.stickPivot.add(trigger);

      // Animated left-hand HOTAS throttle lever
      this.throttlePivot = new THREE.Group();
      this.throttlePivot.position.set(-0.52, 0.56, -2.98);
      this.group.add(this.throttlePivot);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.045, 0.085), darkMat);
      lever.position.y = 0.08;
      this.throttlePivot.add(lever);
    }

    setVisible(visible) {
      this.group.visible = visible;
    }

    update(dt, state, missionState, terrain) {
      if (!this.group.visible) return;
      this._clock += dt;

      // Animate HOTAS flight stick & throttle quadrant
      this.stickPivot.rotation.x = KD.lerp(this.stickPivot.rotation.x, -state.pitchInput * 0.28, dt * 14);
      this.stickPivot.rotation.z = KD.lerp(this.stickPivot.rotation.z, -state.rollInput * 0.32, dt * 14);
      this.throttlePivot.position.z = -2.84 - state.throttle * 0.26;

      // Update physical 3D warning annunciator lamps
      const blink = Math.sin(this._clock * 12) > 0;
      const setLamp = (key, active, flash) => {
        const a = this.annunciators[key];
        const lit = active && (!flash || blink);
        a.mat.color.setHex(lit ? a.onColor : 0x1d2128);
      };
      setLamp('stall', state.isStalling, true);
      setLamp('fuel', state.fuel < KD.FLIGHT.BINGO_FUEL_PCT, true);
      setLamp('gear', state.gear, false);
      setLamp('flaps', state.flaps, false);

      // Redraw live glass HUD & 3 backlit MFDs at ~30 FPS
      this._mfdTimer += dt;
      if (this._mfdTimer >= 0.033) {
        this._mfdTimer = 0;
        this._renderHudCombiner(state, missionState);
        this._renderMfdRadar(state, missionState, terrain);
        this._renderMfdAttitude(state);
        this._renderMfdSystems(state);
      }
    }

    _renderHudCombiner(state, missionState) {
      const ctx = this.hudCtx;
      const w = 512, h = 512;
      ctx.clearRect(0, 0, w, h);

      const green = state.isStalling && Math.sin(this._clock * 14) > 0 ? '#ff6247' : '#5effa4';
      ctx.strokeStyle = green;
      ctx.fillStyle = green;
      ctx.lineWidth = 4;
      ctx.font = 'bold 28px Consolas, monospace';

      // Heading tape at top
      const hdg = Math.round(state.headingDeg);
      ctx.textAlign = 'center';
      ctx.strokeRect(w / 2 - 48, 22, 96, 36);
      ctx.fillText(String(hdg).padStart(3, '0'), w / 2, 49);

      // Rotating horizon pitch ladder around center
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(state.rollRad);
      const pxPerDeg = 5.2;
      const pitchDeg = state.pitchRad * KD.RAD_TO_DEG;

      // Artificial horizon line
      const hy = pitchDeg * pxPerDeg;
      ctx.beginPath();
      ctx.moveTo(-135, hy);
      ctx.lineTo(-34, hy);
      ctx.moveTo(34, hy);
      ctx.lineTo(135, hy);
      ctx.stroke();

      // Pitch bars (+20 to -20)
      ctx.lineWidth = 2.4;
      ctx.font = 'bold 18px Consolas, monospace';
      for (let deg = -20; deg <= 20; deg += 10) {
        if (deg === 0) continue;
        const y = hy - deg * pxPerDeg;
        if (y < -150 || y > 150) continue;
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
        ctx.fillText(Math.abs(deg), -84, y + 6);
        ctx.fillText(Math.abs(deg), 84, y + 6);
      }
      ctx.restore();

      // Center Boresight Watermark & Flight Path Velocity Vector
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 + 12, 12, 0, Math.PI * 2);
      ctx.moveTo(w / 2 - 28, h / 2 + 12);
      ctx.lineTo(w / 2 - 12, h / 2 + 12);
      ctx.moveTo(w / 2 + 12, h / 2 + 12);
      ctx.lineTo(w / 2 + 28, h / 2 + 12);
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2, h / 2 - 12);
      ctx.stroke();

      // Left Airspeed box (KTS) & Right Altitude box (FT)
      ctx.font = 'bold 28px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.strokeRect(20, h / 2 - 22, 92, 42);
      ctx.fillText(String(Math.round(state.airspeedKts)), 104, h / 2 + 9);
      ctx.font = 'bold 16px Consolas, monospace';
      ctx.fillText('KTS', 104, h / 2 - 28);

      ctx.font = 'bold 28px Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.strokeRect(w - 118, h / 2 - 22, 98, 42);
      ctx.fillText(String(Math.round(state.altitudeFt)), w - 110, h / 2 + 9);
      ctx.font = 'bold 16px Consolas, monospace';
      ctx.fillText('ALT FT', w - 114, h / 2 - 28);

      // G-load & Mach readout bottom-left
      ctx.font = 'bold 20px Consolas, monospace';
      ctx.fillText(`G ${state.gLoad.toFixed(1)}`, 28, h - 54);
      ctx.fillText(`AOA ${state.aoaDeg.toFixed(0)}°`, 28, h - 26);

      // Weapon/Target lock status bottom-right
      ctx.textAlign = 'right';
      if (missionState && missionState.lockProgress > 0.05) {
        ctx.fillStyle = missionState.lockProgress >= 1 ? '#ffae42' : green;
        ctx.fillText(missionState.lockProgress >= 1 ? 'LOCK READY' : 'ACQUIRING', w - 24, h - 54);
      }
      ctx.fillStyle = green;
      ctx.fillText(`THR ${Math.round(state.throttle * 100)}%`, w - 24, h - 26);

      // Prominent STALL warning on HUD glass
      if (state.isStalling) {
        ctx.fillStyle = '#ff4b3e';
        ctx.font = 'bold 34px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('STALL — NOSE DOWN', w / 2, h - 98);
      }

      this.hudTex.needsUpdate = true;
    }

    _renderMfdRadar(state, missionState, terrain) {
      const ctx = this.mfdLeft.ctx;
      const w = 256, h = 256;
      const cx = 128, cy = 132, r = 98;

      ctx.fillStyle = '#071411';
      ctx.fillRect(0, 0, w, h);

      // Subtle CRT grid & concentric range rings
      ctx.strokeStyle = 'rgba(72, 240, 152, 0.25)';
      ctx.lineWidth = 1.5;
      for (const frac of [0.35, 0.68, 1.0]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * frac, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();

      // Rotating radar sweep phosphor wedge
      const sweep = (this._clock * 2.2) % (Math.PI * 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(sweep);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      grad.addColorStop(0, 'rgba(68, 255, 155, 0.32)');
      grad.addColorStop(1, 'rgba(68, 255, 155, 0.04)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -0.55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5effa8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
      ctx.restore();

      // Rotate relative to aircraft heading (heading-up tactical radar)
      const hdgRad = state.headingDeg * KD.DEG_TO_RAD;
      const rangeM = 2400;
      const toRadar = (wx, wz) => {
        const dx = wx - state.position.x;
        const dz = wz - state.position.z;
        // Forward vector in XZ for headingDeg: sin(h), -cos(h)
        const fwd = dx * Math.sin(hdgRad) - dz * Math.cos(hdgRad);
        const right = dx * Math.cos(hdgRad) + dz * Math.sin(hdgRad);
        return {
          x: cx + (right / rangeM) * r,
          y: cy - (fwd / rangeM) * r,
        };
      };

      // Draw island silhouettes
      if (terrain && terrain.islandSpecs) {
        ctx.fillStyle = 'rgba(42, 130, 95, 0.34)';
        for (const isl of terrain.islandSpecs) {
          const p = toRadar(isl.x, isl.z);
          if (Math.hypot(p.x - cx, p.y - cy) > r * 1.15) continue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, (isl.rx / rangeM) * r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Runway bar
      const rwA = toRadar(-410, 0);
      const rwB = toRadar(410, 0);
      ctx.strokeStyle = '#68d4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(rwA.x, rwA.y);
      ctx.lineTo(rwB.x, rwB.y);
      ctx.stroke();

      // Active target waypoint / drone blips
      if (missionState && missionState.radarContacts) {
        for (const c of missionState.radarContacts) {
          const p = toRadar(c.x, c.z);
          const dist = Math.hypot(p.x - cx, p.y - cy);
          const scale = dist > r - 6 ? (r - 6) / dist : 1;
          const px = cx + (p.x - cx) * scale;
          const py = cy + (p.y - cy) * scale;
          ctx.fillStyle = c.type === 'drone' ? '#ff5c4d' : c.type === 'runway' ? '#5ae2ff' : '#ffd24d';
          ctx.beginPath();
          ctx.arc(px, py, c.active ? 5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Ownship chevron
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 7);
      ctx.lineTo(cx - 5, cy + 6);
      ctx.lineTo(cx + 5, cy + 6);
      ctx.closePath();
      ctx.fill();

      // MFD Header
      ctx.fillStyle = '#5effa8';
      ctx.font = 'bold 15px Consolas, monospace';
      ctx.fillText('RDR 2.4KM', 10, 20);
      ctx.textAlign = 'right';
      ctx.fillText('HDG UP', w - 10, 20);
      ctx.textAlign = 'left';

      this.mfdLeft.tex.needsUpdate = true;
    }

    _renderMfdAttitude(state) {
      const ctx = this.mfdCenter.ctx;
      const w = 256, h = 256;
      const cx = 128, cy = 132, rad = 94;

      ctx.fillStyle = '#090f18';
      ctx.fillRect(0, 0, w, h);

      // Circular clipped 3D-shaded Attitude Director Indicator sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.clip();

      ctx.translate(cx, cy);
      ctx.rotate(state.rollRad);
      const pitchShift = KD.clamp(state.pitchRad * KD.RAD_TO_DEG * 2.8, -110, 110);

      // Sky & Ground hemispheres
      const skyGrad = ctx.createLinearGradient(0, -rad, 0, pitchShift);
      skyGrad.addColorStop(0, '#13498a');
      skyGrad.addColorStop(1, '#3694d6');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-160, -180, 320, 180 + pitchShift);

      const gndGrad = ctx.createLinearGradient(0, pitchShift, 0, rad);
      gndGrad.addColorStop(0, '#a66232');
      gndGrad.addColorStop(1, '#4a2614');
      ctx.fillStyle = gndGrad;
      ctx.fillRect(-160, pitchShift, 320, 180);

      // Horizon line & pitch ticks
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-140, pitchShift);
      ctx.lineTo(140, pitchShift);
      ctx.stroke();

      ctx.lineWidth = 1.8;
      for (let d = -30; d <= 30; d += 10) {
        if (d === 0) continue;
        const y = pitchShift - d * 2.8;
        const len = d % 20 === 0 ? 34 : 20;
        ctx.beginPath();
        ctx.moveTo(-len, y);
        ctx.lineTo(len, y);
        ctx.stroke();
      }
      ctx.restore();

      // Spherical shading vignette over ADI ball so it looks dimensional
      const sphereShade = ctx.createRadialGradient(cx - 22, cy - 26, 12, cx, cy, rad);
      sphereShade.addColorStop(0, 'rgba(255,255,255,0.18)');
      sphereShade.addColorStop(0.75, 'rgba(0,0,0,0)');
      sphereShade.addColorStop(1, 'rgba(0,0,0,0.62)');
      ctx.fillStyle = sphereShade;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();

      // Fixed amber aircraft boresight wings
      ctx.strokeStyle = '#ffbd3d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy);
      ctx.lineTo(cx - 14, cy);
      ctx.lineTo(cx - 14, cy + 8);
      ctx.moveTo(cx + 46, cy);
      ctx.lineTo(cx + 14, cy);
      ctx.lineTo(cx + 14, cy + 8);
      ctx.stroke();
      ctx.fillStyle = '#ffbd3d';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);

      // Outer bezel ring & labels
      ctx.strokeStyle = '#5effa8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#5effa8';
      ctx.font = 'bold 15px Consolas, monospace';
      ctx.fillText('ADI', 10, 20);
      ctx.textAlign = 'right';
      ctx.fillText(`VSI ${Math.round(state.verticalSpeedFpm)}`, w - 10, 20);
      ctx.textAlign = 'left';

      this.mfdCenter.tex.needsUpdate = true;
    }

    _renderMfdSystems(state) {
      const ctx = this.mfdRight.ctx;
      const w = 256, h = 256;

      ctx.fillStyle = '#081217';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#5effa8';
      ctx.font = 'bold 15px Consolas, monospace';
      ctx.fillText('ENG / AIRFRAME', 10, 20);

      // Top-down KF-24 schematic silhouette colored by airframe integrity
      const hpCol = state.health > 65 ? '#4cff9a' : state.health > 32 ? '#ffb83d' : '#ff4b3e';
      ctx.strokeStyle = hpCol;
      ctx.fillStyle = 'rgba(76, 255, 154, 0.14)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(76, 48);
      ctx.lineTo(86, 86);
      ctx.lineTo(130, 128);
      ctx.lineTo(128, 145);
      ctx.lineTo(88, 146);
      ctx.lineTo(94, 174);
      ctx.lineTo(76, 168);
      ctx.lineTo(58, 174);
      ctx.lineTo(64, 146);
      ctx.lineTo(24, 145);
      ctx.lineTo(22, 128);
      ctx.lineTo(66, 86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Integrity readout under jet schematic
      ctx.fillStyle = hpCol;
      ctx.font = 'bold 18px Consolas, monospace';
      ctx.fillText(`INT ${Math.round(state.health)}%`, 36, 204);

      // Right-hand vertical Engine Thrust & Fuel bars
      const drawBar = (x, label, pct, color) => {
        ctx.fillStyle = '#182b33';
        ctx.fillRect(x, 52, 28, 132);
        const fillH = Math.round(KD.clamp(pct, 0, 1) * 132);
        ctx.fillStyle = color;
        ctx.fillRect(x, 184 - fillH, 28, fillH);
        ctx.strokeStyle = '#4e7c85';
        ctx.strokeRect(x, 52, 28, 132);
        ctx.fillStyle = '#d4f5e4';
        ctx.font = 'bold 13px Consolas, monospace';
        ctx.fillText(label, x - 2, 204);
      };

      const thrColor = state.throttle > 0.8 ? '#ff8833' : '#4eff9e';
      const fuelColor = state.fuel < KD.FLIGHT.BINGO_FUEL_PCT ? '#ff4b3e' : '#45d4ff';
      drawBar(156, 'THR', state.throttle, thrColor);
      drawBar(204, 'FUEL', state.fuel / 100, fuelColor);

      // Gear & Flaps status pills at bottom
      ctx.font = 'bold 14px Consolas, monospace';
      ctx.fillStyle = state.gear ? '#4eff9e' : '#4e6770';
      ctx.fillText(state.gear ? '[GEAR DN]' : '[GEAR UP]', 14, 238);
      ctx.fillStyle = state.flaps ? '#45d4ff' : '#4e6770';
      ctx.fillText(state.flaps ? '[FLAPS DN]' : '[FLAPS UP]', 132, 238);

      this.mfdRight.tex.needsUpdate = true;
    }
  }

  KD.CockpitView = CockpitView;
})(window);
