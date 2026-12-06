// Smoke — the picture's contours breathe out coloured smoke that the music swirls away.
vec4 art(vec2 uv, vec2 p) {
    vec2 iu = imgUv(uv);
    vec4 d = texture(uLive, uv);
    vec4 src = imgLod(iu, 0.5);
    vec3 smoke = d.rgb * (0.8 + 0.6 * uBass);
    float sa = clamp(d.a, 0.0, 1.0);
    vec3 under = unpremul(src) * src.a * uFill;
    vec3 rgb = smoke + under * (1.0 - sa * 0.7);
    return vec4(rgb, clamp(sa + uFill * src.a, 0.0, 1.0));
}
