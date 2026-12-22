// Núcleo: renderizador, passes de tela cheia, acumulação de amostras por quadro e pós-processamento.
import * as THREE from 'three';
export { THREE };
// com várias amostras por pixel dá para ler um nível de textura mais nítido
THREE.ShaderChunk.map_fragment = THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -1. )');

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
export const VTX = 'out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }';

export function passeMat(frag, uniforms = {}, defines = {}, extra = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VTX, fragmentShader: frag, uniforms, defines,
    depthTest: false, depthWrite: false, ...extra,
  });
}
export const u = (v) => ({ value: v });

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// ---------- shaders do pós ----------
const F_DESCE = `
uniform sampler2D tex; uniform vec2 px; uniform float primeira; in vec2 vUv; out vec4 o;
vec3 s(vec2 d){ vec3 c=textureLod(tex,vUv+d*px,0.).rgb; return primeira>.5 ? min(max(c,0.),vec3(4000.)) : c; }
vec3 k(vec3 a){ return primeira>.5 ? a/(1.+max(a.r,max(a.g,a.b))*.014) : a; }
void main(){
  vec3 a=k(s(vec2(-2,2))),b=k(s(vec2(0,2))),c=k(s(vec2(2,2))),d=k(s(vec2(-2,0))),e=k(s(vec2(0))),f=k(s(vec2(2,0)));
  vec3 g=k(s(vec2(-2,-2))),h=k(s(vec2(0,-2))),i=k(s(vec2(2,-2))),j=k(s(vec2(-1,1))),l=k(s(vec2(1,1))),m=k(s(vec2(-1,-1))),n=k(s(vec2(1,-1)));
  o=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+l+m+n)*.125,1.);
}`;
const F_SOBE = `
uniform sampler2D tex; uniform vec2 px; uniform float raio; in vec2 vUv; out vec4 o;
void main(){ vec3 c=vec3(0); float w=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float k=float((2-abs(x))*(2-abs(y))); c+=k*textureLod(tex,vUv+vec2(x,y)*px*raio,0.).rgb; w+=k; }
  o=vec4(c/w,.85); }`;
const F_RISCO = `
uniform sampler2D tex; uniform vec2 px; uniform float passo; in vec2 vUv; out vec4 o;
void main(){ vec3 c=vec3(0); float w=0.;
  for(int i=-12;i<=12;i++){ float k=exp(-float(i*i)/60.); c+=k*textureLod(tex,vUv+vec2(float(i)*passo*px.x,0.),0.).rgb; w+=k; }
  o=vec4(c/w,1.); }`;
const F_FINAL = `
uniform sampler2D acc,bloom,risco; uniform vec2 res; uniform float expo,kBloom,kRisco,contraste,satur,vinheta,grao,quadro,preto,branco,aberr;
uniform vec3 tinta,sombraCor,luzCor,corRisco; in vec2 vUv; out vec4 o;
#define saturate(a) clamp(a,0.,1.)
#include <tonemapping_pars_fragment>
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 c=vUv-.5; vec3 a;
  if(aberr>0.){ vec2 d=c*dot(c,c)*aberr; a=vec3(texture(acc,vUv-d).r,texture(acc,vUv).g,texture(acc,vUv+d).b); }
  else a=texelFetch(acc,ivec2(gl_FragCoord.xy),0).rgb;
  a=max(a,0.);
  vec3 b=texture(bloom,vUv).rgb*.206;
  a=mix(a,b,kBloom)+texture(risco,vUv).rgb*corRisco*kRisco;
  a*=expo*tinta;
  float v=1.-vinheta*smoothstep(.15,.95,length(c*vec2(1.,res.y/res.x*1.25))*1.35); a*=v;
  a=AgXToneMapping(a);
  a=pow(max(a,0.),vec3(1./2.2));
  a=(a-.42)*contraste+.42;
  float l=dot(a,vec3(.2126,.7152,.0722)); a=mix(vec3(l),a,satur);
  a+=sombraCor*(1.-smoothstep(0.,.5,l))+luzCor*smoothstep(.45,1.,l);
  float g=h(gl_FragCoord.xy+vec2(quadro*17.13,quadro*31.7))-.5, g2=h(gl_FragCoord.yx*1.3+quadro*7.7)-.5;
  a+=(g+g2)*grao*(1.-.6*l);
  a=mix(a,vec3(0.),preto); a=mix(a,vec3(1.),branco);
  o=vec4(clamp(a+(g/255.),0.,1.),1.);
}`;

