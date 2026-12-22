// Compartimento do canhão, por fora e por dentro: cinta e vedação em dente de serra, dobradiças, travas, estrutura das folhas, vão equipado, luzes de serviço, mangueiras e cristais de gelo.
// A pele das folhas é recortada em superficies.js. Tudo aqui usa um material só: uv.x = oclusão, uv.y = tipo + 100·grupo (0 por fora · 1 dentro da fresta · 2 dentro do vão · 3 canhão); 500 a 600 = plaqueta do atlas.
// Verificação sem placa de vídeo: node ferramentas/baia.teste.mjs
import { THREE, u, mist, limita, suave, suave5, semente } from './nucleo.js';
import { alt, param, torno, junta, caixaChanfro } from './nave.js';
import { CAM, FOLHA_C, medidas, pinta, faceta, espelha, tubo, bloco, varre, placa, sup, fraciona } from './superficies.js';

const PI = Math.PI, v3 = (x, y, z) => new THREE.Vector3(x, y, z), ESP = .022, W = .50, ZA = -8.77, ZP = -2.43, ZM = -2.632;   // espessura da folha; meia largura e paredes de frente e de trás do vão; plano de onde descem as mangueiras
export const YR = -.03, YE = -1.30;   // altura do eixo do cano recolhido e em posição de tiro
export const teto = (x, z) => Math.min(.40, alt(x, z, true, false) - .07), piso = (x, z) => alt(x, z, false, false) + .034;
const CAV = Array.from({ length: 13 }, (_, j) => -8.45 + .475 * j);   // cavernas

// ================================================================ linha do tempo do mecanismo: c de 0 a 1 em DUR segundos. Folhas, travas, berço, cano e luzes saem todos daqui
export const DUR = 2.4, ABRE = 110;
export function fases(c, tiro = -1) {
  const T = c * DUR, bate = (d, a, f, ta) => (d > 0 ? a * Math.exp(-d / ta) * Math.sin(2 * PI * f * d) : 0);
  // a folha descola da vedação (meio grau), ganha velocidade, freia e encosta no batente ainda com um resto de velocidade
  const abre = (t0, j) => { const k = limita((T - t0) / .74); return .5 * suave(.26, .31, T) + (ABRE - .5) * (k * k * (3 - 2 * k) + .35 * k * k * (k - 1)) + bate(T - t0 - .74, 1.18, 7, .07) + bate(tiro, .5, 9.5 + 1.3 * j, .2); };
  return { T, trava: [.08, 0, .04, .12].map((t) => suave(t, t + .13, T)), folha: [abre(.30, 0), abre(.38, 1)], k: suave5(.80, 1.62, T), e: suave5(1.55, 2.22, T), pino: suave(1.60, 1.70, T), y: bate(T - 1.62, .0035, 8.5, .09) + bate(tiro, .006, 7, .24), luz: suave(.40, .46, T) * (1 - .55 * suave(.50, .52, T) * (1 - suave(.54, .57, T))) };
}

