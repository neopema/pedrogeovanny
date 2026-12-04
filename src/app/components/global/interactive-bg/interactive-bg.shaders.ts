import { BgEffectId } from '../../../config/page-backgrounds.config';

export const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const COMMON_GLSL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uTexRes;
uniform vec2 uFocus;
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uEnergy;
uniform float uPulse;
uniform float uReduced;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// Resolution- & aspect-independent cover crop centered on uFocus
vec2 coverUV(vec2 uv, vec2 res, vec2 texRes, vec2 focus) {
  float canvasAspect = res.x / max(res.y, 1.0);
  float texAspect = texRes.x / max(texRes.y, 1.0);
  vec2 scale = vec2(1.0);
  if (canvasAspect > texAspect) {
    scale.y = texAspect / canvasAspect;
  } else {
    scale.x = canvasAspect / texAspect;
  }
  vec2 halfSpan = 0.5 * scale;
  vec2 clampedFocus = clamp(focus, halfSpan, 1.0 - halfSpan);
  return (uv - 0.5) * scale + clampedFocus;
}

// Resolution-normalized reference dimensions so blurs & edges stay consistent from 300px to 4K+
vec2 normTexRes(vec2 texRes) {
  return clamp(texRes, vec2(64.0), vec2(1200.0));
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}
`;

// 01: Thermal Solarized Fluid (/music)
const FRAG_SOLARIZED =
  COMMON_GLSL +
  `
vec3 solarPalette(float t, float hueShift) {
  vec3 c0 = vec3(0.025, 0.020, 0.038);
  vec3 c1 = vec3(0.230, 0.045, 0.290);
  vec3 c2 = vec3(0.560, 0.075, 0.140);
  vec3 c3 = vec3(0.760, 0.520, 0.095);
  vec3 c4 = vec3(0.490, 0.780, 0.240);

  float x = fract(t + hueShift);
  vec3 col = mix(c0, c1, smoothstep(0.00, 0.24, x));
  col = mix(col, c2, smoothstep(0.22, 0.50, x));
  col = mix(col, c3, smoothstep(0.48, 0.74, x));
  col = mix(col, c4, smoothstep(0.74, 0.88, x));
  col = mix(col, c0, smoothstep(0.88, 1.00, x));
  return col;
}

