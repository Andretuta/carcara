// Pele da nave em escala de milímetro. Juntas e rebites são guardados como vetores (cada texel aponta para a junta e o rebite
// mais próximos), por isso continuam nítidos a 1 m em 4K; verniz, lascas, telhas e avisos são calculados no fragmento com filtro analítico.
import { THREE, passeMat, u } from './nucleo.js';

const ALC = .016;   // alcance (m) guardado em cada texel do mapa vetorial
export const TIPO = { junta: 0, fresta: 1, cordao: 2, vedante: 3, rebite: 0, parafuso: 1, fecho: 2, furo: 3 };

// Coleta dos traços em metros no plano do atlas. lin: [u0,v0,u1,v1,largura,tipo,ponta0,ponta1]; reb: [u,v,raio,tipo]
export class Tracos {
  constructor() { this.lin = []; this.reb = []; this.dec = []; }
  poli(pts, larg, tipo = 0, fecha = false) { const n = pts.length; for (let i = 1; i < n; i++) this.lin.push([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], larg, tipo, !fecha && i === 1 ? 1 : 0, !fecha && i === n - 1 ? 1 : 0]); }
  ret(z, x, w, h, r, larg, tipo = 1) { const p = []; r = Math.min(r, w / 2, h / 2); for (let c = 0; c < 4; c++) for (let i = 0; i <= 5; i++) { const a = (c + i / 5) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1; p.push([z + sx * (w / 2 - r) + Math.cos(a) * r, x + sy * (h / 2 - r) + Math.sin(a) * r]); } p.push(p[0]); this.poli(p, larg, tipo, true); }
  ponto(z, x, r, tipo = 0) { this.reb.push([z, x, r, tipo]); }
  fila(z0, x0, z1, x1, passo, r, tipo = 0) { const L = Math.hypot(z1 - z0, x1 - x0), n = Math.max(1, Math.round(L / passo)); for (let i = 0; i < n; i++) { const k = (i + .5) / n; this.ponto(z0 + (z1 - z0) * k, x0 + (x1 - x0) * k, r, tipo); } }
  // aviso: texto, centro, altura do texto (m), giro em quartos de volta, cor
  aviso(s, z, x, alt, giro = 0, cor = '#1b1b1c', o = {}) { this.dec.push({ s, z, x, alt, giro, cor, ...o }); }
}

const VQ = 'in vec4 iA,iB; uniform vec4 uAt; flat out vec4 vA; flat out vec4 vB;';
const F_LIN = `precision highp float; precision highp int; flat in vec4 vA; flat in vec4 vB; uniform vec4 uAt; uniform vec2 uFx; uniform float lado; out vec4 o;
void main(){ if(gl_FragCoord.y<uFx.x||gl_FragCoord.y>uFx.y) discard; vec2 m=(gl_FragCoord.xy/lado-uAt.zw)/uAt.xy, a=vA.xy, d=vA.zw-vA.xy; float L=length(d); vec2 t=d/L; float s=dot(m-a,t); vec2 r=m-(a+t*clamp(s,0.,L)); float di=length(r); if(di>${ALC}) discard;
  bool fim=s>L*.5; float E=fim?L-s:s; if((fim?vB.w:vB.z)<.5) E=${ALC}; vec2 tt=fim?t:-t, n=vec2(-tt.y,tt.x);
  o=vec4(fract(atan(tt.y,tt.x)/6.28318530718+1.),dot(a-m,n)/${2 * ALC}+.5,clamp(E/${2 * ALC}+.5,0.,1.),(min(63.,floor(vB.x*4000.+.5))+64.*vB.y)/255.); gl_FragDepth=1.-di/${ALC}; }`;
const F_REB = `precision highp float; precision highp int; flat in vec4 vA; uniform vec4 uAt; uniform vec2 uFx; uniform float lado; out vec4 o;
void main(){ if(gl_FragCoord.y<uFx.x||gl_FragCoord.y>uFx.y) discard; vec2 m=(gl_FragCoord.xy/lado-uAt.zw)/uAt.xy, d=vA.xy-m; float di=length(d)-vA.z; if(max(abs(d.x),abs(d.y))>${ALC}*.99) discard;
  o=vec4(d/${2 * ALC}+.5,(min(63.,floor(vA.z*4000.+.5))+64.*vA.w)/255.,fract(sin(dot(vA.xy,vec2(127.1,311.7)))*43758.5453)); gl_FragDepth=clamp(.7-di/${2 * ALC},0.,1.); }`;