// ================================================================ material
const TP = ['branco', 'verde', 'alum', 'cromo', 'borracha', 'vermelho', 'aco', 'laranja', 'preto', 'cinta', 'ouro', 'azul', 'anod', 'prata', 'manta', 'lente', 'cinza', 'amarelo', 'paraf', 'furo', 'malha', 'fio', 'trava', 'cobre'];
export const K = Object.fromEntries(TP.map((n, i) => [n, i]));
const COR = [[.46, .455, .43, .42, 0], [.16, .185, .065, .6, 0], [.56, .57, .58, .34, 1], [.74, .75, .77, .08, 1], [.016, .016, .018, .6, 0], [.36, .022, .014, .42, 0], [.23, .235, .245, .32, 1], [.60, .115, .018, .42, 0], [.019, .019, .021, .46, 0], [.135, .14, .148, .46, 0], [.58, .44, .19, .32, 1], [.05, .13, .42, .3, 1], [.45, .035, .03, .3, 1], [.78, .78, .78, .24, 1], [.86, .60, .24, .22, 1], [.9, .9, .88, .3, 0], [.30, .315, .32, .45, 0], [.62, .40, .03, .42, 0], [.33, .335, .34, .3, 1], [.004, .004, .004, .9, 0], [.42, .42, .43, .36, 1], [.03, .03, .034, .5, 0], [.40, .41, .42, .26, 1], [.72, .42, .28, .28, 1]];
const n5 = (x) => (+x).toFixed(5);
// quanto do céu uma peça do canhão vê conforme a altura em relação à boca do vão (vPN: posição na nave)
export const G_VAO = 'in vec3 vPN; float vaoCeu(){ float w=clamp((vPN.z+8.7)/6.2,0.,1.), d=vPN.y+.4485+.62*w-.213*w*w; vec3 n=normalize(cross(dFdx(vPN),dFdy(vPN))); return d>0.?mix(1.-.25*max(n.y,0.),(.20+.62*max(-n.y,0.))/(1.+1.5*d),smoothstep(0.,.12,d)):1.-.25*max(n.y,0.)*smoothstep(-1.6,0.,d); } uniform vec3 uReb; vec3 vaoReb(){ float w=clamp((vPN.z+8.7)/6.2,0.,1.), d=vPN.y+.4485+.62*w-.213*w*w; return uReb*smoothstep(-.45,.15,d); }';   // vaoReb: luz rebatida nas paredes brancas, que alcança o que está dentro do vão
export const VTX_VAO = 'uniform mat4 uNaveI; out vec3 vPN;', AO_VAO = '{ float kv=vaoCeu(); outgoingLight+=diffuseColor.rgb*vaoReb()-(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular)*(1.-kv); }';
// posição no espaço da nave, sem passar por coordenadas de mundo (que perdem milímetros longe da origem)
export const naNave = (nave, m, uni = {}) => { const ob = m.onBeforeCompile; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uNaveI: nave.sup.uni.uNaveI, uReb: nave.baiaUni.uReb }, uni); ob(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPN=(uNaveI*mvPosition).xyz;'); }; return m; };

const PLACA = [['CANHÃO DE BOBINAS', '13 ESTÁGIOS   24 kV', '#c4a02a', '#151515'], ['PERIGO', 'ALTA TENSÃO', '#b3200f', '#f2efe8'], ['NITROGÊNIO', '300 BAR', '#2f6b3a', '#f2efe8'], ['HIDRÁULICO A', '210 BAR', '#1f3f86', '#f2efe8'], ['CARCARÁ  CRC-0417', 'SÉRIE 003   78 kg', '#b9babb', '#1a1a1a'], ['TORQUE 42 N·m', 'CONFIRA A TRAVA', '#e4e0d6', '#1a1a1a'], ['NÃO PISE', '', '#e4e0d6', '#a81d10'], ['DESARME', 'ANTES DE ENTRAR', '#c4a02a', '#151515']];
function atlas() {
  if (typeof OffscreenCanvas === 'undefined') return null; const c = new OffscreenCanvas(1024, 1024), g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  PLACA.forEach(([a, b, f, t], i) => { const x = (i & 1) * 512, y = (i >> 1) * 256; g.fillStyle = f; g.fillRect(x, y, 512, 256); g.strokeStyle = t; g.lineWidth = 6; g.strokeRect(x + 16, y + 16, 480, 224); g.fillStyle = t; const tx = (s, yy, h) => { g.font = `600 ${h}px Arial`; const w = g.measureText(s).width; if (w > 440) g.font = `600 ${h * 440 / w}px Arial`; g.fillText(s, x + 256, yy); }; tx(a, y + (b ? 92 : 132), b ? 66 : 92); if (b) tx(b, y + 176, 54); for (const q of [[36, 36], [476, 36], [36, 220], [476, 220]]) { g.beginPath(); g.arc(x + q[0], y + q[1], 8, 0, 7); g.fill(); } });
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; return m;
}

export function materialBaia(nave) {
  const uni = nave.baiaUni = { uAbre: u(0), uLuz: u(0), uReb: u(v3(0, 0, 0)), tPla: u(atlas()) };
  return naNave(nave, nave.metal('#ffffff', 1, 0, {
    chave: 'baia', vtxCab: VTX_VAO + ' uniform float uCalor; out vec2 vAT;', vtx: 'vAT=uv;\n#ifdef USE_INSTANCING\nif(uCalor>0.) vPO=(instanceMatrix*vec4(position,1.)).xyz;\n#endif\n',
    cab: `${G_VAO} uniform sampler2D tPla; uniform float uAbre,uLuz; in vec2 vAT; float gAO=1.,gRu=.5,gMe=0.; int gTp=0,gGr=0;
      const vec4 TC[${TP.length}]=vec4[${TP.length}](${COR.map((c) => `vec4(${c.slice(0, 4).map(n5)})`)}); const float TM[${TP.length}]=float[${TP.length}](${COR.map((c) => n5(c[4]))});`,
    cor: `{ int gp=int(floor((vAT.y+.5)*.01)); gGr=gp; int tp=int(floor(vAT.y+.5))-gp*100; vec3 c; float px=max(length(dFdx(vPO)),length(dFdy(vPO))), suj=texture(tI,uvT*.9).r, suj2=texture(tI,uvT*3.1+.3).r, l=dot(texture(tA,uvT*1.1).rgb,vec3(.33)); gAO=vAT.x;
      if(gp>=5){ c=texture(tPla,vec2(vAT.x,(vAT.y-500.)*.01)).rgb*.8; gRu=.38; gAO=.7; gp=2; tp=0; } else { tp=clamp(tp,0,${TP.length - 1}); c=TC[tp].rgb; gRu=TC[tp].w; gMe=TM[tp]; }
      if(gp==1) gAO*=mix(.16,1.,smoothstep(0.,.25,uAbre)); else if(gp==2) gAO*=uAbre; else if(gp==3) gAO*=vaoCeu();
      if(tp==9){ float nu=smoothstep(.60,.76,texture(tM,uvT/.35).a*.5+suj2*.5); c*=.80+.36*suj2; c=mix(c,vec3(.44,.445,.45),nu); gMe=nu; gRu=mix(.52,.28,nu); }   // fita condutiva: gasta até o metal
      if(tp==20){ vec2 w=vec2(uvT.x+uvT.y,uvT.x-uvT.y)/.0036; float t=.5+.5*sin(w.x*6.2832)*sin(w.y*6.2832); c*=mix(.75,.4+.8*t,1.-smoothstep(.0006,.002,px)); }
      c*=mix(.86,1.12,smoothstep(.085,.13,l));
      if(gMe<.5){ c=mix(c,c*vec3(.50,.45,.38),smoothstep(.42,.85,suj)*.45+(1.-vAT.x)*.35*float(gp>0)); gRu+=(suj2-.5)*.22; } else if(tp!=3){ c*=1.-.35*smoothstep(.5,.8,suj); gRu*=.65+2.13*texture(tR,uvT*1.1).g; }
      gTp=tp; diffuseColor.rgb=c; }`,
    emi: 'roughnessFactor=clamp(gRu,.05,1.); metalnessFactor=gMe; if(gTp==15) totalEmissiveRadiance+=vec3(1.,.84,.62)*uLuz*24.;',
    depois: '{ float so=computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),gAO,material.roughness)*mix(gAO,1.,.35); outgoingLight-=reflectedLight.indirectDiffuse*(1.-gAO)+reflectedLight.indirectSpecular*(1.-so); if(gGr>=2) outgoingLight+=diffuseColor.rgb*gAO*(gGr==3?vaoReb():uReb); if(gGr==0&&uCalor>0.){ const vec3 V=vec3(0.,-.616,-.788); outgoingLight=mix(outgoingLight,brasa(outgoingLight,V*clamp(dot(normalize(cross(dFdx(vPN),dFdy(vPN))),V),.54,.66),1.),.6); } }',   // na reentrada a cinta e as dobradiças ardem quase como a telha ao lado; sem isso viram um contorno preto
  }), uni);
}

// uso por cima da pintura, translúcido: poeira escorrida para trás pelo vento (v de 0 a 1 ao longo) e verniz gasto pela mão do mecânico em volta das travas (v = 2)
function materialUso(nave) {
  const m = nave.metal('#ffffff', .8, 0, { chave: 'uso', vtxCab: 'out vec2 vAT;', vtx: 'vAT=uv;', cab: 'in vec2 vAT; float gGa=0.;',
    cor: '{ vec2 q=vAT; gGa=step(1.5,q.y); float n=texture(tI,vPO.xz*2.3).r, r=texture(tI,vec2(vPO.x*11.,vPO.z*.55)).r, b=1.-abs(q.x*2.-1.); diffuseColor=gGa>.5?vec4(.25,.255,.26,(1.-smoothstep(.45,1.,q.x))*smoothstep(.40,.66,n)*.6):vec4(.20,.185,.16,pow(1.-q.y,1.5)*smoothstep(0.,.03,q.y)*smoothstep(0.,.7,b)*smoothstep(.25,.7,r)*.55); }', emi: 'roughnessFactor=mix(.85,.3,gGa); metalnessFactor=gGa*.8;', depois: 'diffuseColor.a*=1.-min(uCalor,1.);' });
  m.transparent = true; m.depthWrite = false; return m;
}

// ================================================================ contornos no plano (x, z)
const desloca = (c, d) => {   // d > 0 para fora, com meia-esquadria nos cantos
  const n = c.length, s = Math.sign(c.reduce((a, p, i) => { const q = c[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) || 1, lado = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [z / l * s, -x / l * s]; };
  return c.map((p, i) => { const a = lado(c[(i + n - 1) % n], p), b = lado(p, c[(i + 1) % n]), k = 1 + a[0] * b[0] + a[1] * b[1]; return [p[0] + d * (a[0] + b[0]) / k, p[1] + d * (a[1] + b[1]) / k]; });
};
const anda = (c, passo) => c.flatMap((p, i) => { const q = c[(i + 1) % c.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / passo)); return Array.from({ length: n }, (_, k) => [mist(p[0], q[0], (k + .5) / n), mist(p[1], q[1], (k + .5) / n)]); });
const ret = (x0, x1, z0, z1, b) => [[x0 + b, z0], [x1 - b, z0], [x1, z0 + b], [x1, z1 - b], [x1 - b, z1], [x0 + b, z1], [x0, z1 - b], [x0, z0 + b]], disco = (x, z, r, n = 32) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * PI) * r, z + Math.sin(i / n * 2 * PI) * r]);
const zF = (c, x, q) => { for (let j = 0; j < 4; j++) { const a = c[q ? 9 - j : j], b = c[q ? 8 - j : j + 1]; if (x <= b[0]) return mist(a[1], b[1], limita((x - a[0]) / (b[0] - a[0]))); } return c[q ? 5 : 4][1]; };   // borda da frente (0) ou de trás (1) de uma folha em x

// ================================================================ oclusão por vértice: as peças viram uma grade de 1,5 cm e de cada vértice saem 22 raios. meio(x, y, z): 0 livre, 1 parede, 2 saiu para o céu
const RAIOS = Array.from({ length: 22 }, (_, i) => { const r = Math.sqrt((i + .5) / 22), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
export function ocluiVox(geo, meio, alc = 1.1, C = .015) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, U = geo.attributes.uv.array, mi = [1e9, 1e9, 1e9], ma = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { mi[i % 3] = Math.min(mi[i % 3], P[i]); ma[i % 3] = Math.max(ma[i % 3], P[i]); }
  const [nx, ny, nz] = mi.map((a, i) => Math.ceil((ma[i] - a) / C) + 1), G = new Uint8Array(nx * ny * nz), cel = (x, y, z) => { const i = Math.floor((x - mi[0]) / C), j = Math.floor((y - mi[1]) / C), k = Math.floor((z - mi[2]) / C); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : i + nx * (j + ny * k); };
  for (let t = 0; t < P.length; t += 9) { const L = Math.max(Math.hypot(P[t + 3] - P[t], P[t + 4] - P[t + 1], P[t + 5] - P[t + 2]), Math.hypot(P[t + 6] - P[t], P[t + 7] - P[t + 1], P[t + 8] - P[t + 2])), m = Math.max(1, Math.ceil(L / (C * .7))); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const a = i / m, b = j / m, c = 1 - a - b, q = cel(P[t] * c + P[t + 3] * a + P[t + 6] * b, P[t + 1] * c + P[t + 4] * a + P[t + 7] * b, P[t + 2] * c + P[t + 5] * a + P[t + 8] * b); if (q >= 0) G[q] = 1; } }
  const ve = (x, y, z, a, b, c) => {   // fração dos raios que escapa na meia esfera de normal (a, b, c)
    let ux = Math.abs(a) < .9 ? 0 : b, uy = Math.abs(a) < .9 ? c : -a, uz = Math.abs(a) < .9 ? -b : 0; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; const wx = b * uz - c * uy, wy = c * ux - a * uz, wz = a * uy - b * ux; let s = 0;
    for (const [p, q, r] of RAIOS) { const dx = ux * p + wx * q + a * r, dy = uy * p + wy * q + b * r, dz = uz * p + wz * q + c * r; let d = C * 1.7, h = C, livre = 1; while (d < alc) { const X = x + dx * d, Y = y + dy * d, Z = z + dz * d, m = meio(X, Y, Z); if (m) { livre = m - 1; break; } const g = cel(X, Y, Z); if (g >= 0 && G[g]) { livre = 0; break; } d += h; h = Math.min(.09, h * 1.22); } s += livre; } return s / RAIOS.length; };
  const memo = new Map();
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2], ch = ((Math.round((x + 2) * 500) * 4096 + Math.round((y + 3) * 500)) * 16384 + Math.round((z + 14) * 500)) * 125 + (Math.round(a * 2) + 2) * 25 + (Math.round(b * 2) + 2) * 5 + Math.round(c * 2) + 2; let v = memo.get(ch); if (v === undefined) { v = Math.max(ve(x, y, z, a, b, c), ve(x, y, z, -a, -b, -c)); memo.set(ch, v = v / (1 - .5 * (1 - v))); } const k = i / 3 * 2; if (U[k + 1] < 499.5) U[k] *= mist(.04, 1, v); }
  return geo;
}

