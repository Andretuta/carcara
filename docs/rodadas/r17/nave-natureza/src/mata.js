// Mata: árvores de arvores.js instanciadas em quatro níveis (raminhos, ramos, lobos, poucos lobos). O nível é sorteado a cada amostra, então a troca vira transição suave.
import { THREE, u, textura } from './nucleo.js';
import { G_SOMBRA } from './sombra.js';
import { Vento, G_BALANCO } from './vento.js';
import { assa, especie, ID } from './arvores.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), BASE = 'assets/natureza/';
const DIST = [210, 640, 2000];   // alcance de cada nível (m) para uma árvore de 26 m
const LADO = 160;                // ladrilho do mapa: descarte pelo campo de visão e desenho do mais perto para o mais longe

const V_ARV = `in vec4 iA,iB,aN,aX; uniform float uAlt; ${G_BALANCO}
vec3 giro(vec3 p){ return vec3(iB.x*p.x+iB.y*p.z,p.y,-iB.y*p.x+iB.x*p.z); }
vec3 lugar(vec3 p,float tr){ vec3 l=p*vec3(1.,iB.z,1.)*iA.w, w=giro(l)+iA.xyz; return w+balanco(w,iA.xz,l.y,uAlt*iA.w*iB.z,aX.y,fract(aX.z+iB.w*7.3),tr,iB.w); }
`;
const V_FOLHA = `${V_ARV} in vec4 aT; in float aR; out vec3 vP,vN,vT,vO,vCo; out vec2 vU; out vec4 vX; flat out vec3 vTom; flat out vec4 vFl; flat out float vR; uniform float uFlor;
vec3 tom(float s,float l){ float a=fract(s*7.31),b=fract(s*13.7),c=fract(s*29.3); vec3 t=mix(vec3(.52,.84,.78),vec3(1.50,1.12,.50),a*a)*mix(.50,1.32,b); t=mix(t,vec3(.92,.92,.90),step(.87,c)*.6); t=mix(t,vec3(1.50,.86,.50),step(.975,fract(s*53.9))*.7*smoothstep(.3,.9,l)); return t*mix(.72,1.28,l); }
void main(){ vU=uv; vX=aX; float s=iB.w, al=uAlt*iA.w*iB.z; vCo=giro(position*vec3(1.,iB.z,1.)*iA.w)-vec3(0.,al*.60,0.); vCo=normalize(vCo/vec3(1.,.8,1.)+vec3(0.,.02,0.));   // normal da copa inteira: dá volume à árvore, não só a cada lobo
  vTom=tom(s,aX.w); vR=0.; vO=vec3(0);
  float fl=step(.9945,fract(s*91.7))*step(20.,uAlt)*uFlor*smoothstep(.25,.4,fract(aX.w*5.7+s)); vFl=vec4(fract(s*57.3)<.5?vec3(.78,.50,.02):fract(s*57.3)<.8?vec3(.50,.16,.42):vec3(.72,.66,.55),fl*.8);
#ifdef LOBO
  vec3 c=lugar(position,0.), D=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-c), X=normalize(cross(vec3(.002,1.,.001),D)), Y=cross(D,X); vR=aR*iA.w; vO=X*aN.x+Y*aN.y; vP=c+vO*vR; vN=D; vT=X*sign(aN.z);
#else
  vP=lugar(position,1.); vN=giro(aN.xyz); vT=giro(aT.xyz);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
// luz da folha e da casca: sol com um toque de sombra por amostra, céu por seis cores (cubo ambiente)
const G_LUZF = `${G_SOMBRA} uniform sampler2D tAmb; uniform vec3 uSolE,uSolV; uniform float uCorte;
vec3 amb(vec3 n){ vec3 q=n*n; return q.x*texelFetch(tAmb,ivec2(n.x>0.?0:1,0),0).rgb+q.y*texelFetch(tAmb,ivec2(n.y>0.?2:3,0),0).rgb+q.z*texelFetch(tAmb,ivec2(n.z>0.?4:5,0),0).rgb; }
float toque(highp sampler2D s,mat4 M,float v,float tx,vec3 p,float r){ if(v<=0.) return -1.; vec4 q=M*vec4(p,1.); vec2 a=q.xy*.5+.5, bd=min(a,1.-a); float g=sIgn(gl_FragCoord.yx); if(min(bd.x,bd.y)<.004+.07*fract(g+uSJ.y)||q.z>=1.) return -1.; float an=(sIgn(gl_FragCoord.xy)+uSJ.z)*6.2831853; return step(textureLod(s,a+vec2(cos(an),sin(an))*r*tx*sqrt(fract(g+uSJ.x)),0.).r,q.z+v); }
vec2 solDireto(vec3 p){ float a=toque(uS0,uSM0,uSV.x,uST.x,p,2.2); a=a<0.?1.:a; float b=toque(uS1,uSM1,uSV.y,uST.y,p,1.7); if(b>=0.) return vec2(min(a,b),0.); b=toque(uS2,uSM2,uSV.z,uST.z,p,1.5); return vec2(b<0.?a:min(a,b),1.); }
float brilho(vec3 N,vec3 V,float a){ vec3 H=normalize(V+uSolV); float nh=max(dot(N,H),0.),vh=max(dot(V,H),.02),d=nh*nh*(a*a-1.)+1.; return min(a*a/(3.14159*d*d)*(.04+.96*pow(1.-vh,5.))*.25/max(vh*vh,.12),.55); }
`;
const F_FOLHA = `precision highp float; in vec3 vP,vN,vT,vO,vCo; in vec2 vU; in vec4 vX; flat in vec3 vTom; flat in vec4 vFl; flat in float vR; uniform sampler2D tCor,tNor; out vec4 o; ${G_LUZF}
void main(){ if(vP.y<uCorte) discard; vec4 c=texture(tCor,vU,-.5); if(c.a<.08+.80*fract(sIgn(gl_FragCoord.xy)+uSJ.x+vX.w*7.31)) discard;
  vec4 q=texture(tNor,vU,-.5)/c.a; vec2 m=q.xy*2.-1.; float mz=sqrt(max(.04,1.-dot(m,m))), cu; vec3 V=normalize(cameraPosition-vP),p=vP,N,S;
#ifdef LOBO
  float h=q.a*2.-1.; vec3 Y=normalize(vec3(0,1,0)-vN*vN.y); N=normalize(vT*m.x+Y*m.y+vN*mz+vCo*.45+vec3(0,.15,0)); S=normalize(vO*.7+vN*max(.1,h*.5+.35)+vCo*.9); p+=vN*h*vR; cu=.42;
#else
  vec3 g=normalize(cross(dFdx(vP),dFdy(vP))); g*=dot(g,V)<0.?-1.:1.; if(dot(g,V)<.05+.24*fract(sIgn(gl_FragCoord.yx+31.)+uSJ.y)) discard;   // cartão de perfil some aos poucos
  float f=gl_FrontFacing?1.:-1.; vec3 T=normalize(vT-g*dot(g,vT)),B=cross(g*f,T); S=normalize(vN+vCo*.7); N=normalize((T*m.x+B*m.y)*f+g*mz); N=normalize(mix(N,S,.24)); cu=.27;
#endif
  float mip=log2(max(1.,length(max(abs(dFdx(vU)),abs(dFdy(vU))))*4096.)), lg=smoothstep(1.5,5.,mip); cu=mix(cu,.62,lg);   // folha menor que o pixel: o brilho se espalha pela inclinação das folhas
  vec3 alb=c.rgb/c.a*vTom; float y=dot(alb,vec3(.3,.6,.1)); alb=mix(alb,vFl.rgb*(.25+y*3.4),vFl.w); vec3 tr=mix(alb*vec3(1.10,1.22,.40),alb*.7,vFl.w);
  float ao=vX.x*mix(.45,1.,clamp(q.z,0.,1.)); vec2 so=solDireto(p); float s=so.x*mix(1.,smoothstep(-.60,.40,dot(S,uSolV))*mix(.35,1.,ao),.25+.75*so.y), nl=dot(N,uSolV),nr=max((nl+.35*lg)/(1.+.35*lg),0.),nt=max((-nl+.35*lg)/(1.+.35*lg),0.); vec3 E=uSolE*s;
  vec3 L=E/3.14159*(alb*nr+tr*nt)+E*max(nl,0.)*brilho(N,V,cu)*mix(.62,.30,lg);
  L+=(alb*amb(N)+tr*amb(-N)*.55)*ao*mix(vec3(.72,1.,.55),vec3(1),ao)+amb(reflect(-V,N))*(.03+.45*pow(1.-max(dot(N,V),0.),5.))*ao*ao*.55; o=vec4(L,1.); }`;
const F_PAU = `precision highp float; in vec3 vP,vN; in vec2 vU; in float vAo; flat in float vSe; uniform sampler2D tC,tN,tVento; out vec4 o; ${G_LUZF}
void main(){ if(vP.y<uCorte) discard; vec3 V=normalize(cameraPosition-vP),c=texture(tC,vU).rgb,m=texture(tN,vU).xyz*2.-1.,N=normalize(vN); vec3 q0=dFdx(vP),q1=dFdy(vP); vec2 s0=dFdx(vU),s1=dFdy(vU); float dt=s0.x*s1.y-s0.y*s1.x; vec3 a=q0*s1.y-q1*s0.y,b=q1*s0.x-q0*s1.x; if(abs(dt)>1e-14){ a=normalize(a)*sign(dt); b=normalize(b)*sign(dt); N=normalize(N+(a*m.x+b*m.y)*1.2); }
  c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.45)*mix(vec3(.38,.36,.33),vec3(.80,.78,.74),fract(vSe*31.)); vec4 r=texture(tVento,vU*vec2(.23,.11)+vSe*3.1),r2=texture(tVento,vU*.9+vSe*1.7); float li=smoothstep(.56,.66,r.g*.72+r2.b*.28), mu=smoothstep(.45,.75,r.r+N.y*.55); c=mix(c,vec3(.36,.40,.33)*(.55+.7*r2.b),li*.55); c=mix(c,vec3(.050,.075,.018)*(.5+r2.b),mu*.75);
  float nl=dot(N,uSolV); vec2 so=solDireto(vP+normalize(vN)*.03); L_PAU o=vec4(L,1.); }`.replace('L_PAU', `vec3 L=c*(uSolE/3.14159*so.x*mix(1.,.35+.65*vAo,so.y)*max(nl,0.)+amb(N)*vAo)+uSolE*so.x*max(nl,0.)*brilho(N,V,.5)*.5;`);
const F_SOMB = `precision highp float; in vec2 vU; uniform sampler2D tCor; out vec4 o; void main(){
#ifdef FOLHA
  if(texture(tCor,vU).a<.36) discard;
#endif
  o=vec4(1); }`;

let comum = null;   // atlas assado e modelos: um só para o filme todo
export class Mata {
  // arv: Float32Array com 8 números por árvore: x, y, z, escala, giro, esticaY, semente, espécie (índice de ID em arvores.js)
  static async cria(nuc, so, arv, { vento } = {}) {
    const m = new Mata(); m.nuc = nuc; m.obj = new THREE.Group(); m.somb = new THREE.Scene(); m.vento = new Vento(vento); m.uSopro = u(new THREE.Vector4(0, -1e4, 0, 0)); m.uSoproV = u(new THREE.Vector4(0, 0, -1, 80)); m.uSolE = u(V(1, 1, 1)); m.uSolV = u(V(0, 1, 0)); m.uFlor = u(1); m.uCorte = u(-1e5);
    if (!comum) { const T = (a, s) => textura(BASE + a + '.jpg', nuc, { srgb: s }), [at, ...ca] = await Promise.all([assa(nuc), T('casca1', true), T('casca1_n'), T('casca2', true), T('casca2_n')]); comum = { at, ca, esp: ID.flat().map((n, i) => especie(n, i + 1)) }; }
    const { at, ca, esp } = comum, desl = []; ID.reduce((s, l, i) => (desl[i] = s, s + l.length), 0);
    // luz ambiente: seis faces brancas acesas pelo environment da cena, lidas direto na placa
    { const P = [], N = []; [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach((n, i) => { for (const [x, y] of [[0, -1], [1, -1], [0, 1], [0, 1], [1, -1], [1, 1]]) { P.push((i + x) / 3 - 1, y, -.5); N.push(...n); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); m.pal = new THREE.Scene(); const q = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .9 })); q.frustumCulled = false; m.pal.add(q); m.camA = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); m.rtA = nuc.rt(6, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); }
    const U = { ...so.uni, ...m.vento.uni, uSopro: m.uSopro, uSoproV: m.uSoproV, uSolE: m.uSolE, uSolV: m.uSolV, uFlor: m.uFlor, uCorte: m.uCorte, tAmb: u(m.rtA.texture), tCor: u(at.cor), tNor: u(at.nor) };
    const mat = (vs, fs, uni, defines = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...U, ...uni }, defines, vertexShader: vs, fragmentShader: fs }), V_PAU = `${V_ARV} out vec3 vP,vN; out vec2 vU; out float vAo; flat out float vSe; void main(){ vU=uv; vAo=aX.x; vSe=iB.w; vP=lugar(position,0.); vN=giro(aN.xyz); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
    // árvores em ordem de ladrilho e, dentro dele, de modelo
    const n = m.n = arv.length / 8, nv = esp.length; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let o = 0; o < arv.length; o += 8) { x0 = Math.min(x0, arv[o]); x1 = Math.max(x1, arv[o]); z0 = Math.min(z0, arv[o + 2]); z1 = Math.max(z1, arv[o + 2]); }
    const nx = Math.floor((x1 - x0) / LADO) + 1, nz = Math.floor((z1 - z0) / LADO) + 1, ch = new Int32Array(n), ct = new Int32Array(nx * nz * nv + 1), A = m.A = new Float32Array(n * 4), B = m.B = new Float32Array(n * 4), qt = new Int32Array(nv);
    for (let i = 0, o = 0; i < n; i++, o += 8) { const e = arv[o + 7], v = desl[e] + Math.floor((arv[o + 6] * 17.31 % 1) * ID[e].length), k = (Math.floor((arv[o + 2] - z0) / LADO) * nx + Math.floor((arv[o] - x0) / LADO)) * nv + v; ch[i] = k; ct[k + 1]++; qt[v]++; }
    for (let i = 0; i < ct.length - 1; i++) ct[i + 1] += ct[i]; const w = ct.slice();
    for (let i = 0, o = 0; i < n; i++, o += 8) { const j = w[ch[i]]++ * 4, e = esp[ch[i] % nv]; A[j] = arv[o]; A[j + 1] = arv[o + 1]; A[j + 2] = arv[o + 2]; A[j + 3] = arv[o + 3] * e.nat / e.H; B[j] = Math.cos(arv[o + 4]); B[j + 1] = Math.sin(arv[o + 4]); B[j + 2] = arv[o + 5]; B[j + 3] = arv[o + 6]; }
    m.lad = []; for (let t = 0; t < nx * nz; t++) { const i0 = ct[t * nv], i1 = ct[t * nv + nv]; if (i0 === i1) continue; let y0 = 1e9, y1 = -1e9; const vs = []; for (let v = 0; v < nv; v++) { const a = ct[t * nv + v], b = ct[t * nv + v + 1]; if (a === b) continue; let em = 0; for (let i = a; i < b; i++) { const h = esp[v].H * A[i * 4 + 3]; em = Math.max(em, h / 26); y0 = Math.min(y0, A[i * 4 + 1]); y1 = Math.max(y1, A[i * 4 + 1] + h * 1.2); } vs.push([v, a, b, em]); } m.lad.push({ x: x0 + (t % nx + .5) * LADO, y: (y0 + y1) / 2, z: z0 + (Math.floor(t / nx) + .5) * LADO, r: Math.hypot(LADO * .71 + 9, (y1 - y0) / 2), d: 0, vs }); }
    m.niv = esp.map((e, v) => { m['m' + v] = e; const uA = { uAlt: u(e.H) }, c = /dossel|parica|seca|tronco|raizes|buriti/.test(e.nome) ? 2 : 0, mf = mat(V_FOLHA, F_FOLHA, uA), ml = mat(V_FOLHA, F_FOLHA, uA, { LOBO: 1 }), mp = mat(V_PAU, F_PAU, { ...uA, tC: u(ca[c]), tN: u(ca[c + 1]) }), sf = mat(V_FOLHA, F_SOMB, uA, { FOLHA: 1 }), sl = mat(V_FOLHA, F_SOMB, uA, { FOLHA: 1, LOBO: 1 }), sp = mat(V_PAU, F_SOMB, uA);
      return e.niveis.map((q, l) => { const cap = Math.max(1, Math.min(qt[v], [2500, 14000, 90000, 1e9][l])), a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), N = { a, b, n: 0, cap, g: [] }; a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); if (!qt[v]) return N;
        for (const [g0, mt, ms] of [[q.madeira, mp, sp], [q.folhas, l > 1 ? ml : mf, l > 1 ? sl : sf]]) { if (!g0) continue; const g = new THREE.InstancedBufferGeometry(); g.setIndex(g0.index); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = 0; N.g.push(g); const x = new THREE.Mesh(g, mt), y = new THREE.Mesh(g, ms); x.frustumCulled = y.frustumCulled = false; x.renderOrder = l; m.obj.add(x); m.somb.add(y); } return N; }); });
    return m;
  }
  ambiente() { const c = this.obj.parent; if (!c?.environment) return; this.pal.environment = c.environment; this.pal.environmentIntensity = c.environmentIntensity; const r = this.nuc.r; r.setRenderTarget(this.rtA); r.render(this.pal, this.camA); }
  // escolhe árvores e níveis. planos: campo de visão ou null; reg: { c, r } limita a um círculo (sombra); am: semente do sorteio; grosso > 1 = níveis mais simples
  escolhe(cam, planos, am = 0, reg = null, grosso = 1) {
    const { A, B } = this, c = cam.position, ph = (am * .61803398875) % 1, vis = [], fora = (x, y, z, r) => { for (let k = 0; k < 5; k++) { const p = planos[k]; if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r) return true; } return false; };
    if (planos) this.ambiente(); for (const N of this.niv) for (const q of N) q.n = 0;
    for (const l of this.lad) { if (planos && fora(l.x, l.y, l.z, l.r)) continue; if (reg && Math.hypot(l.x - reg.c.x, l.z - reg.c.z) > reg.r + l.r) continue; l.d = Math.hypot(l.x - c.x, l.y - c.y, l.z - c.z); vis.push(l); }
    vis.sort((a, b) => a.d - b.d);
    for (const l of vis) { const d0 = Math.max(0, l.d - l.r); for (const [v, i0, i1, em] of l.vs) { const N = this.niv[v], H = this['m' + v].H;
      if (d0 * grosso * .86 > DIST[2] * em) { const q = N[3], k = Math.min(i1 - i0, q.cap - q.n); q.a.array.set(A.subarray(i0 * 4, (i0 + k) * 4), q.n * 4); q.b.array.set(B.subarray(i0 * 4, (i0 + k) * 4), q.n * 4); q.n += k; continue; }
      for (let o = i0 * 4; o < i1 * 4; o += 4) { const x = A[o], y = A[o + 1], z = A[o + 2], h = H * A[o + 3]; if (planos && fora(x, y + h * .5, z, h * .8 + 3)) continue; const dx = x - c.x, dy = y + h * .6 - c.y, dz = z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * grosso * (.86 + .28 * ((B[o + 3] * 77.7 + ph) % 1)) / Math.max(.3, h / 26), q = N[d < DIST[0] ? 0 : d < DIST[1] ? 1 : d < DIST[2] ? 2 : 3]; if (q.n >= q.cap) continue; const k = q.n++ * 4, a = q.a.array, b = q.b.array; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = A[o + 3]; b[k] = B[o]; b[k + 1] = B[o + 1]; b[k + 2] = B[o + 2]; b[k + 3] = B[o + 3]; } } }
    for (const N of this.niv) for (const q of N) { q.a.clearUpdateRanges(); q.b.clearUpdateRanges(); if (q.n) { q.a.addUpdateRange(0, q.n * 4); q.b.addUpdateRange(0, q.n * 4); q.a.needsUpdate = q.b.needsUpdate = true; } for (const g of q.g) g.instanceCount = q.n; }
  }
  frustum(cam) { cam.updateMatrixWorld(true); const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), THREE.WebGLCoordinateSystem, true); return f.planes; }
  tempo(t) { this.vento.tempo(t); }
}
