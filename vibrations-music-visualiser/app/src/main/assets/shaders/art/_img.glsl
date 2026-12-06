// Artwork helpers, shared by the art pass (_main.glsl) and the living simulations (live/*.frag).
// Appended after "#define ART_PASS" + common.glsl.
uniform sampler2D uImage;   // up-res'd artwork (premultiplied alpha), row 0 = top of the picture
uniform sampler2D uEdge;    // R = edge strength, mipmapped (thicker lines at higher LOD)
uniform vec2 uImgSize;
uniform float uFit;         // 0 = fill (crop to cover), 1 = fit (whole picture)

// Living modes (reaction-diffusion / fluid). uLive = simulation state, uLive2 = fluid velocity.
uniform sampler2D uLive;
uniform sampler2D uLive2;
uniform float uStyle;       // RD pattern family 0..1 (spots .. worms); fluid: swirl size
uniform float uHold;        // how strongly the picture holds its shape
uniform float uFlow;        // how much the field swims / swirls
uniform float uMaskAlpha;   // 1 = shape from alpha (logos), 0 = from brightness (photos)
uniform float uInvert;      // 1 = grow in the dark / outside the shape

vec2 imgUv(vec2 uv) {
    float ca = uRes.x / uRes.y;
    float ia = uImgSize.x / uImgSize.y;
    vec2 cover = ca > ia ? vec2(1.0, ia / ca) : vec2(ca / ia, 1.0);
    vec2 contain = ca > ia ? vec2(ca / ia, 1.0) : vec2(1.0, ia / ca);
    return (uv - 0.5) * mix(cover, contain, uFit) + 0.5;
}
float inside(vec2 iu) {
    vec2 e = step(vec2(0.0), iu) * step(iu, vec2(1.0));
    return e.x * e.y;
}
vec4 img(vec2 iu) { return texture(uImage, vec2(iu.x, 1.0 - iu.y)) * inside(iu); }
vec4 imgLod(vec2 iu, float lod) { return textureLod(uImage, vec2(iu.x, 1.0 - iu.y), lod) * inside(iu); }
float edgeAt(vec2 iu, float lod) { return textureLod(uEdge, vec2(iu.x, 1.0 - iu.y), lod).r * inside(iu); }
vec3 unpremul(vec4 c) { return c.rgb / max(c.a, 1e-4); }
// canvas uv <-> centred p (short side = [-1, 1])
vec2 toUv(vec2 p) { return p * min(uRes.x, uRes.y) / uRes * 0.5 + 0.5; }

// "Ink": where the picture is, 0..1. Logos use their alpha, photos their brightness.
float inkAt(vec2 iu, float lod) {
    vec4 c = imgLod(iu, lod);
    float base = mix(luma(unpremul(c)) * c.a, c.a, uMaskAlpha);
    float t = mix(base, 1.0 - base, uInvert);
    return t * mix(inside(iu), 1.0, uMaskAlpha * uInvert);
}
// A smooth, divergence-free swirl field (curl of loop-safe noise). Units: ~1 per second.
vec2 curlFlow(vec2 uv, float scale) {
    vec2 q = (uv - 0.5) * uRes / min(uRes.x, uRes.y) * scale;
    vec3 o = tloop(0.12);
    float e = 0.06;
    float n0 = fbm4(vec3(q, 0.0) + o);
    float nx = fbm4(vec3(q + vec2(e, 0.0), 0.0) + o);
    float ny = fbm4(vec3(q + vec2(0.0, e), 0.0) + o);
    return vec2(ny - n0, -(nx - n0)) / e;
}
// Inverse of imgUv: picture uv -> canvas uv.
vec2 uvFromImg(vec2 iu) {
    float ca = uRes.x / uRes.y;
    float ia = uImgSize.x / uImgSize.y;
    vec2 cover = ca > ia ? vec2(1.0, ia / ca) : vec2(ca / ia, 1.0);
    vec2 contain = ca > ia ? vec2(ca / ia, 1.0) : vec2(1.0, ia / ca);
    return (iu - 0.5) / mix(cover, contain, uFit) + 0.5;
}
