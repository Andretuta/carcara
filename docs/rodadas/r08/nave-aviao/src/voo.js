// Física do voo da Carcará, sem three: atmosfera padrão, atitude a partir da trajetória, folga ao solo e estrondo sônico. Tudo é função pura.
// Verificação: node ferramentas/voo.teste.mjs
export const G0 = 9.80665, GRAU = Math.PI / 180;
// massa (kg), área e envergadura da asa (m², m), comprimento (m), enflechamento a meia corda; k = fator de forma do estrondo (Carlson)
export const CARC = { m: 24000, S: 155, b: 17.2, L: 24.2, flecha: 32 * GRAU, k: .08, pontos: [[8.66, -.42, 8.4], [-8.66, -.42, 8.4], [2.9, -1.02, 11.6], [-2.9, -1.02, 11.6], [2.9, -1.13, 4], [-2.9, -1.13, 4], [0, -.95, 1], [0, -.45, -10]] };

// Atmosfera padrão de 1976 até 86 km (acima, queda exponencial). alt em m → T (K), p (Pa), rho (kg/m³), som (m/s)
const CAM = [[0, -.0065], [11000, 0], [20000, .001], [32000, .0028], [47000, 0], [51000, -.0028], [71000, -.002], [84852, 0]];
export function ar(alt) {
  const h = Math.max(-500, 6356766 * alt / (6356766 + alt)); let T = 288.15, p = 101325;
  for (let i = 0; i < CAM.length; i++) { const [h0, k] = CAM[i], h1 = i + 1 < CAM.length ? CAM[i + 1][0] : Infinity, d = Math.min(h, h1) - h0; if (i && d <= 0) break; const T1 = T + k * d; p *= k ? Math.pow(T1 / T, -G0 / (287.053 * k)) : Math.exp(-G0 * d / (287.053 * T)); T = T1; }
  return { T, p, rho: p / (287.053 * T), som: Math.sqrt(1.4 * 287.053 * T) };
}
export const mach = (vel, alt) => vel / ar(alt).som;

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, soma = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), esc = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cruz = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), mod = (a) => Math.sqrt(dot(a, a)), uni = (a) => esc(a, 1 / (mod(a) || 1)), corta = (x, a, b) => Math.min(b, Math.max(a, x));

// inclinação da curva de sustentação (1/rad): asa de baixo alongamento com correção de Mach; no supersônico, 4/√(M²−1)
export function claDe(M, AR) {
  const sub = (m) => { const b2 = 1 - m * m, t = Math.tan(CARC.flecha); return 2 * Math.PI * AR / (2 + Math.sqrt(4 + AR * AR * (b2 + t * t))); };
  return M < .9 ? sub(M) : Math.min(sub(.9), M > 1 ? 4 / Math.sqrt(M * M - 1) : 9);
}

