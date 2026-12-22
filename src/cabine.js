// Cabine em primeira pessoa: a mesma capota e o mesmo nariz da nave vista de fora (capota.js), painel com telas vivas, visor, manetes e capivara.
// Origem = olho do piloto (OLHO, em coordenadas da nave); −z é a frente. A luz de dentro está em luzcab.js.
import { THREE, passeMat, u, textura, limita, suave, mist } from './nucleo.js';
import { remenda } from './sombra.js';
import { param, junta, caixa, torno, alt } from './nave.js';
import { telaMotor, telaAltura, telaRota, visor, carregaMapa } from './telas.js';
import { LuzCab } from './luzcab.js';
import { capota, nariz, ponto, largura, afina, COB, OLHO, ARCOS } from './capota.js';
import { PI, V, cano, paraDir, paraf, fenda, botao, Folha, esc, cartao, MOSTRADORES, instrumento, aponta, horizonte, visorReal, VIDROS, placaVidro } from './painel.js';
import { fazCapivara, G_LA } from './capivara.js';

const T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); }, U0 = (g) => g.translate(-OLHO[0], -OLHO[1], -OLHO[2]);
// couro liso com grão: almofadinhas de ~1,7 mm separadas por vincos, dobras maiores e poros. Ladrilho de 154 mm → cor, normal e rugosidade
function cozeCouro(nuc) {
  const rt = nuc.rt(2048, 2048, { count: 3, type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); for (const t of rt.textures) t.anisotropy = nuc.anis;
  nuc.passe(passeMat(`precision highp float; in vec2 vUv; layout(location=0) out vec4 c; layout(location=1) out vec4 n; layout(location=2) out vec4 r;
vec2 h2(vec2 p,float k){ p=mod(p,k); vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float no(vec2 p,float k){ p*=k; vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i,k).x,h2(i+vec2(1,0),k).x,f.x),mix(h2(i+vec2(0,1),k).x,h2(i+vec2(1,1),k).x,f.x),f.y); }
vec3 vo(vec2 p,float k){ p*=k; vec2 i=floor(p),f=fract(p); float a=9.,b=9.,d0=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),q=g+h2(i+g,k)-f; float d=dot(q,q); if(d<a){ b=a; a=d; d0=h2(i+g+3.,k).y; } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b),d0); }
vec2 alt(vec2 p){ vec2 q=p+(vec2(no(p,11.),no(p+.4,11.))-.5)*.035+(vec2(no(p,37.),no(p+.3,37.))-.5)*.009; vec3 v=vo(q,84.),w=vo(q+.31,27.); float g=smoothstep(0.,.36,v.y-v.x), d=smoothstep(0.,.10,w.y-w.x); return vec2(g*(.7+.3*v.z)*(1.-.4*v.x*v.x)*.62+d*.3-(1.-smoothstep(.1,.24,vo(q+.7,150.).x))*.12+no(p,6.)*.25,g*d); }
void main(){ float e=1./2048.; vec2 a=alt(vUv), s=vec2(alt(vUv+vec2(e,0)).x-alt(vUv-vec2(e,0)).x,alt(vUv+vec2(0,e)).x-alt(vUv-vec2(0,e)).x); float uso=no(vUv+.2,5.)*.6+no(vUv,13.)*.4;
  c=vec4(vec3(.62+.38*a.y)*(.82+.3*uso),1.); n=vec4(clamp(-s*2.1+.5,0.,1.),1.,1.); r=vec4(vec3(clamp(.92-.34*a.y*(.55+.6*uso),0.,1.)),1.); }`), rt); return rt.textures;
}
// perfil retangular chanfrado ao longo de uma curva; `lado` = direção da largura
function barra(pts, w, h, lado, n = 28, c = .007) {
  const C = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal') : new THREE.LineCurve3(V(...pts[0]), V(...pts[1])), L = V(...lado), q = [[-w / 2, -h / 2 + c], [-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c]];
  const fr = Array.from({ length: n + 1 }, (_, i) => { const p = C.getPointAt(i / n), t = C.getTangentAt(i / n), N = t.clone().cross(L).normalize(), S = N.clone().cross(t).normalize(); return { p, S, N }; });
  const pt = (i, k) => { const { p, S, N } = fr[i], [a, b] = q[k % 8]; return [p.x + S.x * a + N.x * b, p.y + S.y * a + N.y * b, p.z + S.z * a + N.z * b]; };
  const l = q.map((_, k) => param(n, 1, (a, b) => pt(Math.round(a * n), k + Math.round(b)))); for (const i of [0, n]) l.push(param(1, 3, (a, b) => { const k = Math.round(b * 3); return pt(i, a < .5 ? k : 7 - k); })); return junta(l);
}
// distância até as arestas vivas do próprio triângulo (m). Interpolada, dá a distância exata até a quina em peça de qualquer inclinação
function arestas(g0) {
  const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, E = new Float32Array(P.count * 3).fill(1), M = new Map(), N = [], v = (i) => V(0, 0, 0).fromBufferAttribute(P, i), h = (p) => [p.x, p.y, p.z].map((c) => Math.round(c * 2e4)).join(), chave = (t, j) => [h(v(t * 3 + j)), h(v(t * 3 + (j + 1) % 3))].sort().join('|');
  for (let t = 0; t < P.count / 3; t++) { const a = v(t * 3); N.push(v(t * 3 + 1).sub(a).cross(v(t * 3 + 2).sub(a)).normalize()); for (let j = 0; j < 3; j++) { const k = chave(t, j); M.has(k) ? M.get(k).push(t) : M.set(k, [t]); } }
  for (let t = 0; t < N.length; t++) for (let j = 0; j < 3; j++) {
    if (M.get(chave(t, j)).some((o) => Math.abs(N[t].dot(N[o])) < .94)) { const a = v(t * 3 + j), b = v(t * 3 + (j + 1) % 3).sub(a), c = v(t * 3 + (j + 2) % 3).sub(a); [0, 0, b.clone().cross(c).length() / Math.max(b.length(), 1e-9)].forEach((d, q) => { E[(t * 3 + (j + q) % 3) * 3 + j] = d; }); }
  }
  g.setAttribute('aE', new THREE.BufferAttribute(E, 3)); return g;
}
const sg = (k, e) => Math.sign(k) * Math.pow(Math.abs(k), e), punho = (w, h, d, e = .5) => param(40, 24, (s, v) => { const f = (v - .5) * PI, t = s * 2 * PI, c = sg(Math.cos(f), e); return [w / 2 * c * sg(Math.cos(t), e), h / 2 * sg(Math.sin(f), e), d / 2 * c * sg(Math.sin(t), e)]; });

export class Cabine {
  static async cria(nuc, so, nave) {
    const c = new Cabine(); c.nuc = nuc; c.so = so; c.nave = nave;
    for (const [fam, peso, arq] of [['B612', '400', 'B612-Regular'], ['B612', '700', 'B612-Bold'], ['B612 Mono', '400', 'B612Mono-Regular']]) { const f = new FontFace(fam, `url(assets/fontes/${arq}.ttf)`, { weight: peso }); await f.load(); (self.document?.fonts || self.fonts).add(f); }
    await carregaMapa(); const A = (id, k, s) => textura(`assets/acg/${id}/${id}_4K-JPG_${k}.jpg`, nuc, { srgb: s });
    const [lC, lN, lR] = cozeCouro(nuc), [tC, tN, tR, imp, risc, dedo] = await Promise.all([A('Fabric061', 'Color', true), A('Fabric061', 'NormalGL'), A('Fabric061', 'Roughness'), A('SurfaceImperfections003', 'Color'), A('Scratches004', 'Color'), A('SurfaceImperfections012', 'Color')]);
    c.tx = { lC, lN, lR, tC, tN, tR, imp, risc, dedo }; c.monta(); return c;
  }

  monta() {
    const { nuc, so, nave, tx } = this, g = this.grupo = new THREE.Group(), cena = this.cena = new THREE.Scene(); cena.add(g); const luz = this.luz = new LuzCab(nuc, so);
    const add = (geo, mat, pai = g) => { const m = new THREE.Mesh(mat.userData.quina ? arestas(geo) : geo, mat); m.frustumCulled = false; pai.add(m); return m; }; add.raiz = g;
    // todo material da cabine recebe a luz do volume e o reflexo da sonda; med = cor média vista pela sonda
    const liga = (m, med) => { m.envMap = luz.env.texture; m.userData.med = new THREE.Color(med ?? m.color); if (!med) m.userData.med.multiplyScalar(.62); return luz.liga(m); };
    const metal = (cor, rug, met, k, o = {}) => liga(nave.metal(cor, rug, met, { chave: 'cab' + (o.vtx ? 'T' : ''), ...o }));
    // tinta gasta: na quina a mão descobre o fundo esverdeado e, no meio, o alumínio; poeira clara no que olha para cima
    const tinta = (cor, rug, met, k) => { const m = metal(cor, rug, met, k, { vtxCab: 'in vec3 aE; out vec3 vE;', vtx: 'vE=aE;', cab: 'in vec3 vE;', emi: `{ float d=min(vE.x,min(vE.y,vE.z)), f=max(length(dFdx(vPO)),length(dFdy(vPO))), uso=smoothstep(.42,.72,texture(tI,uvT*1.3+.2).r*.7+texture(tI,uvT*.31).r*.4), w=mix(.00016,.0015,uso*uso)*(.35+1.3*texture(tM,uvT/.11).a), g=clamp((w-d)/f+.5,0.,1.)*min(1.,2.*w/f), p=clamp((w*1.55-d)/f+.5,0.,1.)*min(1.,2.*w/f);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.145,.055),p*.8*uso); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.37,.38),g); metalnessFactor=mix(metalnessFactor,.95,g); roughnessFactor=mix(roughnessFactor,.36,g);
        float po=smoothstep(.35,.95,normalize(vNO).y)*smoothstep(.35,.75,texture(tI,uvT*.8+.4).r); diffuseColor.rgb+=vec3(.030,.027,.023)*po; roughnessFactor=mix(roughnessFactor,.95,po*.4); }` }); m.userData.quina = 1; return m; };
    const pano = (C, N, R, esc_, cor, k, fn = .8, mais = '') => liga(remenda(new THREE.MeshStandardMaterial({ color: cor, roughness: 1, metalness: 0, side: THREE.DoubleSide }), so, {
      chave: 'pano' + k, uniforms: { tC: u(C), tN: u(N), tR: u(R), tI: u(tx.imp) }, cab: `const float forcaN=${fn.toFixed(2)}; uniform sampler2D tC,tN,tR,tI; uniform mat3 normalMatrix; float gasto=0.,poe=0.;`,
      cor: `vec3 aN=abs(vNO); vec2 uvT=((aN.x>aN.y&&aN.x>aN.z)?vPO.zy:(aN.y>aN.z?vPO.zx:vPO.xy))*${esc_}; diffuseColor.rgb*=texture(tC,uvT).rgb; { float a=texture(tI,uvT*.21+.3).r; poe=smoothstep(.2,.9,normalize(vNO).y)*smoothstep(.38,.8,a); diffuseColor.rgb+=vec3(.017,.0155,.0135)*poe; }`, rug: 'roughnessFactor=clamp(texture(tR,uvT).g*.55+.42+poe*.2,.35,1.);',
      norm: `{ vec2 nn=(texture(tN,uvT).xy*2.-1.)*forcaN*(.25+.75*smoothstep(.02,.35,abs(dot(normalize(vViewPosition),normal)))); vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(uvT),s1=dFdy(uvT); float dt=s0.x*s1.y-s0.y*s1.x; vec3 a=q0*s1.y-q1*s0.y,b=-q0*s1.x+q1*s0.x; if(abs(dt)>1e-14){ a=normalize(a)*sign(dt); b=normalize(b)*sign(dt); normal=normalize(normal+a*nn.x+b*nn.y); } } ${mais}` }));
    // a emenda entre as duas costuras afunda e o couro franze em cada ponto
    const emenda = 'if(vPO.z<-.58&&vPO.y>-.31&&abs(vNO.y)>.5){ float ds=vPO.z-(-.7275+.12*vPO.x*vPO.x), al=abs(ds); if(al<.03){ float p=cos(vPO.x*927.); float dh=1.35*ds/.0013*exp(-ds*ds/3.4e-6)-sign(ds)*(al-.0082)/.0042*(.55+.35*p)*exp(-(al-.0082)*(al-.0082)/3.5e-5); normal=normalize(normal-normalize(normalMatrix*vec3(0.,0.,1.))*dh*.62); } }';
    const couro = pano(tx.lC, tx.lN, tx.lR, '6.5', '#2b2927', 'c', .8, emenda), tecido = pano(tx.tC, tx.tN, tx.tR, '5.', '#55565a', 't'), linha = metal('#ff7a2e', .7, 0, 'l');
    // cinza-escuro fosco por dentro; laranja e azul-marinho são os da pintura de fora
    const mold = tinta('#363b40', .74, .03, 'm'), cinza = tinta('#4e545a', .62, .05, 'g'), escuro = tinta('#41464b', .66, .06, 'e'), fosco = tinta('#25282b', .9, 0, 'f'), azul = metal('#22324f', .55, 0, 'az'), preto = metal('#0f1112', .62, .05, 'p'), aco = metal('#b9bcbf', .30, 1, 'a'), laranja = metal('#e8461a', .45, 0, 'o'), verm = metal('#c22314', .4, 0, 'v'), branco = metal('#f4f1e8', .7, 0, 'b', { emi: 'totalEmissiveRadiance+=vec3(.05,.032,.018)*uLamp;' }), furo = metal('#050506', .95, 0, 'fu');
    const f = new Folha(4096, 3072), M = { cinza, escuro, fosco, azul, preto, aco, laranja, verm, branco, furo };
    M.lente = liga(remenda(new THREE.MeshPhysicalMaterial({ color: '#07090a', roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, iridescence: 1, iridescenceIOR: 1.95, iridescenceThicknessMaximum: 380 }), so, { chave: 'lente' }));
    const texF = [this.cv(f.c[0], true), this.cv(f.c[1], true)]; M.folha = liga(remenda(new THREE.MeshStandardMaterial({ map: texF[0], emissiveMap: texF[1], emissive: 0xffffff, roughness: .6, metalness: 0, side: THREE.DoubleSide }), so, { chave: 'folha', uniforms: { tI: u(tx.imp) }, cab: 'uniform sampler2D tI;', rug: 'roughnessFactor=clamp(.42+.4*texture(tI,vPO.xy*3.+vPO.z).r,.1,1.);', emi: 'totalEmissiveRadiance*=uLamp*.42;' }), '#1a1c1f');

    // --- a capota da nave, vista por dentro
    const cap = capota(), C = (q) => U0(q.clone()); add(C(cap.arcos), mold); add(C(cap.trilho), mold); add(C(cap.saia), tecido); add(C(cap.vedacao), preto); add(C(cap.parafusos), aco); this.nariz = nariz(nave); g.add(this.nariz);
    // vedação e filete laranja na soleira, com etiquetas
    const SO = (z, k, h) => { const zz = z + OLHO[2]; return [largura(zz) - k, alt(largura(zz), zz, true, false) + h * afina(zz) - OLHO[1], z]; };
    for (const s of [-1, 1]) { add(param(60, 1, (a, v) => { const [x, y, z] = SO(mist(-1.5, .3, a), .0885 + .0012, mist(.100, .094, v)); return [s * x, y, z]; }), laranja);
      const p = SO(-.93, .0545, .1242), q = SO(-.99, .0545, .1242), d = V(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); add(paraDir(cartao(.012, .075, f.poe(12, 75, 14, (a, e) => { a.fillStyle = '#d8d4c8'; a.fillRect(-7, -38, 14, 76); a.save(); e.save(); a.rotate(PI / 2 * s); esc(a, e, s < 0 ? 'Capota: trave antes de voar' : 'Não apoie carga no trilho', 0, .3, 4.6, { cor: '#1d1e20', luz: null }); a.restore(); e.restore(); })), [s * p[0], p[1], p[2]], [-s * .12, 1, 0], [d.z ? 1 : 1, 0, 0]), M.folha); }
    // --- cobertura do painel em couro, caindo para a frente para mostrar o nariz
    const { lip, topo, W, r } = COB, sup = (x, z) => COB.sup(x, z) + .0007 * Math.sin(x * 31 + z * 23) * Math.sin(z * 47 - x * 11);
    add(param(150, 72, (a, b) => {
      const x = (a - .5) * W, zl = lip(x), y0 = topo(x); if (b < .16) { const k = b / .16; return [x, mist(y0 - .062, y0 - 2 * r, k), zl - .045 + k * .024]; }
      if (b < .42) { const k = (b - .16) / .26, t = -PI / 2 + k * PI; return [x, y0 - r + Math.sin(t) * r, zl - r + Math.cos(t) * r]; }
      const z = mist(zl - r, -1.04, (b - .42) / .58); return [x, sup(x, z), z]; }), couro);
    add(junta([caixa(.88, .1, .05, 0, -.365, -.765, .004), ...[-1, 1].flatMap((s) => [0, 1].map((f) => param(24, 1, (a, b) => { const z = mist(-.60, -1.04, f ? a : 1 - a); return [s * .449, mist(-.49, sup(.449, z) - .001, b), z]; })))]), escuro);
    add(junta([caixa(1.3, .5, .02, 0, -.86, -.60, .004), caixa(1.3, .02, 1.5, 0, -1.0, .1, .004), ...[-1, 1].map((s) => caixa(.02, .7, 1.6, s * .62, -.72, -.1, .004))]), escuro);
    const pts = []; for (let i = 0; i < 128; i++) for (const d of [.034, .041]) { const x = (i / 127 - .5) * (W - .05), z = lip(x) - d, b = torno([[-.0021, .0001], [-.0016, .0008], [.0016, .0008], [.0021, .0001]], 6); b.rotateY(PI / 2 - Math.atan(x)); b.translate(x, sup(x, z) + .0002, z); pts.push(b); } add(junta(pts), linha);
    // tampas entre a cobertura e a soleira, com fechos de um quarto de volta
    const tampa = (s, a, b) => { const z = mist(-1.09, -.555, a), [xo, yo] = SO(z, .082, .098); return [s * mist(.452, xo, b), mist(-.40, yo, b) - .006 * Math.sin(b * PI), z]; }, pf = [], fe = [];
    for (const s of [-1, 1]) { add(param(1, 1, (a, b) => tampa(s, a, b)), escuro); add(param(40, 8, (a, b) => { const p = tampa(s, a, b); p[1] += .0016; return p; }), fosco); for (let i = 0; i < 6; i++) for (const b of [.14, .86]) { const p = tampa(s, .06 + i * .176, b); p[1] += .0018; pf.push(paraDir(paraf(.0058), p, [-s * .3, 1, 0])); fe.push(paraDir(caixa(.0098, .0016, .0006, 0, 0, .0019).rotateZ(T(i * 3 + b) * 3), p, [-s * .3, 1, 0])); } }
    // --- painel inclinado: coordenadas locais (x direita, y para cima, z saindo)
    const nz = V(0, .3714, .9285), baseP = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, .9285, -.3714), nz).setPosition(0, -.262, -.70), noP = (geo) => { geo.applyMatrix4(baseP); return geo; };
    const TELAS = [[-.302, .228, .2], [0, .288, .2], [.302, .228, .2]], cyT = -.142, bz = [], bt = [], tl = [];
    const TEC = [['Mapa', 'Rota', 'Carta', 'Rádio', 'Zoom', 'Dia', 'Noite'], ['Norte', 'Rumo', 'Perto', 'Longe', 'Pontos', 'Nuvens', 'Relevo'], ['Motor', 'Bocal', 'Óleo', 'Calor', 'Tanque', 'Freio', 'Teste']];
    TELAS.forEach(([x, w, h], n) => {
      bz.push(caixa(w + .034, .017, .015, x, cyT + h / 2 + .0085, .0075, .003), caixa(w + .034, .017, .015, x, cyT - h / 2 - .0085, .0075, .003), caixa(.017, h, .015, x - w / 2 - .0085, cyT, .0075, .003), caixa(.017, h, .015, x + w / 2 + .0085, cyT, .0075, .003));
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const p = [x + s * (w / 2 + .0085), cyT + (i - 2.5) * .031]; bt.push(caixa(.0112, .0145, .006, p[0], p[1], .017, .0015)); tl.push(noP(caixa(.0042, .0012, .0003, p[0], p[1], .0202))); }
      for (let i = 0; i < 7; i++) { const p = [x + (i - 3) * w / 7.4, cyT + h / 2 + .0085]; bt.push(caixa(.0225, .0105, .006, p[0], p[1], .017, .0015)); tl.push(noP(cartao(.0210, .0090, f.poe(21, 9, 14, (q, e) => { q.fillStyle = '#1f2225'; q.fillRect(-11, -5, 22, 10); esc(q, e, TEC[(n + 2) % 3][i], 0, .3, 4.6); })).translate(p[0], p[1], .02015))); }
      for (const s of [-1, 1]) for (const r_ of [-1, 1]) { const p = [x + s * (w / 2 + .0085), cyT + r_ * (h / 2 + .0085), .0148]; pf.push(noP(paraDir(paraf(.0040), p, [0, 0, 1]))); fe.push(noP(paraDir(fenda(.0040, T(x * 9 + s + r_) * 3), p, [0, 0, 1]))); }
    });
    add(noP(caixa(.912, .322, .004, 0, -.1858, -.0021, .001)), escuro); add(junta(bz.map(noP)), preto); add(junta(bt.map(noP)), cinza); add(junta(tl), M.folha);
    // telas
    const R = 7400; this.telas = TELAS.map(([x, w, h]) => {
      const c = new OffscreenCanvas(Math.round(w * R), Math.round(h * R)), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      const m = add(noP(param(1, 1, (a, b) => [x + (a - .5) * w, cyT + (b - .5) * h, .004])), liga(remenda(new THREE.MeshPhysicalMaterial({ color: '#020303', roughness: .13, metalness: 0, specularIntensity: .42, emissive: 0xffffff, emissiveMap: t, side: THREE.DoubleSide }), so, { chave: 'tela', uniforms: { tD: u(tx.dedo), tS: u(tx.risc), uTl: this.uTl ??= u(1) }, cab: 'uniform sampler2D tD,tS; uniform float uTl; uniform mat3 normalMatrix; float dedo,fio;',
        // gordura de dedo, poeira e microarranhões só mexem no reflexo: a tela acesa não muda, e o sol os revela
        cor: '{ vec2 m=vPO.xy; mat2 g=mat2(.94,.34,-.34,.94); dedo=smoothstep(.12,.75,texture(tD,g*m*4.3+.17).r); fio=texture(tS,g*m*5.1).r+texture(tS,m.yx*mat2(.9,.43,-.43,.9)*6.7).r*.8; diffuseColor.rgb+=vec3(.0016)*dedo+vec3(.002)*texture(tD,m*9.1).r+vec3(.002)*fio; }',
        norm: 'normal=normalize(normal+normalize(normalMatrix*vec3(.34,.88,-.35))*fio*.05);', rug: 'roughnessFactor=clamp(.07+.20*dedo+.10*fio+.12*texture(tD,vPO.xy*2.7).r,.03,1.);', emi: 'totalEmissiveRadiance*=uTl;' })));
      m.userData.tela = t; return { c, g: c.getContext('2d', { willReadFrequently: true }), t, m };   // na CPU: a cor média de cada tela é lida a cada quadro para iluminar o couro
    });
    // --- chapas de reserva entre o painel e a soleira: instrumentos mecânicos, avisos, botões e chaves
    this.pont = []; this.alv = [];
    [-1, 1].forEach((s) => {
      const p = new THREE.Group(), Z = V(-s * .72, .16, .675).normalize(), X = V(0, 1, 0).cross(Z).normalize(), Y = Z.clone().cross(X); p.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(s * .490, -.456, -.602)); g.add(p);
      const F = [[0, .058], [0, -.012]], forma = (k) => { const S = new THREE.Shape(); const w = .0545 - k, h = .125 - k; S.moveTo(-w + .006, -h); S.lineTo(w - .006, -h); S.lineTo(w, -h + .006); S.lineTo(w, h - .006); S.lineTo(w - .006, h); S.lineTo(-w + .006, h); S.lineTo(-w, h - .006); S.lineTo(-w, -h + .006); S.closePath(); for (const [x, y] of F) S.holes.push(new THREE.Path().absarc(x, y, .0262, 0, 2 * PI, true)); return S; };
      add(new THREE.ExtrudeGeometry(forma(0), { depth: .003, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -.0031), azul, p);
      const rc = f.poe(109, 250, 6, (q, e) => { q.fillStyle = '#34383c'; q.fillRect(-55, -126, 110, 252); for (let i = 0; i < 90; i++) { q.strokeStyle = `rgba(${T(i * 6.7 + s) > .4 ? '190,194,198' : '20,22,24'},${.05 + .16 * T(i * 7.9) ** 2})`; q.lineWidth = .1 + .2 * T(i * 3.1); const x = (T(i * 1.7 + s) - .5) * 108, y = (T(i * 2.9) - .5) * 248, a = T(i * 4.1) * 6, l = 2 + 22 * T(i * 5.3) ** 3; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); q.stroke(); }
        esc(q, e, 'Reserva', 0, -119, 5); (s < 0 ? ['Bomba 1', 'Bomba 2', 'Gerador', 'Bateria'] : ['Ar', 'Luz', 'Rádio', 'Voz']).forEach((n, i) => esc(q, e, n, (i - 1.5) * 25, 62, 4.6)); });
      const face = new THREE.ShapeGeometry(forma(.0012), 40), Uv = face.attributes.uv, Pp = face.attributes.position; for (let i = 0; i < Uv.count; i++) Uv.setXY(i, rc[0] + (Pp.getX(i) / .109 + .5) * rc[2], rc[1] + (Pp.getY(i) / .25 + .5) * rc[3]); add(face.translate(0, 0, .0001), M.folha, p);
      if (s < 0) { this.bola = horizonte(p, add, M, f, ...F[0]).userData.bola; this.pont.push(instrumento(p, add, M, f, MOSTRADORES.alt, ...F[1])); } else for (const [i, k] of [[0, 'g'], [1, 'vel']]) this.pont.push(instrumento(p, add, M, f, MOSTRADORES[k], ...F[i]));
      const bo = [], av = s < 0 ? [['Motor 1', '#ffb02e'], ['Motor 2', '#ffb02e']] : [['Sem rádio', '#ff3a1e'], ['Calor', '#ff3a1e']];
      av.forEach(([n, cor], i) => { const x = s * .020, y = .1065 - i * .0135, r_ = f.poe(44, 10, 14, (q, e) => { q.fillStyle = '#120d0a'; q.fillRect(-23, -6, 46, 12); esc(q, e, n, 0, .3, 6.2, { cor: '#4a4038', luz: '#ffffff', p: 700 }); }); add(caixa(.0475, .0128, .004, x, y, .002, .001), preto, p); const m = add(cartao(.044, .010, r_).translate(x, y, .0042), new THREE.MeshStandardMaterial({ map: texF[0], emissiveMap: texF[1], emissive: cor, emissiveIntensity: 0, roughness: .35 }), p); this.alv.push(m); });
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .025, y = -.0735; if (s < 0) { bo.push(torno([[0, .0085], [.004, .0085], [.004, .006], [.0068, .005], [.0068, .0001]], 18).translate(x, y, 0), paraDir(torno([[.004, .0026], [.019, .0036], [.0225, .003], [.024, .0001]], 14), [x, y, 0], [0, i === 2 ? -.42 : .42, 1])); } else add(botao(.0092, .016).translate(x, y, 0), preto, p), add(caixa(.0013, .008, .0005, 0, .0045, .0166).rotateZ(i * .9 - 1).translate(x, y, 0), branco, p); }
      if (bo.length) add(junta(bo), aco, p); for (const x of [-.049, .049]) for (const y of [-.119, .119]) { bo.push(); const a = add(paraf(.0036).translate(x, y, 0), aco, p); a.updateMatrix(); add(fenda(.0036, T(x * 91 + y * 13) * 3).translate(x, y, 0), furo, p); }
      // console do lado
      add(caixa(.17, .09, .72, s * .455, -.605, -.17, .008), escuro); add(caixa(.155, .008, .69, s * .455, -.557, -.17, .003), cinza);
    });
    add(junta(pf), aco); add(junta(fe), furo);
    // --- visor
    visorReal(add, M, f); const vd = VIDROS.map((v) => placaVidro(v)); add(junta(vd.map((v) => v.borda)), liga(remenda(new THREE.MeshPhysicalMaterial({ color: '#5c9a7e', roughness: .07, metalness: 0, side: THREE.DoubleSide }), so, { chave: 'bordaV', depois: 'outgoingLight+=vec3(.16,.42,.28)*volu((uCabI*vec4(vPW,1.)).xyz,vec3(0.,1.,0.));' })));
    // --- manetes à esquerda e manche à direita
    const mk = () => { const p = new THREE.Group(); g.add(p); return p; };
    this.manete = mk(); this.manete.position.set(-.462, -.555, -.44); for (const s of [-1, 1]) { add(barra([[s * .021, 0, 0], [s * .021, .13, 0]], .009, .024, [1, 0, 0], 4, .002), aco, this.manete); add(punho(.036, .046, .096).translate(s * .021, .150, .004), preto, this.manete); add(caixa(.0364, .0035, .060, s * .021, .1735, .004, .0008), laranja, this.manete); add(junta([-.030, -.018, -.006].map((z) => caixa(.030, .0022, .0045, s * .021, .1728, z + .034, .0006))), escuro, this.manete); } add(caixa(.012, .012, .006, .040, .157, .038, .002), verm, this.manete); add(botao(.0062, .007, 14).rotateY(PI / 2).translate(.039, .150, .012), aco, this.manete);
    this.manche = mk(); this.manche.position.set(.462, -.555, -.43); add(torno([[0, .034], [.01, .034], [.022, .024], [.05, .017], [.07, .017]], 32).rotateX(-PI / 2), preto, this.manche);
    add(param(48, 40, (a, b) => { const t = a * 2 * PI, y = .06 + b * .15, dedo = 1 + .09 * Math.sin(b * 25) * limita(Math.sin(t) * -1.5), q = mist(.019, .0235, Math.sin(b * PI)) * dedo * (b > .97 ? (1 - b) * 33 : 1); return [Math.cos(t) * q * .82 + (b - .3) * -.02, y, Math.sin(t) * q * 1.25 - .03 * b * b]; }), preto, this.manche); add(punho(.040, .030, .058, .6).translate(-.014, .216, -.026), preto, this.manche); add(torno([[0, .0062], [.007, .0062], [.008, .0001]], 18).rotateX(-PI / 2 + .3).translate(-.018, .229, -.01), verm, this.manche); add(torno([[0, .0045], [.005, .0055], [.007, .0001]], 18).rotateX(-PI / 2).translate(-.004, .229, -.03), aco, this.manche);
    // --- capivara de crochê pendurada no arco: mostra a gravidade
    const la = (cor) => liga(remenda(new THREE.MeshStandardMaterial({ color: cor, roughness: .95, metalness: 0, side: THREE.DoubleSide }), so, { chave: 'la', luzMul: 'smoothstep(-.04,.22,dot(nGeo,directLight.direction))', vtxCab: 'out vec2 vLa;', vtx: 'vLa=uv;', cab: G_LA, cor: 'float pL=max(length(dFdx(vLa)),length(dFdy(vLa))), vL_=1.-smoothstep(.10,.34,pL), hL=mix(.55,pontoLa(vLa),vL_); diffuseColor.rgb*=mix(.40,1.10,smoothstep(.05,.85,hL));', norm: `bool pelo=pL<1e-7; if(pelo) normal=normalize(vNormal); vec3 nGeo=normal;   /* fibra solta usa a normal do corpo; ponto virado para o sol num lado que está na sombra não acende */
{ vec3 a=dFdx(-vViewPosition), b=dFdy(-vViewPosition); vec3 r1=cross(b,normal), r2=cross(normal,a); float dt=dot(a,r1); vec3 gH=sign(dt)*(dFdx(hL)*r1+dFdy(hL)*r2)*.00055*vL_; normal=normalize(abs(dt)*normal-gH); }`,
      depois: '{ float q=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.); vec3 pl=(uCabI*vec4(vPW,1.)).xyz; outgoingLight+=diffuseColor.rgb*q*q*.55*volu(pl,normalize(mat3(uCabI)*inverseTransformDirection(normal,viewMatrix))); }' }));
    M.conta = liga(remenda(new THREE.MeshPhysicalMaterial({ color: '#070606', roughness: .05, clearcoat: 1, clearcoatRoughness: .02 }), so, { chave: 'conta' })); M.linhaP = metal('#1b1310', .85, 0, 'lp');
    this.cap = mk(); fazCapivara(this.cap, add, { castanho: la('#a07b57'), escuro: la('#54392a'), laranja: la('#e8501c') }, M, f); this.cap.scale.setScalar(.92);
    this.fioG = new THREE.BufferGeometry(); this.fioG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 8 * 3), 3)); this.fioG.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(25 * 8 * 3), 3)); { const I = []; for (let i = 0; i < 24; i++) for (let j = 0; j < 8; j++) { const a = i * 8 + j, b = i * 8 + (j + 1) % 8; I.push(a, b, a + 8, b, b + 8, a + 8); } this.fioG.setIndex(I); } const mFio = add(this.fioG, laranja);
    // --- fitinhas do Bonfim amarradas no arco, do lado direito
    this.fitas = ['#ffd21f', '#18a058', '#2467e0'].map((cor, i) => { const cv = new OffscreenCanvas(2048, 64), c = cv.getContext('2d'); c.fillStyle = cor; c.fillRect(0, 0, 2048, 64); c.fillStyle = 'rgba(255,255,255,.92)'; c.font = '700 40px "Barlow Condensed"'; c.translate(0, 64); c.scale(1, -1); c.fillText('Lembrança do Senhor do Bonfim da Bahia     Lembrança do Senhor do Bonfim da Bahia', 40, 46); const gm = param(48, 2, (a, b) => [a, b, 0]); const m = add(gm, liga(remenda(new THREE.MeshStandardMaterial({ map: this.cv(cv, true), side: THREE.DoubleSide, roughness: .6 }), so, { chave: 'fita', cor: 'diffuseColor.rgb=texture2D(map,gl_FrontFacing?vec2(vMapUv.x,1.-vMapUv.y):vMapUv).rgb*mix(.62,1.,smoothstep(0.,.10,min(vMapUv.y,1.-vMapUv.y)));   /* legível dos dois lados; ourela mais escura */' }), cor)); m.userData.i = i; return m; });
    // caneta e porca soltas: só aparecem quando a cabine perde o peso
    this.solto = mk(); add(junta([torno([[-.0445, .0038], [-.044, .0041], [.0178, .0041], [.018, .0038]], 48)]), azul, this.solto);
    add(junta([torno([[-.0662, .0001], [-.0660, .0004], [-.0625, .0005], [-.0620, .0011]], 24), torno([[-.0620, .0011], [-.0530, .0029], [-.0470, .0038], [-.0445, .0041], [-.0443, .0037]], 48), torno([[.0179, .0037], [.0182, .0045], [.0190, .0047]], 48), torno([[.0190, .0047], [.0600, .0047], [.0636, .0042], [.0657, .0028], [.0663, .0001]], 48), caixa(.0022, .0012, .034, 0, .0056, .043, .0004), caixa(.0022, .0024, .003, 0, .0047, .0585, .0004)]), aco, this.solto);
    this.ancora = V(...ponto(ARCOS[0][0], .36, -.044)).sub(V(...OLHO)); this.no = V(...ponto(ARCOS[0][0], .50, -.046)).sub(V(...OLHO));
    for (const [f, q] of [[.36, this.ancora], [.50, this.no]]) { const a = V(...ponto(ARCOS[0][0], f, -.012)).sub(V(...OLHO)); add(junta([cano([[a.x, a.y, a.z], [mist(a.x, q.x, .5), mist(a.y, q.y + .004, .5), q.z], [q.x, q.y + .0045, q.z]], .0010, 12, 8), new THREE.TorusGeometry(.0044, .0008, 8, 28).translate(q.x, q.y, q.z), torno([[-.0018, .0044], [.0012, .0044], [.0018, .0036]], 20).rotateX(PI / 2).translate(a.x, a.y, a.z)]), aco); }   // gancho e argola no arco
    ['#ffd21f', '#18a058', '#2467e0'].forEach((cor, i) => add(new THREE.TorusKnotGeometry(.0036, .0021, 80, 8, 2, 3).rotateY(i * .9).translate(this.no.x + i * .003, this.no.y - .0045 - i * .004, this.no.z + (i - 1) * .002), metal(cor, .7, 0, 'l')));
    // encosto e corpo do piloto só tampam a luz que vem de trás
    const tapa = add(junta([caixa(.52, .9, .14, 0, -.36, .27), caixa(.40, .55, .26, 0, -.62, .02)]), escuro); this.moveis = [this.manete, this.manche, this.cap, mFio, ...this.fitas, this.solto]; luz.coze(cena, this.moveis); tapa.removeFromParent();

    // --- luz: vidro da bolha e visor, desenhados depois da composição
    this.gLuz = new THREE.Group(); const U = this.uV = { tProf: u(null), uDZ: u(new THREE.Vector2()), uSolL: u(V(0, 0, -1)), uSolE: u(V(18, 17, 15)), uCeu: u(V(1, 1, 1)), uOlho: u(V(0, 0, 0)), uT: u(0), uGotas: u(0), uGelo: u(0), uVis: u(1), tI: u(tx.dedo), tS: u(tx.risc), tH: u(null), uHud: u(1), tSon: u(luz.sonda.texture), uCabR: luz.uni.uCabR };
    const prem = { glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const cabF = 'precision highp float; in vec3 vL,vN; in vec2 vT; in float vZ; out vec4 o; uniform highp sampler2D tProf; uniform vec2 uDZ; uniform vec3 uSolL,uSolE,uCeu,uOlho; uniform float uT,uGotas,uGelo,uVis,uHud; uniform mat3 uCabR; uniform sampler2D tI,tS,tH; uniform samplerCube tSon; void prof(){ float d=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; if(d>0.&&uDZ.x/(d+uDZ.y)<vZ-.004) discard; } float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } vec3 dentro(vec3 r,float l){ vec4 c=textureLod(tSon,uCabR*r,l); return c.rgb*c.a*mix(smoothstep(-.95,-.84,r.z),smoothstep(-.35,-.05,r.z),smoothstep(-.55,-.70,vL.z)); /* o nariz fica do lado de fora, e a cobertura esconde as telas do vidro da frente */ }';
    const vx = 'out vec3 vL,vN; out vec2 vT; out float vZ; void main(){ vL=position; vN=normal; vT=uv; vec4 c=modelViewMatrix*vec4(position,1.); vZ=-c.z; gl_Position=projectionMatrix*c; }';
    const mV = new THREE.Mesh(junta([C(cap.paraBrisa.dentro), C(cap.bolha.dentro)]), new THREE.ShaderMaterial({ ...prem, vertexShader: vx, fragmentShader: cabF + `
      /* água da nuvem no vidro: o vento empurra cada gota para trás; quanto maior, mais corre e mais comprido é o fio que ela deixa. Colunas com velocidades próprias. n = inclinação, w = cobertura */
      vec4 gotas(vec2 p,float esc,float est,float vel){ vec2 q=p*vec2(esc,esc/est); float col=floor(q.x), hc=h1(vec2(col,esc)); q.y+=hc*37.-uT*vel*esc/est*(.45+1.1*hc); vec2 i=vec2(col,floor(q.y)), f=fract(q); float vis=smoothstep(uGotas,uGotas-.12,h1(i+esc)); if(vis<=0.) return vec4(0); float b=h1(i+esc+7.3), r=mix(.10,.24,h1(i+9.7)), x=(f.x-.5-(b-.5)*.44+.05*sin(f.y*9.+b*20.)*step(1.5,est))/r, cab=.80, fio=(cab-f.y)/.72, k=r/est; float w=f.y>cab?sqrt(max(0.,1.-pow((f.y-cab)/k,2.))):(fio>1.?0.:mix(1.,.34,smoothstep(0.,k*2.2,cab-f.y))*(1.-fio)); if(abs(x)>=w||w<=0.) return vec4(0); float nx=x/w; return vec4(nx*.9,f.y>cab-k?(f.y-cab)/k*.9:-.12,sqrt(max(.05,1.-nx*nx)),vis*smoothstep(1.,.72,abs(nx))*min(1.,w*2.4)); }
      /* microarranhões de polimento: só acende o risco de través para o sol, daí o halo de arcos em volta dele */
      float arcos(vec2 p,vec2 s,vec2 dx,vec2 dy){ float k=(atan(s.y,s.x)+1.5708+6.2831853)/.3926991, i=floor(k), f=k-i, r=0.; for(int j=0;j<2;j++){ float n=mod(i+float(j),8.), a=n*.3926991; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a))*4.3; vec2 o=fract(vec2(n*.37,n*.61)); r+=(j==0?1.-f:f)*textureGrad(tS,R*p+o,R*dx,R*dy).r; } return r; }
      void main(){ prof(); vec3 d=normalize(vL-uOlho); float c=max(dot(d,uSolL),0.); vec3 N=normalize(vN); N*=-sign(dot(N,d)); vec3 T2=normalize(vec3(0.,0.,1.)-N*N.z), T1=cross(T2,N); vec2 p=vec2((vT.y-.5)*1.7,vL.z); vec3 ds=uSolL-d*dot(d,uSolL); float su=texture(tI,p*2.7).r, su2=texture(tI,p*.9+.31).r, ri=arcos(p,vec2(dot(ds,T1),dot(ds,T2)),dFdx(p),dFdy(p));
        vec3 L=uSolE*uVis*(pow(c,6.)*.0011+pow(c,36.)*.0042+pow(c,260.)*.026)*(.32+.85*su*su+.4*su2)+uSolE*uVis*ri*(pow(c,18.)*.006+pow(c,90.)*.055); L+=uCeu*.0022*su;
        /* reflexo leve do interior e escurecimento do acrílico visto de raspão */
        float F=.04+.96*pow(1.-min(1.,-dot(N,d)),5.), A=clamp(F*.9,0.,.55); L+=dentro(reflect(d,N),1.)*min(1.,F*.9); vec3 G=vec3(0);
        if(uGotas>0.){ vec2 pol=vec2((vT.y-.5)*1.5,vL.z*1.2); for(int k=0;k<4;k++){ vec4 g=k==0?gotas(pol,64.,7.,.85):k==1?gotas(pol+.37,118.,5.,.42):k==2?gotas(pol+.11,150.,1.15,.05):gotas(pol+.73,260.,1.,.02); if(g.w>0.){ G=mix(uCeu*1.25,uCeu*.22,smoothstep(-.7,.7,g.y))+uSolE*uVis*.16*pow(max(dot(normalize(vec3(g.xy,g.z)),normalize(vec3(uSolL.xy,1.))),0.),30.); A=max(A,g.w*.82); } } }
        if(uGelo>0.){ float b=min(1.,length((vL.xy-vec2(0.,.03))*vec2(1.5,2.6))); float f=smoothstep(1.15-uGelo*.85,1.35-uGelo*.6,b+ri*.35+su*.3); G=mix(G,uCeu*.8+uSolE*uVis*.05,f); A=max(A,f*.55); }
        o=vec4(L+G*A,A); }` })); mV.frustumCulled = false; mV.renderOrder = 1;
    // vidros do visor: a tonalidade multiplica a cena; o revestimento devolve um pouco de verde
    const faces = junta(vd.map((v) => v.face)), mT = new THREE.Mesh(faces, new THREE.ShaderMaterial({ ...prem, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: vx, fragmentShader: cabF + 'void main(){ prof(); float k=abs(dot(normalize(vL-uOlho),normalize(vN))); o=vec4(pow(vec3(.885,.945,.905),vec3(1./max(k,.3))),1.); }' }));
    const mR = new THREE.Mesh(faces, new THREE.ShaderMaterial({ ...prem, vertexShader: vx, fragmentShader: cabF + `void main(){ prof(); vec3 d=normalize(vL-uOlho), N=normalize(vN); N*=-sign(dot(N,d)); float c=max(dot(d,uSolL),0.), F=.02+.98*pow(1.-min(1.,-dot(N,d)),5.); vec2 p=vec2(vL.x,length(vL.yz)); float su=texture(tI,p*4.).r, ri=texture(tS,p*3.7).r; vec3 L=dentro(reflect(d,N),2.); o=vec4(L*(vec3(F)+vec3(.05,.17,.09))+uCeu*vec3(.0035,.0075,.005)+uCeu*.004*su+uSolE*uVis*(pow(c,30.)*.006*su+pow(c,60.)*.02*ri),0.); }` }));
    const HW = .262, HH = .27, hc = new OffscreenCanvas(1800, Math.round(1800 * HH / HW)); this.hud = { c: hc, g: hc.getContext('2d', { willReadFrequently: true }), t: new THREE.CanvasTexture(hc), W: HW, H: HH }; this.hud.t.generateMipmaps = true; this.hud.t.minFilter = THREE.LinearMipmapLinearFilter; this.hud.t.colorSpace = THREE.SRGBColorSpace; U.tH.value = this.hud.t;
    // símbolos no infinito: só existem onde um dos vidros está na linha do olho
    const noV = VIDROS.map(({ a, b, w }) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), y = (b[0] - a[0]) / L, z = (b[1] - a[1]) / L, n = (k) => k.toFixed(5); return `{ vec3 P=vec3(0.,${n(a[0])},${n(a[1])}), N=vec3(0.,${n(-z)},${n(y)}); vec3 q=uOlho+d*(dot(P-uOlho,N)/dot(d,N)); float s=dot(q-P,vec3(0.,${n(y)},${n(z)})); float k=smoothstep(0.,.002,min(${n(w / 2)}-abs(q.x),min(s,${n(L)}-s))); if(k>0.) tt=min(tt,length(q-uOlho)); m=max(m,k); }`; }).join('');
    const mH = new THREE.Mesh(param(1, 1, (a, b) => [(a - .5) * HW, -.045 + (b - .5) * HH, -.802]), new THREE.ShaderMaterial({ ...prem, vertexShader: vx, fragmentShader: cabF + `void main(){ vec3 d=normalize(vL-uOlho); float m=0., tt=9.; ${noV} float dp=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; if(m<=0.||(dp>0.&&uDZ.x/(dp+uDZ.y)*length(vL-uOlho)/vZ<tt-.006)) discard; o=vec4(texture(tH,vT).rgb*uHud*m,0.); }` }));
    [mT, mR, mH].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 2 + i; }); this.gLuz.add(mV, mT, mR, mH); for (const t of texF) t.needsUpdate = true;
  }
  cv(c, srgb) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }

  // uma vez por quadro: telas, visor, ponteiros e avisos. e = { t, pot, modo, alt, vel, g, arf, traj, rol, prumo, lugar, rota, espaco, viagem, aviso, mira, olho, mec }
  desenha(e) {
    const [a, b, c] = this.telas; telaMotor(a.g, a.c.width, a.c.height, e); telaRota(b.g, b.c.width, b.c.height, e); telaAltura(c.g, c.c.width, c.c.height, e); for (const s of this.telas) s.t.needsUpdate = true;
    // horizonte do visor na linha do olho, dentro do que o vidro alcança
    const h = this.hud, w = h.c.width, [ox, oy, oz] = e.olho || [0, 0, 0], pg = w / h.W * (.802 + oz) * Math.tan(PI / 180); visor(h.g, w, h.c.height, e, pg, w * (.5 + ox / h.W), h.c.height * limita(.5 - (oy + .045) / h.H, .275, .42)); h.t.needsUpdate = true;
    // brilho médio de cada tela: ilumina couro, manetes e chapas
    this.mini ??= new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true }); this.telas.forEach((s, i) => { this.mini.imageSmoothingQuality = 'high'; this.mini.globalCompositeOperation = 'copy';   /* sem isto a borda mistura com o quadro anterior */ this.mini.drawImage(s.c, 0, 0, 8, 8); const p = this.mini.getImageData(0, 0, 8, 8).data, v = [0, 0, 0]; for (let j = 0; j < 256; j++) if (j % 4 < 3) v[j % 4] += (p[j] / 255) ** 2.2 / 64; this.luz.uni.uTc.value[i].fromArray(v).multiplyScalar(this.uTl.value); });
    if (e.mec) { this.pont.forEach((p) => aponta(p, p.userData.o.v(e.mec))); this.bola.rotation.set(e.mec.arf, -PI / 2, 0, 'ZXY'); this.bola.rotation.z = -e.mec.rol; }
    const p = Math.sin(e.t * 9) > 0 ? 1 : .15; this.luz.uni.uGan.value = e.alerta ? 3.4 : 1.75; [e.pot < .05, e.pot < .05, e.alerta === 1 && p, e.alerta && p].forEach((v, i) => { this.alv[i].material.emissiveIntensity = +v * 2.2; });
  }
  // por amostra: pose = grupo da nave; g = direção da gravidade sentida em coordenadas da cabine (0 = sem peso)
  estado({ t, pot = .8, rol = 0, arf = 0, g = [0, -1, 0], solta = 0, lamp = .5, tela = 1, hud = 1, gotas = 0, gelo = 0 }) {
    const L = this.luz.uni; L.uLamp.value = lamp; this.uTl.value = tela; L.uLeit.value.set(.34, .265, .17).multiplyScalar(suave(.55, .7, lamp)); this.nave.uni.uSoloD.value.set(0, 0, 0);
    this.manete.rotation.x = mist(.45, -.45, limita(pot)); this.manche.rotation.set(arf * .5, 0, -rol * .4);
    const q = this.uV; q.uT.value = t; q.uGotas.value = gotas; q.uGelo.value = gelo; q.uHud.value = hud * 1.5;
    // capivara: pêndulo preso no arco, ou boiando com a linha frouxa
    const A = this.ancora, comp = .078, d = V(...g).normalize(), osc = V(Math.sin(t * 7.4) * .05 + Math.sin(t * 3.1) * .05, 0, Math.cos(t * 6.3) * .05), P1 = A.clone().addScaledVector(d.add(osc).normalize(), comp), P2 = A.clone().add(V(-.036 + .012 * Math.sin(t * .5), -.040 + .012 * Math.sin(t * .37 + 1), -.044 + .012 * Math.sin(t * .43))), P = P1.lerp(P2, solta);
    this.cap.position.copy(P); this.cap.rotation.set(solta * .35 * Math.sin(t * .5) + osc.z * 2, 2.45 + Math.sin(t * 1.3) * .30 * (1 - solta) + solta * t * .16, solta * .3 * Math.sin(t * .31) + osc.x * 3);
    const alto = V(0, .0185, 0).applyEuler(this.cap.rotation).add(P), meio = A.clone().lerp(alto, .5).add(V(solta * .03 * Math.sin(t * .8), solta * .02, solta * .035 * Math.cos(t * .7))), pa = this.fioG.attributes.position;
    const ini = A.clone().add(V(meio.x - A.x, meio.y - A.y, 0).setLength(.0044));   // amarrado no arame da argola, com nó
    for (let i = 0; i <= 24; i++) { const k = i / 24, a = ini.clone().lerp(meio, k).lerp(meio.clone().lerp(alto, k), k), T = meio.clone().sub(ini).lerp(alto.clone().sub(meio), k).normalize(), n1 = V(0, 0, 1).cross(T).normalize(), n2 = T.cross(n1), w = k > .93 || k < .06 ? .0015 : .00065; for (let j = 0; j < 8; j++) { const r = j / 8 * 2 * PI; pa.setXYZ(i * 8 + j, ...a.clone().addScaledVector(n1, Math.cos(r) * w).addScaledVector(n2, Math.sin(r) * w)); } } pa.needsUpdate = true; this.fioG.computeVertexNormals();
    for (const m of this.fitas) { const i = m.userData.i, p = m.geometry.attributes.position, L_ = .105 + i * .018, x0 = this.no.x + i * .003, y0 = this.no.y - i * .004, z0 = this.no.z; for (let a = 0; a <= 48; a++) { const k = a / 48, s = k * L_, on = Math.sin(k * 7 - t * 9 + i * 2) * .007 * k + Math.sin(k * 3 - t * 4.1 + i) * .010 * k; const cx = x0 - on * .8 + (i - 1) * .014 * k + .0075 * Math.sin(k * 5.5 + i * 2.1) * k, cy = mist(y0 - s, y0 - s * .25 + .03 * Math.sin(t * .6 + i) * k, solta), cz = z0 + .015 * k + on; for (let b = 0; b <= 2; b++) { const w = (b / 2 - .5) * .009 * mist(.3, 1, suave(.02, .16, k)); p.setXYZ(a * 3 + b, cx + w * Math.cos(k * 2 + i), cy, cz + w * Math.sin(k * 2 + i)); } } p.needsUpdate = true; m.geometry.computeVertexNormals(); }
    this.solto.position.set(mist(.46, .205 + .015 * Math.sin(t * .31), solta), mist(-.52, -.108 + .015 * Math.sin(t * .23 + .6), solta), mist(-.35, -.50 + .02 * Math.sin(t * .4), solta)); this.solto.rotation.set(.5 + t * .21, 1.1 + t * .33, .7 + t * .12);
  }
  // por amostra, com a câmera pronta
  liga(cam, base, sol, solE, ceu, vis) {
    const q = this.uV, n = cam.near, f = cam.far; q.tProf.value = this.nuc.rtCena.depthTexture; q.uDZ.value.set(f * n / (f - n), n / (f - n)); this.gLuz.position.copy(base.position); this.gLuz.quaternion.copy(base.quaternion); this.gLuz.updateMatrixWorld(true); this.luz.pose(base);
    q.uSolL.value.copy(sol).applyQuaternion(base.quaternion.clone().invert()); q.uSolE.value.copy(solE); q.uCeu.value.copy(ceu); q.uVis.value = vis; q.uOlho.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(this.gLuz.matrixWorld).invert());
  }
}