// Imagem padrão; cada cena sobrepõe o que quiser.
export const IMAGEM = {
  expo: 1, bloom: .045, risco: 0, corRisco: [1, .75, .5], contraste: 1.18, satur: 1.14, vinheta: .28, grao: .016,
  preto: 0, branco: 0, aberr: 0, tinta: [1, 1, 1], sombraCor: [0, 0, 0], luzCor: [0, 0, 0],
};

export class Nucleo {
  constructor(canvas, largura, altura) {
    this.r = new THREE.WebGLRenderer({
      canvas, antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true,
      powerPreference: 'high-performance', reversedDepthBuffer: true,
    });
    const r = this.r;
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.autoClear = false;
    r.shadowMap.enabled = false;
    r.info.autoReset = false;
    this.gl = r.getContext();
    this.gl.getExtension('EXT_color_buffer_float');
    this.gl.getExtension('EXT_float_blend');
    this.gl.getExtension('OES_texture_float_linear');
    this.anis = Math.min(16, r.capabilities.getMaxAnisotropy());
    this.cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.malha = new THREE.Mesh(tri, null);
    this.malha.frustumCulled = false;
    this.palco = new THREE.Scene();
    this.palco.matrixWorldAutoUpdate = false;
    this.palco.add(this.malha);
    this.obturador = 1 / 60;
    this.tamanho(largura, altura);

    this.mDesce = passeMat(F_DESCE, { tex: u(null), px: u(new THREE.Vector2()), primeira: u(0) });
    this.mSobe = passeMat(F_SOBE, { tex: u(null), px: u(new THREE.Vector2()), raio: u(1) }, {}, {
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mRisco = passeMat(F_RISCO, { tex: u(null), px: u(new THREE.Vector2()), passo: u(1) });
    this.mSoma = passeMat('uniform sampler2D tex; uniform float k; in vec2 vUv; out vec4 o; void main(){ vec3 c=texelFetch(tex,ivec2(gl_FragCoord.xy),0).rgb; uvec3 b=floatBitsToUint(c)&0x7f800000u; if(b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u) c=vec3(0); o=vec4(min(max(c,0.),vec3(20000.))*k,k); }',
      { tex: u(null), k: u(1) }, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.mFinal = passeMat(F_FINAL, {
      acc: u(null), bloom: u(null), risco: u(null), res: u(new THREE.Vector2()), toneMappingExposure: u(1), quadro: u(0),
      expo: u(1), kBloom: u(.04), kRisco: u(0), contraste: u(1), satur: u(1), vinheta: u(0), grao: u(0), preto: u(0), branco: u(0), aberr: u(0),
      tinta: u(new THREE.Vector3(1, 1, 1)), sombraCor: u(new THREE.Vector3()), luzCor: u(new THREE.Vector3()), corRisco: u(new THREE.Vector3(1, 1, 1)),
    });
  }

  rt(w, h, o = {}) {
    return new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace, ...o,
    });
  }

  tamanho(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    this.r.setSize(w, h, false);
    for (const k of ['rtCena', 'rtComp', 'rtAcc', 'rtBloom']) this[k]?.dispose();
    for (const m of this.mips || []) m.dispose();
    for (const m of this.riscos || []) m.dispose();
    this.rtCena = this.rt(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rtCena.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.rtCena.depthTexture.minFilter = this.rtCena.depthTexture.magFilter = THREE.NearestFilter;
    this.rtComp = this.rt(w, h);
    this.rtAcc = this.rt(w, h, { type: THREE.FloatType });
    this.mips = [];
    for (let i = 1, a = w, b = h; i <= 8; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(this.rt(a, b)); }
    this.riscos = [this.rt(w >> 3, h >> 2), this.rt(w >> 3, h >> 2)];
  }

  // Desenha um material em tela cheia. ladr divide em ladrilhos para nenhum comando passar do limite de tempo do driver.
  passe(mat, alvo, { ladr = 1, camada = 0, limpa = false } = {}) {
    const r = this.r, w = alvo ? alvo.width : this.w, h = alvo ? alvo.height : this.h;
    this.malha.material = mat;
    r.setRenderTarget(alvo, camada);
    if (limpa) { r.setClearColor(0, 0); r.clear(true, false, false); }
    if (ladr <= 1) { r.render(this.palco, this.cam0); return; }
    const n = Math.ceil(Math.sqrt(ladr));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const x0 = Math.floor(w * x / n), x1 = Math.floor(w * (x + 1) / n), y0 = Math.floor(h * y / n), y1 = Math.floor(h * (y + 1) / n);
      alvo.scissorTest = true; alvo.scissor.set(x0, y0, x1 - x0, y1 - y0);
      r.setRenderTarget(alvo, camada);
      r.render(this.palco, this.cam0);
      this.gl.flush();
    }
    alvo.scissorTest = false;
    r.setRenderTarget(alvo, camada);
  }

  espera() { this.r.setRenderTarget(null); const b = new Uint8Array(4); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, b); }

