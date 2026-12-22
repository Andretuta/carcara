// Capota da Carcará: uma geometria só para as duas vistas. Coordenadas da NAVE em metros (nariz em −z, cauda em +z).
// nave.js usa por fora; cabine.js usa as mesmas malhas por dentro, deslocadas para o olho do piloto (OLHO).
import { THREE, mist, suave, limita, u } from './nucleo.js';
import { alt, param, junta, torno, caixa } from './nave.js';

const PI = Math.PI;
export const CAN = { z: -6.75, a: 2.15, b: .64, h: .68 };   // bolha: centro, meio comprimento, meia largura, altura sobre o casco
export const bolha = (x, z) => { const w = largura(z); return Math.abs(x) >= w ? 0 : flecha(z) * Math.pow(1 - (x / w) ** 2, .55); };
export const OLHO = [0, 1.25, -6.52];                       // origem da cabine
export const ARCOS = [[-6.86, .058], [-5.42, .075]];        // arco do para-brisa e arco traseiro: z e largura
const FAIXA = .105;                                         // altura da moldura sobre o casco, onde o vidro entra
export const afina = (z) => mist(.36, 1, suave(-8.8, -7.5, z));   // na ponta a moldura baixa e deixa ver o nariz
const qDe = (z) => (z - CAN.z) / CAN.a * (z < CAN.z ? 1 : .92), zDe = (q) => CAN.z + CAN.a * (q < 0 ? q : q / .92);
export const largura = (z) => CAN.b * Math.pow(Math.max(0, 1 - qDe(z) ** 2), .42);
export const flecha = (z) => CAN.h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(qDe(z)), 2.2)), .62);
// ponto da bolha: f = ângulo (0 no topo, ±90° no casco), d = para fora do vidro
export const ponto = (z, f, d = 0) => { const x = largura(z) * Math.sin(f); return [x * (1 + d / CAN.b), alt(x, z, true, false) + flecha(z) * Math.pow(Math.max(0, Math.cos(f)), 1.1) * (1 + d / CAN.h) - .004, z]; };
const fBase = (z) => Math.acos(Math.min(1, Math.pow(Math.min(1, FAIXA * afina(z) / Math.max(flecha(z), 1e-4)), 1 / 1.1)));
// linha do casco em volta da bolha: posição e direção para fora
export function base(a) {
  const p = (t) => { const q = Math.cos(t), x = CAN.b * Math.pow(Math.max(0, 1 - q * q), .42) * Math.sign(Math.sin(t) || 1), z = zDe(q); return [x, alt(x, z, true, false), z]; };
  const c = p(a), e = .012, u0 = p(a - e), u1 = p(a + e), dx = u1[0] - u0[0], dz = u1[2] - u0[2], l = Math.hypot(dx, dz) || 1; return { p: c, o: [dz / l, -dx / l] };
}
// perfil (para fora, para cima) corrido em volta da bolha
const volta = (perfil, n = 300, a0 = 0, a1 = 2 * PI) => { const B = Array.from({ length: n + 1 }, (_, i) => base(mist(a0, a1, i / n))), m = perfil.length - 1; return param(n, m, (s, v) => { const { p, o } = B[Math.round(s * n)], [k, h] = perfil[Math.round(v * m)]; return [p[0] + o[0] * k, p[1] + (h > 0 ? h * afina(p[2]) : h), p[2] + o[1] * k]; }); };
const tubo = (k, h, r, n = 300, m = 10) => volta(Array.from({ length: m + 1 }, (_, i) => [k + r * Math.cos(i / m * 2 * PI), h - r * Math.sin(i / m * 2 * PI)]), n);
// face plana entre vértices repetidos: as quinas do perfil ficam vivas
const quinas = (p) => { const l = []; for (let i = 0; i < p.length - 1; i++) l.push([p[i], p[i + 1]]); return l; };
const arco = (z, larg) => { const P = [[-1, .003], [-.86, .011], [.86, .011], [1, .003], [1, -.026], [.7, -.040], [-.7, -.040], [-1, -.026], [-1, .003]], F = fBase(z) + .05; return junta(quinas(P).map(([a, b]) => param(84, 1, (s, v) => { const k = mist(a[0], b[0], v), d = mist(a[1], b[1], v); return ponto(z + k * larg / 2, mist(F, -F, s), d); }))); };
const lamina = (z0, z1, d, n = 90) => { const t0 = Math.acos(-qDe(z0)), t1 = Math.acos(-qDe(z1)); return param(n, 64, (s, v) => { const z = zDe(-Math.cos(mist(t0, t1, s))), F = fBase(z) + .03; return ponto(z, mist(-F, F, v), d); }); };
const cabeca = (r) => torno([[0, r * 1.2], [.0008, r * 1.15], [.0016, r * .9], [.0018, r * .42], [.0006, r * .36], [.0006, .0001]], 14);

