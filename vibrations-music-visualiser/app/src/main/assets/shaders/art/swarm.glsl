// Swarm — background for the particle swarm: a faint ghost of the picture.
// The particles are drawn by live/pfx.vert + pfx_draw.frag.
vec4 art(vec2 uv, vec2 p) {
    vec4 src = imgLod(imgUv(uv), 2.0);
    return src * uFill * 0.35;
}
