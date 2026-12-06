// Reaction-diffusion (Gray-Scott) living on the artwork. One simulation step per draw.
// Appended after "#define ART_PASS" + common.glsl + art/_img.glsl.
// State: R = u (substrate), G = v (pattern), B = heat (recent growth, for colour), A = unused.
// The picture steers it: where there is "ink" the pattern lives; elsewhere a raised kill rate
// starves it (uHold). Bass speeds growth, kicks seed new colonies, mids make the field swim.
uniform vec2 uSimSize;
uniform float uReset;       // 1 = initialise from the picture
uniform float uSeed;        // changes with every kick: picks where new colonies start
uniform float uSeedAmt;     // > 0 on the step that should seed
uniform float uContour;     // 1 = the pattern grows from the picture's contours (Coral)
uniform float uGrowth;      // music-driven growth push
uniform vec4 uTouch;        // xy = uv, z = radius (uv), w = strength (0 = no touch)
uniform float uLod;         // picture LOD matching the simulation grid

// Pattern families along the slider: cells -> coral -> maze -> holes -> worms.
vec2 presetFK(float s) {
    s = clamp(s, 0.0, 1.0) * 4.0;
    vec2 a = vec2(0.0367, 0.0649);   // cells (mitosis)
    vec2 b = vec2(0.0545, 0.0620);   // coral
    vec2 c = vec2(0.0290, 0.0570);   // maze / fingerprint
    vec2 d = vec2(0.0390, 0.0580);   // holes
    vec2 e = vec2(0.0780, 0.0610);   // worms
    if (s < 1.0) return mix(a, b, s);
    if (s < 2.0) return mix(b, c, s - 1.0);
    if (s < 3.0) return mix(c, d, s - 2.0);
    return mix(d, e, s - 3.0);
}

float inkHere(vec2 uv) {
    vec2 iu = imgUv(uv);
    if (uContour > 0.5) {
        // contours, thickened, so colonies hug the outlines
        // a wide band around the contours: colonies start on the lines and creep along them
        float e = edgeAt(iu, uLod + 1.0) * 2.0 + edgeAt(iu, uLod + 3.0) * 3.0;
        return clamp(e, 0.0, 1.0);
    }
    // stretched so a dark photo still has room to grow
    return smoothstep(0.04, 0.55, inkAt(iu, uLod + 0.5));
}

void main() {
    vec2 px = 1.0 / uSimSize;
    vec2 uv = vUv;
    float ink = inkHere(uv);

    if (uReset > 0.5) {
        // start with colonies scattered over the picture
        float n = vnoise(vec3(uv * uSimSize * 0.08, 3.0));
        float v = step(uContour > 0.5 ? 0.5 : 0.62, n) * step(0.35, ink) * 0.5;
        fragColor = vec4(1.0 - v, v, 0.0, 1.0);
        return;
    }

    // the field swims along a slow curl flow (mids push it)
    vec2 vel = curlFlow(uv, 1.6 + uStyle) * uFlow * (0.15 + 0.85 * uMid);
    vec2 suv = uv - vel * px * 0.6;

    vec4 c = texture(uLive, suv);
    vec2 lap = -c.rg;
    lap += 0.2 * (texture(uLive, suv + vec2(px.x, 0.0)).rg + texture(uLive, suv - vec2(px.x, 0.0)).rg
                + texture(uLive, suv + vec2(0.0, px.y)).rg + texture(uLive, suv - vec2(0.0, px.y)).rg);
    lap += 0.05 * (texture(uLive, suv + px).rg + texture(uLive, suv - px).rg
                 + texture(uLive, suv + vec2(px.x, -px.y)).rg + texture(uLive, suv + vec2(-px.x, px.y)).rg);

    vec2 fk = presetFK(uStyle);
    float starve = uHold * (1.0 - ink);
    float F = fk.x * (1.0 - 0.55 * starve) + uGrowth * 0.006;
    float k = fk.y + starve * 0.009 - uGrowth * 0.0015;
    // the spectrum ripples outward from the centre as a gentle change in growth
    vec2 q = (uv - 0.5) * uRes / min(uRes.x, uRes.y);
    k -= 0.0018 * spec(length(q) * 1.1) * (1.0 - starve);

    float u = c.r, v = c.g;
    float uvv = u * v * v;
    float du = 1.0 * lap.x - uvv + F * (1.0 - u);
    float dv = 0.5 * lap.y + uvv - (F + k) * v;
    u += du;
    v += dv;

    // contours keep feeding the pattern (Coral)
    if (uContour > 0.5) {
        float line = clamp(edgeAt(imgUv(uv), uLod + 0.5) * 2.5, 0.0, 1.0);
        v += line * 0.003 * (0.3 + uBass) * step(v, 0.05);
    }

    // kicks: start a few new colonies inside the picture
    if (uSeedAmt > 0.0) {
        for (int i = 0; i < 6; i++) {
            vec2 sp = vec2(hash11(uSeed * 13.1 + float(i) * 7.7), hash11(uSeed * 5.3 + float(i) * 3.9));
            sp = mix(vec2(0.08), vec2(0.92), sp);
            float inkS = inkHere(sp);
            if (inkS < 0.3 && uHold > 0.4) continue;
            vec2 d = (uv - sp) * uSimSize;
            float r = 4.0 + 5.0 * uSeedAmt;
            if (dot(d, d) < r * r) { v = max(v, 0.5); u = min(u, 0.5); }
        }
    }
    // finger painting
    if (uTouch.w > 0.0) {
        vec2 d = (uv - uTouch.xy) * uRes / min(uRes.x, uRes.y);
        if (length(d) < uTouch.z) { v = max(v, 0.5 * uTouch.w); u = min(u, 0.5); }
    }

    float heat = c.b * 0.985 + max(dv, 0.0) * 6.0;
    fragColor = vec4(clamp(u, 0.0, 1.0), clamp(v, 0.0, 1.0), clamp(heat, 0.0, 4.0), 1.0);
}