// partes: [{ tr: Tracos, at: [escU, escV, desU, desV] (uv = metros·esc + des), fx: [v0, v1] }]; chapas: canvas com uma cor aleatória por chapa
export function cozeVetores(nuc, partes, chapas, flip = false, lado = 4096) {
  const r = nuc.r, rt = new THREE.WebGLArrayRenderTarget(lado, lado, 4, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
  const cena = new THREE.Scene(), quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], malha = (frag, vert, A, B, p) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: { uAt: u(new THREE.Vector4(...p.at)), uFx: u(new THREE.Vector2(p.fx[0] * lado, p.fx[1] * lado)), lado: u(lado) }, side: THREE.DoubleSide, depthFunc: THREE.LessEqualDepth })); m.frustumCulled = false; return m;
  };
  const E = ALC * 1.5, VL = `${VQ} void main(){ vA=iA; vB=iB; vec2 d=iA.zw-iA.xy; float L=length(d); vec2 t=d/L,n=vec2(-t.y,t.x), c=(iA.xy+iA.zw)*.5+t*position.x*(L*.5+${E})+n*position.y*${E}; gl_Position=vec4((c*uAt.xy+uAt.zw)*2.-1.,.5,1.); }`, VR = `${VQ} void main(){ vA=iA; vB=iB; vec2 c=iA.xy+position.xy*${ALC * 1.3}; gl_Position=vec4((c*uAt.xy+uAt.zw)*2.-1.,.5,1.); }`;
  for (let camada = 0; camada < 3; camada++) {
    cena.clear();
    for (const p of partes) {
      if (camada < 2) { const l = p.tr.lin.filter(([a, b, c, d]) => (Math.abs(c - a) >= Math.abs(d - b) ? 0 : 1) === camada && Math.hypot(c - a, d - b) > 1e-5); if (l.length) cena.add(malha(F_LIN, VL, l.flatMap((s) => s.slice(0, 4)), l.flatMap((s) => s.slice(4, 8)), p)); }
      else if (p.tr.reb.length) cena.add(malha(F_REB, VR, p.tr.reb.flat(), p.tr.reb.flat(), p));
    }
    r.setRenderTarget(rt, camada); r.setClearColor(0, 0); r.clear(true, true, false); r.render(cena, nuc.cam0); for (const m of cena.children) { m.geometry.dispose(); m.material.dispose(); }
  }
  // camada 3: cor aleatória por chapa + número do aviso que cobre o texel
  const dec = partes.flatMap((p) => p.tr.dec.map((d) => [d, p])), N = Math.max(1, dec.length), cx = Array.from({ length: N }, () => new THREE.Vector4()), t = new THREE.CanvasTexture(chapas); t.flipY = flip; t.colorSpace = THREE.NoColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false;
  const { atlas, da, db } = cozeAvisos(nuc, dec.map((d) => d[0]), lado); dec.forEach(([d, p], i) => cx[i].set((d.z - d.lu / 2) * p.at[0] + p.at[2], (d.x - d.lv / 2) * p.at[1] + p.at[3], (d.z + d.lu / 2) * p.at[0] + p.at[2], (d.x + d.lv / 2) * p.at[1] + p.at[3]));
  const m = passeMat(`precision highp float; uniform sampler2D t; uniform vec4 c[${N}]; in vec2 vUv; out vec4 o; void main(){ int k=0; for(int i=0;i<${N};i++) if(vUv.x>c[i].x&&vUv.x<c[i].z&&vUv.y>c[i].y&&vUv.y<c[i].w) k=i+1; o=vec4(texture(t,vUv).rgb,float(k)/255.); }`, { t: u(t), c: u(cx) }); nuc.passe(m, rt, { camada: 3 }); m.dispose(); t.dispose();
  return { tVet: rt.texture, tAv: atlas, uDa: da, uDb: db, ND: N, LADO: lado };
}

