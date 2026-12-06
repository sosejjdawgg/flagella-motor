// Grow — reaction-diffusion living on the picture. The pattern is made of the picture's own
// colours, fresh growth glows hot, and the surface is lit like wet ink.
vec4 art(vec2 uv, vec2 p) {
    vec2 iu = imgUv(uv);
    vec2 tx = 1.0 / vec2(textureSize(uLive, 0));
    vec4 s = texture(uLive, uv);
    float v = s.g;
    float vx = texture(uLive, uv + vec2(tx.x, 0.0)).g - texture(uLive, uv - vec2(tx.x, 0.0)).g;
    float vy = texture(uLive, uv + vec2(0.0, tx.y)).g - texture(uLive, uv - vec2(0.0, tx.y)).g;
    float h = smoothstep(0.12, 0.32, v);
    vec3 n = normalize(vec3(-vx, -vy, 0.18));
    float la = tph(0.03);
    vec3 L = normalize(vec3(cos(la) * 0.6, sin(la) * 0.6, 0.8));
    float diff = 0.55 + 0.45 * max(dot(n, L), 0.0);
    float specl = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0) * (0.25 + 0.9 * uHigh);
    float rim = clamp(length(vec2(vx, vy)) * 4.0, 0.0, 1.0);

    vec4 src = imgLod(iu, 1.0);
    vec3 col = unpremul(src);
    // the pattern is made of the picture's colour, deepened and saturated so it reads as ink
    vec3 ink = mix(vec3(luma(col)), col, 1.5);
    ink = clamp(ink * (0.35 + 0.9 * h), 0.0, 1.2);
    ink = mix(pal(0.55), ink, src.a);
    float sat = length(col - vec3(luma(col)));
    ink = mix(ink, pal(0.3 + 0.6 * luma(col)) * 1.1, uTint * 0.0 + (1.0 - smoothstep(0.03, 0.15, sat)) * 0.55);
    float heat = clamp(s.b, 0.0, 1.5);
    vec3 hot = mix(ink, pal(0.95), 0.5) * heat * (0.25 + 0.9 * uKick);
    vec3 rgb = ink * h * diff * (0.95 + 0.4 * uBass) + hot * h + vec3(specl) * h * 0.6
             + mix(ink, pal(0.8), 0.5) * rim * (0.06 + 0.9 * uKick);
    vec3 under = col * src.a * uFill * 0.7;
    float a = clamp(h + uFill * src.a * 0.8 + rim * 0.2, 0.0, 1.0);
    return vec4(rgb + under * (1.0 - h), a);
}