void main() {
  float motion = mix(1.0, 0.12, uReduced);
  float t = uTime * 0.22 * motion;

  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 pDelta = (vUv - uPointer) * aspect;
  float pDist = length(pDelta);
  float pField = exp(-pDist * pDist * 7.5) * (0.35 + 0.65 * uEnergy);
  float ring = sin(pDist * 22.0 - uTime * 5.2) * exp(-pDist * 4.5) * uPulse * motion;

  vec2 baseUv = coverUV(vUv, uRes, uTexRes, uFocus);

  vec2 q = vec2(
    fbm(baseUv * 2.6 + vec2(t * 0.45, -t * 0.30)),
    fbm(baseUv * 2.6 + vec2(-t * 0.35, t * 0.40) + vec2(4.2, 1.9))
  );
  vec2 warp = (q - 0.5) * (0.028 * motion + 0.048 * pField)
            + (pDelta / max(pDist, 1e-4)) * (ring * 0.016 - pField * 0.014)
            + uPointerVel * pField * 0.09;

  vec2 sampleUv = clamp(baseUv + warp, 0.002, 0.998);

  float chroma = (0.0022 + 0.0065 * pField + length(uPointerVel) * 0.02) * motion;
  vec2 dir = warp / max(length(warp), 1e-4);
  float r = texture(uTex, clamp(sampleUv + dir * chroma, 0.002, 0.998)).r;
  float g = texture(uTex, sampleUv).g;
  float b = texture(uTex, clamp(sampleUv - dir * chroma, 0.002, 0.998)).b;
  vec3 rawCol = vec3(r, g, b);
  float lum = luma(rawCol);

  vec2 px = 2.0 / normTexRes(uTexRes);
  float lx = luma(texture(uTex, clamp(sampleUv + vec2(px.x, 0.0), 0.002, 0.998)).rgb)
           - luma(texture(uTex, clamp(sampleUv - vec2(px.x, 0.0), 0.002, 0.998)).rgb);
  float ly = luma(texture(uTex, clamp(sampleUv + vec2(0.0, px.y), 0.002, 0.998)).rgb)
           - luma(texture(uTex, clamp(sampleUv - vec2(0.0, px.y), 0.002, 0.998)).rgb);
  float edge = clamp(length(vec2(lx, ly)) * 3.2, 0.0, 1.0);

  float solar = abs(sin(lum * 3.14159 * 1.15 + q.x * 0.65 + t * 0.35));
  float spatialTint = (vUv.x * 0.12 - vUv.y * 0.10) + (q.y - 0.5) * 0.16 + t * 0.06;
  vec3 graded = solarPalette(solar * 0.78 + lum * 0.15, spatialTint);

  vec3 portraitTone = mix(vec3(0.04, 0.03, 0.05), rawCol * vec3(0.88, 0.80, 0.74), smoothstep(0.08, 0.92, lum));
  vec3 col = mix(graded, portraitTone, 0.24 + 0.44 * pField);
  col += solarPalette(0.76 + q.y * 0.15, 0.0) * edge * (0.28 + 0.35 * pField);

  float vig = smoothstep(1.18, 0.22, length((vUv - vec2(0.48, 0.50)) * vec2(1.05, 0.92)));
  col *= mix(0.42, 0.92, vig) * 0.78;

  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0) - 0.5) * 0.055;
  col = clamp(col + grain, 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;

// 02: Kinetic Halftone Zine (/bio)
const FRAG_HALFTONE =
  COMMON_GLSL +
  `
void main() {
  float motion = mix(1.0, 0.10, uReduced);
  float t = uTime * 0.45 * motion;

  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 pDelta = (vUv - uPointer) * aspect;
  float pDist = length(pDelta);
  float pInfluence = exp(-pDist * pDist * 8.5) * (0.3 + 0.7 * uEnergy);
  float ripple = sin(pDist * 26.0 - uTime * 6.0) * exp(-pDist * 4.2) * uPulse * motion;

  vec2 baseUv = coverUV(vUv, uRes, uTexRes, uFocus);

  vec2 drift = vec2(
    sin(t * 0.7 + vUv.y * 2.4) * 0.004,
    cos(t * 0.55 + vUv.x * 2.1) * 0.004
  ) * motion;
  vec2 mag = -(pDelta / max(pDist, 1e-4)) * (pInfluence * 0.014 - ripple * 0.012);
  vec2 uvMain = clamp(baseUv + drift + mag, 0.002, 0.998);

  vec2 tx = 1.6 / normTexRes(uTexRes);
  vec3 rawMain = texture(uTex, uvMain).rgb;
  float l0 = luma(rawMain);
  float l1 = luma(texture(uTex, clamp(uvMain + vec2(tx.x, tx.y), 0.002, 0.998)).rgb);
  float l2 = luma(texture(uTex, clamp(uvMain - vec2(tx.x, tx.y), 0.002, 0.998)).rgb);
  float lum = l0 * 0.55 + (l1 + l2) * 0.225;

  float shapedLum = smoothstep(0.04, 0.94, pow(max(lum, 0.001), 0.95));

  float minDim = min(uRes.x, uRes.y);
  float cellPx = clamp(minDim / 96.0, 5.5, 11.5);
  float angle = 0.42 + sin(t * 0.35) * 0.05 * motion + pInfluence * 0.28;
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));

  vec2 fragPos = gl_FragCoord.xy - uRes * 0.5;
  vec2 gridCoord = (rot * fragPos) / cellPx;
  float wave = sin(gridCoord.x * 0.32 + t * 1.15 + shapedLum * 2.2) * 0.26 * motion;
  gridCoord.y += wave + ripple * 1.2;

  vec2 cell = fract(gridCoord) - 0.5;
  float dDot = length(cell * vec2(1.0, 1.18));

  float breath = 0.03 * sin(t * 1.4 - length(vUv - 0.5) * 5.0) * motion;
  float radius = clamp(shapedLum * 0.48 + breath + pInfluence * 0.06, 0.03, 0.54);
  float aa = 1.35 / cellPx;
  float inkMask = 1.0 - smoothstep(radius - aa, radius + aa, dDot);

  vec2 misoOffset = (vec2(0.006, -0.004) + uPointerVel * 0.045) * (0.45 + 1.1 * pInfluence);
  float lumAccent = luma(texture(uTex, clamp(uvMain + misoOffset, 0.002, 0.998)).rgb);
  float accentRadius = clamp(smoothstep(0.26, 0.90, lumAccent) * 0.38, 0.0, 0.44);
  float accentMask = 1.0 - smoothstep(accentRadius - aa, accentRadius + aa, length(cell - vec2(0.14, -0.10)));

  vec3 paper = vec3(0.032, 0.032, 0.038);
  vec3 inkBone = vec3(0.68, 0.65, 0.60);
  vec3 inkAccent = vec3(0.78, 0.28, 0.16);

  vec3 col = mix(paper, inkBone, inkMask * 0.72);
  col = mix(col, inkAccent, accentMask * (0.20 + 0.38 * pInfluence));

  vec3 photoGhost = mix(vec3(lum) * vec3(0.75, 0.71, 0.66), rawMain * 0.85, 0.45);
  col = mix(col, photoGhost, 0.16 + 0.26 * pInfluence);

  float vig = smoothstep(1.22, 0.18, length((vUv - vec2(0.48, 0.52)) * vec2(1.05, 0.95)));
  col *= mix(0.45, 0.95, vig);

  float paperGrain = (noise(gl_FragCoord.xy * 0.35) - 0.5) * 0.045;
  col = clamp(col + paperGrain, 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;

// 03: 2.5D Depth Parallax & Analog Slit-Scan (/)
const FRAG_DEPTH =
  COMMON_GLSL +
  `
float estimateDepth(vec2 uv) {
  vec2 px = 5.0 / normTexRes(uTexRes);
  float c0 = luma(texture(uTex, clamp(uv, 0.002, 0.998)).rgb);
  float c1 = luma(texture(uTex, clamp(uv + vec2(px.x, 0.0), 0.002, 0.998)).rgb);
  float c2 = luma(texture(uTex, clamp(uv - vec2(px.x, 0.0), 0.002, 0.998)).rgb);
  float c3 = luma(texture(uTex, clamp(uv + vec2(0.0, px.y), 0.002, 0.998)).rgb);
  float c4 = luma(texture(uTex, clamp(uv - vec2(0.0, px.y), 0.002, 0.998)).rgb);
  float blurLum = (c0 * 2.0 + c1 + c2 + c3 + c4) / 6.0;

  vec2 headCenter = clamp(uFocus - vec2(0.0, 0.02), 0.15, 0.85);
  vec2 torsoCenter = vec2(clamp(uFocus.x - 0.04, 0.15, 0.85), max(0.18, uFocus.y - 0.34));
  vec2 dTorso = (uv - torsoCenter) * vec2(2.6, 1.6);
  vec2 dHead  = (uv - headCenter) * vec2(4.5, 3.6);
  float torso = exp(-dot(dTorso, dTorso));
  float head  = exp(-dot(dHead, dHead));
  float subjectPrior = clamp(max(torso * 0.92, head * 1.05), 0.0, 1.0);

  float darkMask = 1.0 - smoothstep(0.15, 0.72, blurLum);
  return clamp(subjectPrior * 0.68 + darkMask * 0.42, 0.0, 1.0);
}

void main() {
  float motion = mix(1.0, 0.12, uReduced);
  float t = uTime * 0.55 * motion;

  vec2 autoOrbit = vec2(sin(t * 0.65) * 0.28, cos(t * 0.48) * 0.22) * motion;
  vec2 camOffset = mix(autoOrbit, (uPointer - 0.5) * 1.15 + autoOrbit * 0.35, 0.35 + 0.65 * uEnergy);

  vec2 zoomedUv = (vUv - 0.5) * 0.93 + 0.5;
  vec2 baseUv = coverUV(zoomedUv, uRes, uTexRes, uFocus);

  float d0 = estimateDepth(baseUv);
  vec2 parallaxUv = baseUv - camOffset * (d0 - 0.38) * 0.042 * motion;
  float d1 = estimateDepth(parallaxUv);
  parallaxUv = baseUv - camOffset * (mix(d0, d1, 0.5) - 0.38) * 0.046 * motion;

  float velMag = clamp(length(uPointerVel) * 4.5 + uPulse * 0.75, 0.0, 1.2) * motion;
  float bandNoise = noise(vec2(floor(vUv.y * 42.0) * 0.35, t * 0.7));
  float slitWave = sin(vUv.y * 18.0 - t * 2.1 + bandNoise * 4.0);
  float slitShift = slitWave * (0.0018 * motion + velMag * 0.014) * (1.0 - d1 * 0.65);

  vec2 finalUv = clamp(parallaxUv + vec2(slitShift, 0.0), 0.002, 0.998);

  float blurAmt = (1.0 - d1) * 0.0045 + velMag * 0.004;
  vec3 colC = texture(uTex, finalUv).rgb;
  vec3 colL = texture(uTex, clamp(finalUv - vec2(blurAmt, 0.0), 0.002, 0.998)).rgb;
  vec3 colR = texture(uTex, clamp(finalUv + vec2(blurAmt, 0.0), 0.002, 0.998)).rgb;

  vec3 col = vec3(
    mix(colC.r, colR.r, 0.55),
    colC.g,
    mix(colC.b, colL.b, 0.55)
  );

  float lum = luma(col);
  vec3 shadows = vec3(0.025, 0.035, 0.052);
  vec3 midtones = vec3(0.32, 0.36, 0.40);
  vec3 highlights = vec3(0.84, 0.80, 0.74);

  vec3 graded = mix(shadows, midtones, smoothstep(0.04, 0.52, lum));
  graded = mix(graded, highlights, smoothstep(0.50, 0.96, lum));
  col = mix(graded, col * vec3(0.84, 0.82, 0.80), 0.28 + d1 * 0.24);

  float scan = 0.965 + 0.035 * sin(gl_FragCoord.y * 1.65);
  col *= scan;

  float depthDim = mix(0.62, 0.86, d1);
  float vig = smoothstep(1.25, 0.20, length((vUv - vec2(0.42, 0.52)) * vec2(1.0, 0.92)));
  col *= depthDim * mix(0.48, 0.96, vig);

  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 23.1) * 100.0) - 0.5) * 0.048;
  col = clamp(col + grain, 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;

// 04: Acoustic Topographic Contours (/games)
const FRAG_TOPO =
  COMMON_GLSL +
  `
void main() {
  float motion = mix(1.0, 0.12, uReduced);
  float t = uTime * 0.42 * motion;

  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 pDelta = (vUv - uPointer) * aspect;
  float pDist = length(pDelta);
  float pField = exp(-pDist * pDist * 6.5) * (0.35 + 0.65 * uEnergy);
  float waveRing = sin(pDist * 28.0 - uTime * 4.8) * exp(-pDist * 3.8) * uPulse * motion;

  vec2 baseUv = coverUV(vUv, uRes, uTexRes, uFocus);
  vec2 dirP = pDelta / max(pDist, 1e-4);
  vec2 uvSample = clamp(baseUv - dirP * (pField * 0.012 - waveRing * 0.015), 0.002, 0.998);

  vec2 px = 3.2 / normTexRes(uTexRes);
  float l0 = luma(texture(uTex, uvSample).rgb);
  float l1 = luma(texture(uTex, clamp(uvSample + vec2(px.x, 0.0), 0.002, 0.998)).rgb);
  float l2 = luma(texture(uTex, clamp(uvSample - vec2(px.x, 0.0), 0.002, 0.998)).rgb);
  float l3 = luma(texture(uTex, clamp(uvSample + vec2(0.0, px.y), 0.002, 0.998)).rgb);
  float l4 = luma(texture(uTex, clamp(uvSample - vec2(0.0, px.y), 0.002, 0.998)).rgb);
  float smoothLum = (l0 * 2.0 + l1 + l2 + l3 + l4) / 6.0;

  float fieldNoise = (fbm(uvSample * 3.8 + vec2(t * 0.18, -t * 0.14)) - 0.5) * 0.18 * motion;
  float elevation = smoothLum + fieldNoise + waveRing * 0.16 + pField * 0.08 * sin(pDist * 18.0 - t * 3.0);

  float bands = 14.0;
  float scaled = elevation * bands + t * 0.25;
  float fw = max(fwidth(scaled), 0.001);
  float distToLine = abs(fract(scaled - 0.5) - 0.5) / fw;
  float fineLine = 1.0 - smoothstep(0.55, 1.45, distToLine);

  float majorScaled = elevation * (bands / 3.0) + t * (0.25 / 3.0);
  float majorFw = max(fwidth(majorScaled), 0.001);
  float majorDist = abs(fract(majorScaled - 0.5) - 0.5) / majorFw;
  float majorLine = 1.0 - smoothstep(0.75, 1.85, majorDist);

  vec3 bg = mix(vec3(0.018, 0.022, 0.032), vec3(0.055, 0.072, 0.105), smoothstep(0.10, 0.85, smoothLum));
  vec3 minorCol = vec3(0.30, 0.44, 0.56);
  vec3 majorCol = vec3(0.86, 0.72, 0.46);
  vec3 pulseCol = vec3(0.52, 0.88, 0.78);

  vec3 col = bg;
  col = mix(col, minorCol, fineLine * (0.28 + 0.30 * smoothLum));
  col = mix(col, majorCol, majorLine * (0.44 + 0.35 * pField));
  col += pulseCol * fineLine * (pField * 0.28 + abs(waveRing) * 0.45);

  vec3 raw = texture(uTex, uvSample).rgb;
  col = mix(col, raw * vec3(0.54, 0.56, 0.60), 0.18 + 0.22 * pField);

  float vig = smoothstep(1.22, 0.18, length((vUv - vec2(0.48, 0.50)) * vec2(1.05, 0.92)));
  col *= mix(0.42, 0.94, vig);

  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 19.7) * 100.0) - 0.5) * 0.04;
  col = clamp(col + grain, 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;

// 05: Refractive Optical Glass (/archive)
const FRAG_GLASS =
  COMMON_GLSL +
  `
void main() {
  float motion = mix(1.0, 0.12, uReduced);
  float t = uTime * 0.34 * motion;

  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 pDelta = (vUv - uPointer) * aspect;
  float pDist = length(pDelta);
  float focusLens = exp(-pDist * pDist * 9.0) * (0.35 + 0.65 * uEnergy);
  float tapRipple = sin(pDist * 24.0 - uTime * 5.6) * exp(-pDist * 4.0) * uPulse * motion;

  vec2 baseUv = coverUV(vUv, uRes, uTexRes, uFocus);

  float ribCount = mix(22.0, 44.0, smoothstep(420.0, 1440.0, uRes.x));
  float ribPos = vUv.x * ribCount + sin(vUv.y * 2.2 + t * 0.5) * 0.65 * motion;
  float ribPhase = fract(ribPos) - 0.5;
  float ribEdge = smoothstep(0.32, 0.50, abs(ribPhase));

  float glassStrength = (1.0 - focusLens * 0.78);
  vec2 refractShift = vec2(
    ribPhase * 0.024 * glassStrength + sin(t + floor(ribPos) * 0.7) * 0.004 * motion,
    cos(vUv.y * 5.0 - t * 0.6 + floor(ribPos) * 0.4) * 0.005 * motion
  );
  refractShift += (pDelta / max(pDist, 1e-4)) * (tapRipple * 0.018 - focusLens * 0.014);

  vec2 uvGlass = clamp(baseUv + refractShift, 0.002, 0.998);

  float disp = (0.0022 + 0.0055 * ribEdge * glassStrength + abs(tapRipple) * 0.005) * motion;
  vec3 colR = texture(uTex, clamp(uvGlass + vec2(disp, 0.0), 0.002, 0.998)).rgb;
  vec3 colG = texture(uTex, uvGlass).rgb;
  vec3 colB = texture(uTex, clamp(uvGlass - vec2(disp, 0.0), 0.002, 0.998)).rgb;
  vec3 col = vec3(colR.r, colG.g, colB.b);

  float lum = luma(col);
  vec3 deepShadow = vec3(0.024, 0.026, 0.036);
  vec3 warmSkin = col * vec3(0.86, 0.78, 0.72);
  vec3 coolGlass = col * vec3(0.60, 0.68, 0.78);
  col = mix(coolGlass, warmSkin, smoothstep(0.15, 0.85, lum) * (0.45 + 0.45 * focusLens));
  col = mix(deepShadow, col, 0.82);

  float glint = pow(1.0 - abs(ribPhase * 2.0), 4.0) * 0.075 * glassStrength;
  float edgeShadow = ribEdge * 0.18 * glassStrength;
  col = col * (1.0 - edgeShadow) + vec3(0.75, 0.82, 0.92) * glint;

  float vig = smoothstep(1.22, 0.22, length((vUv - vec2(0.48, 0.50)) * vec2(1.05, 0.92)));
  col *= mix(0.42, 0.88, vig);

  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 15.1) * 100.0) - 0.5) * 0.04;
  col = clamp(col + grain, 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;

// 06: Prismatic Aura & Magnetic Lens (/linktree)
const FRAG_PRISM_AURA =
  COMMON_GLSL +
  `
vec3 linktreePalette(float t) {
  vec3 c0 = vec3(0.290, 0.063, 0.165); // #4a102a
  vec3 c1 = vec3(0.773, 0.090, 0.180); // #c5172e
  vec3 c2 = vec3(1.000, 0.647, 0.365); // #ffa55d
  vec3 c3 = vec3(0.988, 0.949, 0.349); // #fcf259
  vec3 c4 = vec3(0.569, 1.000, 0.078); // #91ff14

  float x = fract(t);
  vec3 col = mix(c0, c1, smoothstep(0.00, 0.25, x));
  col = mix(col, c2, smoothstep(0.22, 0.52, x));
  col = mix(col, c3, smoothstep(0.50, 0.76, x));
  col = mix(col, c4, smoothstep(0.74, 0.90, x));
  col = mix(col, c0, smoothstep(0.90, 1.00, x));
  return col;
}

void main() {
  float motion = mix(1.0, 0.12, uReduced);
  float t = uTime * 0.26 * motion;

  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 pDelta = (vUv - uPointer) * aspect;
  float pDist = length(pDelta);
  float pField = exp(-pDist * pDist * 5.8) * (0.32 + 0.68 * uEnergy);
  float pulseRing = sin(pDist * 24.0 - uTime * 5.4) * exp(-pDist * 3.6) * uPulse * motion;

  vec2 baseUv = coverUV(vUv, uRes, uTexRes, uFocus);

  // Subtle organic fluid displacement + magnetic cursor pull
  vec2 flow = vec2(
    fbm(baseUv * 3.1 + vec2(t * 0.42, -t * 0.28)),
    fbm(baseUv * 3.1 + vec2(-t * 0.31, t * 0.39) + vec2(3.4, 7.1))
  ) - 0.5;

  vec2 dirP = pDelta / max(pDist, 1e-4);
  vec2 warp = flow * (0.016 * motion + 0.032 * pField)
            + dirP * (pulseRing * 0.020 - pField * 0.018)
            + uPointerVel * pField * 0.075;

  vec2 sampleUv = clamp(baseUv + warp, 0.002, 0.998);

  // Chromatic prism dispersion around cursor and velocity trails
  float disp = (0.0018 + 0.0068 * pField + length(uPointerVel) * 0.018 + abs(pulseRing) * 0.007) * motion;
  vec2 dispDir = normalize(dirP + uPointerVel * 2.0 + vec2(0.001));
  float r = texture(uTex, clamp(sampleUv + dispDir * disp, 0.002, 0.998)).r;
  float g = texture(uTex, sampleUv).g;
  float b = texture(uTex, clamp(sampleUv - dispDir * disp, 0.002, 0.998)).b;
  vec3 raw = vec3(r, g, b);
  float lum = luma(raw);

  // Edge detection for luminous aura contours around subject
  vec2 px = 2.2 / normTexRes(uTexRes);
  float lx = luma(texture(uTex, clamp(sampleUv + vec2(px.x, 0.0), 0.002, 0.998)).rgb)
           - luma(texture(uTex, clamp(sampleUv - vec2(px.x, 0.0), 0.002, 0.998)).rgb);
  float ly = luma(texture(uTex, clamp(sampleUv + vec2(0.0, px.y), 0.002, 0.998)).rgb)
           - luma(texture(uTex, clamp(sampleUv - vec2(0.0, px.y), 0.002, 0.998)).rgb);
  float edge = clamp(length(vec2(lx, ly)) * 3.4, 0.0, 1.0);

  // Dark moody base tone so bright outdoor background turns nocturnal & high-contrast
  vec3 deepCanvas = vec3(0.028, 0.024, 0.038);
  vec3 portraitGrade = mix(deepCanvas, raw * vec3(0.62, 0.56, 0.58), smoothstep(0.06, 0.92, lum));

  // Iridescent aura wash reacting to time, flow and pointer distance
  float auraPhase = t * 0.22 + flow.x * 0.55 + vUv.y * 0.35 - pDist * 0.28;
  vec3 auraCol = linktreePalette(auraPhase);

  // Spotlight reveals warmer photographic detail near pointer
  vec3 col = mix(portraitGrade * 0.58, portraitGrade * 0.92, 0.25 + 0.75 * pField);
  col = mix(col, auraCol * (0.28 + 0.55 * lum), 0.34 - 0.12 * pField);

  // Chromatic contour glow & tap shockwave shimmer
  vec3 edgeCol = linktreePalette(auraPhase + 0.38);
  col += edgeCol * edge * (0.24 + 0.42 * pField + abs(pulseRing) * 0.65);
  col += auraCol * abs(pulseRing) * 0.32;

  // Radial darkroom vignette keeping foreground cards crisp
  float vig = smoothstep(1.24, 0.18, length((vUv - vec2(0.46, 0.52)) * vec2(1.02, 0.92)));
  col *= mix(0.36, 0.88, vig);

  // Subtle vertical scrim toward bottom/center for text legibility
  col *= mix(0.68, 0.95, smoothstep(0.0, 0.65, vUv.y));

  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 18.7) * 100.0) - 0.5) * 0.045;
  col = clamp(col + grain, 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;

export const SHADERS_BY_EFFECT: Readonly<Record<BgEffectId, string>> = {
  solarized: FRAG_SOLARIZED,
  halftone: FRAG_HALFTONE,
  'slit-scan': FRAG_DEPTH,
  topo: FRAG_TOPO,
  glass: FRAG_GLASS,
  'prism-aura': FRAG_PRISM_AURA,
};
