// Ink — the picture is liquid. Kicks tear it into vortices, mids stir it, and it re-forms
// (as fast as Hold says) when the music lets go.
vec4 art(vec2 uv, vec2 p) {
    vec2 tx = 1.0 / vec2(textureSize(uLive, 0));
    vec4 d = texture(uLive, uv);
    float lx = luma(texture(uLive, uv + vec2(tx.x, 0.0)).rgb) - luma(texture(uLive, uv - vec2(tx.x, 0.0)).rgb);
    float ly = luma(texture(uLive, uv + vec2(0.0, tx.y)).rgb) - luma(texture(uLive, uv - vec2(0.0, tx.y)).rgb);
    vec3 n = normalize(vec3(-lx, -ly, 0.25));
    float la = tph(0.03);
    vec3 L = normalize(vec3(cos(la) * 0.5, sin(la) * 0.5, 0.85));
    float sheen = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 30.0) * (0.15 + 0.7 * uHigh);
    vec2 vel = texture(uLive2, uv).xy;
    float speed = clamp(length(vel) * 0.6, 0.0, 1.0);
    vec3 rgb = d.rgb * (0.9 + 0.25 * uBass) + vec3(sheen) * d.a + pal(0.9) * speed * speed * d.a * (0.1 + 0.6 * uKick);
    return vec4(rgb, d.a);
}