  // Um quadro completo: N amostras no tempo do obturador, com jitter de subpixel, somadas em ponto flutuante.
  quadro(cena, t, N, numQuadro) {
    const r = this.r, cam = cena.camera, w = this.w, h = this.h;
    r.info.reset();
    { const q = cena.m?.uniforms; if (q) { q.uTempo.value = t; q.uAm.value = 0; q.uJit.value.set(.5, .5, .5); q.uCamD?.value.multiplyScalar(0); } cena.so?.uni.uSJ.value.set(.5, .5, .5); }   // o quadro parte sempre do mesmo estado: sai igual sozinho ou em sequência
    cena.preQuadro?.(t, this);
    r.setRenderTarget(this.rtAcc); r.setClearColor(0, 0); r.clear(true, false, false);
    cam.aspect = w / h;
    let kz = Math.round(N * .618) || 1; for (const mdc = (a, b) => (b ? mdc(b, a % b) : a); mdc(kz, N) > 1;) kz++;   // fase do ruído: N posições iguais entre si, em ordem embaralhada. Assim cada pixel recebe a escala inteira e o pontilhado se cancela
    this.camAnt = null; if (cena.nuvemRapida) { cena.atualiza(t - this.obturador * (.5 + .5 / N), 1, N, this); cam.updateMatrixWorld(true); this.camAnt = cam.matrixWorld.toArray(); }   // a câmera uma subamostra antes da primeira: dá o passo de que a nuvem precisa
    for (let i = 0; i < N; i++) {
      const tt = t + this.obturador * ((i + .5) / N - .5);
      cena.atualiza(tt, i, N, this);
      cam.setViewOffset(w, h, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, w, h);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      if (i === N >> 1) this.meio = { vp: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam: cam.matrixWorld.clone(), nave: cena.nave?.grupo.matrixWorld.clone(), cab: cena.f?.cab?.grupo.matrixWorld.clone() };   // para prender os rótulos 2D
      this.am = i; this.nAm = N;
      this.jit = [halton(i + 1, 5), halton(i + 1, 7), (i * kz % N + .5) / N];
      cena.preAmostra?.(tt, i, N, this);
      r.setRenderTarget(this.rtCena); r.setClearColor(0, 0); r.clear(true, true, false);
      if (cena.fundo3d) { r.render(cena.fundo3d, cam); }
      r.render(cena.cena, cam);
      this.gl.flush();
      cena.compoe(this, tt, i);                 // rtCena + profundidade -> rtComp
      if (cena.luz) { r.setRenderTarget(this.rtComp); r.render(cena.luz, cam); }
      cena.posAmostra?.(tt, i, this);
      this.mSoma.uniforms.tex.value = this.rtComp.texture; this.mSoma.uniforms.k.value = 1 / N;
      this.passe(this.mSoma, this.rtAcc);
      this.gl.flush();
      if (i % 4 === 3) this.espera();
    }
    cam.clearViewOffset();
    this.pos(typeof cena.imagem === 'function' ? cena.imagem(t) : cena.imagem || {}, numQuadro ?? Math.round(t * 30));
    this.espera();
  }

