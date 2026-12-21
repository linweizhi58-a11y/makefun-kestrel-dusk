/**
 * KESTREL DUSK — Desktop Avionics HUD, Target Brackets & Screen Overlays
 * Clean, high-contrast English instrumentation readable even at 1/4 thumbnail size:
 * - Top-center 3-cell strip: AIRSPEED / ALTITUDE / HEADING
 * - Top-left mission card + circular radar minimap
 * - Center target reticle / lock bracket + STALL warning ("STALL — ease the nose down")
 * - Right vertical throttle bar (IDLE / MIL / AB) + FLAPS/GEAR pills
 * - Bottom-right FUEL & AIRFRAME bars
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  function headingCardinal(deg) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(((deg % 360) / 45)) % 8];
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  class HudController {
    constructor(callbacks) {
      this.cb = callbacks;
      this.radar = new KD.RadarRenderer(document.getElementById('radar-canvas'));

      // Cache DOM references
      this.el = {
        hudLayer: document.getElementById('hud-layer'),
        valAirspeed: document.getElementById('val-airspeed'),
        valAltitude: document.getElementById('val-altitude'),
        valHeading: document.getElementById('val-heading'),
        valHeadingDir: document.getElementById('val-heading-dir'),
        missionCode: document.getElementById('mission-code'),
        missionTitle: document.getElementById('mission-title'),
        missionDetail: document.getElementById('mission-detail'),
        missionScore: document.getElementById('mission-score'),
        missionTimer: document.getElementById('mission-timer'),
        banner: document.getElementById('hud-banner'),
        stallWarning: document.getElementById('stall-warning'),
        cautionStrip: document.getElementById('caution-strip'),
        throttleFill: document.getElementById('throttle-fill'),
        throttleVal: document.getElementById('throttle-val'),
        throttleMode: document.getElementById('throttle-mode'),
        pillFlaps: document.getElementById('pill-flaps'),
        pillGear: document.getElementById('pill-gear'),
        pillCam: document.getElementById('pill-cam'),
        fuelFill: document.getElementById('fuel-fill'),
        fuelVal: document.getElementById('fuel-val'),
        hullFill: document.getElementById('hull-fill'),
        hullVal: document.getElementById('hull-val'),
        targetBracket: document.getElementById('target-bracket'),
        targetLabel: document.getElementById('target-label'),
        targetDist: document.getElementById('target-dist'),
        lockRing: document.getElementById('lock-ring'),
        fpsCounter: document.getElementById('fps-counter'),

        // Overlays
        menuScreen: document.getElementById('screen-menu'),
        pauseScreen: document.getElementById('screen-pause'),
        debriefScreen: document.getElementById('screen-debrief'),
        crashScreen: document.getElementById('screen-crash'),
        debriefGrade: document.getElementById('debrief-grade'),
        debriefTitle: document.getElementById('debrief-title'),
        debriefGrid: document.getElementById('debrief-grid'),
        crashReason: document.getElementById('crash-reason'),
        crashSummary: document.getElementById('crash-summary'),
      };

      this._projVec = new THREE.Vector3();
      this._bindButtons();
    }

    _bindButtons() {
      // Sortie launch cards on title screen
      document.querySelectorAll('[data-sortie]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-sortie'));
          this.cb.onStartSortie(idx);
        });
      });

      document.getElementById('btn-resume').addEventListener('click', () => this.cb.onResume());
      document.getElementById('btn-restart-pause').addEventListener('click', () => this.cb.onRestart());
      document.getElementById('btn-menu-pause').addEventListener('click', () => this.cb.onReturnMenu());

      document.getElementById('btn-next-sortie').addEventListener('click', () => this.cb.onNextSortie());
      document.getElementById('btn-replay-debrief').addEventListener('click', () => this.cb.onRestart());
      document.getElementById('btn-menu-debrief').addEventListener('click', () => this.cb.onReturnMenu());

      document.getElementById('btn-retry-crash').addEventListener('click', () => this.cb.onRestart());
      document.getElementById('btn-menu-crash').addEventListener('click', () => this.cb.onReturnMenu());
    }

    setMode(mode) {
      // mode: 'MENU' | 'PLAYING' | 'PAUSED' | 'DEBRIEF' | 'CRASHED'
      this.el.menuScreen.classList.toggle('hidden', mode !== 'MENU');
      this.el.pauseScreen.classList.toggle('hidden', mode !== 'PAUSED');
      this.el.debriefScreen.classList.toggle('hidden', mode !== 'DEBRIEF');
      this.el.crashScreen.classList.toggle('hidden', mode !== 'CRASHED');
      this.el.hudLayer.classList.toggle('hidden', mode === 'MENU');
    }

    showDebrief(sortieDef, touchdownStats, scoreBreakdown, elapsedSec) {
      this.setMode('DEBRIEF');
      const grade = touchdownStats && touchdownStats.grade ? touchdownStats.grade.letter : 'A';
      this.el.debriefGrade.textContent = grade;
      this.el.debriefTitle.textContent = scoreBreakdown.rtbEmergency
        ? `${sortieDef.code} — EMERGENCY RTB SAFE`
        : `${sortieDef.code} — MISSION ACCOMPLISHED`;

      const rows = [
        ['TOUCHDOWN RATE', `${touchdownStats ? touchdownStats.fpm : 180} FPM`],
        ['CENTERLINE OFFSET', `${touchdownStats ? touchdownStats.centerlineM : 1.5} m`],
        ['LANDING SCORE', `+${scoreBreakdown.landingBonus}`],
        ['FUEL & HULL BONUS', `+${scoreBreakdown.fuelBonus + scoreBreakdown.hullBonus}`],
        ['FLIGHT TIME', formatTime(elapsedSec)],
        ['TOTAL SORTIE SCORE', String(scoreBreakdown.totalScore)],
      ];
      this.el.debriefGrid.innerHTML = rows
        .map(([k, v]) => `<div class="stat-row"><span>${k}</span><strong>${v}</strong></div>`)
        .join('');
    }

    showCrash(sortieDef, reason, missionState) {
      this.setMode('CRASHED');
      this.el.crashReason.textContent = reason || 'AIRFRAME LOST';
      this.el.crashSummary.textContent = `${sortieDef.code} · ${sortieDef.title} · Score ${missionState.score}`;
    }

    update(dt, state, missionState, sortieDef, terrain, camera, camMode, fps) {
      // Top-center 3-cell high-contrast telemetry strip
      this.el.valAirspeed.textContent = String(Math.round(state.airspeedKts)).padStart(3, '0');
      this.el.valAltitude.textContent = String(Math.round(state.altitudeFt)).padStart(4, '0');
      const hdg = Math.round(state.headingDeg) % 360;
      this.el.valHeading.textContent = String(hdg).padStart(3, '0');
      this.el.valHeadingDir.textContent = headingCardinal(hdg);

      // Top-left mission card
      this.el.missionCode.textContent = `${sortieDef.code} · ${sortieDef.title.toUpperCase()}`;
      this.el.missionTitle.textContent = missionState.objectiveTitle;
      this.el.missionDetail.textContent = missionState.objectiveDetail;
      this.el.missionScore.textContent = `SCORE ${missionState.score}`;
      if (missionState.timeRemainingSec !== null) {
        this.el.missionTimer.textContent = `T-${formatTime(missionState.timeRemainingSec)}`;
        this.el.missionTimer.classList.toggle('warn', missionState.timeRemainingSec < 25);
      } else {
        this.el.missionTimer.textContent = formatTime(missionState.elapsedSec);
        this.el.missionTimer.classList.remove('warn');
      }

      // Transient event banner
      if (missionState.bannerTimer > 0 && missionState.bannerText) {
        this.el.banner.textContent = missionState.bannerText;
        this.el.banner.classList.remove('hidden');
      } else {
        this.el.banner.classList.add('hidden');
      }

      // Prominent Stall Warning
      this.el.stallWarning.classList.toggle('hidden', !state.isStalling);

      // Dynamic Caution Pills
      const cautions = [];
      if (state.pullUpWarn) cautions.push('<span class="caution red">PULL UP</span>');
      if (state.bingoFuel) cautions.push(`<span class="caution amber">${state.fuel <= 0 ? 'ENGINE FLAMEOUT' : 'BINGO FUEL'}</span>`);
      if (state.overspeedWarn) cautions.push('<span class="caution amber">FLAPS/GEAR OVERSPEED</span>');
      if (missionState.lockProgress >= 0.85) cautions.push('<span class="caution green">RADAR LOCK — PRESS SPACE</span>');
      this.el.cautionStrip.innerHTML = cautions.join('');

      // Right-side vertical throttle gauge
      const thrPct = Math.round(state.throttle * 100);
      this.el.throttleFill.style.height = `${thrPct}%`;
      this.el.throttleFill.classList.toggle('ab', state.isAfterburner);
      this.el.throttleVal.textContent = `${thrPct}%`;
      this.el.throttleMode.textContent = state.fuel <= 0 ? 'OUT' : state.isAfterburner ? 'AB' : thrPct > 10 ? 'MIL' : 'IDLE';
      this.el.throttleMode.classList.toggle('ab', state.isAfterburner);

      // Configuration & camera pills
      this.el.pillFlaps.classList.toggle('active', state.flaps);
      this.el.pillGear.classList.toggle('active', state.gear);
      this.el.pillCam.textContent = camMode;

      // Bottom-right Fuel & Airframe status bars
      const fuelPct = Math.round(state.fuel);
      this.el.fuelFill.style.width = `${fuelPct}%`;
      this.el.fuelFill.classList.toggle('low', state.bingoFuel);
      this.el.fuelVal.textContent = `${fuelPct}%`;

      const hullPct = Math.round(state.health);
      this.el.hullFill.style.width = `${hullPct}%`;
      this.el.hullFill.classList.toggle('mid', hullPct <= 65 && hullPct > 32);
      this.el.hullFill.classList.toggle('low', hullPct <= 32);
      this.el.hullVal.textContent = `${hullPct}%`;

      // FPS badge (subtle top-right micro indicator)
      if (this.el.fpsCounter) {
        this.el.fpsCounter.textContent = `${Math.round(fps)} FPS`;
      }

      // Render circular tactical radar
      this.radar.render(dt, state, missionState, terrain);

      // Project active 3D target / drone diamond bracket onto screen
      this._updateTargetBracket(state, missionState, camera);
    }

    _updateTargetBracket(state, missionState, camera) {
      const targetPos = missionState.lockTarget ? missionState.lockTarget.pos : missionState.activeTargetPos;
      if (!targetPos) {
        this.el.targetBracket.classList.add('hidden');
        return;
      }

      this._projVec.copy(targetPos).project(camera);
      const isBehind = this._projVec.z > 1.0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      let sx = (this._projVec.x * 0.5 + 0.5) * vw;
      let sy = (-this._projVec.y * 0.5 + 0.5) * vh;

      if (isBehind) {
        sx = vw - sx;
        sy = vh - 76;
      }

      const margin = 68;
      sx = KD.clamp(sx, margin, vw - margin);
      sy = KD.clamp(sy, 108, vh - margin);

      const distM = Math.round(state.position.distanceTo(targetPos));
      const distStr = distM >= 1000 ? `${(distM / 1000).toFixed(1)} KM` : `${distM} M`;

      this.el.targetBracket.classList.remove('hidden');
      this.el.targetBracket.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px)`;
      this.el.targetLabel.textContent = missionState.lockTarget ? 'TARGET LOCK' : missionState.activeTargetLabel;
      this.el.targetDist.textContent = distStr;

      const locking = missionState.lockProgress > 0.08;
      this.el.targetBracket.classList.toggle('locking', locking);
      this.el.targetBracket.classList.toggle('locked', missionState.lockProgress >= 0.85);
      this.el.lockRing.style.opacity = locking ? '1' : '0';
      this.el.lockRing.style.transform = `scale(${(1.6 - missionState.lockProgress * 0.6).toFixed(2)})`;
    }
  }

  KD.HudController = HudController;
})(window);
