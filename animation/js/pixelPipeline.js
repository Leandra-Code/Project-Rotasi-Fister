import * as THREE from 'three';

/**
 * Pixel-3D rendering pipeline matching style_guide.md:
 * - 4-band quantized cel shading
 * - 4x4 ordered Bayer dithering across luminance band transitions
 * - Cool indigo shadow bias + crisp rim light
 * - Low-res offscreen render target + Sobel depth/color 1-pixel #121326 outline blit
 */

const SHARED_KEY_DIR = new THREE.Vector3(-0.48, 0.74, 0.47).normalize();
const SHARED_RIM_DIR = new THREE.Vector3(0.45, 0.62, -0.64).normalize();

/**
 * Create a quantized 4-band cel + 4x4 ordered Bayer dithered ShaderMaterial.
 */
export function createPixelToonMaterial({
  color = 0x2e74c8,
  rimColor = 0xcfe2ff,
  rimStrength = 0.42,
  emissive = 0x000000,
  emissiveStrength = 0.0,
  map = null,
  ditherSpread = 0.09,
  unlit = false,
  transparent = false,
  opacity = 1.0,
  side = THREE.FrontSide,
} = {}) {
  const uniforms = {
    uColor: { value: new THREE.Color(color) },
    uShadowTint: { value: new THREE.Color(0x23264d) },
    uKeyColor: { value: new THREE.Color(0xfff6e6) },
    uRimColor: { value: new THREE.Color(rimColor) },
    uEmissive: { value: new THREE.Color(emissive) },
    uKeyDir: { value: SHARED_KEY_DIR },
    uRimDir: { value: SHARED_RIM_DIR },
    uRimStrength: { value: rimStrength },
    uEmissiveStrength: { value: emissiveStrength },
    uDitherSpread: { value: ditherSpread },
    uOpacity: { value: opacity },
    uUnlit: { value: unlit ? 1.0 : 0.0 },
    uHasMap: { value: map ? 1.0 : 0.0 },
    uMap: { value: map },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    transparent,
    side,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uShadowTint;
      uniform vec3 uKeyColor;
      uniform vec3 uRimColor;
      uniform vec3 uEmissive;
      uniform vec3 uKeyDir;
      uniform vec3 uRimDir;
      uniform float uRimStrength;
      uniform float uEmissiveStrength;
      uniform float uDitherSpread;
      uniform float uOpacity;
      uniform float uUnlit;
      uniform float uHasMap;
      uniform sampler2D uMap;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float bayer4x4(vec2 fragCoord) {
        int x = int(mod(fragCoord.x, 4.0));
        int y = int(mod(fragCoord.y, 4.0));
        int idx = y * 4 + x;
        float m = 0.0;
        if (idx == 0) m = 0.0;
        else if (idx == 1) m = 8.0;
        else if (idx == 2) m = 2.0;
        else if (idx == 3) m = 10.0;
        else if (idx == 4) m = 12.0;
        else if (idx == 5) m = 4.0;
        else if (idx == 6) m = 14.0;
        else if (idx == 7) m = 6.0;
        else if (idx == 8) m = 3.0;
        else if (idx == 9) m = 11.0;
        else if (idx == 10) m = 1.0;
        else if (idx == 11) m = 9.0;
        else if (idx == 12) m = 15.0;
        else if (idx == 13) m = 7.0;
        else if (idx == 14) m = 13.0;
        else m = 5.0;
        return (m + 0.5) / 16.0;
      }

      void main() {
        vec3 baseAlbedo = uColor;
        if (uHasMap > 0.5) {
          vec4 texel = texture2D(uMap, vUv);
          baseAlbedo *= texel.rgb;
        }

        if (uUnlit > 0.5) {
          vec3 outCol = baseAlbedo + uEmissive * uEmissiveStrength;
          gl_FragColor = vec4(outCol, uOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Directional key + slight hemisphere fill
        float ndl = dot(N, uKeyDir) * 0.5 + 0.5;
        float hemi = N.y * 0.14 + 0.08;
        float lum = clamp(ndl * 0.92 + hemi, 0.0, 1.0);

        // 4-band cel quantization with ordered Bayer dithering along band edges
        float dither = bayer4x4(gl_FragCoord.xy) - 0.5;
        float lumDithered = lum + dither * uDitherSpread;

        vec3 shadeColor;
        if (lumDithered > 0.87) {
          // Band 4: Highlight / specular band
          shadeColor = mix(baseAlbedo, uKeyColor, 0.34);
        } else if (lumDithered > 0.58) {
          // Band 3: Lit primary albedo
          shadeColor = baseAlbedo * 1.04;
        } else if (lumDithered > 0.34) {
          // Band 2: Mid-tone cool indigo shift
          shadeColor = mix(baseAlbedo * 0.72, uShadowTint, 0.28);
        } else {
          // Band 1: Core shadow in cool indigo
          shadeColor = mix(baseAlbedo * 0.44, uShadowTint, 0.48);
        }

        // Crisp 1-band Fresnel rim highlight
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float rimMask = step(0.56, fresnel * max(dot(N, uRimDir) * 0.5 + 0.65, 0.25));
        shadeColor = mix(shadeColor, uRimColor, rimMask * uRimStrength);

        shadeColor += uEmissive * uEmissiveStrength;

        gl_FragColor = vec4(shadeColor, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Low-resolution pixelated render target + Sobel 1-pixel #121326 ink outline blit pass
 * supporting left/right split-screen viewports on a single WebGLRenderer.
 */
export class PixelViewportRenderer {
  constructor(renderer, pixelSize = 4) {
    this.renderer = renderer;
    this.pixelSize = pixelSize;
    this.lowWidth = 240;
    this.lowHeight = 260;

    this.target = this._createTarget(this.lowWidth, this.lowHeight);

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.target.texture },
        tDepth: { value: this.target.depthTexture },
        uTexelSize: { value: new THREE.Vector2(1 / this.lowWidth, 1 / this.lowHeight) },
        uOutlineColor: { value: new THREE.Color(0x121326) },
        uCameraNear: { value: 0.2 },
        uCameraFar: { value: 60.0 },
        uDepthThreshold: { value: 0.085 },
        uLumaThreshold: { value: 0.34 },
      },
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        #include <packing>

        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 uTexelSize;
        uniform vec3 uOutlineColor;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform float uDepthThreshold;
        uniform float uLumaThreshold;

        varying vec2 vUv;

        float readLinearDepth(vec2 uvCoord) {
          float d = texture2D(tDepth, uvCoord).x;
          return -perspectiveDepthToViewZ(d, uCameraNear, uCameraFar);
        }

        float readLuma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }

        void main() {
          vec4 centerCol = texture2D(tDiffuse, vUv);
          float dC = readLinearDepth(vUv);

          // 2nd-order depth Laplacian: zero on flat sloped planes (concrete ramp & floor),
          // spikes cleanly only at genuine 3D object silhouette discontinuities.
          float dL = readLinearDepth(vUv + vec2(-uTexelSize.x, 0.0));
          float dR = readLinearDepth(vUv + vec2( uTexelSize.x, 0.0));
          float dU = readLinearDepth(vUv + vec2(0.0,  uTexelSize.y));
          float dD = readLinearDepth(vUv + vec2(0.0, -uTexelSize.y));

          float lapX = max(0.0, (dL + dR) - 2.0 * dC);
          float lapY = max(0.0, (dU + dD) - 2.0 * dC);
          float lap = max(lapX, lapY);
          float depthEdge = step(uDepthThreshold * max(1.0, dC * 0.25), lap);

          // Subtle internal crease edge on foreground meshes only
          float isForeground = step(dC, uCameraFar * 0.85);
          float lC = readLuma(centerCol.rgb);
          float lR = readLuma(texture2D(tDiffuse, vUv + vec2(uTexelSize.x, 0.0)).rgb);
          float lD = readLuma(texture2D(tDiffuse, vUv + vec2(0.0, -uTexelSize.y)).rgb);
          float creaseEdge = isForeground * step(uLumaThreshold, max(abs(lC - lR), abs(lC - lD)));

          float edge = clamp(max(depthEdge, creaseEdge * 0.5), 0.0, 1.0);
          vec3 finalCol = mix(centerCol.rgb, uOutlineColor, edge);

          gl_FragColor = vec4(finalCol, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    this.postScene.add(this.postQuad);
  }

  _createTarget(width, height) {
    const depthTexture = new THREE.DepthTexture(width, height);
    depthTexture.type = THREE.UnsignedIntType;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;

    return new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      depthTexture,
    });
  }

  setViewportSize(paneCssWidth, paneCssHeight) {
    const lowW = Math.max(120, Math.round(paneCssWidth / this.pixelSize));
    const lowH = Math.max(120, Math.round(paneCssHeight / this.pixelSize));
    if (lowW !== this.lowWidth || lowH !== this.lowHeight) {
      this.lowWidth = lowW;
      this.lowHeight = lowH;
      this.target.dispose();
      this.target = this._createTarget(lowW, lowH);
      this.postMaterial.uniforms.tDiffuse.value = this.target.texture;
      this.postMaterial.uniforms.tDepth.value = this.target.depthTexture;
      this.postMaterial.uniforms.uTexelSize.value.set(1 / lowW, 1 / lowH);
    }
  }

  /**
   * Render `scene` with `camera` into the low-res target, then blit with Sobel outlines
   * into the canvas viewport rectangle (in CSS pixels, origin bottom-left for WebGL).
   */
  renderPane(scene, camera, cssX, cssY, cssW, cssH) {
    const r = this.renderer;

    this.postMaterial.uniforms.uCameraNear.value = camera.near;
    this.postMaterial.uniforms.uCameraFar.value = camera.far;

    // 1. Render scene into low-res offscreen buffer
    r.setScissorTest(false);
    r.setRenderTarget(this.target);
    r.setViewport(0, 0, this.lowWidth, this.lowHeight);
    r.clear(true, true, false);
    r.render(scene, camera);

    // 2. Blit pixelated + outlined image to screen viewport
    r.setRenderTarget(null);
    r.setScissorTest(true);
    r.setViewport(cssX, cssY, cssW, cssH);
    r.setScissor(cssX, cssY, cssW, cssH);
    r.render(this.postScene, this.postCamera);
    r.setScissorTest(false);
  }

  dispose() {
    this.target.dispose();
    this.postQuad.geometry.dispose();
    this.postMaterial.dispose();
  }
}