// plaqueta k do atlas centrada em p, olhando para n, com o texto de pé em j
const plaqueta = (k, p, n, j, w) => { const g = new THREE.PlaneGeometry(w, w / 2).toNonIndexed(), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, ((k & 1) + q.getX(i)) / 2, 500 + 100 * (1 - ((k >> 1) + 1 - q.getY(i)) / 4)); return g.applyMatrix4(new THREE.Matrix4().makeBasis(v3().crossVectors(j, n), j, n).setPosition(p)); };
const rebite = () => pinta(new THREE.ConeGeometry(.0036, .0019, 7, 1, true).translate(0, .0008, 0), 200 + K.branco);

// ================================================================ montagem
export function fazBaia(nave, add) {
  const mat = materialBaia(nave), S = sup(false), { po } = medidas(), M = (l, pai) => nave.sup.liga3(add(l.isBufferGeometry ? l : junta(l), mat, pai)), G1 = 100, G2 = 200, C = CAM.canhao;
  const fora = (x, z, h) => { const [p, n] = S(x, z); return p.addScaledVector(n, h); }, base = (x, z, h = 0) => { const [p, k] = S(x, z), j = v3(0, 0, 1).addScaledVector(k, -k.z).normalize(); return new THREE.Matrix4().makeBasis(v3().crossVectors(j, k), j, k).setPosition(p.addScaledVector(k, h)); };   // z local: para fora da pele; y local: para trás
  const fita = (c, perfil, tipo, ao = 1) => { const L = perfil.map(([d]) => fraciona(desloca(c, d), c)), n = L[0].length, m = perfil.length - 1; return pinta(faceta(param(n, m, (a, b) => { const k = Math.round(b * m); return fora(...L[k][Math.round(a * n) % n], perfil[k][1]).toArray(); })), tipo, ao); };
  const leque = (c, h, tipo, ao = 1) => { const n = c.length, m = [0, 1].map((k) => c.reduce((s, p) => s + p[k], 0) / n); return pinta(param(n, 1, (a, b) => fora(...(b ? c[Math.round(a * n) % n] : m), h).toArray()), tipo, ao); };
  const tala = (c, h, tipo) => [fita(c, [[0, -.002], [0, h - .001], [-.001, h]], tipo), leque(desloca(c, -.001), h, tipo)];
  const gPar = junta([pinta(new THREE.RingGeometry(1, 1.24, 14), K.furo), pinta(torno([[.04, 1], [.11, .9], [.13, .0001]], 14), K.paraf), pinta(new THREE.CircleGeometry(.42, 6).translate(0, 0, .17), K.furo)]), par = (x, z, h, r = .0046) => gPar.clone().scale(r, r, r).applyMatrix4(base(x, z, h));   // parafuso de cabeça embutida
  const fx = [], fl = [[], []];   // peças fixas de fora; folhas da direita (as da esquerda são o espelho)

  // ---- casco em volta: cinta, lábio, batente e vedação dentro da fresta
  fx.push(fita(C, [[.0004, 0], [.0016, .0014], [.037, .0014], [.0384, .0001]], K.cinta), ...anda(desloca(C, .019), .046).map(([x, z]) => par(x, z, .0014)));
  fx.push(fita(C, [[0, .0002], [0, -.030]], G1 + K.alum, (s, v) => mist(.9, .25, v)), fita(C, [[0, -.030], [-.016, -.030], [-.016, -.034], [.012, -.034]], G1 + K.branco, .6), fita(C, [[-.0005, -.0295], [-.001, -.0255], [-.004, -.0222], [-.0095, -.0212], [-.0135, -.0235], [-.0155, -.0295]], G1 + K.borracha, .9));
  // ---- folhas
  const TR = [[0, -7.95], [0, -6.45], [1, -4.75], [1, -3.25]], XT = .085;   // travas: folha e z
  po.forEach((E, i) => {
    const c = FOLHA_C[i], l = fl[i], xs = [.004, .1075, .215, .3225].flatMap((x, j, a) => [0, .25, .5, .75].map((q) => mist(x, a[j + 1] ?? .421, q))).concat(.421), pele = (x, z, h) => fora(x, z, -ESP - h);
    l.push(fita(c, [[-.0004, 0], [-.0016, .0014], [-.0335, .0014], [-.0349, .0001]], K.cinta), ...anda(desloca(c, -.0175), .046).map(([x, z]) => par(x, z, .0014)));
    l.push(fita(c, [[0, .0002], [0, -ESP + .0010], [-.0015, -ESP - .0008], [-.0135, -ESP - .0008], [-.0140, -ESP + .001]], G1 + K.vermelho, (s, v) => mist(1, .7, v)), fita(c, [[0, -.0060], [.0026, -.0072], [.0034, -.0092], [.0026, -.0112], [0, -.0124]], G1 + K.borracha, .9));
    const dn = [pinta(param(70, 16, (s, v) => { const x = xs[Math.round(v * 16)]; return pele(x, mist(zF(c, x, 0), zF(c, x, 1), s), 0).toArray(); }), G2 + K.branco)];
    // nervuras com furos de alívio, longarinas e mesas
    const h = (x) => .045 * suave(.018, .075, x) * mist(1, .16, suave(.24, .40, x)) + .003, z0 = c[0][1], z1 = c[9][1], NZ = Array.from({ length: 8 }, (_, k) => mist(z0 + .19, z1 - .19, k / 7)), X = Array.from({ length: 15 }, (_, k) => mist(.028, .402, k / 14));
    const mesa = (Q, larg, tipo) => varre(Q, [[-larg, 0], [larg, 0], [larg, .0018], [-larg, .0018], [-larg, 0]], tipo);
    for (const z of NZ) {
      const y = (x) => pele(x, z, 0).y, s = new THREE.Shape([...X.map((x) => [x, y(x) - .001]), ...[...X].reverse().map((x) => [x, y(x) + h(x)])].map((p) => new THREE.Vector2(...p))); for (const x of [.105, .155, .205, .255]) s.holes.push(new THREE.Path().absarc(x, y(x) + h(x) * .5, h(x) * .30, 0, 2 * PI, true));
      dn.push(pinta(new THREE.ExtrudeGeometry(s, { depth: .0022, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, z), G2 + K.branco), mesa(X.map((x) => [v3(x, y(x) + h(x), z + .0011), v3(0, 0, 1), v3(0, 1, 0)]), .0105, G2 + K.branco));
    }
    for (const x of [.056, .270]) { const Q = Array.from({ length: 46 }, (_, k) => mist(zF(c, x, 0) + .045, zF(c, x, 1) - .045, k / 45)), t = h(x); dn.push(pinta(param(45, 2, (s, v) => pele(x, Q[Math.round(s * 45)], t * v).toArray()), G2 + K.branco), mesa(Q.map((z) => [pele(x, z, t), v3(1, 0, 0), v3(0, 1, 0)]), .0125, G2 + K.branco)); }
    { const R = rebite(), poe = (x, z) => dn.push(R.clone().translate(...pele(x, z, 0).toArray())); for (const z of NZ) for (let x = .04; x < .40; x += .030) for (const d of [-.0125, .0147]) poe(x, z + d); for (const x of [.056, .270]) for (let z = z0 + .09; z < z1 - .08; z += .040) for (const d of [-.014, .014]) poe(x + d, z); }
    for (const [k, x, z, w] of [[5, .165, mist(NZ[1], NZ[2], .5), .105], [i ? 1 : 0, .165, mist(NZ[4], NZ[5], .5), .125], [6, .165, mist(NZ[6], NZ[7], .5), .085]]) dn.push(plaqueta(k, pele(x, z, .0010), v3(0, 1, 0), v3(1, 0, 0), w));
    // ferragens das três dobradiças, por dentro
    const est = [.12, .5, .88].map((k) => k * E.L), alv = (f, t) => E.h(f, t, -1) + ESP; for (const t of est) { for (const s of [-1, 1]) dn.push(placa(E, [[-.022, alv(-.022, t)], [-.19, alv(-.19, t)], [-.19, alv(-.19, t) + .020], [-.12, alv(-.12, t) + .036], [-.05, alv(-.05, t) + .030], [-.022, alv(-.022, t) + .010]], t + s * .031, .007, G2 + K.alum)); dn.push(bloco(E.m(-.105, alv(-.105, t) + .004, t), .15, .008, .060, G2 + K.alum)); for (const f of [-.05, -.10, -.16]) for (const s of [-1, 1]) dn.push(tubo(E.p(f, alv(f, t) + .008, t + s * .017), E.p(f, alv(f, t) + .013, t + s * .017), .0062, .0056, 6, G2 + K.paraf)); }
    // olhal do atuador
    { const t = (i ? .30 : .27) * E.L, a = alv(-.16, t); for (const s of [-1, 1]) dn.push(placa(E, [[-.125, a], [-.195, a], [-.178, a + .046], [-.168, a + .054], [-.152, a + .054], [-.142, a + .046]], t + s * .024, .008, G2 + K.aco)); dn.push(bloco(E.m(-.16, a + .003, t), .10, .006, .10, G2 + K.aco)); }
    // haste que liga as travas, chicote com abraçadeiras, batentes de borracha e plaquetas
    dn.push(tubo(pele(XT, z0 + .10, .034), pele(XT, z1 - .10, .034), .0060, .0060, 12, G2 + K.cromo)); for (const z of NZ) dn.push(bloco(new THREE.Matrix4().setPosition(pele(XT, z + .02, .030)), .020, .020, .016, G2 + K.aco));
    const cab = new THREE.CatmullRomCurve3([...NZ.flatMap((z, k) => [pele(.335, z, .029), ...(k < 7 ? [pele(.335 + (k & 1 ? .010 : -.008), z + .2, .013)] : [])]), pele(.395, z1 - .10, .012)]); dn.push(pinta(new THREE.TubeGeometry(cab, 150, .0062, 8), G2 + K.fio)); for (const z of NZ) dn.push(tubo(pele(.335, z - .006, .029), pele(.335, z + .008, .029), .0092, .0092, 12, G2 + K.alum), bloco(new THREE.Matrix4().setPosition(pele(.350, z + .001, .024)), .022, .003, .013, G2 + K.alum));
    for (const z of [NZ[2] + .1, NZ[5] + .1]) dn.push(tubo(pele(.19, z, 0), pele(.19, z, .030), .016, .013, 18, G2 + K.borracha), tubo(pele(.19, z, 0), pele(.19, z, .006), .024, .024, 18, G2 + K.alum));
    // caixa de cada trava por dentro: corpo, alavanca, gancho e rolete
    for (const [q, z] of TR) if (q === i) { const p = (a, b, k) => pele(XT + a, z + b, k); dn.push(pinta(torno([[0, .046], [.018, .046], [.023, .041], [.023, .0001]], 28).rotateX(-PI / 2).applyMatrix4(new THREE.Matrix4().setPosition(p(0, 0, 0))), G2 + K.cinza), bloco(new THREE.Matrix4().setPosition(p(-.020, 0, .030)), .075, .010, .024, G2 + K.aco), tubo(p(-.055, -.020, .030), p(-.055, .020, .030), .012, .012, 18, G2 + K.cromo)); for (let k = 0; k < 6; k++) { const a = k * PI / 3; dn.push(tubo(p(Math.cos(a) * .040, Math.sin(a) * .040, .020), p(Math.cos(a) * .040, Math.sin(a) * .040, .026), .005, .0045, 6, G2 + K.paraf)); } }
    l.push(ocluiVox(junta(dn), () => 0, .45));
    // ---- dobradiças por fora: gomos em volta do eixo (sólido de revolução, não toca em nada em nenhum ângulo) e talas aparafusadas
    for (const t of est) {
      const r = (d) => .0205 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(d) / .17, 2.4)), .55), gomo = (a, b) => [pinta(param(14, 26, (s, v) => E.arco(r(mist(a, b, s)), v * 2 * PI, t + mist(a, b, s)).toArray()), K.cinta), ...[a, b].filter((d) => Math.abs(d) < .16).map((d) => pinta(param(1, 26, (s, v) => E.arco(r(d) * mist(.2, 1, s), v * 2 * PI, t + d).toArray()), K.alum))];
      const f = [...gomo(-.17, -.0525), ...gomo(.0525, .17), tubo(E.p(0, 0, t - .15), E.p(0, 0, t + .15), .0075, .0075, 12, K.cromo)], z = E.p(0, 0, t).z; for (const s of [-1, 1]) { const q = ret(.430, .512, z + (s > 0 ? .060 : -.140), z + (s > 0 ? .140 : -.060), .012); f.push(...tala(q, .0040, K.cinta)); for (const [a, b] of [[.462, -.022], [.462, .022], [.494, -.022], [.494, .022]]) f.push(par(a, z + s * .10 + b, .0040, .0056)); }
      fx.push(...f, ...f.map(espelha)); l.push(...gomo(-.0485, .0485), ...tala(ret(.338, .421, z - .046, z + .046, .012), .0040, K.cinta)); for (const [a, b] of [[.356, -.026], [.356, .026], [.390, -.026], [.390, .026]]) l.push(par(a, z + b, .0040, .0056));
    }
    // ---- travas por fora: aro aparafusado, fundo escuro e marcas de posição
    for (const [q, z] of TR) if (q === i) { l.push(fita(disco(XT, z, .0475), [[0, -.001], [-.0007, .0017], [-.0092, .0023], [-.0101, .0008]], K.alum), leque(disco(XT, z, .0376), .0005, K.furo)); for (let k = 0; k < 6; k++) { const a = (k + .5) * PI / 3; l.push(par(XT + Math.cos(a) * .0424, z + Math.sin(a) * .0424, .0021, .0028)); } for (const [a, t] of [[1, K.laranja], [0, K.branco]]) l.push(...tala(a ? ret(XT - .0035, XT + .0035, z + .051, z + .068, .001) : ret(XT + .051, XT + .068, z - .0035, z + .0035, .001), .0006, t));
      const g = (a, r) => { const q = a * PI / 180; return fora(XT + Math.cos(q) * r, z + Math.sin(q) * r, .0008).toArray(); }; l.push(pinta(param(18, 1, (a, b) => g(mist(82, 30, a), mist(.0775, .0885, b))), K.branco), pinta(param(1, 1, (a, b) => (a ? g(9, .083) : g(31, mist(.066, .100, b)))), K.branco)); }
  });
  // ---- uso: poeira que escorre das travas, das dobradiças e da borda de trás; verniz gasto em volta das travas
  const mU = materialUso(nave), sU = semente(77), risco = (x, z, w, L) => { const g = param(24, 4, (a, b) => fora(x + (b - .5) * w * (1 + .5 * a), z + a * L, .0010).toArray()), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i), q.getX(i) * .999); return g; }, gasto = (x, z, r) => { const g = param(28, 6, (a, b) => fora(x + Math.cos(a * 2 * PI) * r * b, z + Math.sin(a * 2 * PI) * r * b, .0012).toArray()), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i), 2); return g; };
  po.forEach((E, i) => { const c = FOLHA_C[i], l = [], cabe = (x, z, L) => Math.min(L, zF(c, x, 1) - z - .05); for (const [q, z] of TR) if (q === i) { l.push(gasto(XT, z, .13)); for (let k = 0; k < 4; k++) { const x = XT + (sU() - .5) * .07; l.push(risco(x, z + .045, .018 + .03 * sU(), cabe(x, z, .35 + .7 * sU()))); } } for (const k of [.12, .5, .88]) for (let j = 0; j < 3; j++) { const x = .345 + .06 * sU(), z = E.p(0, 0, k * E.L).z + .05; l.push(risco(x, z, .014 + .03 * sU(), cabe(x, z, .3 + .6 * sU()))); } for (let j = 0; j < 9; j++) { const x = .02 + .38 * sU(), z = zF(c, x, 0) + .045; l.push(risco(x, z, .02 + .05 * sU(), .2 + .5 * sU())); } const g = junta(l); for (const [k, n] of ['Dir', 'Esq'].entries()) add(k ? espelha(g) : g, mU, nave.sup.m['porta' + n + i].q); });
  { const l = []; for (let j = 0; j < 26; j++) { const x = -.41 + .82 * j / 25 + .02 * (sU() - .5); l.push(risco(x, zF(FOLHA_C[1], Math.abs(x), 1) + .06, .02 + .05 * sU(), .3 + .8 * sU() ** 2)); } for (const E of po) for (const k of [.12, .5, .88]) for (const s of [-1, 1]) for (let j = 0; j < 3; j++) l.push(risco(s * (.445 + .06 * sU()), E.p(0, 0, k * E.L).z + .15 * (j - 1) + .02, .015 + .03 * sU(), .3 + .6 * sU())); add(junta(l), mU); }
  const fixoFora = M(fx), folhas = ['Dir', 'Esq'].map((n, k) => [0, 1].map((i) => { const g = junta(fl[i]); return M(k ? espelha(g) : g, nave.sup.m['porta' + n + i].q); }));
  // ---- rotores das oito travas
  const gRot = junta([pinta(torno([[-.003, .0362], [.0013, .0362], [.0029, .0343], [.0029, .0001]], 48), K.trava), pinta(new THREE.BoxGeometry(.052, .0092, .0004).translate(0, 0, .0030), K.furo), pinta(new THREE.BoxGeometry(.054, .0112, .0003).translate(0, 0, .0029), K.alum), pinta(new THREE.BoxGeometry(.0062, .0185, .0004).translate(0, .0210, .0031), K.laranja), pinta(torno([[.0030, .0055], [.0036, .0050], [.0036, .0001]], 18), K.paraf)]);
  const rot = nave.sup.liga3(new THREE.InstancedMesh(gRot, mat, 8)); rot.frustumCulled = false; nave.grupo.add(rot); const bRot = TR.flatMap(([i, z], g) => [1, -1].map((s) => ({ i, g, s, m: base(s * XT, z, .0006), q: nave.sup.m['porta' + (s > 0 ? 'Dir' : 'Esq') + i].q })));

  const vao = fazVao(nave, M), gelo = new Gelo(nave), _m = new THREE.Matrix4(), _r = new THREE.Matrix4();
  return {
    mat, fixoFora, folhas, vao, lampadas: LAMP.map(([x, y, z]) => v3(x, y, z)), gelo: (...a) => gelo.estado(...a),
    // luzes de serviço (apagam no começo da carga) e luz rebatida dentro do vão: sol que entra pela boca, luminárias, bobinas e clarão. sy: altura do sol nos eixos da nave
    servico(cg, dt) { const U = nave.baiaUni, k = U.uLuz.value *= dt < 0 ? 1 - suave(.002, .03, cg) : 0, ab = U.uAbre.value; return { k, pos: this.lampadas, reb: (sy, E) => { const s = .064 * Math.max(0, -sy) * ab, f = dt < 0 ? 0 : 14 * Math.exp(-dt / .035) + .5 * Math.exp(-dt / .4); U.uReb.value.set(s * E.x + .30 * k + .16 * cg * cg + .8 * f, s * E.y + .26 * k + .36 * cg * cg + .7 * f, s * E.z + .20 * k + .55 * cg * cg + .6 * f); } }; },
    // c: 0 fechado, 1 em posição de tiro; tiro: segundos desde o disparo
    estado(c, tiro) {
      const f = fases(c, tiro), ab = suave(0, 75, f.folha[0]); nave.baiaUni.uAbre.value = ab; nave.baiaUni.uLuz.value = f.luz;
      vao.grupo.visible = f.folha[0] > .2; gelo.m.visible = false; nave.baiaUni.uReb.value.set(0, 0, 0);
      bRot.forEach(({ g, s, m, q }, k) => rot.setMatrixAt(k, _m.copy(q.matrix).multiply(m).multiply(_r.makeRotationZ(-s * PI / 2 * f.trava[g])).multiply(_r.makeTranslation(0, 0, .0022 * f.trava[g])))); rot.instanceMatrix.needsUpdate = true;
      return f;
    },
  };
}

