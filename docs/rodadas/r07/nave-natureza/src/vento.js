// Vento comum a árvores, água e neblina: perfil logarítmico, rajadas que viajam em ondas e resposta dos corpos.
import { THREE, u, semente } from './nucleo.js';

const KA = .4, G = 9.81;
// velocidade de atrito u* e rugosidade z0 sobre o mar (Charnock 1955, com a camada viscosa)
export function mar(U10, a = .0145) { let us = .035 * U10 + .01, z0 = 0; for (let i = 0; i < 20; i++) { z0 = a * us * us / G + .11 * 1.5e-5 / us; us = KA * U10 / Math.log(10 / z0); } return { us, z0, cd: (us / U10) ** 2 }; }
// sobre floresta: d = 0,7 h e z0 = 0,1 h (Raupach 1994). devolve u*, vento no topo da copa e escala das rajadas (Raupach, Finnigan e Brunet 1996)
export function mata(U10, h = 28) { const d = .7 * h, z0 = .1 * h, us = KA * U10 / Math.log(10 / .5) * 1.25, Uh = us / KA * Math.log((h - d) / z0), Ls = .3 * (h - d) + .12 * h; return { us, Uh, passo: 8.1 * Ls, Uc: 1.8 * Uh }; }

let tex = null;   // ruído periódico 256²: R rajada larga, G rajada média, B fina, A listras
function ruido() {
  if (tex) return tex; const N = 256, D = new Uint8Array(N * N * 4), R = semente(77);
  const cam = (cx, cy, oit, q) => { const g = []; for (let o = 0; o < oit; o++) { const a = cx << o, b = cy << o; g.push([a, b, Float32Array.from({ length: a * b }, () => R())]); }
    const v = new Float32Array(N * N); let mn = 9, mx = -9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, am = 1; for (const [a, b, l] of g) { const X = x / N * a, Y = y / N * b, i = Math.floor(X), j = Math.floor(Y); let f = X - i, h = Y - j; f = f * f * f * (f * (f * 6 - 15) + 10); h = h * h * h * (h * (h * 6 - 15) + 10); const p = (m, n) => l[(n % b) * a + m % a]; s += am * ((p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - h) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * h); am *= .5; } v[y * N + x] = s; mn = Math.min(mn, s); mx = Math.max(mx, s); }
    for (let i = 0; i < N * N; i++) D[i * 4 + q] = (v[i] - mn) / (mx - mn) * 255; };
  cam(8, 8, 3, 0); cam(8, 8, 4, 1); cam(32, 32, 3, 2); cam(4, 32, 3, 3);
  tex = new THREE.DataTexture(D, N, N); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; return tex;
}

export class Vento {
  // U10 em m/s a 10 m, dir em rad (para onde sopra, no plano xz), turb = σu/U, copa = altura da mata em m (0 = água)
  constructor({ U10 = 4, dir = 0, turb = .3, copa = 28 } = {}) { this.uni = { uVento: u(new THREE.Vector4()), uVR: u(new THREE.Vector4()), uVT: u(0), tVento: u(ruido()) }; this.poe({ U10, dir, turb, copa }); }
  poe(o) {
    Object.assign(this, o); const c = Math.cos(this.dir), s = Math.sin(this.dir), m = this.copa ? mata(this.U10, this.copa) : null;
    // rajadas: na mata, espaçadas de 8,1 Ls e levadas a 1,8 Uh; na água, manchas de ~10 z (Kaimal) levadas a 0,8 U10
    this.uni.uVento.value.set(c, s, this.U10, this.turb); if (m) this.uni.uVR.value.set(m.passo, m.passo * 1.9, m.Uc, m.Uh); else this.uni.uVR.value.set(34, 15, this.U10 * .8, this.U10); return this;
  }
  tempo(t) { this.uni.uVT.value = t; }
}

// rajada(p,t): −1..1 no ponto p (m, plano xz). uVR: passo ao longo, passo de lado, velocidade de transporte, vento de referência (topo da copa ou 10 m)
export const G_VENTO = `uniform vec4 uVento,uVR; uniform float uVT; uniform sampler2D tVento;
float rajada(vec2 p,float t){ vec2 q=vec2(dot(p,uVento.xy)-uVR.z*t,dot(p,vec2(-uVento.y,uVento.x)))/uVR.xy; float a=textureLod(tVento,q*.125,0.).r,b=textureLod(tVento,vec2(q.x+uVR.z*t*.22/uVR.x,q.y)*.31+.37,0.).g; return clamp((a*.66+b*.34-.5)*3.1,-1.,1.); }
`;
// sopro da nave: uSopro = posição e força; uSoproV = direção do voo e velocidade. A frente de ar sai da trajetória e chega com atraso r/c.
export const G_SOPRO = `uniform vec4 uSopro,uSoproV;
vec4 sopro(vec3 w){ if(uSopro.w<=0.) return vec4(0); vec3 e=w-uSopro.xyz; float at=-dot(e,uSoproV.xyz); vec2 l=e.xz+uSoproV.xz*at; float r=length(l),ta=at/max(uSoproV.w,1.)-r/38.; float k=uSopro.w*smoothstep(-.09,.05,ta)*exp(-max(ta,0.)/.85)*exp(-r*r/420.)*exp(-max(uSopro.y-w.y,0.)/16.); if(k<.003) return vec4(0);
  return vec4(vec3(l.x/(r+3.)-uSoproV.x*.55,-.75,l.y/(r+3.)-uSoproV.z*.55)*k*(.72+.28*cos(ta*8.5)),k); }
`;
// balanço de uma árvore. pe: pé no mundo; h: altura do ponto sobre o pé; H: altura total; fx: flexão do galho 0..1; fa: fase 0..1; tr: tremor de folha 0..1; s: semente
export const G_BALANCO = `${G_VENTO}${G_SOPRO}
vec3 balanco(vec3 w,vec2 pe,float h,float H,float fx,float fa,float tr,float s){
  float x=clamp(h/H,0.,1.), f0=(.0766+3.434*pow(H,-.8))*mix(.8,1.25,fract(s*41.3)), g=rajada(pe,uVT-.12/f0);       // Moore e Maguire 2004 com dap = 1,1 H^1,2 cm
  float U=uVR.w*(1.+uVento.w*2.4*g)*exp(-1.1*max(0.,1.-H/28.)), F=U*U, A=.0085*F*H/30., p6=6.2831853;                // força de arrasto cresce com U²
  float o=sin(p6*(f0*uVT+s)), o2=sin(p6*(f0*1.13*uVT+s*3.7)); vec2 D=uVento.xy, L=vec2(-D.y,D.x), d=(D*(A+.55*A*o)+L*A*.32*o2)*pow(x,1.6);
  float fb=f0*3.7+.45, B=.0030*F*fx; vec3 v=vec3(D.x,.0,D.y)*sin(p6*(fb*uVT+fa))*B+vec3(L.x*.4,.9,L.y*.4)*sin(p6*(fb*1.27*uVT+fa*2.3))*B;
  vec4 q=sopro(w); float ft=min(.0011*F,.045)*tr+q.w*.10*tr, fo=dot(w,vec3(7.1,5.3,6.7)); v+=vec3(sin(p6*(4.3*uVT+fa*5.)+fo),sin(p6*(5.7*uVT+fa*7.)+fo*1.3)*.8,sin(p6*(4.9*uVT+fa*3.)+fo*.7))*ft;
  v.xz+=d; v.y-=dot(d,d)/max(2.*h,1.); return v+q.xyz*(.35+1.5*fx)*pow(x,1.2)*min(1.5,H*.08); }
`;
