// Fluid velocity for Ink and Smoke. Appended after "#define ART_PASS" + common.glsl + art/_img.glsl.
// State (uLive2 in, written out): RG = velocity in centred units per second (short side = 2).
// Momentum is carried by self-advection; swirl comes from a curl-noise stir (mids), slow bass
// vortices, kick-spawned vortex pairs and the finger. All forces are divergence-free.
uniform float uDt;
uniform float uReset;
uniform float uSeed;
uniform float uSeedAmt;
uniform vec4 uTouch;        // xy = uv, z = radius (centred units), w = strength
uniform vec2 uTouchVel;     // finger velocity, centred units per second

vec2 velToUv(vec2 v) { return v * min(uRes.x, uRes.y) / uRes * 0.5; }
vec2 perp(vec2 d) { return vec2(-d.y, d.x); }

void main() {
    if (uReset > 0.5) { fragColor = vec4(0.0); return; }
    vec2 uv = vUv;
    vec2 vel = texture(uLive2, uv).xy;
    vel = texture(uLive2, uv - velToUv(vel) * uDt).xy;
    vel *= exp(-uDt * (0.55 + 0.6 * uHold));

    vec2 q = (uv - 0.5) * uRes / min(uRes.x, uRes.y) * 2.0;
    float swirlScale = mix(0.7, 3.2, uStyle);
    vec2 stir = curlFlow(uv, swirlScale);
    vel += stir * uFlow * (0.25 + 1.6 * uMid + 0.8 * uBass) * 0.9 * uDt;

    // two slow counter-rotating bass vortices
    for (int i = 0; i < 2; i++) {
        float a = tph(0.02) + float(i) * PI;
        vec2 c = 0.45 * vec2(cos(a), sin(a));
        vec2 d = q - c;
        float g = exp(-dot(d, d) / 0.18);
        vel += perp(d) * g * (float(i) * 2.0 - 1.0) * uBass * uFlow * 6.0 * uDt;
    }
    // kicks: vortex pairs burst out of the picture
    if (uSeedAmt > 0.0) {
        for (int i = 0; i < 4; i++) {
            vec2 c = vec2(hash11(uSeed * 11.3 + float(i) * 5.1), hash11(uSeed * 3.7 + float(i) * 9.3)) * 1.6 - 0.8;
            c.x *= uRes.x / min(uRes.x, uRes.y);
            vec2 d = q - c;
            float r2 = 0.03 + 0.04 * uSeedAmt;
            float g = exp(-dot(d, d) / r2);
            float sgn = mod(float(i), 2.0) * 2.0 - 1.0;
            vel += perp(d) / r2 * g * sgn * uSeedAmt * (0.25 + 0.75 * uFlow) * 0.45;
        }
    }
    if (uTouch.w > 0.0) {
        vec2 tq = (uTouch.xy - 0.5) * uRes / min(uRes.x, uRes.y) * 2.0;
        vec2 d = q - tq;
        float g = exp(-dot(d, d) / (uTouch.z * uTouch.z));
        vel += uTouchVel * g * uTouch.w * min(1.0, uDt * 20.0);
    }
    float sp = length(vel);
    if (sp > 6.0) vel *= 6.0 / sp;
    fragColor = vec4(vel, 0.0, 1.0);
}
