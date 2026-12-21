/**
 * KESTREL DUSK — Atmospheric Sky Dome, Sun/Moon Lighting, Polyhedral Clouds & Night Rain
 * Builds a unified flat-shaded low-poly dusk/night sky with crisp backlit cumulus formations.
 */
(function (global) {
  'use strict';

  const KD = (global.KestrelDusk = global.KestrelDusk || {});

  class SkySystem {
    constructor(scene) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.group.name = 'SkySystem';
      this.scene.add(this.group);

      this.sunDir = new THREE.Vector3(-0.74, 0.21, -0.64).normalize();
      this.cloudList = [];
      this.rainMesh = null;
      this.rainActive = false;

      this._buildLighting();
      this._buildSkyDome();
      this._buildStars();
      this._buildPolyhedralClouds();
      this._buildRain();
      this.applyTheme(KD.THEMES.dusk);
    }

    _buildLighting() {
      this.hemiLight = new THREE.HemisphereLight(0xffbfa0, 0x42385c, 0.95);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xffd28e, 1.85);
      this.sunLight.position.copy(this.sunDir).multiplyScalar(1200);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.camera.near = 200;
      this.sunLight.shadow.camera.far = 2600;
      const d = 160;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.scene.add(this.sunLight);
      this.scene.add(this.sunLight.target);

      // Cool twilight rim light from opposite horizon so dark facets stay crisp
      this.rimLight = new THREE.DirectionalLight(0xb082c4, 0.45);
      this.rimLight.position.set(700, 380, 650);
      this.scene.add(this.rimLight);
    }

    _buildSkyDome() {
      const geo = new THREE.SphereGeometry(12500, 32, 20);
      this.skyUniforms = {
        uZenith: { value: new THREE.Color(0x383a6e) },
        uMid: { value: new THREE.Color(0xc26e84) },
        uHorizon: { value: new THREE.Color(0xf7b085) },
        uGlow: { value: new THREE.Color(0xffe0a8) },
        uSunDir: { value: this.sunDir.clone() },
        uIsNight: { value: 0.0 },
      };

      const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uZenith;
          uniform vec3 uMid;
          uniform vec3 uHorizon;
          uniform vec3 uGlow;
          uniform vec3 uSunDir;
          uniform float uIsNight;
          varying vec3 vWorldDir;

          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = clamp(dir.y, -0.15, 1.0);

            // Multi-band luminous sunset / night gradient
            vec3 lowGrad = mix(uHorizon, uMid, smoothstep(0.0, 0.28, max(h, 0.0)));
            vec3 skyCol = mix(lowGrad, uZenith, smoothstep(0.22, 0.82, max(h, 0.0)));

            // Broad warm golden horizon scatter + directional backlit bloom
            float horizonBand = exp(-abs(h) * 6.5);
            float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);

            float mieWide = pow(sunAmt, 3.2) * 0.28;
            float mieTight = pow(sunAmt, 24.0) * 0.30;
            float discEdge = uIsNight > 0.5 ? 0.9991 : 0.9983;
            float sunDisc = smoothstep(discEdge, discEdge + 0.0008, sunAmt);

            skyCol += uGlow * (mieWide * (0.42 + 0.58 * horizonBand) + mieTight);
            skyCol = mix(skyCol, vec3(1.0, 0.96, 0.86), sunDisc * (uIsNight > 0.5 ? 0.9 : 0.82));

            // Below horizon tint matching luminous misty sea
            if (h < 0.0) {
              skyCol = mix(uHorizon, uMid * 0.75, smoothstep(0.0, -0.14, h));
            }

            gl_FragColor = vec4(skyCol, 1.0);
          }
        `,
      });

      this.skyMesh = new THREE.Mesh(geo, mat);
      this.skyMesh.frustumCulled = false;
      this.group.add(this.skyMesh);
    }

    _buildStars() {
      const rng = KD.createRng(9124);
      const count = 900;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(0.08 + rng() * 0.92);
        const r = 11200;
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.cos(phi);
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        const tint = 0.82 + rng() * 0.18;
        colors[i * 3] = tint;
        colors[i * 3 + 1] = tint * (0.94 + rng() * 0.06);
        colors[i * 3 + 2] = 1.0;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      this.starMat = new THREE.PointsMaterial({
        size: 38,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.22,
        fog: false,
        depthWrite: false,
      });

      this.starPoints = new THREE.Points(geo, this.starMat);
      this.starPoints.frustumCulled = false;
      this.group.add(this.starPoints);
    }

    /**
     * Sculpt angular flat-bottomed polyhedral cumulus cloud banks (no bubble spheres).
     * Uses custom shader for crisp sun-lit peach faces vs cool lavender undersides.
     */
    _buildPolyhedralClouds() {
      const rng = KD.createRng(4082);
      const cloudMat = new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: this.sunDir.clone() },
          uLitColor: { value: new THREE.Color(0xffd5b0) },
          uShadeColor: { value: new THREE.Color(0x7c6387) },
          uFogColor: { value: new THREE.Color(0xec9e84) },
          uFogDensity: { value: 0.000185 },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          varying vec3 vWorldNormal;
          varying float vLocalY;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            vLocalY = position.y;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uLitColor;
          uniform vec3 uShadeColor;
          uniform vec3 uFogColor;
          uniform float uFogDensity;
          varying vec3 vWorldPos;
          varying vec3 vWorldNormal;
          varying float vLocalY;

          void main() {
            // Flat-shaded screen-space normal guarantees sharp polyhedral facets
            vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
            vec3 sDir = normalize(uSunDir);

            float ndl = dot(n, sDir) * 0.5 + 0.5;
            float upBias = clamp(n.y * 0.45 + 0.55, 0.0, 1.0);
            float heightWarmth = clamp((vLocalY + 12.0) / 48.0, 0.0, 1.0);

            float lightFactor = clamp(ndl * 0.62 + upBias * 0.28 + heightWarmth * 0.16, 0.0, 1.0);
            vec3 col = mix(uShadeColor, uLitColor, smoothstep(0.18, 0.88, lightFactor));

            // Backlit silver-gold rim lining when looking toward the sun
            vec3 viewDir = normalize(vWorldPos - cameraPosition);
            float rim = pow(max(dot(viewDir, sDir), 0.0), 5.0) * (1.0 - abs(n.y) * 0.5);
            col += uLitColor * rim * 0.35;

            // Exponential atmospheric fog matching scene
            float dist = length(vWorldPos - cameraPosition);
            float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
            col = mix(col, uFogColor, clamp(fogAmt * 0.92, 0.0, 1.0));

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      this.cloudMat = cloudMat;

      // Helper: build one sculpted crystalline flat-bottomed polyhedral cumulus formation
      const createCloudCluster = (scaleX, scaleY, scaleZ, puffs) => {
        const cluster = new THREE.Group();
        // Subdivided icosahedron (detail 1) creates crisp faceted polygonal crystal-cumulus planes
        const baseGeo = new THREE.IcosahedronGeometry(1, 1);
        const pos = baseGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          let y = pos.getY(i);
          let z = pos.getZ(i);
          // Flat condensation deck underneath + crisp slightly jagged crystal top
          if (y < -0.12) {
            y = -0.12 + (y + 0.12) * 0.14;
          } else {
            const j = (KD.hash2D(Math.round(x * 13), Math.round(z * 13)) - 0.5) * 0.18;
            y += j;
          }
          pos.setXYZ(i, x, y, z);
        }
        baseGeo.computeVertexNormals();

        for (let p = 0; p < puffs; p++) {
          const mesh = new THREE.Mesh(baseGeo, cloudMat);
          const frac = p / Math.max(1, puffs - 1);
          const spread = (frac - 0.5) * 2.0;
          const arch = 1.0 - Math.abs(spread) * 0.55;
          const sx = scaleX * (0.42 + arch * 0.68) * (0.85 + rng() * 0.3);
          const sy = scaleY * (0.48 + arch * 0.85) * (0.85 + rng() * 0.35);
          const sz = scaleZ * (0.62 + rng() * 0.52);

          mesh.scale.set(sx, sy, sz);
          mesh.position.set(
            spread * scaleX * 1.08 + (rng() - 0.5) * scaleX * 0.32,
            arch * scaleY * 0.28 + (rng() - 0.35) * scaleY * 0.18,
            (rng() - 0.5) * scaleZ * 0.65
          );
          mesh.rotation.set(
            (rng() - 0.5) * 0.16,
            rng() * Math.PI * 2,
            (rng() - 0.5) * 0.14
          );
          cluster.add(mesh);
        }
        return cluster;
      };

      this.cloudGroup = new THREE.Group();
      this.group.add(this.cloudGroup);

      // Distribute 48 stately polyhedral cloud decks across mid and upper dusk sky
      for (let i = 0; i < 48; i++) {
        const ring = i < 18 ? 1 : 2;
        const radius = ring === 1 ? 820 + rng() * 2100 : 2500 + rng() * 3400;
        const angle = (i / (ring === 1 ? 18 : 30)) * Math.PI * 2 + (rng() - 0.5) * 0.42;
        const alt = ring === 1 ? 340 + rng() * 320 : 420 + rng() * 520;
        const sx = 105 + rng() * 155;
        const sy = 36 + rng() * 52;
        const sz = 75 + rng() * 115;
        const puffs = 4 + Math.floor(rng() * 4);

        const cluster = createCloudCluster(sx, sy, sz, puffs);
        cluster.position.set(Math.cos(angle) * radius, alt, Math.sin(angle) * radius);
        cluster.rotation.y = rng() * Math.PI * 2;
        this.cloudGroup.add(cluster);
        this.cloudList.push({
          mesh: cluster,
          driftX: 2.5 + rng() * 3.5,
          driftZ: -1.0 + rng() * 2.0,
        });
      }
    }

    _buildRain() {
      const count = 1100;
      const positions = new Float32Array(count * 6); // line segments
      const rng = KD.createRng(7711);
      for (let i = 0; i < count; i++) {
        const x = (rng() - 0.5) * 260;
        const y = (rng() - 0.5) * 140;
        const z = (rng() - 0.5) * 260;
        positions[i * 6] = x;
        positions[i * 6 + 1] = y;
        positions[i * 6 + 2] = z;
        positions[i * 6 + 3] = x + 1.4;
        positions[i * 6 + 4] = y - 6.5;
        positions[i * 6 + 5] = z + 1.0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0x9fc2e8,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      this.rainMesh = new THREE.LineSegments(geo, mat);
      this.rainMesh.visible = false;
      this.rainMesh.frustumCulled = false;
      this.scene.add(this.rainMesh);
    }

    applyTheme(theme) {
      this.sunDir.set(theme.sunDir[0], theme.sunDir[1], theme.sunDir[2]).normalize();
      this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);

      this.hemiLight.color.setHex(theme.hemiSky);
      this.hemiLight.groundColor.setHex(theme.hemiGround);
      this.hemiLight.intensity = theme.hemiIntensity;

      this.sunLight.color.setHex(theme.sunColor);
      this.sunLight.intensity = theme.sunIntensity;

      this.rimLight.color.setHex(theme.rimColor);
      this.rimLight.intensity = theme.rimIntensity;
      this.rimLight.position.copy(this.sunDir).multiplyScalar(-800);
      this.rimLight.position.y = 420;

      this.skyUniforms.uZenith.value.setHex(theme.skyZenith);
      this.skyUniforms.uMid.value.setHex(theme.skyMid);
      this.skyUniforms.uHorizon.value.setHex(theme.skyHorizon);
      this.skyUniforms.uGlow.value.setHex(theme.skyGlow);
      this.skyUniforms.uSunDir.value.copy(this.sunDir);
      this.skyUniforms.uIsNight.value = theme.id === 'night' ? 1.0 : 0.0;

      this.cloudMat.uniforms.uSunDir.value.copy(this.sunDir);
      this.cloudMat.uniforms.uLitColor.value.setHex(theme.cloudLit);
      this.cloudMat.uniforms.uShadeColor.value.setHex(theme.cloudShade);
      this.cloudMat.uniforms.uFogColor.value.setHex(theme.fogColor);
      this.cloudMat.uniforms.uFogDensity.value = theme.fogDensity;

      this.starMat.opacity = theme.starOpacity;
      this.rainActive = theme.rainDensity > 0;
      this.rainMesh.visible = this.rainActive;
    }

    update(dt, focusPos) {
      // Keep sky dome & stars centered on camera/aircraft so horizon is infinite
      this.skyMesh.position.copy(focusPos);
      this.starPoints.position.copy(focusPos);

      // Anchor shadow frustum onto the aircraft so cockpit/jet/runway shadows stay razor sharp
      this.sunLight.target.position.copy(focusPos);
      this.sunLight.position.copy(focusPos).addScaledVector(this.sunDir, 900);

      // Gentle atmospheric cloud drift
      for (let i = 0; i < this.cloudList.length; i++) {
        const c = this.cloudList[i];
        c.mesh.position.x += c.driftX * dt;
        c.mesh.position.z += c.driftZ * dt;
        if (c.mesh.position.x > 6500) c.mesh.position.x -= 13000;
        if (c.mesh.position.z < -6500) c.mesh.position.z += 13000;
      }

      // Rain box follows aircraft during night sortie
      if (this.rainActive) {
        this.rainMesh.position.set(
          focusPos.x,
          focusPos.y,
          focusPos.z
        );
        const pos = this.rainMesh.geometry.attributes.position;
        const dropDy = 92 * dt;
        for (let i = 0; i < pos.count; i += 2) {
          let y1 = pos.getY(i) - dropDy;
          if (y1 < -70) y1 += 140;
          pos.setY(i, y1);
          pos.setY(i + 1, y1 - 6.5);
        }
        pos.needsUpdate = true;
      }
    }
  }

  KD.SkySystem = SkySystem;
})(window);
