// Dye for Ink and Smoke: carried by the velocity field (uLive2), pulled back towards the
// picture by uHold (Ink re-forms), or emitted from the picture's contours (Smoke).
// Appended after "#define ART_PASS" + common.glsl + art/_img.glsl. State: premultiplied RGBA.
uniform float uDt;
uniform float uReset;
uniform float uSmoke;       // 0 = Ink (the picture itself melts), 1 = Smoke (contours emit)
uniform float uLod;
uniform vec4 uTouch;

vec2 velToUv(vec2 v) { return v * min(uRes.x, uRes.y) / uRes * 0.5; }

void main() {
    vec2 uv = vUv;
    vec2 iu = imgUv(uv);
    vec4 pic = imgLod(iu, uLod);
    if (uReset > 0.5) { fragColor = uSmoke > 0.5 ? vec4(0.0) : pic; return; }
    vec2 vel = texture(uLive2, uv).xy;
    vec4 d = texture(uLive, uv - velToUv(vel) * uDt);
    if (uSmoke < 0.5) {
        // re-form: strong hold snaps back fast, and stillness lets it settle
        float rate = mix(0.1, 4.0, uHold * uHold) * (1.0 - 0.5 * min(length(vel), 1.0));
        d = mix(d, pic, 1.0 - exp(-uDt * rate));
    } else {
        float e = clamp(edgeAt(iu, uLod + 1.0) * 2.0, 0.0, 1.0);
        vec3 col = unpremul(imgLod(iu, uLod + 1.5));
        float m = max(col.r, max(col.g, col.b));
        col = m > 0.03 ? col / m : pal(0.7);
        col = mix(pal(0.75), col, smoothstep(0.04, 0.2, length(col - vec3(luma(col)))) * 0.7 + 0.3);
        float emit = e * (0.4 + 1.8 * uBass + 2.5 * uKick) * uDt * 1.3;
        d += vec4(col, 1.0) * emit;
        d *= exp(-uDt * mix(2.2, 0.5, uHold));
    }
    if (uTouch.w > 0.0) {
        vec2 dd = (uv - uTouch.xy) * uRes / min(uRes.x, uRes.y);
        float g = exp(-dot(dd, dd) / (uTouch.z * uTouch.z * 0.25));
        d += vec4(pal(0.85), 1.0) * g * uTouch.w * uDt * 4.0 * uSmoke;
    }
    d = clamp(d, 0.0, uSmoke > 0.5 ? 1.4 : 3.0);
    d.a = min(d.a, 1.0);
    fragColor = d;
}