// ================================================================ o vão por dentro (grupo 2: escuro com as folhas fechadas)
const LAMP = [[.392, .262, -7.7375], [-.392, .262, -5.3625], [.392, .262, -2.9875]];   // luzes de serviço, uma por terço do vão
function fazVao(nave, M) {
  const G = 200, C = CAM.canhao, t = (n) => G + K[n], sorte = semente(4017), l = [], mv = (x, y, z) => new THREE.Matrix4().setPosition(x, y, z), cil = (x0, y0, z0, x1, y1, z1, r, tipo, seg = 14) => l.push(tubo(v3(x0, y0, z0), v3(x1, y1, z1), r, r, seg, t(tipo)));
  const caixa = (x, y, z, w, h, d, tipo, b = .003) => l.push(pinta(caixaChanfro(w, h, d, b).translate(x, y, z), t(tipo))), curva = (pts, r, tipo, n = 40, seg = 9) => l.push(pinta(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)), false, 'centripetal'), n, r, seg), t(tipo)));
  const rotulo = (k, x, y, z, w, n, giro = 0) => l.push(plaqueta(k, v3(x, y, z), n, v3(0, giro ? 1 : 0, giro ? 0 : 1), w));   // n: para onde a plaqueta olha
  const parafuso = (x, y, z, d, r = .005) => l.push(tubo(v3(x, y, z), v3(x, y, z).addScaledVector(d, r * .9), r, r * .92, 6, t('paraf')));

  // ---- chapas: soleira, paredes e teto
  const R = C.map(([x, z]) => [x * W / .43, z < -5.6 ? ZA : ZP]), P = fraciona(R, C, .12), n = P.length, Cb = fraciona(desloca(C, .012), C, .12);
  l.push(pinta(param(n, 1, (a, b) => { const i = Math.round(a * n) % n, [x, z] = b ? P[i] : Cb[i]; return [x, piso(x, z), z]; }), t('branco')), pinta(param(n, 14, (a, b) => { const [x, z] = P[Math.round(a * n) % n]; return [x, mist(piso(x, z), teto(x, z), b), z]; }), t('branco')), pinta(param(104, 14, (a, b) => { const x = mist(-W, W, b), z = mist(ZA, ZP, a); return [x, teto(x, z), z]; }), t('branco')));
  // ---- cavernas com furos de alívio debruados, mesa e rebites
  const gReb = rebite();
  for (const z of CAV) {
    const y0 = piso(W, z), yt = teto(W, z), H = .055, xs = Array.from({ length: 9 }, (_, i) => mist(-W, W, i / 8)), y1 = yt - H, s = new THREE.Shape([[-W, y0], ...xs.map((x) => [x, teto(x, z)]), [W, y0], [W - H, y0], [W - H, y1 - .04], [W - H - .04, y1], [-W + H + .04, y1], [-W + H, y1 - .04], [-W + H, y0]].map((p) => new THREE.Vector2(...p))), furos = [];
    for (let y = y0 + .075; y < y1 - .05; y += .088) furos.push([W - H / 2, y], [H / 2 - W, y]); for (let x = -.36; x < .37; x += .09) furos.push([x, (teto(x, z) + y1) / 2]);
    for (const [x, y] of furos) { s.holes.push(new THREE.Path().absarc(x, y, .0165, 0, 2 * PI, true)); l.push(pinta(new THREE.TorusGeometry(.0165, .0019, 5, 18).translate(x, y, z - .0005), t('branco'))); }
    l.push(pinta(new THREE.ExtrudeGeometry(s, { depth: .0024, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, z), t('branco')));
    const Q = [[W - H, y0], [W - H, mist(y0, y1, .33)], [W - H, mist(y0, y1, .66)], [W - H, y1 - .04], [W - H - .012, y1 - .012], [W - H - .04, y1], [.2, y1], [0, y1]], q = [...Q, ...Q.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    l.push(varre(q.map(([x, y], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]); return [v3(x, y, z + .0012), v3(0, 0, 1), v3((a[1] - b[1]) / m, (b[0] - a[0]) / m, 0).negate()]; }), [[-.013, 0], [.013, 0], [.013, .0022], [-.013, .0022], [-.013, 0]], t('branco')));
    for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], m = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.round(m / .042), nx = (a[1] - b[1]) / m, ny = (b[0] - a[0]) / m, qz = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(-nx, -ny, 0)); for (let j = 0; j < k; j++) for (const d of [-.0080, .0104]) l.push(gReb.clone().applyMatrix4(new THREE.Matrix4().compose(v3(mist(a[0], b[0], (j + .5) / k) - nx * .0022, mist(a[1], b[1], (j + .5) / k) - ny * .0022, z + d), qz, v3(1, 1, 1)))); }
  }
  // ---- longarinas em chapéu nas paredes e no teto
  const chapeu = [[-.026, 0], [-.014, 0], [-.010, .013], [.010, .013], [.014, 0], [.026, 0]]; for (const s of [-1, 1]) { for (const y of [.20, -.16]) l.push(varre([ZA, -7, -5.6, -4, ZP].map((z) => [v3(s * W, y, z), v3(0, 1, 0), v3(-s, 0, 0)]), chapeu, t('branco'))); l.push(varre(Array.from({ length: 27 }, (_, i) => { const z = mist(ZA, ZP, i / 26); return [v3(s * .23, teto(.23, z), z), v3(1, 0, 0), v3(0, -1, 0)]; }), chapeu, t('branco'))); }
  // ---- linhas ao longo das paredes: [lado, y, raio, material, z inicial, z final]; abraçadeira em cada caverna, porcas coloridas nas emendas
  const XL = W - .055 - .0035, LIN = [[1, .285, .0065, 'cromo', ZA, ZP], [1, .262, .0065, 'cromo', ZA, ZP], [1, .232, .0095, 'alum', ZA, ZP], [1, .106, .0066, 'laranja', ZA, ZP], [1, .084, .0066, 'laranja', ZA, ZP], [1, -.075, .0080, 'cromo', ZA, ZP], [1, -.102, .0080, 'malha', ZA, ZP], [-1, .285, .0065, 'cromo', ZA, ZP], [-1, .230, .0095, 'alum', ZA, ZP], [-1, .100, .0075, 'malha', ZA, ZP], [-1, .078, .0075, 'malha', ZA, ZP], [-1, -.40, .0140, 'prata', -6.9, ZP], [-1, -.060, .0065, 'cromo', ZA, ZP], [-1, -.082, .0065, 'alum', ZA, ZP], [1, -.40, .0090, 'cromo', -6.3, ZP], [1, -.428, .0090, 'malha', -6.3, ZP], [-1, -.44, .0115, 'laranja', -5.9, ZP], [-1, -.36, .0065, 'cromo', -6.6, ZP]];
  const presa = (s, x, y, z, r) => { cil(s * x, y, z - .006, s * x, y, z + .006, r + .0026, 'borracha', 12); cil(s * x, y, z - .0042, s * x, y, z + .0042, r + .0040, 'alum', 12); caixa(s * (x + .001), y + r + .010, z, .003, .016, .0125, 'alum', .0005); parafuso(s * (x - .0005), y + r + .0125, z, v3(-s, 0, 0), .0038); };
  for (const [s, y, r, tipo, a, b] of LIN) {
    const x = XL - r - .001, pts = [], desce = a > ZA; if (desce) pts.push([s * (W - .004), y + .03, a - .10], [s * (W - .018), y + .024, a - .085]); for (let z = Math.max(a, ZA + .01); z < b; z += .2375) pts.push([s * (x + (sorte() - .3) * .004), y + (sorte() - .5) * .005, z]); pts.push([s * x, y, b - .01]); curva(pts, r, tipo, Math.round((b - a) * 26), r > .015 ? 16 : 9);
    for (const z of CAV) if (z > a) presa(s, x, y, z + .0012, r); if (tipo !== 'laranja') for (let z = a + .33 + sorte() * .5; z < b - .2; z += 1.3 + sorte() * .7) { cil(s * x, y, z, s * x, y, z + .017, r * 1.65, 'azul', 6); cil(s * x, y, z + .019, s * x, y, z + .031, r * 1.5, sorte() < .5 ? 'anod' : 'azul', 6); }
  }
  // chicotes trançados com amarras brancas
  for (const [s, y] of [[1, -.030], [-1, -.020]]) { const x = XL - .014, c = (z) => [s * (x + .003 * Math.sin(z * 9.1 + s)), y + .005 * Math.sin(z * 6.3 + 2 * s), z]; for (let k = 0; k < 6; k++) { const a0 = k * PI / 3; l.push(pinta(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 96 }, (_, i) => { const z = mist(ZA + .01, ZP - .01, i / 95), p = c(z), a = a0 + z * 7; return v3(p[0] + Math.cos(a) * .0085, p[1] + Math.sin(a) * .0085, z); })), 190, .0050, 6), t(k === 2 ? 'branco' : k === 4 ? 'laranja' : 'fio'))); } for (let z = ZA + .07; z < ZP; z += .118) { const p = c(z); l.push(pinta(new THREE.TorusGeometry(.0140, .0018, 5, 16).translate(...p), t('branco'))); } for (const z of CAV) presa(s, x, y, z + .0012, .0145); }
  // ---- equipamentos nos intervalos entre cavernas: [lado, intervalo, y, altura, comprimento, material, plaqueta]
  const conector = (x, y, z, d, r = .013) => { const p = v3(x, y, z), f = (a, b, q, tipo, sg) => { const A = p.clone().addScaledVector(d, a), B = p.clone().addScaledVector(d, b); l.push(tubo(A, B, q, q, sg, t(tipo))); }; f(0, .004, r * 1.35, 'alum', 4); f(.004, .020, r, 'ouro', 24); f(.020, .034, r * 1.12, 'ouro', 12); f(.034, .048, r * .72, 'preto', 14); };
  for (const [s, i, y, h, d, tipo, pl] of [[1, 1, -.02, .15, .30, 'preto', 4], [1, 4, -.24, .17, .33, 'cinza', 1], [1, 7, -.27, .20, .30, 'preto', 3], [1, 9, -.27, .16, .34, 'cinza', 4], [-1, 2, -.19, .13, .30, 'cinza', 0], [-1, 5, -.23, .19, .34, 'preto', 1], [-1, 10, -.26, .18, .30, 'cinza', 3]]) {
    const z = CAV[i] + .2387, x = s * (W - .026); caixa(x, y, z, .048, h, d, tipo, .004); caixa(s * (W - .0512), y, z, .0024, h - .012, d - .012, tipo, .0008); for (const a of [-1, 1]) for (const b of [-1, -.33, .33, 1]) parafuso(s * (W - .0524), y + a * (h / 2 - .013), z + b * (d / 2 - .013), v3(-s, 0, 0), .0036);
    rotulo(pl, s * (W - .0529), y + h * .06, z + d * .12, .10, v3(-s, 0, 0)); for (const b of [-.30, .02, .30]) { const zc = z + b * d, yc = y - h / 2; conector(x, yc, zc, v3(0, -1, 0), .011); const yl = piso(W, zc) + .04; curva([[x, yc - .044, zc], [x, mist(yc, yl, .45) - .02, zc + .012], [s * (W - .022), Math.max(yl, yc - .15), zc + .06], [s * (W - .018), Math.max(yl, yc - .16), zc + .17]], .0052, b ? 'fio' : 'laranja', 22, 7); }
  }
  for (const [i, cor] of [[7, 'verde'], [8, 'cinza']]) { const z = CAV[i] + .238, x = -(W - .034), y = -.20; l.push(pinta(torno([[-.165, .0001], [-.163, .012], [-.150, .024], [-.128, .0295], [.118, .0295], [.142, .024], [.156, .012], [.158, .0001]], 30).translate(x, y, z), t(cor))); for (const d of [-.085, .075]) { cil(x, y, z + d - .008, x, y, z + d + .008, .0312, 'aco', 28); caixa(x + .031, y, z + d, .008, .016, .018, 'aco', .001); } cil(x, y, z + .155, x, y, z + .176, .010, 'ouro', 8); cil(x, y, z + .172, x, y, z + .192, .0072, 'aco', 12); cil(x + .004, y, z + .180, x + .026, y, z + .180, .0055, 'anod', 10); rotulo(2, x + .0299, y, z - .005, .078, v3(1, 0, 0)); curva([[x, y, z + .19], [x + .006, y + .03, z + .205], [-(XL - .008), y + .07, z + .16], [-(XL - .008), -.066, z + .10]], .0042, 'cromo', 24, 8); }   // garrafas de nitrogênio com cintas, registro e linha
  for (const z of [-3.86, -3.54]) { caixa(W - .030, -.165, z, .042, .060, .070, 'alum'); cil(W - .030, -.135, z, W - .030, -.072, z, .0165, 'preto', 20); cil(W - .030, -.082, z, W - .030, -.066, z, .0175, 'anod', 20); cil(W - .030, -.165, z - .052, W - .030, -.165, z + .052, .0085, 'azul', 6); rotulo(3, W - .0515, -.166, z, .052, v3(-1, 0, 0)); }   // válvulas solenoides
  // ---- luzes de serviço: corpo, grade e lente
  for (const [x, y, z] of LAMP) { const s = Math.sign(x), d = v3(-s * .62, -.78, 0).normalize(), m = new THREE.Matrix4().compose(v3(x, y, z).addScaledVector(d, -.028), new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), d), v3(1, 1, 1)); l.push(pinta(torno([[-.030, .0001], [-.030, .026], [-.012, .037], [.018, .040], [.021, .040], [.021, .0345], [.010, .0335]], 30).applyMatrix4(m), t('cinza')), pinta(torno([[.0105, .0335], [.0155, .020], [.0165, .0001]], 30).applyMatrix4(m), t('lente'))); for (const a of [0, PI / 2]) l.push(pinta(new THREE.TorusGeometry(.036, .0016, 5, 20, PI).rotateX(PI / 2).scale(1, 1, .5).rotateZ(a).translate(0, 0, .021).applyMatrix4(m), t('aco'))); caixa(s * (W - .068), .300, z, .070, .010, .060, 'alum'); curva([[x + s * .02, y + .02, z + .02], [s * .43, .30, z + .06], [s * (W - .045), .29, z + .12], [s * (W - .05), .13, z + .2]], .0042, 'fio', 20, 7); }
  // ---- manta de isolamento acolchoada entre as cavernas da frente e do meio
  for (const [i, x0, x1, tipo] of [[1, -.20, .20, 'prata'], [2, -.20, .20, 'prata'], [3, -.20, .20, 'prata'], [5, -.20, .20, 'manta'], [6, -.20, .20, 'manta'], [9, -.20, .20, 'prata'], [10, -.20, .20, 'prata']]) { const a = CAV[i] + .022, b = CAV[i + 1] - .02, f = sorte() * 9; l.push(pinta(param(40, 36, (p, q) => { const x = mist(x0, x1, q), z = mist(a, b, p), g = Math.min(p, 1 - p, q, 1 - q), qa = Math.abs(Math.sin(PI * 5 * p) * Math.sin(PI * 5 * q)) ** .55, r = Math.sin(x * 61 + f + 3 * Math.sin(z * 37)) * Math.sin(z * 53 + 2 * Math.sin(x * 41 + f)); return [x, teto(x, z) - .003 - (.012 * qa + .0032 * r * qa) * suave(0, .05, g), z]; }), t(tipo))); for (const p of [0, 1]) for (let j = 0; j <= 4; j++) parafuso(mist(x0 + .012, x1 - .012, j / 4), teto(0, mist(a, b, .5)) - .004, p ? b - .010 : a + .010, v3(0, -1, 0), .0060); }
  // ---- berço de descanso: dois pares de apoios de borracha onde o cano encosta, e os ganchos que seguram o berço em voo
  for (const z of [-8.035, -7.325]) for (const s of [-1, 1]) { const R0 = .2135, arco = (r0, r1, w, tipo) => l.push(pinta(param(14, 4, (a, b) => { const q = mist(20, 44, a) * PI / 180, k = Math.round(b * 4) % 4, r = [r0, r0, r1, r1][k], d = [-w, w, w, -w][k]; return [s * Math.cos(q) * r, YR + Math.sin(q) * r, z + d]; }), t(tipo))); arco(R0, R0 + .009, .024, 'borracha'); arco(R0 + .009, R0 + .021, .028, 'alum'); const x = s * Math.cos(.56) * (R0 + .02), y = YR + Math.sin(.56) * (R0 + .02); for (const d of [-.016, .016]) l.push(tubo(v3(x, y, z + d), v3(s * .30, teto(.30, z) - .004, z + d), .009, .009, 12, t('aco'))); caixa(s * .30, teto(.30, z) - .006, z, .070, .010, .080, 'alum'); }
  for (const z of [-6.31, -3.94]) for (const s of [-1, 1]) { const x = s * .165, y = teto(.165, z); caixa(x, y - .016, z, .046, .032, .074, 'aco'); l.push(pinta(new THREE.TorusGeometry(.026, .0075, 8, 20, PI * 1.35).rotateY(PI / 2).rotateX(.6).translate(x, y - .052, z), t('cromo'))); cil(x - .018, y - .034, z, x + .018, y - .034, z, .0065, 'cromo', 12); }
  // ---- parede de trás: montantes, tampa de inspeção, coletor com solenoides, saídas das mangueiras, plaquetas; a da frente leva os montantes e a tampa
  const face = (z, s) => { for (const x of [-.30, .30]) l.push(varre([piso(x, z) + .01, -.2, .05, teto(x, z) - .01].map((y) => [v3(x, y, z), v3(1, 0, 0), v3(0, 0, s)]), chapeu, t('branco'))); const ym = s < 0 ? -.10 : -.02; l.push(varre([-W, 0, W].map((x) => [v3(x, ym, z), v3(0, 1, 0), v3(0, 0, s)]), chapeu, t('branco'))); const yc = s < 0 ? -.44 : -.20; l.push(pinta(torno([[0, .128], [.005, .128], [.006, .122], [.006, .0001]], 40).scale(1, 1, s).translate(0, yc, z), t('cinza'))); for (let i = 0; i < 14; i++) parafuso(Math.cos(i * PI / 7) * .115, yc + Math.sin(i * PI / 7) * .115, z + s * .006, v3(0, 0, s), .0056); curva([[-.045, yc, z + s * .006], [-.040, yc, z + s * .026], [.040, yc, z + s * .026], [.045, yc, z + s * .006]], .0055, 'amarelo', 18, 9); rotulo(s < 0 ? 7 : 6, 0, yc + .062, z + s * .0068, .085, v3(0, 0, s), 1); };
  face(ZP, -1); face(ZA, 1); caixa(0, .245, (ZP + ZM - .036) / 2, .52, .055, ZP - ZM + .036, 'alum', .004); for (const x of MANG.map((q) => q[0])) { cil(x, .222, ZM, x, .196, ZM, .021, 'azul', 6); cil(x, .200, ZM, x, .176, ZM, .0165, 'anod', 20); } for (const x of [-.215, 0, .215]) { cil(x, .245, ZM - .034, x, .245, ZM - .074, .0170, 'preto', 20); cil(x, .245, ZM - .066, x, .245, ZM - .080, .0180, 'ouro', 20); } for (const x of [-.12, .12]) parafuso(x, .245, ZM - .037, v3(0, 0, -1), .009);
  rotulo(0, .185, -.02, ZP - .0006, .15, v3(0, 0, -1), 1); rotulo(1, -.185, -.02, ZP - .0006, .15, v3(0, 0, -1), 1); caixa(-.40, -.26, ZP - .028, .12, .20, .052, 'preto', .004); for (const y of [-.20, -.26, -.32]) conector(-.40, y, ZP - .054, v3(0, 0, -1), .013); caixa(.40, -.24, ZP - .028, .12, .16, .052, 'cinza', .004); for (const y of [-.20, -.28]) conector(.40, y, ZP - .054, v3(0, 0, -1), .013); for (const [x, y] of [[-.40, -.20], [-.40, -.26], [-.40, -.32], [.40, -.20], [.40, -.28]]) curva([[x, y, ZP - .10], [x, y - .02, ZP - .13], [x + Math.sign(x) * .035, y - .10, ZP - .12], [Math.sign(x) * (W - .02), y - .15, ZP - .05]], .0068, 'fio', 26, 8);
  // cabos soltos entre caixas e chicote, com barriga
  for (let i = 0; i < 12; i++) { const s = i & 1 ? 1 : -1, z = CAV[i] + .06 + sorte() * .1, y = s > 0 ? -.030 : -.020, q = sorte() * .05; curva([[s * (XL - .02), y - .012, z], [s * (XL - .03 - q * .4), y - .06 - q, z + .05], [s * (W - .02), y - .11 - q, z + .10 + q], [s * (W - .004), y - .10, z + .16]], .0040 + sorte() * .002, sorte() < .3 ? 'laranja' : 'fio', 20, 7); }

  const lip = Array.from({ length: 64 }, (_, i) => { const z = mist(ZA, ZP, i / 63); return [alt(.3, z, false, false), teto(.45, z)]; });   // boca e teto do vão ao longo de z
  const geo = ocluiVox(junta(l), (x, y, z) => { const q = lip[limita(Math.round((z - ZA) / (ZP - ZA) * 63), 0, 63)]; if (y < q[0]) return Math.abs(x) < .43 && z > -8.64 && z < -2.56 ? 2 : 1; return Math.abs(x) > W || z < ZA || z > ZP || y > q[1] + .02 ? 1 : 0; });
  const grupo = new THREE.Group(); nave.grupo.add(grupo); M(geo, grupo);
  // mangueiras do coletor até o fim do berço: comprimento fixo, a barriga da curva se ajusta à distância
  const NM = 46, SG = 10, gm = new THREE.BufferGeometry(), nv = MANG.length * NM * SG * 6, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2); MANG.forEach(([, , , tp], k) => { for (let i = 0; i < NM * SG * 6; i++) { uv[2 * (k * NM * SG * 6 + i)] = 1; uv[2 * (k * NM * SG * 6 + i) + 1] = 300 + K[tp]; } });
  gm.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gm.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); gm.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); M(gm, grupo);
  // dy: altura do canhão; k: 0 recolhido, 1 descido. A conexão do berço é giratória e acompanha a saída da mangueira
  return { grupo, mangueiras(dy, k) { let o = 0; const q = mist(-.5, 1.25, suave(.35, .95, k)); for (const [x, r, L] of MANG) { const Q = arco(v3(x, .178, ZM), v3(0, -1, 0), v3(x, dy + BOCAL[0], BOCAL[1]), v3(0, Math.sin(q), Math.cos(q)).multiplyScalar(.12), L, NM); o = tuboEm(pos, nor, o, Q, r, SG); } gm.attributes.position.needsUpdate = gm.attributes.normal.needsUpdate = true; } };
}
export const MANG = [[-.165, .0150, 1.30, 'laranja'], [-.060, .0110, 1.28, 'malha'], [.060, .0110, 1.28, 'malha'], [.165, .0150, 1.30, 'laranja']];   // x, raio, comprimento, material
export const BOCAL = [.300, -2.790];   // conexão das mangueiras no fim do berço (y e z)
// curva de Bézier de comprimento L entre dois pontos: a alça de p1 é d1; a de p0 segue d0 com o tamanho que der o comprimento, por bisseção
export function arco(p0, d0, p1, d1, L, n) {
  const pt = (h, k) => { const s = 1 - k, a = s * s * s + 3 * s * s * k, b = 3 * s * k * k + k * k * k, e = 3 * s * s * k * h, f = 3 * s * k * k; return v3(p0.x * a + p1.x * b + d0.x * e + d1.x * f, p0.y * a + p1.y * b + d0.y * e + d1.y * f, p0.z * a + p1.z * b + d0.z * e + d1.z * f); }, faz = (h, m) => Array.from({ length: m + 1 }, (_, i) => pt(h, i / m)), com = (q) => q.reduce((s, p, i) => (i ? s + p.distanceTo(q[i - 1]) : 0), 0);
  let a = 0, b = 3; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (com(faz(m, 28)) < L) a = m; else b = m; } return faz(a, n);
}
// escreve um tubo de n lados ao longo de Q em malha sem índice; devolve a próxima posição
function tuboEm(pos, nor, o, Q, r, sg) {
  const T = Q.map((p, i) => v3().subVectors(Q[Math.min(Q.length - 1, i + 1)], Q[Math.max(0, i - 1)]).normalize()), an = T.map((d) => { const a = v3(1, 0, 0).addScaledVector(d, -d.x).normalize(), b = v3().crossVectors(d, a); return Array.from({ length: sg + 1 }, (_, j) => { const q = j / sg * 2 * PI; return v3().addScaledVector(a, Math.cos(q)).addScaledVector(b, Math.sin(q)); }); });
  for (let i = 0; i < Q.length - 1; i++) for (let j = 0; j < sg; j++) for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { const q = an[a][b], p = Q[a]; pos[o] = p.x + q.x * r; pos[o + 1] = p.y + q.y * r; pos[o + 2] = p.z + q.z * r; nor[o] = q.x; nor[o + 1] = q.y; nor[o + 2] = q.z; o += 3; }
  return o;
}

