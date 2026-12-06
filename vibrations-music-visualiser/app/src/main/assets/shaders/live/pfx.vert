// Draws one point per particle (gl_VertexID -> state texel). Shatter: rotated image tiles;
// Swarm: soft glowing dots. Shares uniform names with the art pass.
precision highp float;
uniform sampler2D uLive;     // particle state
uniform sampler2D uImage;
uniform ivec2 uGrid;
uniform vec2 uRes;
uniform vec2 uImgSize;
uniform float uFit;
uniform float uShard;
uniform float uPLod;
uniform float uMaxPoint;
uniform float uKick;
uniform float uHigh;
out vec4 vCol;
out vec2 vIu;
out vec2 vTile;
out float vAng;
out float vGlow;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
    ivec2 c = ivec2(gl_VertexID % uGrid.x, gl_VertexID / uGrid.x);
    vec4 s = texelFetch(uLive, c, 0);
    vec2 iu = (vec2(c) + 0.5) / vec2(uGrid);
    vec4 col = textureLod(uImage, vec2(iu.x, 1.0 - iu.y), uPLod);
    float ca = uRes.x / uRes.y, ia = uImgSize.x / uImgSize.y;
    vec2 cover = ca > ia ? vec2(1.0, ia / ca) : vec2(ca / ia, 1.0);
    vec2 contain = ca > ia ? vec2(ca / ia, 1.0) : vec2(1.0, ia / ca);
    vec2 S = mix(cover, contain, uFit);
    vec2 uv = (iu - 0.5) / S + 0.5;
    vec2 ndc = uv * 2.0 - 1.0 + s.xy * min(uRes.x, uRes.y) / uRes;
    float tilePx = uRes.x / (S.x * float(uGrid.x));
    float speed = length(s.zw);
    float disp = length(s.xy);
    if (col.a < 0.04) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); gl_PointSize = 1.0; vCol = vec4(0.0); return; }
    gl_Position = vec4(ndc, 0.0, 1.0);
    float h = hash12(vec2(c));
    if (uShard > 0.5) {
        gl_PointSize = min(tilePx * 1.45, uMaxPoint);
        vAng = (s.x * 2.7 - s.y * 3.3) * (h - 0.5) * 3.0;     // tiles spin as they fly, square at home
    } else {
        gl_PointSize = clamp(tilePx * (1.7 + 1.2 * uKick * h) * (1.0 + 0.6 * min(speed, 2.0)), 1.5, uMaxPoint);
        vAng = 0.0;
    }
    vCol = col;
    vIu = iu;
    vTile = 1.0 / vec2(uGrid);
    vGlow = clamp(speed * 0.35 + disp * 0.6, 0.0, 1.5) * (0.4 + 0.8 * uKick) + uHigh * 0.3 * h;
}
