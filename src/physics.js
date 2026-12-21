/**
 * KESTREL DUSK — Aerodynamic Flight Physics, Stall Model, Fuel & Landing Evaluation
 * Rewards throttle/turn energy discipline, simulates stalls, flaps/gear drag,
 * crosswind turbulence, tiered airframe damage, and graded Cape Vernal runway landings.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  class FlightPhysics {
    constructor(terrain) {
      this.terrain = terrain;
      this.state = this._createDefaultState();

      // Reusable temp vectors to avoid GC pressure in the 60fps loop
      this._fwd = new THREE.Vector3();
      this._up = new THREE.Vector3();
      this._right = new THREE.Vector3();
      this._qDelta = new THREE.Quaternion();
      this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
      this._wind = new THREE.Vector3();
      this._prevVel = new THREE.Vector3();
      this._lastDamageTime = -10;
      this._clock = 0;
    }

    _createDefaultState() {
      return {
        position: new THREE.Vector3(-1200, 190, 220),
        quaternion: new THREE.Quaternion(),
        velocity: new THREE.Vector3(0, 0, -130),
        speedMps: 135,
        airspeedKts: 262,
        altitudeM: 190,
        altitudeFt: 623,
        aglM: 190,
        headingDeg: 90,
        pitchRad: 0,
        rollRad: 0,
        aoaDeg: 2.0,
        gLoad: 1.0,
        verticalSpeedFpm: 0,
        throttle: 0.72,
        fuel: 100,
        health: 100,
        flaps: false,
        gear: false,
        brakes: false,
        isStalling: false,
        isAfterburner: false,
        bingoFuel: false,
        overspeedWarn: false,
        pullUpWarn: false,
        onGround: false,
        onRunway: false,
        crashed: false,
        crashReason: '',
        landed: false,
        touchdownStats: null,
        pitchInput: 0,
        rollInput: 0,
        yawInput: 0,
        buffetAmount: 0,
      };
    }

    reset(spawn) {
      const s = this.state;
      s.position.set(spawn.x, spawn.y, spawn.z);
      const yawRad = -(spawn.headingDeg - 0) * KD.DEG_TO_RAD;
      // Local forward is -Z; heading 0 = North (-Z), 90 = East (+X), 180 = South (+Z), 270 = West (-X)
      const euler = new THREE.Euler(
        (spawn.pitchDeg || 0) * KD.DEG_TO_RAD,
        yawRad,
        (spawn.rollDeg || 0) * KD.DEG_TO_RAD,
        'YXZ'
      );
      s.quaternion.setFromEuler(euler);

      const spdMps = (spawn.speedKts || 255) * KD.KTS_TO_MPS;
      this._fwd.set(0, 0, -1).applyQuaternion(s.quaternion);
      s.velocity.copy(this._fwd).multiplyScalar(spdMps);
      s.speedMps = spdMps;
      s.airspeedKts = spawn.speedKts || 255;

      s.throttle = spawn.throttle !== undefined ? spawn.throttle : 0.72;
      s.fuel = spawn.fuel !== undefined ? spawn.fuel : 100;
      s.health = 100;
      s.flaps = !!spawn.flaps;
      s.gear = !!spawn.gear;
      s.brakes = false;
      s.isStalling = false;
      s.isAfterburner = s.throttle > 0.8;
      s.bingoFuel = s.fuel <= KD.FLIGHT.BINGO_FUEL_PCT;
      s.overspeedWarn = false;
      s.pullUpWarn = false;
      s.onGround = !!spawn.onGround;
      s.onRunway = !!spawn.onGround;
      s.crashed = false;
      s.crashReason = '';
      s.landed = false;
      s.touchdownStats = null;
      s.pitchInput = 0;
      s.rollInput = 0;
      s.yawInput = 0;
      s.buffetAmount = 0;
      this._prevVel.copy(s.velocity);
      this._lastDamageTime = -10;
      this._syncTelemetry(0.016);
    }

    /**
     * Advance aerodynamics, fuel consumption, stall buffet, crosswinds, and runway/terrain contact.
     * Returns an array of discrete gameplay events (damage, stall, touchdown, crash, etc.).
     */
    update(dt, controls, theme) {
      const events = [];
      const s = this.state;
      if (s.crashed || s.landed) return events;

      this._clock += dt;
      const F = KD.FLIGHT;

      // 1. Throttle control (Shift / Ctrl / wheel)
      if (controls.throttleDelta !== 0) {
        s.throttle = KD.clamp(s.throttle + controls.throttleDelta * dt * 0.68, 0, 1);
      }
      s.brakes = !!controls.brakes;

      // Smooth control inputs
      s.pitchInput = KD.lerp(s.pitchInput, controls.pitch, dt * 11);
      s.rollInput = KD.lerp(s.rollInput, controls.roll, dt * 12);
      s.yawInput = KD.lerp(s.yawInput, controls.yaw, dt * 10);

      // Extract aircraft basis vectors
      this._fwd.set(0, 0, -1).applyQuaternion(s.quaternion);
      this._up.set(0, 1, 0).applyQuaternion(s.quaternion);
      this._right.set(1, 0, 0).applyQuaternion(s.quaternion);

      // 2. Fuel burn (punishes careless full-AB, rewards smart throttle management!)
      const activeThrottle = s.fuel > 0 ? s.throttle : 0;
      s.isAfterburner = activeThrottle > 0.8;
      let burnRate = F.BASE_FUEL_BURN;
      if (activeThrottle <= 0.8) {
        burnRate = KD.lerp(F.BASE_FUEL_BURN, F.MIL_FUEL_BURN, activeThrottle / 0.8);
      } else {
        burnRate = KD.lerp(F.MIL_FUEL_BURN, F.AB_FUEL_BURN, (activeThrottle - 0.8) / 0.2);
      }
      if (s.fuel > 0) {
        s.fuel = Math.max(0, s.fuel - burnRate * dt);
        if (s.fuel <= F.BINGO_FUEL_PCT && !s.bingoFuel) {
          s.bingoFuel = true;
          events.push({ type: 'bingo_fuel' });
        }
        if (s.fuel <= 0) {
          events.push({ type: 'fuel_empty' });
        }
      }

      // 3. Control authority scales with dynamic pressure (sluggish near stall, razor crisp at cruise)
      const stallKts = s.flaps ? F.STALL_SPEED_FLAPS_KTS : F.STALL_SPEED_KTS;
      const auth = KD.clamp((s.airspeedKts - 45) / 150, 0.22, 1.15);

      if (s.onGround) {
        // Ground rollout steering & rotation physics
        const steerYaw = (-s.rollInput * 0.45 + s.yawInput * 0.75) * KD.clamp(s.airspeedKts / 90, 0.15, 1.0);
        const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), steerYaw * dt * 0.85);
        s.quaternion.premultiply(qYaw);

        // Allow pitch-up rotation for takeoff above 110 KTS
        if (s.airspeedKts > 105 && s.pitchInput > 0.08) {
          this._qDelta.setFromAxisAngle(new THREE.Vector3(1, 0, 0), s.pitchInput * 0.65 * dt);
          s.quaternion.multiply(this._qDelta);
        } else {
          // Keep wings level on tarmac
          this._euler.setFromQuaternion(s.quaternion, 'YXZ');
          this._euler.z = KD.lerp(this._euler.z, 0, dt * 8);
          this._euler.x = KD.lerp(this._euler.x, 0, dt * 6);
          s.quaternion.setFromEuler(this._euler);
        }
      } else {
        // Airborne rotational kinematics
        const pitchRate = s.pitchInput * F.PITCH_RATE * auth;
        const rollRate = -s.rollInput * F.ROLL_RATE * auth;
        // Coordinated turn yaw from bank + manual rudder
        const bankTurnYaw = Math.sin(s.rollRad) * 0.36 * KD.clamp(s.airspeedKts / 240, 0.3, 1.0);
        const yawRate = s.yawInput * F.YAW_RATE * auth + bankTurnYaw;

        this._qDelta.setFromEuler(new THREE.Euler(pitchRate * dt, yawRate * dt, rollRate * dt, 'YXZ'));
        s.quaternion.multiply(this._qDelta);
        s.quaternion.normalize();
      }

      // Refresh basis vectors after rotation
      this._fwd.set(0, 0, -1).applyQuaternion(s.quaternion);
      this._up.set(0, 1, 0).applyQuaternion(s.quaternion);
      this._right.set(1, 0, 0).applyQuaternion(s.quaternion);

      // 4. Stall detection (low airspeed + high nose attitude or steep AoA)
      const prevStall = s.isStalling;
      const pitchDeg = Math.asin(KD.clamp(this._fwd.y, -1, 1)) * KD.RAD_TO_DEG;
      const speedMargin = s.airspeedKts - stallKts;
      s.isStalling = !s.onGround && (speedMargin < 0 || (speedMargin < 18 && pitchDeg > 16 && s.pitchInput > 0.2));
      if (s.isStalling && !prevStall) {
        events.push({ type: 'stall_enter' });
      }

      // Apply realistic stall buffet & natural nose-drop recovery tendency
      if (s.isStalling) {
        s.buffetAmount = KD.lerp(s.buffetAmount, 1.0, dt * 6);
        const dropRate = KD.clamp((stallKts - s.airspeedKts + 16) * 0.012, 0.14, 0.65);
        const wingDrop = Math.sin(this._clock * 5.7) * 0.25;
        this._qDelta.setFromEuler(new THREE.Euler(-dropRate * dt, 0, wingDrop * dt, 'YXZ'));
        s.quaternion.multiply(this._qDelta);
        s.quaternion.normalize();
      } else {
        const highGBuffet = Math.max(0, (s.gLoad - 3.6) * 0.22);
        s.buffetAmount = KD.lerp(s.buffetAmount, highGBuffet, dt * 6);
      }

      // 5. Thrust, Parasitic Drag, Induced Turn Drag, Gravity & Lift
      let thrustAccel = 0;
      if (activeThrottle <= 0.8) {
        thrustAccel = (activeThrottle / 0.8) * F.MAX_THRUST_ACCEL;
      } else {
        thrustAccel = F.MAX_THRUST_ACCEL + ((activeThrottle - 0.8) / 0.2) * F.AB_THRUST_BONUS;
      }

      // Parasitic + configuration drag (flaps, gear, airbrake)
      const baseDragCoeff = 0.00072;
      const flapDrag = s.flaps ? 0.00048 : 0;
      const gearDrag = s.gear ? 0.00038 : 0;
      const brakeDrag = s.brakes ? (s.onGround ? 0.0045 : 0.00085) : 0;
      // Induced drag penalizes sloppy sustained high-G pulls (rewards turn discipline!)
      const turnDrag = Math.max(0, Math.abs(s.gLoad) - 1.2) * 0.00024;
      const totalDragCoeff = baseDragCoeff + flapDrag + gearDrag + brakeDrag + turnDrag;

      // Forward speed along nose + gravity component
      const currentSpd = s.onGround ? s.velocity.length() : Math.max(5, s.velocity.length());
      const gravityAlongFwd = -F.GRAVITY * this._fwd.y * 1.45;
      const dragAccel = totalDragCoeff * currentSpd * currentSpd;
      const rollingFriction = s.onGround ? (s.brakes ? 32.0 : 5.5) : 0;

      let newSpd = currentSpd + (thrustAccel + gravityAlongFwd - dragAccel - rollingFriction) * dt;
      newSpd = KD.clamp(newSpd, s.onGround ? 0 : 28, F.MAX_AB_SPEED_KTS * KD.KTS_TO_MPS);

      // Blend velocity vector toward aircraft nose (high speed tracks tightly, stall mushes/sinks)
      const alignRate = s.onGround ? 12.0 : s.isStalling ? 1.55 : (3.6 + (s.flaps ? 0.9 : 0));
      const targetVel = this._fwd.clone().multiplyScalar(newSpd);

      // Aerodynamic lift vs gravity sink when airborne
      if (!s.onGround) {
        const liftRatio = KD.clamp(
          Math.pow(s.airspeedKts / (s.flaps ? 105 : 132), 1.85),
          0,
          1.15
        );
        const sink = (1.0 - Math.min(1.0, liftRatio)) * F.GRAVITY * 1.55;
        targetVel.y -= sink * dt * 12;
      }

      // Atmospheric crosswind & turbulence (strongest in Night Recon sortie!)
      if (theme && !s.onGround) {
        const gust = Math.sin(this._clock * 1.35) * Math.cos(this._clock * 0.71) * theme.gustStrength;
        this._wind.set(theme.windVec[0] + gust, Math.sin(this._clock * 2.1) * theme.gustStrength * 0.25, theme.windVec[2] - gust * 0.6);
        targetVel.addScaledVector(this._wind, 0.35);
      }

      s.velocity.lerp(targetVel, KD.clamp(alignRate * dt, 0, 1));
      if (s.onGround) {
        s.velocity.y = Math.max(0, s.velocity.y);
      }

      // Integrate position
      s.position.addScaledVector(s.velocity, dt);

      // Ceiling & soft world perimeter turnback guidance
      if (s.position.y > KD.WORLD.CEILING_M) {
        s.position.y = KD.WORLD.CEILING_M;
        if (s.velocity.y > 0) s.velocity.y *= 0.5;
      }
      const distFromOrigin = Math.hypot(s.position.x, s.position.z);
      if (distFromOrigin > KD.WORLD.BOUNDARY_RADIUS) {
        const pullScale = KD.WORLD.BOUNDARY_RADIUS / distFromOrigin;
        s.position.x *= pullScale;
        s.position.z *= pullScale;
      }

      // Overspeed gear/flaps airframe stress warning
      const flapsOver = s.flaps && s.airspeedKts > F.FLAPS_OVERSPEED_KTS;
      const gearOver = s.gear && s.airspeedKts > F.GEAR_OVERSPEED_KTS;
      s.overspeedWarn = flapsOver || gearOver;
      if (s.overspeedWarn) {
        s.health = Math.max(10, s.health - 3.2 * dt);
        s.buffetAmount = Math.max(s.buffetAmount, 0.45);
      }

      // 6. Terrain, Ocean & Runway Contact / Landing Evaluation
      this._handleSurfaceContact(dt, events);

      // 7. Update derived telemetry (KTS, FT, HDG, G-Load, AoA, VSI)
      this._syncTelemetry(dt);

      return events;
    }

    _handleSurfaceContact(dt, events) {
      const s = this.state;
      const rw = KD.WORLD.RUNWAY;
      const groundH = Math.max(KD.WORLD.SEA_LEVEL, this.terrain.getHeightAt(s.position.x, s.position.z));
      const wheelClearance = s.gear ? 1.85 : 0.95;

      // Check if within Cape Vernal Runway footprint
      const inRunwayX = Math.abs(s.position.x - rw.CENTER_X) <= rw.LENGTH * 0.5;
      const inRunwayZ = Math.abs(s.position.z - rw.CENTER_Z) <= rw.WIDTH * 0.5 + 3;
      const isOverRunway = inRunwayX && inRunwayZ;
      const surfaceY = isOverRunway ? rw.ELEVATION + 0.35 : groundH;

      s.aglM = Math.max(0, s.position.y - surfaceY);
      s.pullUpWarn = !s.onGround && !isOverRunway && s.aglM < 55 && s.velocity.y < -12;

      const contactTol = s.onGround ? 0.35 : 0.0;
      if (s.position.y - wheelClearance <= surfaceY + contactTol) {
        const overWater = groundH <= KD.WORLD.SEA_LEVEL + 0.1 && !isOverRunway;
        const descentMps = -s.velocity.y;
        const descentFpm = descentMps * KD.M_TO_FT * 60;
        const absRollDeg = Math.abs(s.rollRad * KD.RAD_TO_DEG);
        const pitchDeg = s.pitchRad * KD.RAD_TO_DEG;

        // Water impact
        if (overWater) {
          this._triggerCrash('WATER IMPACT', events);
          return;
        }

        // Runway Touchdown & Rollout
        if (isOverRunway) {
          if (!s.onGround) {
            // First touchdown! Check gear, attitude & sink rate
            if (!s.gear) {
              if (descentMps > 8 || s.airspeedKts > 165) {
                this._triggerCrash('GEAR-UP RUNWAY IMPACT', events);
                return;
              }
              this._applyDamage(35, events, 'GEAR-UP BELLY SCRAPE');
            }

            if (absRollDeg > 24 || pitchDeg < -10 || descentMps > 16.5) {
              this._triggerCrash('HARD RUNWAY IMPACT', events);
              return;
            }

            // Record graded touchdown metrics!
            const centerErrM = Math.abs(s.position.z - rw.CENTER_Z);
            // Alignment with runway 09 (90 deg) or 27 (270 deg)
            const hdgErr09 = Math.abs(((s.headingDeg - 90 + 540) % 360) - 180);
            const hdgErr27 = Math.abs(((s.headingDeg - 270 + 540) % 360) - 180);
            const hdgErrDeg = Math.min(hdgErr09, hdgErr27);

            let hardDmg = 0;
            if (descentFpm > 520) {
              hardDmg = Math.round(KD.clamp((descentFpm - 480) * 0.045, 8, 34));
              this._applyDamage(hardDmg, events, 'HARD LANDING');
            }

            s.touchdownStats = {
              fpm: Math.round(Math.max(25, descentFpm)),
              centerlineM: Number(centerErrM.toFixed(1)),
              headingErrDeg: Number(hdgErrDeg.toFixed(1)),
              rollDeg: Number(absRollDeg.toFixed(1)),
              airspeedKts: Math.round(s.airspeedKts),
              gearDown: s.gear,
            };
            events.push({ type: 'touchdown', stats: s.touchdownStats });
          }

          s.onGround = true;
          s.onRunway = true;
          s.position.y = surfaceY + wheelClearance;
          if (s.velocity.y < 0) s.velocity.y = 0;

          // Lift off if accelerating past 125 KTS with positive nose pitch
          if (s.airspeedKts > 125 && pitchDeg > 5.5 && s.throttle > 0.65) {
            s.onGround = false;
            s.onRunway = false;
            s.position.y += 0.6;
            s.velocity.y = 6.5;
            events.push({ type: 'takeoff' });
            return;
          }

          // Completed safe rollout stop on runway!
          if (s.touchdownStats && s.airspeedKts < 18 && s.throttle < 0.25) {
            s.velocity.multiplyScalar(0.85);
            if (s.airspeedKts < 8) {
              s.landed = true;
              s.touchdownStats.grade = this._computeLandingGrade(s.touchdownStats);
              events.push({ type: 'landed_complete', stats: s.touchdownStats });
            }
          }
          return;
        }

        // Off-runway terrain graze vs fatal impact
        if (descentMps < 11 && absRollDeg < 32 && s.health > 28 && this._clock - this._lastDamageTime > 0.8) {
          // Grazing scrape! Bounce aircraft gently upward with damage penalty
          this._applyDamage(Math.round(18 + descentMps * 1.8), events, 'TERRAIN GRAZE');
          s.position.y = surfaceY + wheelClearance + 2.5;
          s.velocity.y = Math.max(12, Math.abs(s.velocity.y) * 0.45);
          // Pitch nose slightly up out of scrape
          this._qDelta.setFromEuler(new THREE.Euler(0.18, 0, 0, 'YXZ'));
          s.quaternion.multiply(this._qDelta);
        } else {
          this._triggerCrash('TERRAIN IMPACT', events);
        }
      } else {
        s.onGround = false;
        s.onRunway = false;
      }
    }

    _computeLandingGrade(stats) {
      let pts = 100;
      if (stats.fpm > 240) pts -= (stats.fpm - 240) * 0.08;
      if (stats.centerlineM > 4) pts -= (stats.centerlineM - 4) * 2.2;
      if (stats.headingErrDeg > 4) pts -= (stats.headingErrDeg - 4) * 1.8;
      if (stats.rollDeg > 4) pts -= (stats.rollDeg - 4) * 2.0;
      if (!stats.gearDown) pts -= 40;
      pts = KD.clamp(Math.round(pts), 0, 100);
      const letter = pts >= 88 ? 'S' : pts >= 74 ? 'A' : pts >= 56 ? 'B' : 'C';
      return { score: pts, letter };
    }

    _applyDamage(amount, events, reason) {
      const s = this.state;
      this._lastDamageTime = this._clock;
      s.health = Math.max(0, s.health - amount);
      events.push({ type: 'damage', amount, reason });
      if (s.health <= 0) {
        this._triggerCrash(reason || 'AIRFRAME FAILURE', events);
      }
    }

    _triggerCrash(reason, events) {
      const s = this.state;
      if (s.crashed) return;
      s.crashed = true;
      s.health = 0;
      s.crashReason = reason;
      s.velocity.set(0, 0, 0);
      events.push({ type: 'crash', reason });
    }

    _syncTelemetry(dt) {
      const s = this.state;
      s.speedMps = s.velocity.length();
      s.airspeedKts = s.speedMps * KD.MPS_TO_KTS;
      s.altitudeM = Math.max(0, s.position.y);
      s.altitudeFt = s.altitudeM * KD.M_TO_FT;
      s.verticalSpeedFpm = s.velocity.y * KD.M_TO_FT * 60;

      // Heading (0 = North -Z, 90 = East +X, 180 = South +Z, 270 = West -X)
      this._fwd.set(0, 0, -1).applyQuaternion(s.quaternion);
      this._up.set(0, 1, 0).applyQuaternion(s.quaternion);
      this._right.set(1, 0, 0).applyQuaternion(s.quaternion);

      let hdg = Math.atan2(this._fwd.x, -this._fwd.z) * KD.RAD_TO_DEG;
      if (hdg < 0) hdg += 360;
      s.headingDeg = hdg;

      s.pitchRad = Math.asin(KD.clamp(this._fwd.y, -1, 1));
      s.rollRad = Math.atan2(this._right.y, this._up.y);

      // Angle of Attack (deg) between aircraft forward and velocity vector
      if (s.speedMps > 12) {
        const velNorm = s.velocity.clone().divideScalar(s.speedMps);
        const dotUp = velNorm.dot(this._up);
        s.aoaDeg = KD.clamp(-Math.asin(KD.clamp(dotUp, -1, 1)) * KD.RAD_TO_DEG + 2.2, -14, 28);
      } else {
        s.aoaDeg = 0;
      }

      // Compute smoothed vertical G-load
      if (dt > 0.001) {
        const acc = s.velocity.clone().sub(this._prevVel).divideScalar(dt);
        const liftAcc = acc.dot(this._up) + KD.FLIGHT.GRAVITY * this._up.y;
        const instG = KD.clamp(liftAcc / KD.FLIGHT.GRAVITY, -2.5, 8.5);
        s.gLoad = KD.lerp(s.gLoad, instG, Math.min(1, dt * 8));
      }
      this._prevVel.copy(s.velocity);
    }
  }

  KD.FlightPhysics = FlightPhysics;
})(window);