// Atlas de avisos: cada um ocupa uma célula; o fragmento amplia com borda nítida. Com `fig` a célula é um desenho de d.w × d.h metros
function cozeAvisos(nuc, l, W) {
  const H = W / 2, c = new OffscreenCanvas(W, H), g = c.getContext('2d'), da = [], db = []; let x = 8, y = 8, alt = 0; const mg = .012, celas = new Map();   // aviso repetido (os dois lados da nave) usa a mesma célula
  for (const d of [...l].sort((a, b) => b.alt - a.alt)) {   // px por metro: 1500 nos miúdos, menos nos grandes
    if (d.fig) { d.s = ''; d.pm ??= Math.min(1500, 260 / d.h); }
    const linhas = d.s.split('\n'), pm = d.pm || Math.min(1500, 195 / d.alt), f = `${d.peso || 600} ${d.alt * pm / .72}px "Barlow Condensed"`; g.font = f; const larg = Math.max(...linhas.map((s) => g.measureText(s).width), 1), pas = d.alt * pm * 1.45, m = mg * pm + d.alt * pm * (d.cx ? .55 : .3), w = Math.ceil(d.fig ? d.w * pm : larg + 2 * m), h = Math.ceil(d.fig ? d.h * pm : pas * linhas.length - d.alt * pm * .45 + 2 * m);
    const cha = d.fig || [d.s, d.alt, d.cor, d.peso, d.cx].join('|'), nova = !celas.has(cha); if (nova && x + w > W - 8) { x = 8; y += alt + 8; alt = 0; } if (nova) celas.set(cha, [x, y]); const [cX, cY] = celas.get(cha);
    if (nova) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = g.strokeStyle = d.cor; g.font = f; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; if (d.cx) { g.lineWidth = d.alt * pm * .1; const e = mg * pm; g.strokeRect(x + e, y + e, w - 2 * e, h - 2 * e); }
    if (d.fig) { g.translate(x, y); g.scale(w, h); d.fig(g); } else linhas.forEach((s, i) => g.fillText(s, x + w / 2, y + m + d.alt * pm + pas * i)); g.restore(); }
    const a = w / pm, b = h / pm, q = d.giro & 1; d.lu = q ? b : a; d.lv = q ? a : b;
    // metros no plano do atlas da pele → uv no atlas de avisos (o eixo v do casco visto de cima é espelhado: `esp`)
    const cs = [1, 0, -1, 0][d.giro & 3], sn = [0, 1, 0, -1][d.giro & 3], e = d.esp ?? -1, k = l.indexOf(d); da[k] = new THREE.Vector4(d.z, d.x, (cX + w / 2) / W, (cY + h / 2) / H); db[k] = new THREE.Vector4(cs * pm / W, sn * pm / W, -sn * pm / H * e, cs * pm / H * e); if (nova) { x += w + 8; alt = Math.max(alt, h); }
  }
  if (!l.length) { da.push(new THREE.Vector4()); db.push(new THREE.Vector4()); } if (y + alt > H) console.log('avisos passaram do atlas', y + alt);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; nuc.r.initTexture(t); return { atlas: t, da, db };
}

// Micro-relevo que se repete a cada 35 cm: RG inclinação do verniz (casca de laranja), B riscos finos, A ruído de lasca com distribuição uniforme
export function cozeMicro(nuc) {
  const rt = nuc.rt(4096, 4096, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); rt.texture.anisotropy = 2;
  nuc.passe(passeMat(`precision highp float; precision highp int; in vec2 vUv; out vec4 o;
uvec2 pcg(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v; }
vec2 h2(vec2 p,float n){ ivec2 q=ivec2(mod(p,n)); return vec2(pcg(uvec2(q+ivec2(int(n)*7,31))))/4294967295.; }
float g2(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(h2(i+o,n)*2.-1.,f-o)
  return mix(mix(G(vec2(0)),G(vec2(1,0)),w.x),mix(G(vec2(0,1)),G(vec2(1)),w.x),w.y); }
float vo(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); float a=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+h2(i+g,n)-f; a=min(a,dot(r,r)); } return sqrt(a); }
float casca(vec2 p){ return g2(p,88.)*.9+g2(p+.37,150.)*.45+g2(p+.71,34.)*1.1; }   // ondas de 2 a 10 mm
float risco(vec2 p,float n,float s){ p+=.0035*vec2(g2(p,5.+s),g2(p+.4,5.+s)); vec2 q=vec2(p.x,p.y*n), i=floor(q); float r=0.; for(int k=0;k<2;k++){ vec2 h=h2(vec2(s*13.+float(k)*5.,i.y),n); float len=.04+.26*h.x*h.x, x=fract(p.x-h.y); vec2 e=h2(vec2(s*29.+float(k)*3.,i.y),n); float y=fract(q.y)-(.2+.6*e.x)-(x-len*.5)*(e.y-.5)*3.; r=max(r,smoothstep(.055*n/90.,0.,abs(y))*smoothstep(0.,.01,x)*smoothstep(len,len*.7,x)*(.35+.65*e.y)); } return r; }
void main(){ vec2 p=vUv; float e=1./4096.; vec2 g=vec2(casca(p+vec2(e,0))-casca(p-vec2(e,0)),casca(p+vec2(0,e))-casca(p-vec2(0,e)));
  float r=max(max(risco(p,90.,1.),risco(p.yx,70.,2.)*.7),max(risco(p+vec2(.3,.6),120.,3.)*.6,risco(vec2(p.x+p.y,p.y-p.x),80.,4.)*.55));
  float n=.5+g2(p,6.)*.55+g2(p+.2,13.)*.42+g2(p+.4,29.)*.34+g2(p+.6,61.)*.27+g2(p+.8,127.)*.2+g2(p+.1,263.)*.14, v=vo(p,40.)*.5+vo(p+.3,97.)*.35; n=mix(n,v*1.2,.35); n=smoothstep(.2,.8,n);
  o=vec4(clamp(g*3.2+.5,0.,1.),r,n); }`), rt); return rt.texture;
}

