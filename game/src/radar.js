/**
 * KESTREL DUSK — Circular Tactical Radar Minimap Renderer
 * Heading-up phosphor sweep radar showing Solara Archipelago islands,
 * active gates, hostile target drones, and Cape Vernal Runway 09 alignment.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  class RadarRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.sweepAngle = 0;
      this.rangeM = 2500;
    }

    render(dt, state, missionState, terrain) {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.min(cx, cy) - 8;

      this.sweepAngle = (this.sweepAngle + dt * 2.15) % (Math.PI * 2);

      ctx.clearRect(0, 0, w, h);

      // Circular radar dark-emerald glass disc
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      bgGrad.addColorStop(0, 'rgba(13, 38, 36, 0.88)');
      bgGrad.addColorStop(1, 'rgba(7, 19, 22, 0.92)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Concentric tactical range rings & crosshairs
      ctx.strokeStyle = 'rgba(92, 240, 178, 0.22)';
      ctx.lineWidth = 1;
      for (const frac of [0.33, 0.66, 1.0]) {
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

      // Heading-up world -> radar projection
      const hdgRad = state.headingDeg * KD.DEG_TO_RAD;
      const sinH = Math.sin(hdgRad);
      const cosH = Math.cos(hdgRad);

      const project = (wx, wz) => {
        const dx = wx - state.position.x;
        const dz = wz - state.position.z;
        const fwd = dx * sinH - dz * cosH;
        const right = dx * cosH + dz * sinH;
        return {
          x: cx + (right / this.rangeM) * r,
          y: cy - (fwd / this.rangeM) * r,
        };
      };

      // Draw archipelago island topography contours
      if (terrain && terrain.islandSpecs) {
        ctx.fillStyle = 'rgba(74, 174, 138, 0.26)';
        ctx.strokeStyle = 'rgba(116, 232, 186, 0.36)';
        ctx.lineWidth = 1;
        for (const isl of terrain.islandSpecs) {
          const p = project(isl.x, isl.z);
          if (Math.hypot(p.x - cx, p.y - cy) > r + 48) continue;
          const radX = (isl.rx / this.rangeM) * r * 0.78;
          const radZ = (isl.rz / this.rangeM) * r * 0.78;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(-hdgRad);
          ctx.beginPath();
          ctx.ellipse(0, 0, radX, radZ, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw Cape Vernal Runway 09/27 strip
      const rw = KD.WORLD.RUNWAY;
      const rwWest = project(rw.CENTER_X - rw.LENGTH * 0.5, rw.CENTER_Z);
      const rwEast = project(rw.CENTER_X + rw.LENGTH * 0.5, rw.CENTER_Z);
      ctx.strokeStyle = '#6ce2ff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(rwWest.x, rwWest.y);
      ctx.lineTo(rwEast.x, rwEast.y);
      ctx.stroke();

      // Rotating radar sweep beam
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.sweepAngle);
      const sweepGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      sweepGrad.addColorStop(0, 'rgba(94, 255, 178, 0.36)');
      sweepGrad.addColorStop(1, 'rgba(94, 255, 178, 0.04)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -0.58, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 255, 198, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
      ctx.restore();

      // Plot mission contacts (rings, target drones, runway fix)
      if (missionState && missionState.radarContacts) {
        for (const c of missionState.radarContacts) {
          const p = project(c.x, c.z);
          const dx = p.x - cx;
          const dy = p.y - cy;
          const dist = Math.hypot(dx, dy);
          const clamped = dist > r - 7;
          const px = clamped ? cx + (dx / dist) * (r - 7) : p.x;
          const py = clamped ? cy + (dy / dist) * (r - 7) : p.y;

          if (c.type === 'drone') {
            // Hostile red diamond blip
            ctx.fillStyle = '#ff5247';
            ctx.beginPath();
            ctx.moveTo(px, py - 5);
            ctx.lineTo(px + 5, py);
            ctx.lineTo(px, py + 5);
            ctx.lineTo(px - 5, py);
            ctx.closePath();
            ctx.fill();
          } else if (c.type === 'runway') {
            ctx.fillStyle = '#5ee3ff';
            ctx.fillRect(px - 3, py - 3, 6, 6);
          } else {
            ctx.fillStyle = c.active ? '#ffd24d' : 'rgba(255, 210, 77, 0.45)';
            ctx.beginPath();
            ctx.arc(px, py, c.active ? 4.5 : 2.8, 0, Math.PI * 2);
            ctx.fill();
            if (c.active) {
              ctx.strokeStyle = '#fff1b3';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.arc(px, py, 7.5, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
      }

      // Ownship aircraft icon at center
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx - 5.5, cy + 5.5);
      ctx.lineTo(cx, cy + 2.5);
      ctx.lineTo(cx + 5.5, cy + 5.5);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Crisp outer compass ring & North indicator
      ctx.strokeStyle = 'rgba(130, 245, 195, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating 'N' cardinal marker on outer rim
      const nAngle = -hdgRad - Math.PI / 2;
      const nx = cx + Math.cos(nAngle) * (r + 1);
      const ny = cy + Math.sin(nAngle) * (r + 1);
      ctx.fillStyle = '#ff8a5b';
      ctx.beginPath();
      ctx.arc(nx, ny, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#11161c';
      ctx.font = 'bold 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', nx, ny + 0.5);
    }
  }

  KD.RadarRenderer = RadarRenderer;
})(window);