  pos(img, nq) {
    const I = { ...IMAGEM, ...img }, M = this.mips, d = this.mDesce.uniforms, s = this.mSobe.uniforms;
    for (let i = 0; i < M.length; i++) {
      const f = i ? M[i - 1] : this.rtAcc;
      d.tex.value = f.texture; d.px.value.set(1 / f.width, 1 / f.height); d.primeira.value = i ? 0 : 1;
      this.passe(this.mDesce, M[i]);
    }
    if (I.risco > 0) {
      const k = this.mRisco.uniforms;
      k.tex.value = M[2].texture; k.px.value.set(1 / this.riscos[0].width, 0); k.passo.value = 1.5; this.passe(this.mRisco, this.riscos[0]);
      for (let i = 0; i < 4; i++) { k.tex.value = this.riscos[i & 1].texture; k.passo.value = 3 * (i + 1); this.passe(this.mRisco, this.riscos[1 - (i & 1)]); }
    }
    for (let i = M.length - 1; i > 0; i--) {   // sobe somando: M[i-1] += .85 * borrado(M[i])
      s.tex.value = M[i].texture; s.px.value.set(1 / M[i].width, 1 / M[i].height);
      this.passe(this.mSobe, M[i - 1]);
    }
    const f = this.mFinal.uniforms;
    f.acc.value = this.rtAcc.texture; f.bloom.value = M[0].texture; f.risco.value = this.riscos[0].texture;
    f.res.value.set(this.w, this.h); f.quadro.value = nq % 997;
    f.expo.value = I.expo; f.kBloom.value = I.bloom; f.kRisco.value = I.risco; f.contraste.value = I.contraste; f.satur.value = I.satur;
    f.vinheta.value = I.vinheta; f.grao.value = I.grao; f.preto.value = I.preto; f.branco.value = I.branco; f.aberr.value = I.aberr;
    f.tinta.value.fromArray(I.tinta); f.sombraCor.value.fromArray(I.sombraCor); f.luzCor.value.fromArray(I.luzCor); f.corRisco.value.fromArray(I.corRisco);
    this.passe(this.mFinal, null);
  }
}

// ---------- utilidades ----------
export const limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = (a, b, x) => { const k = limita((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const suave5 = (a, b, x) => { const k = limita((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
export const mist = (a, b, k) => a + (b - a) * k;
export const pulso = (a, b, c, d, x) => suave(a, b, x) * (1 - suave(c, d, x));
export function semente(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ruído suave 1D/2D determinístico para tremor de câmera
export function tremor(t, s = 0) {
  return Math.sin(t * 1.7 + s * 3.1) * .5 + Math.sin(t * 3.9 + s * 7.7) * .28 + Math.sin(t * 8.3 + s * 1.3) * .14 + Math.sin(t * 17.1 + s * 5.9) * .08;
}
// Curva por chaves [t, valor|vetor] com spline monótona (Catmull-Rom com passo variável)
export function curva(ch) {
  const n = ch.length, v = ch.map((c) => (Array.isArray(c[1]) ? c[1] : [c[1]])), dim = v[0].length, esc = !Array.isArray(ch[0][1]);
  const m = v.map((_, i) => Array.from({ length: dim }, (_, d) => {
    if (i === 0 || i === n - 1) { const a = i ? n - 2 : 0; return (v[a + 1][d] - v[a][d]) / (ch[a + 1][0] - ch[a][0]) * (ch[i][2] === 'para' ? 0 : 1); }
    if (ch[i][2] === 'para') return 0;
    const h0 = ch[i][0] - ch[i - 1][0], h1 = ch[i + 1][0] - ch[i][0];
    return ((v[i][d] - v[i - 1][d]) / h0 * h1 + (v[i + 1][d] - v[i][d]) / h1 * h0) / (h0 + h1);
  }));
  return (t) => {
    if (t <= ch[0][0]) t = ch[0][0]; if (t >= ch[n - 1][0]) t = ch[n - 1][0];
    let i = 0; while (i < n - 2 && t > ch[i + 1][0]) i++;
    const h = ch[i + 1][0] - ch[i][0], k = (t - ch[i][0]) / h, k2 = k * k, k3 = k2 * k;
    const o = Array.from({ length: dim }, (_, d) => (2 * k3 - 3 * k2 + 1) * v[i][d] + (k3 - 2 * k2 + k) * h * m[i][d] + (-2 * k3 + 3 * k2) * v[i + 1][d] + (k3 - k2) * h * m[i + 1][d]);
    return esc ? o[0] : o;
  };
}

export async function imagem(url) {
  const b = await (await fetch(url)).blob();
  return createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}
export async function textura(url, nuc, { srgb = false, repete = true, mips = true } = {}) {
  const im = await imagem(url);
  const t = new THREE.Texture(im);
  t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repete ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = nuc.anis; t.needsUpdate = true;
  t.onUpdate = () => { im.close?.(); t.onUpdate = null; };
  nuc.r.initTexture(t);
  return t;
}