// Mapa auxiliar de 2048²: R oclusão do céu calculada na própria forma, G desgaste, B fuligem/óleo, A calor
export function cozeAux(nuc, malhas, pintura, vt) {
  if (!malhas) { const t = new THREE.CanvasTexture(pintura); t.flipY = true; t.colorSpace = THREE.NoColorSpace; const rt = nuc.rt(1024, 1024, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), m = passeMat('uniform sampler2D p; in vec2 vUv; out vec4 o; void main(){ o=vec4(mix(.5,1.,smoothstep(.02,.3,vUv.y)),texture(p,vUv).rgb); }', { p: u(t) }); nuc.passe(m, rt); m.dispose(); t.dispose(); return rt.texture; }   // aletas: só a raiz é ocluída
  const n = 1536, f = (cima) => { const rt = nuc.rt(n, n, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: true }), cam = new THREE.OrthographicCamera(-12.3, 12.3, 8.6, -8.6, 0, 40), c = new THREE.Scene(), mt = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'out float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `in float y; out vec4 o; void main(){ o=vec4(${cima ? 'y' : '-y'}+10.); }` });   // fora da planta fica −10 m
    for (const g of malhas) { const m = new THREE.Mesh(g, mt); m.frustumCulled = false; c.add(m); }
    cam.up.set(0, 0, 0); cam.matrixAutoUpdate = false; const s = cima ? 1 : -1; cam.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, 0, 0), new THREE.Vector3(0, s, 0)).setPosition(0, s * 20, 0); cam.matrixWorldNeedsUpdate = true; cam.updateMatrixWorld(true);
    nuc.r.setRenderTarget(rt); nuc.r.setClearColor(0, 0); nuc.r.clear(true, true, false); nuc.r.render(c, cam); mt.dispose(); return rt; };
  const a = f(true), b = f(false), tp = new THREE.CanvasTexture(pintura); tp.flipY = false; tp.colorSpace = THREE.NoColorSpace;
  const rt = nuc.rt(2048, 2048, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.anisotropy = 8;
  const m = passeMat(`precision highp float; uniform sampler2D a,b,p; uniform float vt; in vec2 vUv; out vec4 o; bool ba; float H(vec2 m){ vec2 q=vec2((m.x+12.3)/24.6,(m.y+8.6)/17.2); return (ba?textureLod(b,vec2(q.x,1.-q.y),0.).r:textureLod(a,q,0.).r)-10.; }
void main(){ ba=vUv.y>vt; vec2 m=vec2(vUv.x*24.6-12.3,ba?(vUv.y-vt)/(1.-vt)*8.6:vUv.y/vt*17.2-8.6); float h=H(m), e=.03, s=0.; vec2 g=vec2(H(m+vec2(e,0))-H(m-vec2(e,0)),H(m+vec2(0,e))-H(m-vec2(0,e)))/(2.*e); g=clamp(g,-3.,3.);
  for(int i=0;i<24;i++){ float an=float(i)*.2618; vec2 d=vec2(cos(an),sin(an)); float tg=dot(g,d), ma=tg; for(int k=1;k<=22;k++){ float t=.04*pow(1.24,float(k)); ma=max(ma,(H(m+d*t)-h-.006)/t*smoothstep(4.5,1.5,t)+min(tg,0.)*(1.-smoothstep(4.5,1.5,t))); } s+=ma/sqrt(1.+ma*ma)-tg/sqrt(1.+tg*tg); }
  vec3 q=texture(p,vUv).rgb; o=vec4(clamp(1.-s/24.*1.15,0.,1.),q); }`, { a: u(a.texture), b: u(b.texture), p: u(tp), vt: u(vt) }); nuc.passe(m, rt); m.dispose(); tp.dispose(); a.dispose(); b.dispose(); return rt.texture;
}