let pronta = null;
// tudo o que a capota tem. vidros com duas faces (6 mm); molduras com perfil fechado
export function capota() {
  if (pronta) return pronta; const zi = CAN.z - CAN.a + .012, zf = CAN.z + CAN.a / .92 - .012, [[zA], [zT]] = ARCOS, pf = [], poe = (p, n, r = .0052) => { const Z = new THREE.Vector3(...n).normalize(), X = new THREE.Vector3(0, 0, 1).cross(Z).normalize(), Y = Z.clone().cross(X); pf.push(cabeca(r).applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...p))); };
  // trilho: por fora encosta no casco e segura o vidro; por dentro vira a soleira onde o piloto apoia o braço
  const fora = [[.036, -.030], [.034, .004], [.022, .052], [.004, .112], [-.010, .121]], dentro = [[-.026, .121], [-.034, .126], [-.074, .118], [-.088, .104], [-.090, .040]], saia = [[-.090, .040], [-.082, -.10], [-.075, -.36]];
  for (const [zc] of ARCOS) for (let i = -8; i <= 8; i++) for (const s of [-1, 1]) { const f = i / 8 * 1.12, z = zc + s * .017, p = ponto(z, f, -.0402), q = ponto(z, f, -.07); poe(p, [q[0] - p[0], q[1] - p[1], 0]); const e = ponto(z, f, .0112), g = ponto(z, f, .04); poe(e, [g[0] - e[0], g[1] - e[1], 0], .0045); }
  let ac = 0, ant = null; for (let i = 0; i <= 2400; i++) { const { p, o } = base(i / 2400 * 2 * PI); if (ant) ac += Math.hypot(p[0] - ant[0], p[2] - ant[2]); ant = p; if (ac < .075) continue; ac = 0; poe([p[0] - o[0] * .054, p[1] + .1222 * afina(p[2]), p[2] - o[1] * .054], [-o[0] * .2, 1, -o[1] * .2]); poe([p[0] + o[0] * .0285, p[1] + .028 * afina(p[2]), p[2] + o[1] * .0285], [o[0], .26, o[1]], .0045); }
  return pronta = {
    paraBrisa: { fora: lamina(zi, zA, 0), dentro: lamina(zi, zA, -.006) }, bolha: { fora: lamina(zA, zf, 0), dentro: lamina(zA, zf, -.006) },
    arcos: junta(ARCOS.map(([z, l]) => arco(z, l))), trilho: junta([...quinas(fora), ...quinas(dentro)].map(([a, b]) => volta([b, a]))), saia: volta(saia, 200),
    vedacao: junta([tubo(-.018, .121, .0062), ...ARCOS.flatMap(([z, l]) => [-1, 1].map((s) => param(84, 8, (a, v) => { const F = fBase(z), t = v * 2 * PI; return ponto(z + s * (l / 2 + .002) + Math.cos(t) * .0048, mist(-F, F, a), -.012 + Math.sin(t) * .0048); })))]), parafusos: junta(pf),
  };
}