// ================================================================ cristais de gelo e poeira presos na vedação: no vácuo cada lasca segue reta e girando, sem nuvem
class Gelo {
  constructor(nave) {
    const s = semente(808), S = sup(false), N = 2100, c = [...anda(FOLHA_C[0], .05), ...anda(FOLHA_C[1], .05)]; this.l = Array.from({ length: N }, (_, i) => { const po = i < N * .75, [x, z] = c[Math.floor(s() * c.length)], sg = s() < .5 ? -1 : 1, [p, n] = S(x, z), v = po ? 1.8 + 6.4 * s() : .4 + 2.6 * s() ** 1.5, d = v3((s() - .5) * .9, (s() - .5) * .5, (s() - .5) * .9).add(n).normalize(); p.x *= sg; d.x *= sg; return { p, v: d.multiplyScalar(v), t: s() ** 2 * .16, e: v3(s() - .5, s() - .5, s() - .5).normalize(), w: (s() - .5) * 26, a: s() * 6.28, r: po ? v3(.0010 + .0012 * s(), .0007 + .0008 * s(), .0010 + .0012 * s()) : v3(.0014 + .0052 * s() ** 3, .0006 + .0009 * s(), .0012 + .0042 * s() ** 3) }; });
    const g = new THREE.IcosahedronGeometry(1, 0); g.computeVertexNormals(); this.m = new THREE.InstancedMesh(g, nave.metal('#dfe9f0', .14, 0, { chave: 'gelo' }), N); this.m.frustumCulled = false; this.m.visible = this.m.matrixAutoUpdate = false; nave.grupo.add(this.m);
  }
  // t: segundos desde que a vedação soltou. eixo: onde as lascas estão em relação à nave, que gira e recua sem elas. T: leva um ponto da amostra seguinte (dt segundos depois) para onde ele aparece na câmera de agora; a lasca se estica esse tanto e o rastro sai contínuo. olho: onde está a câmera, para a lasca que passa rente a ela não virar placa
  estado(t, eixo, T, dt, olho) {
    this.m.visible = t > 0 && t < 2.7; if (!this.m.visible) return; const m = new THREE.Matrix4(), S = new THREE.Matrix4(), q = new THREE.Quaternion(), p = v3(), u = v3(), e = v3(), O = v3(0, 0, 0); if (eixo) { this.m.matrix.copy(eixo); this.m.matrixWorldNeedsUpdate = true; }
    this.l.forEach((k, i) => {
      const d = t - k.t; p.copy(k.p).addScaledVector(k.v, Math.max(0, d)); const h = d > 0 ? (1 - suave(1, 2.5, d)) * (olho ? Math.min(1, p.distanceTo(olho) / 3.5) : 1) : 0; m.compose(O, q.setFromAxisAngle(k.e, k.a + k.w * d), e.copy(k.r).multiplyScalar(h));
      if (T && h > .01) { u.copy(p).addScaledVector(k.v, dt).applyMatrix4(T).sub(p); const c = u.length(), D = h * (k.r.x + k.r.y + k.r.z) / 1.5, f = Math.sqrt(D / (D + c)), g = 1 + c / D - f; p.addScaledVector(u, .5); u.divideScalar(c || 1); const { x, y, z } = u; m.premultiply(S.set(f + g * x * x, g * x * y, g * x * z, 0, g * x * y, f + g * y * y, g * y * z, 0, g * x * z, g * y * z, f + g * z * z, 0, 0, 0, 0, 1)); }
      this.m.setMatrixAt(i, m.setPosition(p));
    }); this.m.instanceMatrix.needsUpdate = true;
  }
}

// avisos pintados em volta e em cima das folhas (chamado por nave.js; a barriga é espelhada em x)
export function avisosBaia(av) {
  const c = '#b9b6ad', v = '#ad3c22', o = { giro: 2, peso: 700, pm: 800 };
  for (const z of [-7.20, -4.00]) { av('COMPARTIMENTO DO CANHÃO', z, .232, .056, c, { ...o, pm: 700 }); av('DESARME ANTES DE ABRIR', z, .308, .026, v, o); }
  for (const z of [-8.25, -2.98]) av('NÃO PISE', z, .235, .034, v, o); for (const z of [-7.95, -6.45, -4.75, -3.25]) av('ABRE', z + .118, .125, .019, c, o);
  av('NÃO EMPURRE', -6.6, .575, .026, c, o); av('NÃO EMPURRE', -4.2, .575, .026, c, o);
}