// ---------------- GLSL. O material define ND, LADO, ESPELHO (inverte o aviso no lado espelhado) e, antes de chamar detalhe(), uEsc (metros por uv e
// deslocamento), pH (inclinação da superfície no plano do atlas) e as tangentes pT/pB
export const G_PELE = `
uniform highp sampler2DArray tVet; uniform sampler2D tMic,tAux,tAv,tRis,tSuj; uniform vec4 uDa[ND],uDb[ND]; uniform mat3 normalMatrix;
vec4 uEsc=vec4(1); vec2 pH=vec2(0); vec3 pT=vec3(1,0,0),pB=vec3(0,1,0);
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 h33(vec3 p){ return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453); }
float faixa(float s,float w,float f){ return clamp((min(s+f*.5,w)-max(s-f*.5,-w))/f,0.,1.); }   // linha de meia largura w vista por um filtro de largura f
vec2 pInc=vec2(0),pIncV=vec2(0); float pVer=1.,pAO=1.,pPe=0.,pNum=1.;
// borda de tinta nítida quando o mapa de 3 mm/px é ampliado: refaz a transição entre as duas cores vizinhas na largura de um pixel
vec3 nitido(sampler2D t,vec2 uv,vec3 c,float mag){
  if(mag<1.4) return c; vec2 e=1./vec2(textureSize(t,0)); const vec3 l=vec3(.3,.59,.11); vec2 g=vec2(dot(textureLod(t,uv+vec2(e.x,0),0.).rgb-textureLod(t,uv-vec2(e.x,0),0.).rgb,l),dot(textureLod(t,uv+vec2(0,e.y),0.).rgb-textureLod(t,uv-vec2(0,e.y),0.).rgb,l)); float m=length(g); if(m<.05) return c; g/=m;
  vec3 a=textureLod(t,uv+g*e*1.7,0.).rgb, b=textureLod(t,uv-g*e*1.7,0.).rgb; float k=clamp(dot(c-b,a-b)/max(dot(a-b,a-b),1e-4),0.,1.); return mix(c,mix(b,a,clamp((k-.5)*mag+.5,0.,1.)),smoothstep(.05,.12,m)); }
// uma classe de juntas: devolve (cobertura da fresta, proximidade para sujeira) e soma a inclinação das bordas; dv empurra a leitura da chapa para dentro dela
vec2 junta(int c,ivec2 ti,vec2 dp,vec2 dx,vec2 dy,vec2 H,inout vec2 dv,out float tipo,out vec4 reta){
  vec4 q=texelFetch(tVet,ivec3(ti,c),0); float cod=floor(q.a*255.+.5); tipo=floor(cod/64.); reta=vec4(0,0,1,0); if(mod(cod,64.)<.5) return vec2(0);
  float w=mod(cod,64.)*.000125, an=q.r*6.28318530718; vec2 t=vec2(cos(an),sin(an)), n=vec2(-t.y,t.x); reta=vec4(n,(q.g-.5)*.032,w); float k=sqrt((1.+dot(H,H))/(1.+dot(H,t)*dot(H,t)));   // metros medidos sobre a superfície
  float s=(dot(dp,n)-(q.g-.5)*.032)*k, e=dot(dp,t)-(q.b-.5)*.032, f=max((abs(dot(dx,n))+abs(dot(dy,n)))*k,1e-5), ft=max(abs(dot(dx,t))+abs(dot(dy,t)),1e-5), fim=q.b>.998?1.:clamp(.5-e/ft,0.,1.);
  dv+=n*(s>=0.?1.:-1.)*.0085*step(abs(s),.0085); float g=faixa(s,w,f)*fim, b=max(.0007,f*.7); float borda=exp(-pow((abs(s)-w-b*.4)/b,2.))*min(1.,.0007/b)*fim; pInc-=n*sign(s)*borda*(tipo<.5?.34:tipo<1.5?.8:-.4);
  return vec2(g,exp(-max(abs(s)-w,0.)*210.)*fim); }
void detalhe(vec2 uv,vec3 nO,bool telha,inout vec3 cor,inout float rug,inout float met){
  vec2 m=uv*uEsc.xy, dx=dFdx(m), dy=dFdy(m); vec2 H=pH; float fp=max(length(vec3(dx,dot(H,dx))),length(vec3(dy,dot(H,dy)))); pPe=fp;
  vec4 aux=texture(tAux,uv); pAO=aux.r; float perto=1.-smoothstep(.0045,.0115,fp);
  vec2 tx=uv*LADO; ivec2 ti=ivec2(floor(tx)); vec2 dp=(tx-floor(tx)-.5)*uEsc.xy/LADO; vec2 dv=vec2(0); float t0=0.,t1=0.; vec2 j0=vec2(0),j1=vec2(0); vec4 r0=vec4(0,0,1,0),r1=r0;
  if(perto>0.){ j0=junta(0,ti,dp,dx,dy,H,dv,t0,r0); j1=junta(1,ti,dp,dx,dy,H,dv,t1,r1); }
  vec4 ch=texelFetch(tVet,ivec3(clamp(ivec2(floor((uv+dv/uEsc.xy)*LADO)),ivec2(0),ivec2(int(LADO)-1)),3),0); vec3 hc=h33(ch.rgb*255.);
  // micro-relevo em metros sobre a superfície: estica o eixo mais inclinado
  vec2 mm=m*vec2(sqrt(1.+H.x*H.x),sqrt(1.+H.y*H.y)); vec4 mi=texture(tMic,mm/.35), mi2=texture(tMic,mm.yx/1.37+.31); float ris=texture(tRis,mm/.55).r, suj=texture(tSuj,mm/.9).r, suj2=texture(tSuj,mm.yx/3.7+.2).r;
  if(!telha){
    // verniz: casca de laranja, cada chapa com ondulação, tom e brilho próprios
    float lam=1.-smoothstep(.0006,.0025,fp); pIncV+=(mi.rg-.50196)*.085*lam*(.6+.8*hc.x); vec2 on=vec2(sin(m.x*7.1+hc.x*40.+sin(m.y*3.3)*1.1),sin(m.y*8.3+hc.y*40.+sin(m.x*2.9)*1.3)); vec2 emp=on*.0030+(hc.xy-.5)*.0055; pIncV+=emp; pInc+=emp;
    cor*=1.+(hc.z-.5)*.10+(suj2-.5)*.14; cor=mix(cor,cor*vec3(1.03,1.,.95),hc.y*.6); float troca=step(.90,fract(hc.x*7.31)); cor*=mix(vec3(1.),vec3(.84,.86,.88),troca); rug+=troca*.05;   // chapa trocada: outro lote de tinta
    // escorrido fino no sentido do vento (+x do atlas é para trás)
    float ec=smoothstep(.40,.80,texture(tSuj,vec2(m.x*.10+hc.y*.3,m.y*1.7)).r)*(.25+.95*suj2); cor*=1.-ec*vec3(.23,.25,.29); rug=mix(rug,.62,ec*.35); pVer*=1.-.35*ec; rug=clamp(rug+(hc.x-.5)*.06+(suj-.5)*.16,.12,1.); pVer=mix(.75,1.05,hc.y)*(1.-.35*suj);   // com o dobro de variação por chapa a asa preta virava xadrez no sol rasante
    // poeira e fuligem
    float ful=aux.b; cor*=1.-ful*(.25+.5*suj2); rug=mix(rug,.75,ful*.5); pVer*=1.-.7*ful;
    // riscos finos abrem o verniz
    float fr=max(mi.b*(1.-smoothstep(.0004,.0016,fp)),ris*.6)*(.35+1.3*aux.g); rug=mix(rug,.5,fr*.55); cor=mix(cor,cor*.7+.09,fr*.35); pVer*=1.-.6*fr;
    // lascas: ruído contra o mapa de desgaste; primeiro aparece o primer, depois o metal
    float rl=mi.a*.62+mi2.a*.38, d=aux.g*1.18-rl-.06+max(j0.y*t0,j1.y*t1)*.05*aux.g, fl=max(fwidth(rl)*.9,.012), prim=smoothstep(-.05-fl,-.05+fl,d), metl=smoothstep(-fl,fl,d);
    vec3 prm=mix(vec3(.235,.255,.09),vec3(.30,.29,.27),step(.45,hc.z)); cor=mix(cor,prm*(.8+.4*suj),prim); rug=mix(rug,.72,prim); pVer*=1.-prim; float esc=mi2.b*.5+ris; cor=mix(cor,vec3(.60,.605,.60)*(.78+.3*mi.a)*(1.-.25*suj2),metl); met=mix(met,1.,metl); rug=mix(rug,.34+.2*esc,metl);
    // degrau da tinta na beira da lasca: gradiente de tela levado para os eixos do atlas
    float d1=dFdx(d), d2=dFdy(d), dt=dx.x*dy.y-dx.y*dy.x; vec2 gd=vec2(d1*dy.y-d2*dx.y,d2*dx.x-d1*dy.x)*sign(dt); pInc+=gd/max(length(gd),1e-9)*smoothstep(-.10-fl,-.03,d)*smoothstep(.03+fl,-.02,d)*lam*.22;
    // calor: o metal e a tinta escurecem e ganham tons de palha, púrpura e azul
    float ca=aux.a; if(ca>.01){ vec3 tq=mix(vec3(1.),vec3(1.08,.86,.58),smoothstep(.05,.35,ca)); tq=mix(tq,vec3(.62,.42,.50),smoothstep(.35,.6,ca)); tq=mix(tq,vec3(.34,.38,.52),smoothstep(.6,.9,ca)); cor*=mix(vec3(1.),tq,.85); pVer*=1.-ca*.9; rug=mix(rug,.6,ca*.4); }
  } else {
    // telhas térmicas de 20 cm: fresta fina, beira gasta (nunca o meio da face), furo de impermeabilização e vidrado que apaga com a idade
    vec2 q=vec2(m.x,m.y-uEsc.w)/.2; q.x+=.5*mod(floor(q.y),2.); vec2 id=floor(q), f=(fract(q)-.5)*.2; float ld=(ESPELHO).y; vec3 ht=h33(vec3(id,3.+ld)); vec2 a=.1-abs(f), k=vec2(sqrt(1.+H.x*H.x),sqrt(1.+H.y*H.y)); vec2 fu=abs(dx)+abs(dy); float gx=faixa(a.x*k.x,.0011,max(fu.x*k.x,1e-5)), gy=faixa(a.y*k.y,.0011,max(fu.y*k.y,1e-5)), g=max(gx,gy)*perto;
    a*=k; float r=min(a.x,a.y), fb=max(fp,3e-4), lam=1.-smoothstep(.0006,.0025,fp), qb=smoothstep(.004,0.,r)*perto*min(1.,.004/fb); vec2 inc=vec2(a.x<a.y?sign(f.x)*qb:0.,a.x<a.y?0.:sign(f.y)*qb)*.22; pInc+=inc+(ht.xy-.5)*.007; pIncV+=inc+(ht.xy-.5)*.007;
    float bw=.0008+.0052*smoothstep(.50,.90,mi.a*.6+mi2.a*.4)*ht.z, be=clamp((bw-r)/fb+.5,0.,1.)*min(1.,2.*bw/fb)*perto*(1.-g), fo=length(f*k), an=faixa(fo-.0056,.0009,fb)*perto, bu=faixa(fo,.0034,fb)*perto;
    /* o atlas é espelhado: cada telha trocada vale só de um lado, no outro fica velha e com o número apagado */ float nv=smoothstep(.52,.42,rug); if(nv>0.&&(h21(id+9.)<.5?1.:-1.)!=ld){ cor=mix(cor,vec3(.036,.036,.037),nv); rug=mix(rug,.62,nv); pNum=1.-.8*nv; nv=0.; }
    pVer=mix(.13,.46,nv)*(1.-be)*(1.-g); cor*=(.88+.24*suj)*(.90+.20*ht.y); cor=mix(cor,cor*.42,max(g,bu*.8)); cor=mix(cor,vec3(.115,.110,.102),max(be*.5,an*.35)); rug=clamp(rug+(suj-.5)*.18+be*.2+g*.3,.2,1.); pInc+=(mi.rg-.5)*.16*lam; pIncV+=(mi.rg-.5)*.1*lam;
    cor=mix(cor,vec3(.12),max(mi.b*lam*.08,ris*.05));
  }
  if(perto>0.){
    // sujeira presa nas juntas e fundo da fresta
    float js=max(j0.y,j1.y), jg=max(j0.x,j1.x), ti2=j0.x>j1.x?t0:t1; float sj=js*(.25+.9*suj2)*perto; cor*=1.-sj*(telha?.25:.52); rug=mix(rug,.7,sj*.4); pVer*=1.-.6*js*perto; jg*=perto; vec3 fd=ti2<.5?cor*.28:ti2<1.5?vec3(.008):ti2<2.5?cor*.8:vec3(.055,.052,.05); cor=mix(cor,fd,jg); met=mix(met,0.,jg); rug=mix(rug,.85,jg); pVer*=1.-jg; pAO*=1.-.7*jg;
    // rebites, parafusos, fechos rápidos e furos
    vec4 r=texelFetch(tVet,ivec3(ti,2),0); float cod=floor(r.b*255.+.5), ra=mod(cod,64.)*.00025, tp=floor(cod/64.);
    vec2 cr=(r.rg-.5)*.032; if(ra>0.&&min(abs(dot(cr,r0.xy)-r0.z)-r0.w,abs(dot(cr,r1.xy)-r1.z)-r1.w)>ra+.0012){ vec2 v=dp-cr; float d=length(vec3(v,dot(H,v))), f=max(fp*.8,1e-5); vec2 dr=v/max(length(v),1e-5); float den=clamp((ra-d)/f+.5,0.,1.)*min(1.,3.2*ra*ra/(f*f)), an=faixa(d-ra,.00016,f)*perto, wd=max(.0005,f), bo=exp(-pow((d-ra)/wd,2.))*min(1.,.0005/wd)*perto, h=r.a; den*=perto;
      if(tp<.5){ pInc+=dr*bo*(h<.5?.30:-.22); pIncV+=dr*bo*.16; pInc+=dr*exp(-pow(d/(ra*2.4),2.))*.03*perto*(h-.35); float lx=step(.90-aux.g*.5,h)*den; cor=mix(cor,vec3(.5),lx*.75); met=mix(met,1.,lx*.85); rug=mix(rug,.42,lx); pVer*=1.-lx; cor*=1.-an*.6-den*(.05+.22*fract(h*7.))-.30*exp(-max(d-ra,0.)*380.)*(1.-den)*perto*(.35+suj2); }
      else if(tp<2.5){ float c=cos(h*6.28),s=sin(h*6.28); vec2 q=vec2(v.x*c-v.y*s,v.x*s+v.y*c); float fe=tp<1.5?max(faixa(q.x,ra*.13,f)*clamp((ra*.62-abs(q.y))/f+.5,0.,1.),faixa(q.y,ra*.13,f)*clamp((ra*.62-abs(q.x))/f+.5,0.,1.)):faixa(q.x,ra*.12,f)*clamp((ra*.78-abs(q.y))/f+.5,0.,1.); fe*=perto; float tin=step(.55,fract(h*13.)); vec3 aco=mix(vec3(.44,.43,.41),vec3(.40,.36,.24),step(.7,fract(h*5.)));
        cor=mix(cor,mix(aco,cor*.92,tin*.8),den); met=mix(met,1.-tin*.9,den); rug=mix(rug,.38+.2*fract(h*17.),den); pVer*=1.-.8*den; cor*=1.-an*.8; cor=mix(cor,vec3(.02),fe*.92); met*=1.-fe; pInc+=dr*bo*-.45; cor*=1.-.3*exp(-max(d-ra,0.)*300.)*(1.-den)*perto; }
      else { cor=mix(cor,vec3(.006),den); met*=1.-den; rug=mix(rug,.9,den); pVer*=1.-den; pAO*=1.-.8*den; cor=mix(cor,vec3(.42),an*.8); pInc+=dr*bo*.5; } }
  }
  // avisos e marcações
  int nd=int(ch.a*255.+.5); if(nd>0){ vec4 a=uDa[nd-1], b=uDb[nd-1]; vec2 k=m-uEsc.zw-a.xy, ek=ESPELHO; k*=ek; dx*=ek; dy*=ek; vec2 q=a.zw+vec2(dot(b.xy,k),dot(b.zw,k)), qx=vec2(dot(b.xy,dx),dot(b.zw,dx)), qy=vec2(dot(b.xy,dy),dot(b.zw,dy)); vec4 tt=textureGrad(tAv,q,qx,qy); float mg=1./max(max(length(qx*vec2(1.,.5)),length(qy*vec2(1.,.5)))*float(textureSize(tAv,0).x),.02), al=clamp((tt.a-.5)*max(1.,min(mg,12.))+.5,0.,1.); al=mg<1.?tt.a:al; al*=smoothstep(1.12,.94,mi.a*.6+mi2.a*.4+aux.g*.4)*.96*pNum; cor=mix(cor,tt.rgb/max(tt.a,.25)*(.82+.25*suj),al*(1.-met)); rug=mix(rug,.5,al*.4); }
}
`;

// Luz que volta do solo ou da água, para qualquer material da nave. nW: normal no mundo; devolve a irradiância extra
export const G_SOLO = `
uniform vec3 uSoloD; uniform vec4 uSoloA;
float causSolo(vec2 p,float t){ vec2 q=p; float s=0.; for(int i=0;i<3;i++){ float k=float(i); vec2 w=q*(1.+k*.6)+vec2(t*(1.1+k*.4),-t*(.8-k*.3)); s+=abs(sin(w.x+sin(w.y*1.3+k*2.))+cos(w.y*.9+sin(w.x*1.1-k))); q=mat2(.8,-.6,.6,.8)*q*1.7; } return pow(max(0.,1.-s*.17),3.)*3.2; }
vec3 luzSolo(vec3 nW,vec3 pW){ float w=.5-.5*nW.y; float c=uSoloA.x>0.?mix(1.,causSolo(pW.xz*uSoloA.y,uSoloA.z),uSoloA.x*w):1.; return uSoloD*w*c; }
`;
