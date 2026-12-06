// Fragment for pfx.vert points.
precision highp float;
in vec4 vCol;
in vec2 vIu;
in vec2 vTile;
in float vAng;
in float vGlow;
out vec4 fragColor;
uniform sampler2D uImage;
uniform float uShard;
uniform float uTint;
uniform vec3 uPal[4];
vec3 pal(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 a = mix(uPal[1], uPal[2], smoothstep(0.0, 0.6, t));
    return mix(a, uPal[3], smoothstep(0.6, 1.0, t));
}
vec3 tint(vec3 c, float a) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return mix(c, pal(l) * (0.6 + 0.8 * l), uTint);
}
void main() {
    vec2 pc = gl_PointCoord - 0.5;
    if (uShard > 0.5) {
        float cs = cos(vAng), sn = sin(vAng);
        vec2 l = mat2(cs, -sn, sn, cs) * pc * 1.45;
        vec2 al = abs(l);
        if (max(al.x, al.y) > 0.5) discard;
        vec2 iu = vIu + vec2(l.x, -l.y) * vTile;
        vec4 c = texture(uImage, vec2(iu.x, 1.0 - iu.y));
        if (c.a < 0.02) discard;
        vec3 rgb = tint(c.rgb / c.a, c.a);
        // lit bevel on the tile edge, hotter while it flies
        float edge = smoothstep(0.40, 0.5, max(al.x, al.y));
        rgb += (pal(0.9) * 0.6 + rgb * 0.6) * edge * min(vGlow, 1.0);
        rgb *= 1.0 + 0.25 * vGlow;
        fragColor = vec4(rgb * c.a, c.a);
    } else {
        float r2 = dot(pc, pc) * 4.0;
        float g = exp(-r2 * 3.0);
        if (g < 0.01) discard;
        vec3 c = tint(vCol.rgb / max(vCol.a, 1e-3), vCol.a);
        vec3 rgb = c * (0.55 + 0.9 * vGlow) + pal(0.95) * vGlow * 0.25;
        // additive: density at rest reconstructs the picture
        fragColor = vec4(rgb * g * vCol.a * 0.42, 0.0);
    }
}
