// Oceano por FFT (JONSWAP) em 4 cascatas de 512², com espuma pelo jacobiano, cáusticas projetadas e fundo raso texturizado.
import { THREE, passeMat, u, semente, textura } from './nucleo.js';
import { G_ATM, G_LUZSOL } from './ceu.js';
import { G_SOMBRA } from './sombra.js';

const N = 512, G = 9.81, L = [1103, 241, 48, 12];
const F_INI = `precision highp float; uniform sampler2D h0; uniform float t,L; layout(location=0) out vec4 a; layout(location=1) out vec4 b; in vec2 vUv;
vec2 m(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec2 n=vec2(q); n-=step(256.,n)*512.; vec2 k=n*6.28318530718/L; float kl=max(length(k),1e-6); vec4 h=texelFetch(h0,q,0);
  float w=sqrt(9.81*kl*(1.+kl*kl/136900.)); vec2 e=vec2(cos(w*t),sin(w*t)); vec2 H=m(h.xy,e)+m(h.zw,vec2(e.x,-e.y)); vec2 iH=vec2(-H.y,H.x); vec2 u=k/kl;
  vec2 Dx=-iH*u.x, Dz=-iH*u.y, Dy=H, Sx=iH*k.x, Sz=iH*k.y, Jx=H*k.x*u.x, Jz=H*k.y*u.y, Jc=H*k.x*u.y;
  #define P(A,B) vec2(A.x-B.y,A.y+B.x)
  a=vec4(P(Dx,Dz),P(Dy,Jc)); b=vec4(P(Sx,Sz),P(Jx,Jz)); }`;
const F_FFT = `precision highp float; uniform sampler2D ta,tb; uniform float s; uniform bool hor; layout(location=0) out vec4 a; layout(location=1) out vec4 b; in vec2 vUv;
vec2 m(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); float i=float(hor?q.x:q.y); float ev=floor(i/s)*(s*.5)+mod(i,s*.5); int e=int(ev), o=e+256; ivec2 qe=hor?ivec2(e,q.y):ivec2(q.x,e), qo=hor?ivec2(o,q.y):ivec2(q.x,o);
  float an=6.28318530718*(i/s); vec2 w=vec2(cos(an),sin(an)); vec4 ae=texelFetch(ta,qe,0),ao=texelFetch(ta,qo,0),be=texelFetch(tb,qe,0),bo=texelFetch(tb,qo,0);
  a=ae+vec4(m(w,ao.xy),m(w,ao.zw)); b=be+vec4(m(w,bo.xy),m(w,bo.zw)); }`;
const F_FIM = `precision highp float; uniform sampler2D ta,tb; layout(location=0) out vec4 a; layout(location=1) out vec4 b; in vec2 vUv;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); a=texelFetch(ta,q,0); b=texelFetch(tb,q,0); }`;
const F_ESP = `precision highp float; uniform sampler2D ta,tb,ant; uniform float ch,lim,gan,dec; in vec2 vUv; out vec4 o;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 B=texelFetch(tb,q,0); float Jc=texelFetch(ta,q,0).w; float J=(1.+ch*B.z)*(1.+ch*B.w)-ch*ch*Jc*Jc; float f=texelFetch(ant,q,0).r; o=vec4(max(f*dec,clamp((lim-J)*gan,0.,1.)),0.,0.,1.); }`;
const F_ESPTEX = `precision highp float; in vec2 vUv; out vec4 o;
vec2 h2(vec2 p,float n){ p=mod(p,n); vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec2 vo(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+h2(i+g,n)-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(vec2(a,b)); }
float no(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+vec2(1,1),n).x,f.x),f.y); }
void main(){ vec2 p=vUv; vec2 w=vec2(no(p,8.)+.5*no(p,16.)+.25*no(p,32.),no(p+.37,8.)+.5*no(p+.37,16.)+.25*no(p+.37,32.))*.05; vec2 q=p+w; float s=0.,am=0.;
  float r=0.; float n=10.; float a=1.; for(int i=0;i<5;i++){ vec2 v=vo(q,n); float e=1.-smoothstep(0.,.16+.05*float(i),v.y-v.x); r+=a*e; am+=a; a*=.72; n*=2.1; n=floor(n); } r/=am;
  float bo=0.; a=1.; am=0.; n=90.; for(int i=0;i<3;i++){ vec2 v=vo(q,n); bo+=a*(1.-smoothstep(.1,.5,v.x)); am+=a; a*=.7; n*=2.; } bo/=am;
  float m=.5*no(p,6.)+.3*no(p,13.)+.2*no(p,27.); o=vec4(r,bo,m,1.); }`;