// Atitude que a aerodinâmica exige numa trajetória. p, v, a = {x,y,z} em m, m/s, m/s² (y para cima; p.y = altitude).
// opções: solo (altura do chão, para efeito solo e folga), nivel (altitude do y = 0), flape (0..1), nMax, alfaMax e rolaMax (graus)
// → dir (nariz) e rola prontos para aponta(grupo, dir, rola); alfa, n, mach, q, folga (m do ponto mais baixo ao solo), baixo, sobra (>1 = pediu mais do que a asa dá)
export function atitude({ p, v, a = { x: 0, y: 0, z: 0 } }, { solo = null, nivel = 0, flape = 0, nMax = 8, alfaMax = 17, rolaMax = 80, m = CARC.m } = {}) {
  const V = Math.max(1e-3, mod(v)), d = esc(v, 1 / V), at = ar(p.y + nivel), M = V / at.som, q = .5 * at.rho * V * V;
  const f = { x: a.x, y: a.y + G0, z: a.z }, S = soma(f, d, -dot(f, d));   // força por massa que a asa tem de dar, perpendicular à velocidade
  const cima0 = uni(soma({ x: 0, y: 1, z: 0 }, d, -d.y)), dir0 = cruz(d, cima0), sinal = dot(S, cima0) < -.3 * G0 ? -1 : 1, n = Math.min(nMax, mod(S) / G0) * sinal;
  const u = uni(soma(esc(S, sinal), cima0, .3 * G0 * Math.exp(-((n / .3) ** 2))));   // perto de 0 g a direção da sustentação não existe: volta suave para asas niveladas
  const rola = corta(Math.atan2(-dot(u, dir0), dot(u, cima0)), -rolaMax * GRAU, rolaMax * GRAU);
  // efeito solo: a asa perto do chão se comporta como se fosse mais alongada
  const h = solo == null ? 1e9 : Math.max(.5, p.y - solo), e = (16 * h / CARC.b) ** 2, fi = Math.max(.35, e / (1 + e)), cla = claDe(M, CARC.b ** 2 / CARC.S / fi);
  const cl = n * m * G0 / Math.max(1, q * CARC.S), pede = (cl - .35 * flape) / cla, alfa = corta(pede, -.5 * alfaMax * GRAU, alfaMax * GRAU) * Math.min(1, q / 800);   // com pouco ar (q < 800 Pa) a asa já não segura a nave: o nariz volta para a trajetória
  const c = Math.cos(rola), s = Math.sin(rola), cima1 = soma(esc(cima0, c), dir0, -s), dir = soma(esc(d, Math.cos(alfa)), cima1, Math.sin(alfa)), cima = soma(esc(cima1, Math.cos(alfa)), d, -Math.sin(alfa)), lado = cruz(dir, cima);
  const baixo = Math.min(...CARC.pontos.map(([x, y, z]) => x * lado.y + y * cima.y - z * dir.y));
  return { dir, rola: Math.atan2(-dot(cima, cruz(dir, uni(soma({ x: 0, y: 1, z: 0 }, dir, -dir.y)))), dot(cima, uni(soma({ x: 0, y: 1, z: 0 }, dir, -dir.y)))), alfa, n, a, mach: M, q, vel: V, som: at.som, baixo, folga: solo == null ? Infinity : p.y - solo + baixo, sobra: Math.abs(pede) / (alfaMax * GRAU) };
}

// O mesmo a partir de pos(t) → {x,y,z}: derivadas centradas e média com peso de sino em ±suaviza segundos (o avião não troca de atitude num quadro)
export function atitudeEm(pos, t, o = {}) {
  const { suaviza = .45, passo = .12 } = o, um = (k) => { const p = pos(k), A = pos(k - passo), B = pos(k + passo); return { p, v: esc(soma(B, A, -1), .5 / passo), a: esc(soma(soma(A, B), p, -2), 1 / passo ** 2) }; };
  let v = { x: 0, y: 0, z: 0 }, a = { x: 0, y: 0, z: 0 }, w = 0; for (let i = -4; i <= 4; i++) { const k = (1 + Math.cos(i / 5 * Math.PI)) / 2, e = um(t + i / 4 * suaviza); a = soma(a, e.a, k); w += k; }
  const c = um(t); return atitude({ p: c.p, v: c.v, a: esc(a, 1 / w) }, o);
}

// Estrondo num ponto a d metros da trajetória, na altitude alt, com a nave em altNave e Mach M. Previsão simplificada de Carlson (NASA TP-1122) para onda N;
// perto (d < 10 L) a onda ainda não virou N: o intervalo nunca é menor que L/V e o pico é teto para o som. kr = 1,9 reflexão no chão, 1 no ar
export function estrondo({ M, d, alt = 0, altNave = alt + d, kr = 1.9 }) {
  const v = ar(altNave), s = ar(alt), V = M * s.som, b = Math.sqrt(Math.max(1e-3, M * M - 1));
  const pico = kr * Math.sqrt(v.p * s.p) * Math.pow(b * b, .125) * Math.pow(CARC.L / d, .75) * CARC.k, dura = 3.42 / v.som * M / Math.pow(b * b, .375) * Math.pow(d, .25) * Math.pow(CARC.L, .75) * CARC.k;
  return { mu: Math.asin(1 / Math.max(1, M)), pico, dB: 20 * Math.log10(pico / 2e-5), intervalo: Math.max(CARC.L / V, dura), subida: Math.min(.008, 3 / pico), atraso: d * b / V };   // atraso: do través da nave até o choque; subida ≈ 1 ms por 3 Pa⁻¹·kPa (choque forte sobe mais rápido)
}
