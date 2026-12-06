// Artwork pass. Appended after "#define ART_PASS" + common.glsl + _img.glsl, followed by one mode file
// that defines: vec4 art(vec2 uv, vec2 p)  -> premultiplied colour + coverage.
uniform sampler2D uScene;   // scene rendered behind the art
uniform float uAmount;      // 0 = untouched picture, 1 = full mode
uniform float uTint;        // 0 = artwork colours, 1 = palette colours
uniform float uBehind;      // how much of the scene shows behind / through the art
uniform float uLine;        // neon line weight 0..1
uniform float uFill;        // neon: how much of the original picture stays under the lines
uniform float uDetail;      // neon: 0 = only the strongest contours, 1 = fine detail

vec4 art(vec2 uv, vec2 p);

void main() {
    vec2 p = (vUv - 0.5) * uRes / min(uRes.x, uRes.y) * 2.0;
    p = symmetry(p);
    vec2 uv = toUv(p);
    vec4 a = art(uv, p);
    vec4 dry = img(imgUv(uv));
    a = mix(dry, a, uAmount);
    // palette tint: map the art's tones onto the current palette ramp
    float l = luma(unpremul(a));
    vec3 tinted = mix(uPal[0], pal(l), smoothstep(0.0, 0.25, l)) * a.a * (0.6 + 0.8 * l);
    a.rgb = mix(a.rgb, tinted, uTint);
    vec3 behind = mix(uPal[0], texture(uScene, vUv).rgb, uBehind);
    vec3 c = behind * (1.0 - clamp(a.a, 0.0, 1.0)) + a.rgb;
    fragColor = vec4(max(c, vec3(0.0)), 1.0);
}
