// Luz dentro da cabine. Uma vez: quais de 96 direções cada ponto da cabine enxerga. Por quadro: o céu que entra por elas, a luz que
// volta das peças (sonda no meio da cabine) e o reflexo, com montantes e janelas no lugar certo. Tudo sai do instante pedido.
import { THREE, passeMat, u } from './nucleo.js';
import { G_SOMBRA } from './sombra.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), N = [96, 72, 96], COL = 12, ND = 96, C0 = [-.72, -.62, -1.06], TAM = [1.44, 1.04, 1.36], S0 = [0, -.1, -.4];
const DIR = Array.from({ length: ND }, (_, i) => { const y = 1 - (i + .5) * 2 / ND, r = Math.sqrt(1 - y * y), a = i * 2.39996323; return V(r * Math.cos(a), y, r * Math.sin(a)); });
const v3 = (a) => `vec3(${a.map((x) => (+x).toFixed(4)).join()})`;

// luz do volume num ponto e numa normal (eixos da cabine): radiância que volta de uma parede branca
export const G_VOL = `uniform highp sampler3D tIrr; uniform mat4 uCabI; uniform mat3 uCabR;
vec3 volu(vec3 p,vec3 n){ vec3 q=clamp((p+n*.024-${v3(C0)})/${v3(TAM)},${v3(N.map((k) => .5 / k))},${v3(N.map((k) => 1 - .5 / k))}); q.x/=3.; vec4 s=vec4(1.,n); return max(vec3(dot(texture(tIrr,q),s),dot(texture(tIrr,q+vec3(.3333333,0.,0.)),s),dot(texture(tIrr,q+vec3(.6666667,0.,0.)),s)),0.); }
float volG(vec3 p,vec3 n){ vec3 q=clamp((p+n*.024-${v3(C0)})/${v3(TAM)},${v3(N.map((k) => .5 / k))},${v3(N.map((k) => 1 - .5 / k))}); q.x=(q.x+1.)/3.; return max(dot(texture(tIrr,q),vec4(1.,n)),0.); }`;
// luzes de dentro: as três telas como retângulos que brilham, a régua de luz sob a cobertura e a luz de leitura no montante direito
export const G_DENTRO = `uniform vec3 uTc[3]; uniform float uLamp,uGan; uniform vec3 uLeit;
vec3 dentroCab(vec3 p,vec3 n){ vec3 s=vec3(0.); const vec3 nT=vec3(0.,.3714,.9285);
  for(int i=0;i<3;i++){ vec3 d=vec3(float(i-1)*.302,-.394,-.647)-p; float A=i==1?.0576:.0456, d2=dot(d,d); d/=sqrt(d2); s+=uTc[i]*A*max(dot(n,d),0.)*max(-dot(nT,d),0.)/(3.1416*d2+A); }
  { vec3 d=vec3(clamp(p.x,-.43,.43),-.282,-.676)-p; float d2=dot(d,d); d/=sqrt(d2)+1e-4; s+=vec3(1.,.66,.36)*uLamp*max(dot(n,d)*.8+.2,0.)*.016/(.012+sqrt(d2))*smoothstep(-.262,-.288,p.y)*step(-.72,p.z); }
  { vec3 d=vec3(.40,-.10,-.42)-p; float d2=dot(d,d); d/=sqrt(d2); float c=dot(-d,normalize(vec3(.16,-.86,-.48))); s+=uLeit*max(dot(n,d),0.)*smoothstep(.80,.95,c)/(d2*12.+.12); }
  s+=vec3(1.,.74,.50)*max(uGan-1.75,0.)*.12*(.55+.45*n.z);   /* luz de tempestade: acesa em alerta, clareia o que o clarão de fora deixa preto */
  return s; }`;
const G_PARA = `vec3 paralaxe(vec3 r){ vec3 p=(uCabI*vec4(vPW,1.)).xyz, d=mat3(uCabI)*r; vec3 a=(vec3(-.68,-.64,-1.04)-p)/d, b=(vec3(.68,.44,.75)-p)/d, m=max(a,b); float t=max(min(m.x,min(m.y,m.z)),.05); return uCabR*(p+d*t-${v3(S0)}); }
float oclE(vec3 r){ vec3 p=(uCabI*vec4(vPW,1.)).xyz, d=normalize(mat3(uCabI)*r); return clamp(volG(p,d)/(volG(${v3(S0)},d)+1e-3)*1.25,0.,1.); }`;