// triângulos de `geo` que passam no teste, com os mesmos atributos (a mesma pintura)
export function recorta(geo, fica) {
  const P = geo.attributes.position, I = geo.index?.array, n = I ? I.length : P.count, l = []; for (let i = 0; i < n; i += 3) { const t = I ? [I[i], I[i + 1], I[i + 2]] : [i, i + 1, i + 2]; if (t.every((k) => fica(P.getX(k), P.getY(k), P.getZ(k)))) l.push(...t); }
  if (!l.length) return null; const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.setIndex(l); return g;
}
// boca da cabine: o casco não passa por dentro dela. O trecho sob o para-brisa fica e vira o tampo escuro na frente do painel
const fechado = (x, y, z) => z < -7.55 || z > -4.66 || Math.abs(x) > largura(z) * .985;
export const abre = (geo) => { const g = recorta(geo, (x, y, z) => y < 0 || fechado(x, y, z)); g.userData.casco = 1; return g; };   // só por cima: a barriga e as portas do canhão passam inteiras por baixo da cabine
// o que o piloto vê da própria nave: casco e peças do nariz, com os materiais de fora. A abertura da cabine fica livre
export function nariz(nave) {
  const g = new THREE.Group(), livre = (x, y, z) => z < -5.6 && fechado(x, y, z);
  for (const m of nave.grupo.children) { if (!m.isMesh || m.userData.capota || m.material === nave.mFundo || m.geometry === nave.gCasco[1]) continue; const c = m.geometry.userData.casco || m.geometry === nave.gCasco[0], q = recorta(m.geometry, c ? livre : (x, y, z) => z < -8.95); if (!q) continue; const o = new THREE.Mesh(q, m.material); o.frustumCulled = false; o.userData.nariz = 1; g.add(o); }
  g.position.set(-OLHO[0], -OLHO[1], -OLHO[2]); return g;
}

// antirreflexo: faixa preta fosca do para-brisa até perto do bico, na pintura do casco (vale para as duas vistas). Entra em `cor` do material mTop
export const G_FOSCO = `{ float wF=min(.13+.125*(vPO.z+11.35),.56), dF=min(wF-abs(vPO.x),min(vPO.z+11.35,-7.7-vPO.z)), kF=clamp(dF/max(fwidth(vPO.x)+fwidth(vPO.z),1e-5)+.5,0.,1.)*step(.05,nO.y); pC=mix(pC,vec3(.0215,.0225,.024)*clamp(dot(pC,vec3(.45)),.35,1.25),kF); pR=mix(pR,.86,kF); pM*=1.-kF; pVer*=1.-kF; pFos=kF; }`;

// cobertura do painel em couro, no referencial da cabine: borda, altura e queda para a frente. Vale para as duas vistas
const lip = (x) => -.69 + .12 * x * x, topo = (x) => -.250 - .09 * x * x - 1.2 * x ** 6, r = .014;
export const COB = { W: .90, r, lip, topo, sup: (x, z) => { const k = Math.min(1, Math.max(0, (lip(x) - r - z) / (lip(x) - r + 1.04))); return topo(x) + .006 * Math.sin(k * PI) - .112 * k; } };

