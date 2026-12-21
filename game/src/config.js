/**
 * KESTREL DUSK — Global Configuration, Palettes & World Constants
 * Original low-poly tactical flight simulator.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  KD.VERSION = '1.0.0';
  KD.AIRCRAFT_NAME = 'KF-24 KESTREL';
  KD.CALLSIGN = 'KESTREL-01';
  KD.TAIL_NUMBER = 'KD-24';

  // Conversion constants
  KD.MPS_TO_KTS = 1.943844;
  KD.KTS_TO_MPS = 1 / 1.943844;
  KD.M_TO_FT = 3.28084;
  KD.FT_TO_M = 1 / 3.28084;
  KD.DEG_TO_RAD = Math.PI / 180;
  KD.RAD_TO_DEG = 180 / Math.PI;

  // World dimensions (meters)
  KD.WORLD = {
    TERRAIN_SIZE: 5400,
    TERRAIN_SEGMENTS: 132, // Large, crisp, clean low-poly facets (zero noisy gravel triangles + faster FPS!)
    OCEAN_SIZE: 18000,
    OCEAN_SEGMENTS: 140,
    SEA_LEVEL: 0,
    CEILING_M: 2200,
    BOUNDARY_RADIUS: 2950,
    RUNWAY: {
      CENTER_X: 0,
      CENTER_Z: 0,
      ELEVATION: 22.0,
      LENGTH: 820,
      WIDTH: 44,
      HEADING_DEG: 90, // Runway 09 faces +X (East), Runway 27 faces -X (West)
      LABEL_WEST: '09',
      LABEL_EAST: '27',
    },
  };

  // Visual atmosphere presets for the 3 distinct sorties
  KD.THEMES = {
    dusk: {
      id: 'dusk',
      name: 'Golden Dusk',
      sunDir: [-0.80, 0.22, -0.56], // Low golden backlit sun casting long warm island shadows
      skyZenith: 0xa47b93,          // Soft luminous dusty rose-lavender zenith
      skyMid: 0xe3a895,             // Creamy warm peach mid-sky
      skyHorizon: 0xffd7a3,         // Glowing apricot-gold horizon
      skyGlow: 0xfff0c4,            // Warm golden backlit sun haze
      sunColor: 0xffd599,
      sunIntensity: 1.65,
      hemiSky: 0xffd6bd,
      hemiGround: 0x5c4f69,
      hemiIntensity: 0.78,
      rimColor: 0xd4a4ba,
      rimIntensity: 0.42,
      fogColor: 0xedc0a6,           // Dreamy peach-apricot atmospheric haze
      fogDensity: 0.000175,
      oceanDeep: 0x455c72,          // Soft twilight steel-blue sea
      oceanShallow: 0x4b878c,       // Coastal lagoon turquoise
      oceanSpecular: 0xffe0a3,      // Golden-cream faceted water glint
      cloudLit: 0xffead6,           // Warm sunlit peach-cream facets
      cloudShade: 0xb08696,         // Soft mauve-rose cloud underside
      starOpacity: 0.08,
      nightLights: 0.45,
      windVec: [4.5, 0, -2.5],
      gustStrength: 1.5,
      rainDensity: 0,
    },
    canyon: {
      id: 'canyon',
      name: 'Crimson Late Dusk',
      sunDir: [0.74, 0.17, -0.65],
      skyZenith: 0x5e496e,
      skyMid: 0xc9767b,
      skyHorizon: 0xf7b280,
      skyGlow: 0xffe0a3,
      sunColor: 0xffb873,
      sunIntensity: 1.72,
      hemiSky: 0xffb996,
      hemiGround: 0x453552,
      hemiIntensity: 0.76,
      rimColor: 0xb884a8,
      rimIntensity: 0.44,
      fogColor: 0xe3987d,
      fogDensity: 0.000195,
      oceanDeep: 0x324863,
      oceanShallow: 0x3b767d,
      oceanSpecular: 0xffc17a,
      cloudLit: 0xffd3ad,
      cloudShade: 0x87627c,
      starOpacity: 0.28,
      nightLights: 0.72,
      windVec: [-6.0, 0, 4.0],
      gustStrength: 3.5,
      rainDensity: 0,
    },
    night: {
      id: 'night',
      name: 'Vespera Night Recon',
      sunDir: [-0.62, 0.34, -0.71], // Bright silver-blue moon
      skyZenith: 0x060b1a,
      skyMid: 0x111f3d,
      skyHorizon: 0x203558,
      skyGlow: 0x7ba4d9,
      sunColor: 0x8fb8f0,
      sunIntensity: 0.72,
      hemiSky: 0x29406e,
      hemiGround: 0x070d1a,
      hemiIntensity: 0.44,
      rimColor: 0x3c629e,
      rimIntensity: 0.32,
      fogColor: 0x101c33,
      fogDensity: 0.00023,
      oceanDeep: 0x061326,
      oceanShallow: 0x11324d,
      oceanSpecular: 0x8ec2ff,
      cloudLit: 0x3b537a,
      cloudShade: 0x131d33,
      starOpacity: 0.95,
      nightLights: 1.0,
      windVec: [11.5, 0, 8.5],
      gustStrength: 6.5,
      rainDensity: 1.0,
    },
  };

  // Flight physics tuning for KF-24 Kestrel
  KD.FLIGHT = {
    GRAVITY: 9.81,
    MIN_AIRSPEED_KTS: 65,
    STALL_SPEED_KTS: 118,
    STALL_SPEED_FLAPS_KTS: 94,
    CRUISE_SPEED_KTS: 265,
    MAX_MIL_SPEED_KTS: 375,
    MAX_AB_SPEED_KTS: 495,
    FLAPS_OVERSPEED_KTS: 225,
    GEAR_OVERSPEED_KTS: 245,
    PITCH_RATE: 1.42, // rad/s
    ROLL_RATE: 2.35,  // rad/s
    YAW_RATE: 0.72,   // rad/s
    MAX_THRUST_ACCEL: 34.0, // m/s^2 at military power
    AB_THRUST_BONUS: 24.0,  // extra m/s^2 in afterburner
    BASE_FUEL_BURN: 0.32,   // % per second at idle
    MIL_FUEL_BURN: 0.78,    // % per second at 80% throttle
    AB_FUEL_BURN: 2.65,     // % per second at full afterburner
    BINGO_FUEL_PCT: 22,
  };

  // Camera view modes
  KD.CAMERA_MODES = ['CHASE', 'COCKPIT', 'CINEMATIC'];

  // Deterministic pseudo-random generator for reproducible archipelago layout
  KD.createRng = function (seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Value noise + FBM helper for deterministic terrain sculpting
  KD.hash2D = function (ix, iz) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };

  KD.noise2D = function (x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = KD.hash2D(ix, iz);
    const b = KD.hash2D(ix + 1, iz);
    const c = KD.hash2D(ix, iz + 1);
    const d = KD.hash2D(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  };

  KD.fbm2D = function (x, z, octaves) {
    let value = 0;
    let amp = 0.5;
    let freq = 1.0;
    for (let i = 0; i < octaves; i++) {
      value += amp * (KD.noise2D(x * freq, z * freq) * 2 - 1);
      freq *= 2.04;
      amp *= 0.48;
    }
    return value;
  };

  KD.clamp = function (v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  };

  KD.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  KD.smoothstep = function (edge0, edge1, x) {
    const t = KD.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };
})(window);