export class LuzCab {
  constructor(nuc, so) {
    this.nuc = nuc; this.so = so; const cubo = (l, o) => new THREE.WebGLCubeRenderTarget(l, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.LinearSRGBColorSpace, ...o }), perto = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.bits = nuc.rt(N[0] * COL, N[1] * N[2] / COL, { type: THREE.FloatType, ...perto }); this.tL = nuc.rt(ND, 2, { type: THREE.FloatType, ...perto });
    this.vol = new THREE.WebGL3DRenderTarget(N[0] * 3, N[1], N[2], { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
    this.ceu = cubo(256); this.sonda = cubo(512, { depthBuffer: true }); this.pm = new THREE.PMREMGenerator(nuc.r); this.cam = new THREE.CubeCamera(.02, 8, this.sonda); this.cc = new THREE.PerspectiveCamera(90, 1, .1, 10);
    this.vazio = nuc.rt(4, 4, { depthBuffer: true }); this.vazio.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType); nuc.r.setRenderTarget(this.vazio); nuc.r.setClearColor(0, 0); nuc.r.clear(true, true, false);
    this.uni = { tIrr: u(this.vol.texture), uCabI: u(new THREE.Matrix4()), uCabR: u(new THREE.Matrix3()), uTc: u([V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]), uLamp: u(.5), uGan: u(1.75), uLeit: u(V(0, 0, 0)) };
    this.mL = passeMat(`precision highp float; out vec4 o; uniform samplerCube tCeu,tSon; uniform float uCom; uniform mat3 uR; uniform vec3 uD[${ND}];
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec3 d=uR*uD[q.x]; if(q.y==0){ o=vec4(min(textureLod(tCeu,d,6.).rgb,vec3(60.)),1.); return; }
  if(uCom<.5){ o=vec4(0.,0.,0.,1.); return; } vec4 m=vec4(1e-5); for(int i=0;i<${ND};i+=3){ vec4 a=textureLod(tSon,uR*uD[i],7.); m+=vec4(a.rgb-textureLod(tCeu,uR*uD[i],6.).rgb*(1.-a.a),a.a); } vec4 a=textureLod(tSon,d,6.); vec3 c=max(a.rgb-textureLod(tCeu,d,5.).rgb*(1.-a.a),0.); o=vec4(max(c+(1.-a.a)*m.rgb/m.a,0.),1.); }`, { tCeu: u(this.ceu.texture), tSon: u(this.sonda.texture), uCom: u(0), uR: this.uni.uCabR, uD: u(DIR) });
    this.mV = passeMat(`precision highp float; precision highp int; out vec4 o; uniform highp sampler2D tB,tL; uniform int uZ; uniform vec3 uD[${ND}];
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int c=p.x/${N[0]}; ivec2 a=ivec2(p.x-c*${N[0]},p.y)+ivec2(uZ%${COL},uZ/${COL})*ivec2(${N[0]},${N[1]}); uvec4 b=uvec4(texelFetch(tB,a,0)+.5); vec4 s=vec4(0.);
  for(int k=0;k<${ND / 24};k++) for(int j=0;j<24;j++){ int i=k*24+j; float v=float((b[k]>>uint(j))&1u); s+=mix(texelFetch(tL,ivec2(i,1),0),texelFetch(tL,ivec2(i,0),0),v)[c]*vec4(1.,uD[i]*2.); } o=s/${ND}.; }`   /* laço duplo de propósito: com b[i/24] o compilador da placa erra a conta e devolve zero */, { tB: u(this.bits.texture), tL: u(this.tL.texture), uZ: u(0), uD: u(DIR) });
    // fundo da sonda: o céu, com alfa zero para separar do que é peça
    this.caixa = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tCeu: u(this.ceu.texture) }, vertexShader: 'out vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }', fragmentShader: 'precision highp float; in vec3 vD; out vec4 o; uniform samplerCube tCeu; void main(){ o=vec4(textureLod(tCeu,normalize(vD),0.).rgb,0.); }' })); this.caixa.frustumCulled = false; this.caixa.renderOrder = -1000;
    for (const [t, n] of [[this.ceu, 6], [this.sonda, 6], [this.vol, 1]]) for (let i = 0; i < n; i++) { nuc.r.setRenderTarget(t, i); nuc.r.clear(true, t.depthBuffer, false); } this.env = this.pm.fromCubemap(this.sonda.texture);
    this.sol = { uSolD: u(V(0, 1, 0)), uSolE: u(V(0, 0, 0)) }; this.cache = new Map();
  }
  // peça vista pela sonda: cor chapada com a luz do volume, sol com sombra e, nas telas, a imagem
  simples(cor, tela) {
    const k = tela ? tela.uuid : cor.getHexString(); if (!this.cache.has(k)) this.cache.set(k, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, defines: { SOMBRA_UMA: 1, TELA: tela ? 1 : 0 }, uniforms: { ...this.uni, ...this.so.uni, ...this.sol, uCor: u(V(cor.r, cor.g, cor.b)), tT: u(tela || null) },
      vertexShader: 'out vec3 vPW,vN; out vec2 vT; void main(){ vT=uv; vN=mat3(modelMatrix)*normal; vPW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vPW,1.); }',
      fragmentShader: `precision highp float; in vec3 vPW,vN; in vec2 vT; out vec4 o; uniform vec3 uCor,uSolD,uSolE; uniform sampler2D tT; ${G_SOMBRA} ${G_VOL} ${G_DENTRO}
void main(){ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.), p=(uCabI*vec4(vPW,1.)).xyz, m=normalize(mat3(uCabI)*n); vec3 l=volu(p,m)+dentroCab(p,m); float c=max(dot(n,uSolD),0.); if(c>0.) l+=uSolE*c*.3183*sombraSol(vPW); vec3 r=uCor*l;
#if TELA
  r=texture(tT,vT).rgb*.8+l*.01;
#endif
  o=vec4(min(r,vec3(60.)),1.); }` })); return this.cache.get(k);
  }
  // o que cada ponto enxerga, com as peças paradas
  coze(cena, moveis) {
    const { nuc } = this, r = nuc.r, R = 1.2, lado = 1024, rt = new THREE.WebGLRenderTarget(lado, lado, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }), cam = new THREE.OrthographicCamera(-R, R, R, -R, 0, 4 * R), ant = cena.overrideMaterial, c = V(0, -.1, -.38);
    rt.depthTexture = new THREE.DepthTexture(lado, lado, THREE.FloatType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter; const m = passeMat(`precision highp float; out vec4 o; uniform highp sampler2D tD; uniform mat4 uM; uniform vec4 uBit;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy), n=ivec2(${N[0]},${N[1]}), k=q/n; vec3 v=(vec3(q-k*n,k.x+k.y*${COL})+.5)/${v3(N)}*${v3(TAM)}+${v3(C0)}; vec3 h=(uM*vec4(v,1.)).xyz; o=uBit*step(texture(tD,h.xy*.5+.5).r,h.z+.0015); }`, { tD: u(rt.depthTexture), uM: u(new THREE.Matrix4()), uBit: u(new THREE.Vector4()) }, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    for (const x of moveis) x.visible = false; cena.overrideMaterial = this.so.mat;
    DIR.forEach((d, i) => { cam.up.set(0, Math.abs(d.y) > .95 ? 0 : 1, Math.abs(d.y) > .95 ? 1 : 0); cam.position.copy(d).multiplyScalar(2 * R).add(c); cam.lookAt(c); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, true, false); r.render(cena, cam);
      m.uniforms.uM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); m.uniforms.uBit.value.set(0, 0, 0, 0).setComponent(i / 24 | 0, 2 ** (i % 24)); nuc.passe(m, this.bits, { limpa: !i }); });
    for (const x of moveis) x.visible = true; cena.overrideMaterial = ant; rt.depthTexture.dispose(); rt.dispose(); m.dispose();
  }
  volume(com) { const { nuc, mL, mV } = this; mL.uniforms.uCom.value = com; nuc.passe(mL, this.tL); for (let z = 0; z < N[2]; z++) { mV.uniforms.uZ.value = z; nuc.passe(mV, this.vol, { camada: z }); } }
  // o céu do plano num cubo, sem o disco do sol (o sol direto já tem sombra própria)
  fazCeu(b, pos) {
    const n = this.nuc, q = b.m.uniforms, c = this.cc, fixo = b.chaveAmb !== null, sv = b.so.uni.uSV.value, G = [n.rtCena, n.w, n.h, n.jit, q.uSolDisco.value, q.uAO.value.x, q.uEstrelas.value, q.uTempo.value, sv.clone()];
    n.rtCena = this.vazio; n.w = n.h = 256; n.jit = [.5, .5, .5]; q.uSolDisco.value = 0; q.uAO.value.x = 0; q.uEstrelas.value = 0; if (fixo) { q.uTempo.value = 0; sv.set(0, 0, 0); }
    [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]].forEach((f, i) => { c.up.set(f[3], f[4], f[5]); c.position.copy(pos); c.lookAt(pos.x + f[0], pos.y + f[1], pos.z + f[2]); c.updateMatrixWorld(true); c.updateProjectionMatrix();
      q.tCor.value = this.vazio.texture; q.tProf.value = this.vazio.depthTexture; q.uProjInv.value.copy(c.projectionMatrixInverse); q.uCamW.value.copy(c.matrixWorld); q.uCam.value.copy(pos); q.uDZ.value.set(1, 1); q.uRes.value.set(256, 256); q.uJit.value.set(.5, .5, .5); q.uPix.value = 2 / 256; n.passe(b.m, this.ceu, { camada: i }); });
    [n.rtCena, n.w, n.h, n.jit, q.uSolDisco.value, q.uAO.value.x, q.uEstrelas.value, q.uTempo.value] = G; sv.copy(G[8]);
  }
  // uma vez por quadro. cena = cena própria da cabine; grupo = a cabine
  faz(b, cena, grupo) {
    const r = this.nuc.r, pai = grupo.parent; this.pose(grupo); this.sol.uSolD.value.copy(b.sol); this.sol.uSolE.value.set(b.dl.color.r, b.dl.color.g, b.dl.color.b); this.fazCeu(b, grupo.position); this.volume(0);
    const troca = []; cena.add(grupo, this.caixa); grupo.updateMatrixWorld(true); grupo.traverse((m) => { if (!m.isMesh) return; troca.push([m, m.material]); m.material = this.simples(m.material.userData.med || m.material.color, m.userData.tela); });
    this.cam.position.set(...S0).applyMatrix4(grupo.matrixWorld); const ac = r.autoClear; r.autoClear = true; r.setClearColor(0, 0); this.cam.update(r, cena); r.autoClear = ac; for (const [m, x] of troca) m.material = x; this.caixa.removeFromParent(); if (pai) pai.add(grupo);
    this.env = this.pm.fromCubemap(this.sonda.texture, this.env); this.volume(1);
  }
  pose(grupo) { const U = this.uni; grupo.updateWorldMatrix(true, false); U.uCabI.value.copy(grupo.matrixWorld).invert(); U.uCabR.value.setFromMatrix4(grupo.matrixWorld); }
  // troca a luz ambiente do material pela da cabine. 1,75: as voltas de luz depois da segunda, que o volume não calcula, e o preenchimento de filmagem; em alerta sobe (luz de tempestade)
  liga(mat) {
    const ob = mat.onBeforeCompile, L = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', 'irradiance+=PI*(volu(pC,nC)*uGan+dentroCab(pC,nC));').replace('radiance += iblRadiance;', 'float ocE=oclE(rW); radiance+=iblRadiance*ocE;').replace('clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', 'clearcoatRadiance+=getIBLRadiance(geometryViewDir,geometryClearcoatNormal,material.clearcoatRoughness)*ocE;');
    if (!/volu/.test(L) || !/ocE;/.test(L)) throw new Error('luzcab: o trecho de luz do three mudou');
    mat.onBeforeCompile = (s) => { ob(s); Object.assign(s.uniforms, this.uni);
      s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${G_VOL}\n${G_DENTRO}`).replace('#include <envmap_physical_pars_fragment>', `PARALAXE\n${THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapRotation * reflectVec', 'paralaxe(reflectVec)')}`)
        .replace('#include <lights_fragment_maps>', `vec3 pC=(uCabI*vec4(vPW,1.)).xyz, nC=normalize(mat3(uCabI)*inverseTransformDirection(geometryNormal,viewMatrix)), rW=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);\n${L}`);
      // o volume precisa estar declarado antes do reflexo
      s.fragmentShader = s.fragmentShader.replace(`${G_VOL}\n${G_DENTRO}`, '').replace('PARALAXE', `${G_VOL}\n${G_DENTRO}\n${G_PARA}`); };
    const kc = mat.customProgramCacheKey; mat.customProgramCacheKey = () => 'cab' + kc(); mat.userData.luz = 1; return mat;
  }
}