// interior visto de fora: assento, encosto, painel, visor, capivara. Poucos triângulos, sem textura própria. metal = nave.metal
export function interiorLeve(metal, add) {
  const [, y, z] = OLHO, { W, sup } = COB, M = { pr: metal('#17191c', .8, 0), cz: metal('#33383d', .6, .1), az: metal('#1d2b45', .7, 0), lr: metal('#e8461a', .5, 0), pele: metal('#9c6238', .95, 0), tela: metal('#0a1218', .15, 0, { emi: 'totalEmissiveRadiance+=vec3(.02,.05,.06);' }), vd: metal('#7fae97', .2, 0) };
  const zf = z - 1.04, lf = largura(zf) - .082, yf = (x) => Math.abs(x) < W / 2 ? y + sup(x, -1.04) : mist(y - .40, alt(largura(zf), zf, true, false) + .098 * afina(zf), (Math.abs(x) - W / 2) / (lf - W / 2));
  const cx = (w, h, d, x, a, b, c = .012, rx = 0) => { const g = caixa(w, h, d, 0, 0, 0, c); g.rotateX(rx); g.translate(x, y + a, z + b); return g; }, almof = (w, h, d, x, a, b, rx) => { const g = param(20, 14, (s, v) => { const p = (v - .5) * PI, t = s * 2 * PI, e = (k) => Math.sign(k) * Math.pow(Math.abs(k), .45); return [w / 2 * e(Math.cos(p)) * e(Math.cos(t)), h / 2 * e(Math.sin(p)), d / 2 * e(Math.cos(p)) * e(Math.sin(t))]; }); g.rotateX(rx); g.translate(x, y + a, z + b); return g; };
  add(junta([cx(1.0, .03, 1.7, 0, -.62, .15), cx(.94, .30, .05, 0, -.43, -.72, .01, -.38), param(40, 6, (a, b) => { const q = zf - .30 * b, x = (a - .5) * 2 * mist(lf, largura(q) - .07, b); return [x, mist(yf(x), alt(x, q, true, false) + .005, suave(0, 1, b)), q]; }),   // da cobertura até o casco, sem vão
    param(24, 14, (a, b) => { const x = (a - .5) * W, q = mist(lip(x), -1.04, limita((b - .2) / .8)); return [x, y + (b < .2 ? mist(topo(x) - .075, topo(x), b / .2) : sup(x, q)), z + q]; }),
    ...[-1, 1].flatMap((s) => [param(12, 1, (a, b) => { const q = mist(-.60, -1.04, a); return [s * W / 2, y + mist(-.49, sup(W / 2, q), b), z + q]; }), param(12, 1, (a, b) => { const q = mist(-.555, -1.09, a), l = largura(z + q); return [s * mist(W / 2, l - .082, b), mist(y - .40, alt(l, z + q, true, false) + .098 * afina(z + q), b), z + q]; })]),
    cx(.172, .09, .21, 0, -.295, -.845, .008, -.12), cx(1.0, .25, .5, 0, -.42, 1.0)]), M.pr);   // piso, painel, cobertura, base do visor, estante atrás do banco
  add(junta([cx(.40, .74, .10, 0, -.36, .30, .02, .22), cx(.05, .95, .06, -.17, -.25, .40, .01, .22), cx(.05, .95, .06, .17, -.25, .40, .01, .22), cx(.17, .09, .78, -.46, -.55, -.12), cx(.17, .09, .78, .46, -.55, -.12), ...[-1, 1].flatMap((s) => [cx(.006, .29, .045, s * .143, -.05, -.81, .002, .51), cx(.006, .16, .17, s * .143, -.255, -.855, .002)])]), M.cz);
  add(junta([almof(.40, .56, .13, 0, -.42, .235, .22), almof(.40, .13, .44, 0, -.66, .02, -.12), almof(.25, .17, .12, 0, -.02, .36, .22)]), M.az);
  add(junta([cx(.045, .50, .012, -.09, -.36, .165, .003, .22), cx(.045, .50, .012, .09, -.36, .165, .003, .22), cx(.07, .02, .05, -.03, .10, .33, .006), cx(.07, .02, .05, .03, .10, .33, .006)]), M.lr);
  add(junta([-.302, 0, .302].map((x) => cx(x ? .22 : .28, .19, .01, x, -.394, -.655, .003, -.38))), M.tela); add(junta([[-.178, -.90], [-.015, -.806], [-.075, -.815], [.08, -.726]].map(([a, b]) => cx(.28, .004, .004, 0, a, b, .001))), M.vd);   // do visor, de longe, só aparecem os braços e a borda dos vidros
  add(junta([almof(.036, .036, .054, .215, .015, -.345, 0), almof(.026, .026, .034, .2, .035, -.315, 0)]), M.pele);
}
// vidro fumê neutro de fora. Vai na cena `luz`, depois da composição: assim o céu atrás dele também é escurecido e refletido.
// Lê o sol e o ambiente da própria cena em que a nave está; basta luz.add(nave.vidro)
export function vidroFora(nuc, nave, imp) {
  const U = { tProf: u(null), uDZ: u(new THREE.Vector2()), tAmb: u(null), uSolV: u(new THREE.Vector3(0, 1, 0)), uSolE: u(new THREE.Vector3()), tI: u(imp), uOn: u(0), uAmbI: u(1), uVis: u(1) }, c = capota();
  const m = new THREE.Mesh(junta([c.paraBrisa.fora, c.bolha.fora]), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'out vec3 vV,vN,vO; void main(){ vO=position; vN=normalMatrix*normal; vec4 c=modelViewMatrix*vec4(position,1.); vV=c.xyz; gl_Position=projectionMatrix*c; }',
    fragmentShader: `precision highp float; in vec3 vV,vN,vO; out vec4 o; uniform highp sampler2D tProf; uniform vec2 uDZ; uniform samplerCube tAmb; uniform vec3 uSolV,uSolE; uniform sampler2D tI; uniform float uOn,uAmbI,uVis;
void main(){ float dp=texelFetch(tProf,ivec2(gl_FragCoord.xy),0).r; if(uOn<.5||(dp>0.&&uDZ.x/(dp+uDZ.y)<-vV.z-.004)) discard; vec3 V=normalize(vV), N=normalize(vN); float c=clamp(-dot(V,N),0.,1.), po=smoothstep(.45,.9,texture(tI,vO.zx*.9).r);
  /* duas faces de acrílico: refletem 1-(1-F)², absorvem conforme o caminho e acendem um pouco com a poeira */
  float F=.043+.957*pow(1.-c,5.), R=2.*F/(1.+F), T=pow(.62,1./sqrt(1.-(1.-c*c)/2.25)); vec3 r=reflect(V,N); vec3 L=textureLod(tAmb,r*mat3(viewMatrix),.6+1.5*po).rgb*R*uAmbI; float s=max(dot(r,uSolV),0.);
  L+=uSolE*(R*(pow(s,5000.)*700.+pow(s,220.)*.55*(.25+po))+(.0018/max(c,.2)+.0035*po)*max(dot(N,uSolV),0.));   /* acrilico espalha perto de 1% da luz, mais na borda: sem isso o vidro some contra o ceu preto */ o=vec4(min(L,vec3(120.)),1.-(1.-R)*T)*uVis;   /* uVis: o que a nuvem deixa ver ate a capota (b.halo) */ }` }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 1; m.userData.capota = 1;
  m.onBeforeRender = (r, cena, cam) => { const g = nave.grupo, C = g.parent, l = C?.children.find((x) => x.isDirectionalLight), a = cam.near, b = cam.far; U.uOn.value = +(g.visible && !!C?.environment); if (!U.uOn.value) return; m.matrixWorld.copy(g.matrixWorld); U.tProf.value = nuc.rtCena.depthTexture; U.uDZ.value.set(b * a / (b - a), a / (b - a)); U.tAmb.value = C.environment; U.uAmbI.value = C.environmentIntensity; U.uSolV.value.copy(l.position).normalize().transformDirection(cam.matrixWorldInverse); U.uSolE.value.set(l.color.r, l.color.g, l.color.b); m.material.uniformsNeedUpdate = true; };
  return m;
}
// tudo o que a nave mostra por fora; devolve o vidro, que vai para a cena `luz`
export function capotaFora(nuc, nave, { metal, add, imp }) {
  const c = capota(), ad = (g, m) => { const x = add(g, m); x.userData.capota = 1; return x; }; interiorLeve(metal, ad); ad(junta([c.arcos, c.trilho, c.saia]), metal('#26292c', .62, .1)); ad(c.vedacao, metal('#0c0d0e', .8, 0)); ad(c.parafusos, metal('#a9abad', .35, 1)); return vidroFora(nuc, nave, imp);
}