const G_FUNDO = `
uniform sampler2D tRel,tAreia,tRocha,tCoral,tRochaN,tAreiaN; uniform float uRasoA,uRasoB;
// profundidade do fundo (m) no ponto xz
float prof(vec2 p){ vec4 r=textureLod(tRel,p/420.,0.); vec4 g=textureLod(tRel,p/2600.+.31,0.); float base=mix(2.2,8.,smoothstep(.3,.72,g.r)); base=mix(base,60.,smoothstep(uRasoA,uRasoB,-p.y+(g.g-.5)*260.)); float rec=smoothstep(.56,.74,r.g+(g.b-.5)*.35)*smoothstep(26.,9.,base); return max(.7,base-rec*(.8+2.2*r.b)-(r.r-.5)*.8); }
`;

export class Oceano {
  static async cria(nuc, ceu, sombras, o = {}) {
    const s = new Oceano(); s.nuc = nuc; s.ceu = ceu;
    s.o = { vento: 10, dir: .5, fetch: 160e3, choppy: 1.15, swell: .8, semente: 5, raso: false, linhas: 1300, colunas: 1900, ...o };
    const f32 = (n) => nuc.rt(N, N, { type: THREE.FloatType, count: n, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    s.pp = [f32(2), f32(2)];
    s.fim = L.map(() => { const r = nuc.rt(N, N, { count: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); for (const t of r.textures) t.anisotropy = nuc.anis; return r; });
    s.esp = L.slice(0, 3).map(() => [0, 1].map(() => nuc.rt(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })));
    s.mI = passeMat(F_INI, { h0: u(null), t: u(0), L: u(1) }); s.mF = passeMat(F_FFT, { ta: u(null), tb: u(null), s: u(2), hor: u(true) }); s.mZ = passeMat(F_FIM, { ta: u(null), tb: u(null) });
    s.mE = passeMat(F_ESP, { ta: u(null), tb: u(null), ant: u(null), ch: u(1), lim: u(.6), gan: u(2), dec: u(.9) });
    s.mJ = passeMat('uniform sampler2D a,b,c; in vec2 vUv; out vec4 o; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(a,q,0).r,texelFetch(b,q,0).r,texelFetch(c,q,0).r,1.); }', { a: u(null), b: u(null), c: u(null) });
    s.espJ = nuc.rt(N, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); s.espJ.texture.anisotropy = 8;
    s.espectro();
    const et = nuc.rt(4096, 4096, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); et.texture.anisotropy = nuc.anis;
    nuc.passe(passeMat(F_ESPTEX), et); s.tEsp = et.texture;
    if (s.o.raso) {
      const T = (d, f, srgb) => textura(`assets/tex/${d}/${f}.jpg`, nuc, { srgb });
      [s.tAreia, s.tAreiaN, s.tRocha, s.tRochaN, s.tCoral] = await Promise.all([T('aerial_beach_01', 'diffuse', true), T('aerial_beach_01', 'nor_gl'), T('coast_sand_rocks_02', 'diffuse', true), T('coast_sand_rocks_02', 'nor_gl'), T('coral_ground_02', 'diffuse', true)]);
      s.caus = nuc.rt(4096, 4096, { type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); s.caus.texture.anisotropy = 8;
      const g = new THREE.PlaneGeometry(1, 1, 1023, 1023); s.mCaus = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { tc: u(null), td: u(null), sol: u(new THREE.Vector3()), prof: u(3), of: u(new THREE.Vector2()) }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
        vertexShader: `precision highp float; uniform sampler2D tc,td; uniform vec3 sol; uniform float prof; uniform vec2 of; out vec2 a; out vec2 b;
          void main(){ vec2 q=position.xy+.5; vec2 s=textureLod(tc,q,1.).xy+textureLod(td,q*4.,2.).xy; vec3 n=normalize(vec3(-s.x,1.,-s.y)); vec3 r=refract(-sol,n,.752), r0=refract(-sol,vec3(0,1,0),.752); vec2 p=q*48.+(r.xz/-r.y-r0.xz/-r0.y)*prof; a=q*48.; b=p; gl_Position=vec4((p/48.+of)*2.-1.,0.,1.); }`,
        fragmentShader: `precision highp float; in vec2 a; in vec2 b; out vec4 o; void main(){ float A=abs(dFdx(a.x)*dFdy(a.y)-dFdx(a.y)*dFdy(a.x)), B=abs(dFdx(b.x)*dFdy(b.y)-dFdx(b.y)*dFdy(b.x)); o=vec4(min(A/max(B,1e-7),24.)); }` });
      s.gCaus = new THREE.Scene(); const me = new THREE.Mesh(g, s.mCaus); me.frustumCulled = false; s.gCaus.add(me);
      const F_REL = `precision highp float; in vec2 vUv; out vec4 o; vec2 h2(vec2 p,float n){ p=mod(p,n); vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
        float no(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+vec2(1,1),n).x,f.x),f.y); }
        float fb(vec2 p,float n){ float s=0.,a=.5,m=0.; for(int i=0;i<8;i++){ s+=a*no(p,n); m+=a; a*=.52; n*=2.; } return s/m; }
        float wo(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); float a=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+h2(i+g,n)-f; a=min(a,dot(r,r)); } return 1.-sqrt(a); }
        void main(){ vec2 q=vUv+.03*vec2(fb(vUv,9.),fb(vUv+.4,9.)); o=vec4(fb(vUv,5.),fb(q,6.)*.7+wo(q,9.)*.35+wo(q,31.)*.12-.08,wo(q,40.)*.6+wo(q,90.)*.4,1.); }`;
      const rel = nuc.rt(2048, 2048, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); nuc.passe(passeMat(F_REL), rel); s.tRel = rel.texture;
    }
    s.malha(sombras);
    return s;
  }

  espectro() {
    const { vento: U, dir, fetch: F, swell, semente: se } = this.o, R = semente(se), g = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.28318530718 * R());
    const al = .076 * Math.pow(U * U / (F * G), .22), wp = 22 * Math.pow(G * G / (U * F), 1 / 3);
    const S = (kx, kz) => {
      const k = Math.hypot(kx, kz); if (k < 1e-5) return 0; const w = Math.sqrt(G * k), dw = .5 * Math.sqrt(G / k), th = Math.atan2(kz, kx) - dir;
      const j = (wq, a, gam) => { const sg = w <= wq ? .07 : .09, r = Math.exp(-((w - wq) ** 2) / (2 * sg * sg * wq * wq)); return a * G * G * Math.pow(w, -5) * Math.exp(-1.25 * Math.pow(wq / w, 4)) * Math.pow(gam, r); };
      const s = w <= wp ? 6.97 * Math.pow(w / wp, 4.06) : 9.77 * Math.pow(w / wp, -2.0), e = (q, d) => { const n = Math.pow(2, 2 * q - 1) / Math.PI * gam2(q) / 1; return n * Math.pow(Math.abs(Math.cos(d / 2)), 2 * q); };
      const gam2 = (q) => { const l = lg(q + 1) * 2 - lg(2 * q + 1); return Math.exp(l); };
      const sw = swell * j(.62, .0016, 6) * e(26, th - .55);
      return (j(wp, al, 3.3) * e(Math.max(.4, s), th) + sw) * dw / k * Math.exp(-k * k * .012 * .012);
    };
    const lg = (x) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .001208650973866179, -.000005395239384953]; let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const q of c) s += q / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
    this.varia = new Array(40).fill(0);
    this.h0 = L.map((l, i) => {
      const dk = 2 * Math.PI / l, k0 = i ? 2 * Math.PI / l * 6 : 0, k1 = i < 3 ? 2 * Math.PI / L[i + 1] * 6 : 1e9, A = new Float32Array(N * N * 2), D = new Float32Array(N * N * 4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const kx = (x < N / 2 ? x : x - N) * dk, kz = (y < N / 2 ? y : y - N) * dk, k = Math.hypot(kx, kz), a = g(), b = g(); if (k >= k0 && k < k1 && x !== N / 2 && y !== N / 2) { const s = S(kx, kz) * dk * dk, m = .5 * Math.sqrt(s); for (let q = 0; q < 10; q++) if (k > Math.PI * N / (l * 2 ** q)) this.varia[i * 10 + q] += k * k * s; A[(y * N + x) * 2] = a * m; A[(y * N + x) * 2 + 1] = b * m; } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (y * N + x), q = ((N - y) % N) * N + (N - x) % N; D.set([A[p * 2], A[p * 2 + 1], A[q * 2], -A[q * 2 + 1]], p * 4); }
      const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
    });
  }

  fft(i, t) {   // devolve o alvo com os campos no espaço
    const n = this.nuc, [A, B] = this.pp, q = this.mI.uniforms, f = this.mF.uniforms; q.h0.value = this.h0[i]; q.t.value = t; q.L.value = L[i]; n.passe(this.mI, A);
    let de = A, pa = B; for (const hor of [true, false]) for (let s = 2; s <= N; s *= 2) { f.ta.value = de.textures[0]; f.tb.value = de.textures[1]; f.s.value = s; f.hor.value = hor; n.passe(this.mF, pa); [de, pa] = [pa, de]; }
    return de;
  }
  // por quadro: espuma acumulada nos últimos segundos (função só de t)
  espuma(t, K = 14, dt = .22) {
    const e = this.mE.uniforms, n = this.nuc; e.ch.value = this.o.choppy;
    const lim = this.o.espLim || [.86, .8, .74], gan = this.o.espGan || [2.2, 1.5, .9], tau = [3.2, 2., 1.1];
    for (let i = 0; i < 3; i++) {
      let [a, b] = this.esp[i]; n.r.setRenderTarget(a); n.r.setClearColor(0, 0); n.r.clear(true, false, false);
      for (let j = K - 1; j >= 0; j--) { const c = this.fft(i, t - j * dt); e.ta.value = c.textures[0]; e.tb.value = c.textures[1]; e.ant.value = a.texture; e.lim.value = lim[i]; e.gan.value = gan[i]; e.dec.value = Math.exp(-dt / tau[i]); n.passe(this.mE, b); [a, b] = [b, a]; }
      this.mJ.uniforms['abc'[i]].value = a.texture;
    }
    n.passe(this.mJ, this.espJ);
  }
  // por amostra
  ondas(t) {
    for (let i = 0; i < 4; i++) { const c = this.fft(i, t); this.mZ.uniforms.ta.value = c.textures[0]; this.mZ.uniforms.tb.value = c.textures[1]; this.nuc.passe(this.mZ, this.fim[i]); }
  }
  causticas(sol, prof = 3.2) {
    const q = this.mCaus.uniforms, r = this.nuc.r; q.tc.value = this.fim[2].textures[1]; q.td.value = this.fim[3].textures[1]; q.sol.value.copy(sol); q.prof.value = prof;
    r.setRenderTarget(this.caus); r.setClearColor(0, 0); r.clear(true, false, false);
    this.caus.texture.generateMipmaps = false; const l = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) l.push([x, y]);
    l.forEach(([x, y], i) => { if (i === 8) this.caus.texture.generateMipmaps = true; q.of.value.set(x, y); r.setRenderTarget(this.caus); r.render(this.gCaus, this.nuc.cam0); });
  }

  malha(so) {
    const { linhas: H, colunas: W, raso } = this.o, ceu = this.ceu;
    const P = new Float32Array((H + 1) * (W + 1) * 3), I = new Uint32Array(H * W * 6); let p = 0, k = 0;
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) { P[p++] = x / W; P[p++] = y / H; P[p++] = 0; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = y * (W + 1) + x, b = a + W + 1; I[k++] = a; I[k++] = a + 1; I[k++] = b; I[k++] = b; I[k++] = a + 1; I[k++] = b + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const q = this.uni = {
      ...ceu.uni, ...so.uni, uCh: u(this.o.choppy), uGr: u(new THREE.Vector4(0, 1, 4, 60000)), uAng: u(1), uCx: u(new THREE.Vector2()), uAlt: u(20), uAmb: u(null), uAmbCima: u(new THREE.Vector3()), uT: u(0), uPix: u(.0005),
      tEspuma: u(this.tEsp), uAgua: u(new THREE.Vector3(.0016, .0095, .029)), uSSS: u(new THREE.Vector3(.012, .22, .19)), uEsp: u(new THREE.Vector4(1, 1, .8, .55)), uDirV: u(this.o.dir), uSolE: u(new THREE.Vector3(18, 17, 15)),
      tRel: u(this.tRel || null), tAreia: u(this.tAreia || null), tAreiaN: u(this.tAreiaN || null), tRocha: u(this.tRocha || null), tRochaN: u(this.tRochaN || null), tCoral: u(this.tCoral || null), tCaus: u(this.caus?.texture || null), uRasoA: u(900), uRasoB: u(1500),
      uAbs: u(new THREE.Vector3(.44, .082, .058)), uEspalha: u(new THREE.Vector3(.003, .085, .1)), uPol: u(.82), uLava: u(new THREE.Vector4(0, 0, 0, 0)), uLavaDir: u(new THREE.Vector4(0, -1, 0, 0)), uLodCubo: u(8),
    };
    for (let i = 0; i < 4; i++) { q['tD' + i] = u(this.fim[i].textures[0]); q['tS' + i] = u(this.fim[i].textures[1]); }
    q.tE = u(this.espJ.texture); q.uVar = u(this.varia);
    const LG = `const float L0=${L[0]}.,L1=${L[1]}.,L2=${L[2]}.,L3=${L[3]}.;`;
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: q, defines: raso ? { RASO: 1, SOMBRA_UMA: 1 } : { SOMBRA_UMA: 1 }, side: THREE.DoubleSide,
      vertexShader: `precision highp float; ${LG} uniform sampler2D tD0,tD1,tD2; uniform float uCh,uAng,uAlt; uniform vec4 uGr; uniform vec2 uCx; uniform vec4 uLava,uLavaDir; uniform float uT; out vec2 vX; out vec3 vP; out float vH;
        void main(){ float an=uGr.x+(position.x-.5)*uAng; float r=1./mix(1./uGr.z,1./uGr.w,pow(position.y,.94)); vec2 d=vec2(sin(an),-cos(an)); vec2 x=uCx+d*r; vX=x;
          float dr=r*r*(1./uGr.z)/${H}., da=r*uAng/${W}., sp=max(min(dr,r*.02),da); vec3 D=vec3(0);
          #define AM(T,LL) { float l=max(0.,log2(sp*512./LL)); D+=textureLod(T,x/LL,l).xzy*vec3(uCh,1.,uCh)*(1.-smoothstep(6.5,8.5,l)); }
          AM(tD0,L0) AM(tD1,L1) AM(tD2,L2)
          vH=D.y; vec3 w=vec3(x.x+D.x,D.y,x.y+D.z); w.y-=r*r/12742000.; vP=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `precision highp float; precision highp int; precision highp sampler3D; ${LG} in vec2 vX; in vec3 vP; in float vH; out vec4 o;
        ${G_ATM}${G_LUZSOL}${G_SOMBRA}
        uniform sampler2D tS0,tS1,tS2,tS3,tE,tEspuma,tCaus; uniform float uVar[40]; uniform samplerCube uAmb; uniform vec3 uAmbCima,uAgua,uSSS,uSolE,uAbs,uEspalha; uniform vec4 uEsp,uLava,uLavaDir; uniform float uCh,uT,uPix,uDirV,uLodCubo,uPol;
        ${raso ? G_FUNDO : ''}
        void main(){
          vec3 V=cameraPosition-vP; float dist=length(V); V/=dist;
          vec4 s0=texture(tS0,vX/L0),s1=texture(tS1,vX/L1),s2=texture(tS2,vX/L2),s3=texture(tS3,vX/L3), S=s0+s1+s2+s3;
          vec2 fx=dFdx(vX),fy=dFdy(vX); float ma=max(dot(fx,fx),dot(fy,fy)), area=abs(fx.x*fy.y-fx.y*fy.x), l0=.5*log2(max(max(area,ma/256.),1e-9)); float vv=0.; vec4 lv=clamp(l0+vec4(log2(512./L0),log2(512./L1),log2(512./L2),log2(512./L3)),0.,8.99); for(int i=0;i<4;i++){ int a=i*10+int(lv[i]); vv+=mix(uVar[a],uVar[a+1],fract(lv[i])); }
          vec2 var=vec2(vv*.5+.0011); vec2 sl=S.xy/max(vec2(.35),1.+uCh*S.zw);
          // ondulação do sopro da nave
          float lav=0.; if(uLava.w>0.){ vec2 rel=vP.xz-uLava.xy; float al=dot(rel,uLavaDir.xy), la=dot(rel,vec2(-uLavaDir.y,uLavaDir.x)); float at=-al; float lg=uLava.z*(.55+at*.045); float k=smoothstep(-6.,8.,at)*exp(-max(at,0.)/170.); lav=k*exp(-pow(la/lg,2.)*1.4)*uLava.w; float ph=length(rel)*2.1-uT*26.; sl+=normalize(rel+1e-3)*sin(ph)*.10*lav; var+=lav*.05; }
          vec3 Ng=vec3(-sl.x,1.,-sl.y), Nn=normalize(Ng); if(dot(Nn,V)<.02) Nn=normalize(Nn+V*(.02-dot(Nn,V)+.01));
          float sg=sqrt(var.x+var.y); float cv=max(dot(Nn,V),.0);
          // Fresnel com a rugosidade não resolvida
          float F0=.02, fr=F0+(1.-F0)*pow(1.-cv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); fr=clamp(fr,0.,1.);
          vec3 R=reflect(-V,Nn); R.y=abs(R.y)+.004; float lod=clamp(log2(1.+sg*uLodCubo*18.),0.,7.); vec3 ceu=min(textureLod(uAmb,vec3(R.x,R.y+sg*.22,R.z),lod).rgb,vec3(30.));
          float sb=sombraSol(vP); vec3 sol=uSolE*sb;
          // brilho do sol: distribuição de inclinações anisotrópica
          vec3 Hh=normalize(V+uSol); vec2 z=Hh.xz/max(Hh.y,.02)+sl*1.; float px=exp(-.5*(z.x*z.x/var.x+z.y*z.y/var.y))/(6.2831853*sqrt(var.x*var.y)); float Fh=F0+(1.-F0)*pow(1.-max(dot(V,Hh),0.),5.); vec3 spec=sol*Fh*px/(4.*max(cv,.06)*pow(max(Hh.y,.1),4.)); spec=min(spec,vec3(900.));
          // corpo da água
          float nl=max(dot(Nn,uSol),0.); vec3 E=sol*(.35+.65*uSol.y)*.9+uAmbCima*PI;
          vec3 agua=uAgua*E/PI*1.6;
          float contra=pow(max(dot(normalize(vec3(uSol.x,uSol.y*.35,uSol.z)),-V),0.),3.); float cris=max(0.,vH*.55+.18+.5*length(sl)); float fina=pow(.5-.5*dot(uSol,Nn),2.);
          agua+=uSSS*sol/PI*(cris*contra*fina*1.5+max(0.,vH)*.05*cv*cv+.012*nl);
        #ifdef RASO
          { vec3 T=refract(-V,Nn,.752); vec2 p=vP.xz; float dz=prof(p); for(int i=0;i<4;i++){ float tt=(dz+vP.y)/max(-T.y,.12); p=vP.xz+T.xz*tt; dz=prof(p); }
            float cam=(dz+vP.y)/max(-T.y,.12); float d2=max(dz,.2); vec2 e=vec2(.35,0); vec3 nf=normalize(vec3(prof(p+e.xy)-prof(p-e.xy),.7,prof(p+e.yx)-prof(p-e.yx)));
            vec4 rr=textureLod(tRel,p/420.,0.); vec4 gg=textureLod(tRel,p/2600.+.31,0.); float rec=smoothstep(.56,.68,rr.g+(gg.b-.5)*.35);
            vec2 dx=dFdx(vP.xz),dy=dFdy(vP.xz); vec3 ar=textureGrad(tAreia,p/9.,dx/9.,dy/9.).rgb*textureGrad(tAreia,p/61.,dx/61.,dy/61.).rgb*2.6+.1; vec3 ro=mix(textureGrad(tRocha,p/6.,dx/6.,dy/6.).rgb,textureGrad(tCoral,p/5.,dx/5.,dy/5.).rgb,smoothstep(.35,.75,rr.b)); ro*=mix(vec3(.5,.55,.4),vec3(1.1,.8,.6),rr.r); vec3 alb=mix(ar*vec3(1.05,1.,.9),ro*.34,rec);
            vec3 st=refract(-uSol,vec3(0,1,0),.752); vec2 pc=p-st.xz/-st.y*d2; float cl=1.5+smoothstep(2.,14.,d2)*2.5; vec3 cs=vec3(textureLod(tCaus,(pc+.012*d2)/48.,cl).r,textureLod(tCaus,pc/48.,cl).r,textureLod(tCaus,(pc-.012*d2)/48.,cl).r); cs=mix(vec3(1.),cs,.92*exp(-d2*.05));
            float sbf=sombraSol(vec3(pc.x,0.,pc.y)); vec3 Es=uSolE*sbf*cs*max(dot(nf,-st),0.)*.95*exp(-uAbs*d2/max(-st.y,.3)); vec3 Ea=uAmbCima*PI*exp(-uAbs*d2*1.2)*.8;
            vec3 fun=alb/PI*(Es+Ea); vec3 ab=exp(-uAbs*cam*1.05); vec3 esp=uEspalha*(sol*.55+uAmbCima*PI)/PI*(1.-exp(-(uAbs+.055)*cam*1.7)); float fnd=1.-smoothstep(18.,45.,d2);
            agua=mix(agua*1.0,fun*ab+esp,fnd); }
        #endif
          vec3 c=agua*(1.-fr)+ceu*fr*uPol+spec;
          // espuma
          float e0=texture(tE,vX/L0).r,e1=texture(tE,vX/L1).g,e2=texture(tE,vX/L2).b; float ef=e0*uEsp.x+e1*uEsp.y+e2*uEsp.z; vec2 wd=vec2(cos(uDirV),sin(uDirV));
          vec2 pf=vX; vec3 t1=texture(tEspuma,pf/7.3).rgb,t2=texture(tEspuma,pf.yx/19.7+.3).rgb; float est=texture(tEspuma,vec2(dot(pf,wd)/420.,dot(pf,vec2(-wd.y,wd.x))/38.)).b; float mac=texture(tEspuma,pf/640.).b;
          float cob=clamp(ef*mix(.55,1.35,mac),0.,1.3)+uEsp.w*.16*smoothstep(.56,.8,est)*smoothstep(.35,.75,mac)+lav*.9; float rede=t1.r*.62+t2.r*.38; float esp=smoothstep(1.-cob*.92,1.3-cob*.62,rede*.8+t1.g*.35+cob*.22); esp=clamp(esp,0.,1.);
          vec3 cE=vec3(.86,.9,.92)*(sol*(nl*.75+.25*max(uSol.y,.1))+uAmbCima*PI)/PI; c=mix(c,cE,esp*.9);
          o=vec4(c,0.);
        }`,
    });
    this.obj = new THREE.Mesh(g, this.mat); this.obj.frustumCulled = false;
  }
  // antes de cada amostra: acerta a grade com a câmera
  mira(cam, nuc, perto = null) {
    const q = this.uni, e = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), h = Math.max(1, p.y);
    const fy = cam.fov * Math.PI / 180, fx = 2 * Math.atan(Math.tan(fy / 2) * cam.aspect), pit = Math.asin(-e.y), baixo = pit + fy / 2 + .06;
    q.uCx.value.set(p.x, p.z); q.uGr.value.x = Math.atan2(e.x, -e.z);
    const fundo = baixo >= 1.5; q.uAng.value = fundo ? 6.2832 : Math.min(6.2832, 2 * Math.atan(Math.tan(fx / 2) / Math.max(.08, Math.cos(Math.min(1.5, baixo)))) * 1.12 + .12);
    q.uGr.value.z = perto ?? (fundo ? .8 : Math.max(.8, Math.max(.6, h - 3) / Math.tan(baixo) * .8)); q.uGr.value.w = Math.max(30000, 3570 * Math.sqrt(h) * 1.6); q.uAlt.value = h; q.uPix.value = 2 * Math.tan(fy / 2) / nuc.h;
  }
}
