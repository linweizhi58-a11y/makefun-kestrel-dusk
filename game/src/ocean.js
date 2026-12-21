/**
 * KESTREL DUSK — Low-Poly Faceted Shimmering Ocean
 * GPU-displaced flat-shaded triangular waves with sunset sun-path glints and Fresnel horizon blend.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  class OceanSystem {
    constructor(scene) {
      this.scene = scene;
      this.time = 0;
      this._buildOcean();
      this.applyTheme(KD.THEMES.dusk);
    }

    _buildOcean() {
      const size = KD.WORLD.OCEAN_SIZE;
      const segs = KD.WORLD.OCEAN_SEGMENTS;
      const geo = new THREE.PlaneGeometry(size, size, segs, segs);
      geo.rotateX(-Math.PI / 2);

      // Jitter interior vertices slightly on XZ so triangles look organic low-poly instead of rigid grid
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        if (Math.abs(x) < size * 0.48 && Math.abs(z) < size * 0.48) {
          const jx = (KD.hash2D(Math.round(x * 0.1), Math.round(z * 0.1)) - 0.5) * 46;
          const jz = (KD.hash2D(Math.round(x * 0.1) + 73, Math.round(z * 0.1) + 19) - 0.5) * 46;
          pos.setX(i, x + jx);
          pos.setZ(i, z + jz);
        }
      }

      // Island ellipses (x, z, rx, rz) for smooth turquoise coastal shoal gradient around every island!
      const islandUniforms = [
        new THREE.Vector4(0, 45, 690, 430),
        new THREE.Vector4(-940, -840, 640, 520),
        new THREE.Vector4(420, -1280, 520, 660),
        new THREE.Vector4(1290, -1160, 470, 640),
        new THREE.Vector4(1420, 680, 560, 420),
        new THREE.Vector4(-1240, 820, 610, 480),
        new THREE.Vector4(2050, -140, 430, 360),
        new THREE.Vector4(-1920, -220, 380, 320),
        new THREE.Vector4(240, 1580, 470, 340),
      ];

      this.uniforms = {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(-0.74, 0.21, -0.64).normalize() },
        uDeepColor: { value: new THREE.Color(0x264869) },
        uShallowColor: { value: new THREE.Color(0x4aa3a0) },
        uSpecColor: { value: new THREE.Color(0xffc67d) },
        uSkyHorizon: { value: new THREE.Color(0xf7b085) },
        uFogColor: { value: new THREE.Color(0xec9e84) },
        uFogDensity: { value: 0.000175 },
        uIslands: { value: islandUniforms },
      };

      const mat = new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: `
          uniform float uTime;
          varying vec3 vWorldPos;
          varying float vWaveH;

          void main() {
            vec3 p = position;
            // Calm, broad low-poly ocean swell creating clean reflective facets
            float w1 = sin(p.x * 0.010 + uTime * 0.95 + p.z * 0.006) * 1.45;
            float w2 = cos(p.z * 0.013 - uTime * 0.78 + p.x * 0.004) * 1.05;
            float w3 = sin((p.x - p.z) * 0.018 + uTime * 1.15) * 0.55;
            float distFade = 1.0 - smoothstep(3200.0, 8200.0, length(p.xz));
            p.y += (w1 + w2 + w3) * (0.35 + 0.65 * distFade);

            vWaveH = p.y;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uDeepColor;
          uniform vec3 uShallowColor;
          uniform vec3 uSpecColor;
          uniform vec3 uSkyHorizon;
          uniform vec3 uFogColor;
          uniform float uFogDensity;
          uniform vec4 uIslands[9];

          varying vec3 vWorldPos;
          varying float vWaveH;

          void main() {
            // Flat-shaded facet normal per triangle
            vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
            if (n.y < 0.0) n = -n;

            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            vec3 sunDir = normalize(uSunDir);

            // Compute smooth coastal shoal proximity around all 9 archipelago islands
            float minCoast = 9.0;
            for (int i = 0; i < 9; i++) {
              vec2 rel = (vWorldPos.xz - uIslands[i].xy) / uIslands[i].zw;
              float d = length(rel);
              if (d < minCoast) minCoast = d;
            }
            float coastalShoal = 1.0 - smoothstep(0.92, 1.48, minCoast);
            float surfFoam = (1.0 - smoothstep(0.94, 1.09, minCoast)) * 0.24;

            // Turquoise coastal shallows grading smoothly out to deep twilight ocean
            float crest = smoothstep(-1.5, 2.2, vWaveH);
            vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(coastalShoal * 0.85 + crest * 0.16, 0.0, 1.0));
            baseCol = mix(baseCol, vec3(0.92, 0.94, 0.92), surfFoam);

            // Diffuse sunlight across triangular water facets
            float ndl = max(dot(n, sunDir), 0.0);
            vec3 col = baseCol * (0.58 + 0.62 * ndl);

            // Luminous peach-gold Fresnel reflection of dusk sky
            float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 2.6);
            col = mix(col, uSkyHorizon * 0.90, clamp(fresnel * 0.68, 0.0, 0.72));

            // Crisp golden-cream sun-path facet shimmer
            vec3 halfVec = normalize(sunDir + viewDir);
            float specTight = pow(max(dot(n, halfVec), 0.0), 42.0) * 1.40;
            float specBroad = pow(max(dot(n, halfVec), 0.0), 8.0) * 0.42;
            col += uSpecColor * (specTight + specBroad);

            // Exponential atmospheric perspective seamless into horizon
            float dist = length(vWorldPos - cameraPosition);
            float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
            col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });

      this.mesh = new THREE.Mesh(geo, mat);
      this.mesh.position.y = KD.WORLD.SEA_LEVEL;
      this.mesh.receiveShadow = false;
      this.mesh.name = 'LowPolyOcean';
      this.scene.add(this.mesh);
    }

    applyTheme(theme) {
      this.uniforms.uSunDir.value.set(theme.sunDir[0], theme.sunDir[1], theme.sunDir[2]).normalize();
      this.uniforms.uDeepColor.value.setHex(theme.oceanDeep);
      this.uniforms.uShallowColor.value.setHex(theme.oceanShallow);
      this.uniforms.uSpecColor.value.setHex(theme.oceanSpecular);
      this.uniforms.uSkyHorizon.value.setHex(theme.skyHorizon);
      this.uniforms.uFogColor.value.setHex(theme.fogColor);
      this.uniforms.uFogDensity.value = theme.fogDensity;
    }

    update(dt) {
      this.time += dt;
      this.uniforms.uTime.value = this.time;
    }
  }

  KD.OceanSystem = OceanSystem;
})(window);
