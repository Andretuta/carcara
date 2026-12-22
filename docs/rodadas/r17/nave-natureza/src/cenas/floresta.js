// Amazônia ao amanhecer: dossel visto de cima, rio espelhado entre as margens, névoa atravessada pelo sol e garças.
import { THREE, curva, suave, mist, semente, tremor, limita, pulso, textura, u, passeMat } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { G_SOMBRA, remenda } from '../sombra.js';
import { G_ATM, G_LUZSOL } from '../ceu.js';
import { Mata } from '../mata.js';
import { ALT } from '../arvores.js';
import { Oceano, G_ESTEIRA, G_VARRE } from '../oceano.js';
import { G_VENTO } from '../vento.js';
import { Tufos } from '../particulas.js';
import { borrifo } from '../borrifo.js';

// ---------- relevo e rio
const hs = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const rv = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mist(mist(hs(i, j), hs(i + 1, j), f), mist(hs(i, j + 1), hs(i + 1, j + 1), f), g); };
const fbm = (x, z, n = 4) => { let s = 0, a = .5, m = 0; for (let i = 0; i < n; i++) { s += a * rv(x, z); m += a; a *= .5; x = x * 2.03 + 17.1; z = z * 2.03 + 9.2; } return s / m; };
export const rio = (z) => 105 * Math.sin(z / 540 + .2) + 48 * Math.sin(z / 236 + 1.3) + 9 * Math.sin(z / 71), larg = (z) => 46 + 12 * Math.sin(z / 303 + 2) + 5 * Math.sin(z / 88);
const drio = (z) => (rio(z + 1) - rio(z - 1)) / 2;
export const margem = (x, z) => { const d = drio(z); return Math.abs(x - rio(z)) / Math.sqrt(1 + d * d) - larg(z) + (fbm(x / 26, z / 26, 2) - .5) * 9; };   // distância à água (m), negativa dentro do rio
export const chao = (x, z, d = margem(x, z)) => d < 0 ? Math.max(-7, d * .3) : 2.6 * suave(0, mist(3, 13, rv(z / 75, x > rio(z) ? 3.5 : 9.5)), d) + (fbm(x / 60, z / 60, 3) - .3) * 4 * suave(4, 60, d) + (fbm(x / 1450 + 4.2, z / 1450 + 1.7, 5) - .28) * 210 * suave(60, 2300, d) + 26 * fbm(x / 330, z / 330, 3) * suave(20, 500, d);

// espécies (índices de ID em arvores.js): 0 dossel, 1 altas, 2 palmeiras, 3 emergente, 4 embaúba, 5 árvore seca, 6 arbusto, 7 capim, 8 tronco caído, 9 raízes, 10 cortina de cipó
function planta() {
  const R = semente(11), a = [], poe = (x, y, z, s, e, est = 1, gi = R() * 6.2832) => a.push(x, y, z, s, gi, est * mist(.88, 1.14, R()), R(), e);
  const voo = (x, z) => z > -600 && z < 460 && Math.abs(x - (194 + z * .24)) < 52;   // corredor do plano rente às copas: sem emergentes nem árvore seca
  const faixa = (x0, x1, z0, z1, p, longe) => { for (let z = z0; z < z1; z += p) for (let x = x0; x < x1; x += p) {
    const X = x + (R() - .5) * p * .9, Z = z + (R() - .5) * p * .9; if (longe && Math.abs(X - rio(Z)) < 900 && Z > -5200) continue; if (!longe && Math.abs(X - rio(Z)) >= 900) continue;
    const d = margem(X, Z); if (d < 6) continue; const y = chao(X, Z, d) - .3, r = R(), m = fbm(X / 210 + 9, Z / 210, 2), cl = fbm(X / 88 + 31, Z / 88 + 5, 2), alt = mist(.82, 1.14, suave(.3, .7, fbm(X / 330 + 2, Z / 330 + 8, 2))) * mist(.86, 1, suave(8, 60, d)) * (longe ? 1.16 : 1);
    if (cl > .745 && d > 24) { // clareira: pioneiras, moitas, um tronco caído
      if (r < .34) poe(X, y, Z, mist(.65, 1.15, R()), 4); else if (r < .38) poe(X, y, Z, mist(.7, 1.1, R()), voo(X, Z) ? 4 : 5); else if (r < .43) poe(X, y + .3, Z, mist(1, 1.6, R()), 8); else poe(X, y, Z, mist(2.0, 5, R()), 0);
      for (let k = longe ? 6 : 0; k < 14; k++) { const x2 = X + (R() - .5) * p * 1.1, z2 = Z + (R() - .5) * p * 1.1; poe(x2, chao(x2, z2) - .3, z2, k % 4 === 3 ? mist(1, 2.2, R()) : mist(1.2, 2.9, R()), k % 4 === 3 ? 7 : 6); } continue; }
    if (!longe && Z > -2100 && Math.abs(X - rio(Z)) < 430 && R() < .85) for (const [f, g, e, s0, s1] of [[.5, .45, 0, 1.7, 3.8], [.1, .55, 6, 1.4, 3], [.6, .05, 6, 1.4, 3]]) { const x2 = X + p * f, z2 = Z + p * g; if (margem(x2, z2) > 6) poe(x2, chao(x2, z2) - .3, z2, mist(s0, s1, R()), e); }   // sub-bosque
    if (r > .9945 && d > 14 && !voo(X, Z)) poe(X, y, Z, mist(.82, 1.14, R()), 3);
    else if (r > .988 && r < .9945 && !voo(X, Z)) poe(X, y, Z, mist(.8, 1.15, R()), 5);
    else if (r < .035 + .12 * suave(60, 8, d) + .1 * suave(.62, .75, m)) poe(X, y, Z, mist(.95, 1.45, R()), 2);
    else if (r < .06 + .05 * suave(.66, .73, cl) + .06 * suave(30, 8, d)) poe(X, y, Z, mist(.9, 1.3, R()), 4);
    else if (r < .42) poe(X, y - .6, Z, mist(.92, 1.42, R()) * alt, 1, 1.06);
    else poe(X, y - .6, Z, mist(5.6, 9, R()) * alt, 0, 1.05); } };
  faixa(-1300, 1300, -5200, 700, 9.4, false); faixa(-6500, 6500, -11500, 700, 15, true);
  // beira do rio: capim e raízes na água, moitas pendentes, cipós na borda da copa, árvores novas e sub-bosque fechado atrás
  for (let z = -4600; z < 640; z += 1.5) for (const s of [-1, 1]) {
    const h = Math.sqrt(1 + drio(z) ** 2), ux = -s / h, uz = s * drio(z) / h, em = (q) => [rio(z) - ux * (larg(z) + q) * 1, z - uz * q], pe = (q, k, e, dy = 0, est = 1, gi) => { const [X, Z] = em(q), d = margem(X, Z); poe(X, chao(X, Z, d) + dy, Z, k, e, est, gi); return d; }, ag = Math.atan2(-uz, ux), fr = Math.atan2(ux, uz), ab = rv(z / 34, s * 3 + 20), g = rv(z / 19 + 40, s * 5 + 7);
    if (g > .52 && R() < .8) pe(mist(-1.6, 1.6, R()), mist(.8, 1.5, R()), 7, -.05); if (g < .46 && R() < .34) pe(mist(.6, 2.2, R()), mist(.8, 1.25, R()), 9, -.35, 1, ag + (R() - .5) * .5);
    if (R() < .85) pe(mist(.8, 4.5, R()), mist(.8, 1.7, R()) * mist(.75, 1.25, ab), 6, -.35); if (R() < .6) pe(mist(3, 9, R()), mist(1.2, 2.4, R()), 6, -.2);
    if (R() < .30) pe(mist(4, 11, R()), mist(1.9, 3.6, R()), 0, -.4); if (R() < .10) pe(mist(4, 12, R()), mist(.55, 1.0, R()), R() < .5 ? 4 : 2, -.2);
    if (ab > .5 && R() < .04) { const [X, Z] = em(mist(4.5, 8, R())); poe(X, chao(X, Z) + mist(.5, 6, R()), Z, mist(.9, 1.7, R()), 10, 1, fr + (R() - .5) * .6); }
    if (R() < .55) pe(mist(9, 26, R()), mist(1.2, 2.6, R()), 6, -.2); if (R() < .16) pe(mist(12, 30, R()), mist(2.2, 4.2, R()), 0, -.4); if (R() < .017) pe(mist(.5, 3, R()), mist(.8, 1.35, R()), 8, .55, 1, ag + (R() - .3) * 1.1);
  }
  return new Float32Array(a);
}

// altura das copas numa grade de 12 m, para o voo nunca furar uma árvore
function alturas(a) { const g = new Map(); for (let i = 0; i < a.length; i += 8) { const e = a[i + 7], h = a[i + 1] + ALT[e] * a[i + 3] * a[i + 5], k = Math.round(a[i] / 12) * 4096 + Math.round(a[i + 2] / 12); if (!(g.get(k) > h)) g.set(k, h); } return (x, z, r = 2) => { let m = 0; const I = Math.round(x / 12), J = Math.round(z / 12); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) m = Math.max(m, g.get((I + i) * 4096 + J + j) || 0); return m; }; }
// rota sobre as copas: máximo móvel suavizado + folga
function rasante(H, xz, dur, folga) { const n = 160, m = Array.from({ length: n + 1 }, (_, i) => { const [x, z] = xz(i / n * (dur + 2) - 1); return H(x, z); }), d = m.map((_, i) => Math.max(...m.slice(Math.max(0, i - 9), i + 10))), s = d.map((_, i) => { let q = 0, w = 0; for (let j = -18; j <= 18; j++) { const k = Math.exp(-j * j / 90); q += k * d[limita(i + j, 0, n)]; w += k; } return q / w + folga; }); return (t) => { const u = limita((t + 1) / (dur + 2) * n, 0, n - .001), i = Math.floor(u); return mist(s[i], s[i + 1], u - i); }; }

export const NEB = `float ruV(vec3 q){ return textureLod(uRuido,q,0.).r; }
float densNeb(vec3 p){ float y=max(p.y-uNebY.w*smoothstep(150.,3000.,length(p.xz-uCam.xz))*18.,0.); float a=ruV(vec3(p.x*.0011+uTempo*.0012,.21,p.z*.0011)), b=ruV(vec3(p.x*.0046+uTempo*.004,p.y*.004+.4,p.z*.0046)), c=textureLod(uDet,vec3(p.x*.013+uTempo*.01,p.y*.016-uTempo*.003,p.z*.013),0.).g;
  float m=smoothstep(.36,.78,a*.62+b*.5)*(.35+1.1*smoothstep(.25,.75,c)); return uNebY.x*exp(-y/uNebY.y)*(.25+1.9*m)+uNebY.z*exp(-y/160.); }`;
export const VIS = `${G_SOMBRA} uniform vec4 uNebY; float visSol(vec3 p){ vec4 q=uSM1*vec4(p,1.); vec3 a=q.xyz*.5+.5; if(uSV.y>0.&&a.x>.004&&a.y>.004&&a.x<.996&&a.y<.996&&q.z<1.) return step(textureLod(uS1,a.xy,0.).r,q.z+uSV.y); q=uSM2*vec4(p,1.); a=q.xyz*.5+.5; if(uSV.z>0.&&a.x>.004&&a.y>.004&&a.x<.996&&a.y<.996&&q.z<1.) return step(textureLod(uS2,a.xy,0.).r,q.z+uSV.z); return 1.; }`;

// rio de água preta: ondulação curta (FFT, pista de ~300 m) só onde a rajada alcança, reflexo por raio, fundo de barro na beira, folhas à deriva
const LR = [17, 3.1], F_AGUA = `precision highp float; in vec3 vP; in float vM; out vec4 o; uniform sampler2D tRef,tS0,tS1; uniform samplerCube uAmb; uniform mat4 uMR; uniform vec3 uCam,uSolV,uSolE; uniform float uT,uVar[80]; uniform vec2 uPasso; ${G_SOMBRA}${G_VENTO}${G_ESTEIRA}
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 V=uCam-vP; float d=length(V); V/=d; vec2 p=vP.xz-vec2(0.,uT*1.1), wd=uVento.xy, wt=vec2(-wd.y,wd.x);   // correnteza de 1,1 m/s
  float r1=textureLod(tVento,p*vec2(.017,.0050),0.).r; vec4 r2=texture(tVento,p*vec2(.083,.031)+.3);
  float ex=smoothstep(.5,18.,vM), arr=ex*smoothstep(-.25,.60,rajada(vP.xz,uVT)*.75+(r1-.5)*1.9), fa=mix(.13,1.,arr);   // trechos lisos e arrepiados; a margem fica abrigada
  vec2 fx=dFdx(p),fy=dFdy(p); ${G_VARRE} vec4 s0=textureGrad(tS0,p/${LR[0]}.,fx/${LR[0]}.,fy/${LR[0]}.),s1=textureGrad(tS1,p/${LR[1]},fx/${LR[1]},fy/${LR[1]}); float ma=max(dot(fx,fx),dot(fy,fy)), l0=.5*log2(max(max(abs(fx.x*fy.y-fx.y*fy.x),ma/256.),1e-10)); vec2 var=vec2(0), lv=clamp(l0+vec2(${Math.log2(512 / LR[0])},${Math.log2(512 / LR[1])}),0.,8.99); for(int i=0;i<2;i++){ int a=i*10+int(lv[i]); var+=mix(vec2(uVar[a],uVar[a+40]),vec2(uVar[a+1],uVar[a+41]),fract(lv[i])); }
  vec2 q=p*vec2(.062,.028), e=vec2(.012,0.); vec2 red=vec2(texture(tVento,q+e.xy).g-texture(tVento,q-e.xy).g,texture(tVento,q+e.yx).g-texture(tVento,q-e.yx).g);   // redemoinhos rasos da correnteza
  vec4 es=esteira(vP.xz); vec2 sl=(s0.xy+s1.xy)*fa+red*.050*ex+es.xy; var=var*fa*fa+.000012+es.z*.02;
  // facetas menores que o pixel: uma inclinação sorteada por amostra
  float a1=fract(sIgn(gl_FragCoord.xy)+uSJ.x),a2=fract(sIgn(gl_FragCoord.yx+17.)+uSJ.y)*6.2831853; vec2 z=sqrt(-2.*log(max(a1,1e-4)))*vec2(cos(a2),sin(a2))*sqrt(var), sm=sl+wd*z.x+wt*z.y;
  vec3 n=normalize(vec3(-sm.x,1.,-sm.y)); float c=dot(n,V); if(c<.02){ n=normalize(n+V*(.03-c)); c=.02; } float F=.0204+.9796*pow(1.-c,5.);
  vec3 R=reflect(-V,n); R.y=abs(R.y)+.002; vec4 k=uMR*vec4(vP+R*(7.+1.5*max(vM,0.)),1.); vec4 rf=textureLod(tRef,clamp(k.xy/max(k.w,.01),.001,.999),0.); vec3 ceu=textureLod(uAmb,vec3(-R.x,R.y,R.z),.5).rgb, refl=rf.rgb+ceu*(1.-clamp(rf.a,0.,1.));
  // penumbra: o disco do sol (0,27° de raio) borra ~0,4 m a sombra de uma copa a 90 m; o brilho direto inclui as capilares que a malha não resolve
  float a3=fract(sIgn(gl_FragCoord.xy+61.)+uSJ.y)*6.2831853,a4=.42*sqrt(fract(sIgn(gl_FragCoord.yx+43.)+uSJ.x)); vec3 pT=normalize(vec3(uSolV.z,0.,-uSolV.x)); float sb=sombraSol(vP+(pT*cos(a3)+cross(pT,uSolV)*sin(a3))*a4); vec2 vs=var+vec2(.0007,.0005); vec3 H=normalize(V+uSolV); vec2 zh=H.xz/max(H.y,.02)+sl; zh=vec2(dot(zh,wd),dot(zh,wt)); float Fh=.0204+.9796*pow(1.-max(dot(V,H),0.),5.); float qb=Fh*exp(-.5*dot(zh*zh/vs,vec2(1)))/(6.2831853*sqrt(vs.x*vs.y))/(4.*max(V.y,.04)*pow(max(H.y,.1),4.)); vec3 br=uSolE*sb*.6*log(1.+qb/.6);
  // corpo: absorção por taninos (Beer–Lambert), fundo de barro visível só na beira
  vec3 cm=textureLod(uAmb,vec3(0.,1.,0.),6.).rgb, Ed=uSolE*sb*uSolV.y*.9+3.14159*cm; float h=max(vM,0.)*.30+.02, ct=sqrt(1.-(1.-V.y*V.y)/1.777); vec3 ab=vec3(.85,1.9,4.4);
  vec3 L=(vec3(.16,.105,.055)*(.5+.9*r2.b)*exp(-ab*h*(1.2+1./ct))+vec3(.0135,.0072,.0020)*(1.-exp(-ab*h*2.)))*Ed/3.14159*(1.-F)*.6, col=L+refl*F+br;
  // folhas e cisco juntos nas linhas em que a correnteza converge
  float li=smoothstep(.56,.70,textureLod(tVento,p*vec2(.050,.0040)+.6,0.).g+.12*(r2.b-.5)); vec2 g=p/.8, ce=floor(g); if(h1(ce)<.012+.15*li+.30*smoothstep(3.5,0.,vM)){ vec2 f=(fract(g)-.5)*.8-(vec2(h1(ce+3.1),h1(ce+7.7))-.5)*.5; float an=h1(ce+1.7)*6.2831853, t=mix(.045,.10,h1(ce+5.)); f=mat2(cos(an),sin(an),-sin(an),cos(an))*f; float m=smoothstep(1.,.75,length(f/vec2(t,t*.42))); vec3 cf=mix(vec3(.13,.075,.022),mix(vec3(.07,.10,.02),vec3(.26,.17,.04),h1(ce+9.)),h1(ce+2.)); col=mix(col,cf*Ed/3.14159+cm*.04,m); }
  col=mix(col,vec3(.55,.53,.47)*Ed/3.14159,clamp(es.z*smoothstep(.45,.8,r2.b+.35*r2.g)*.5,0.,.6)); o=vec4(col,0.); }`;

const LUZ = { sol: dirSol(9.5, -21), E: V(20, 18.6, 16.6), mie: 2.2, nv: [[1.6, 4.2, .34, 1], [2, 0, 5, 1.1], [.9, 0, 0, 1]] };
export const PLANOS = {
  dossel: {   // rente às copas, câmera atrás e acima; o rio aparece à frente
    ...LUZ, ob: 1 / 90, imagem: { expo: .7, contraste: 1.24, satur: 1.18, bloom: .06 }, neb: [.0022, 13, .00010, 1], dur: 8, pot: .9, farol: 0,
    prep: (P, H) => { P.x = curva([[0, 250], [3, 200], [6, 120], [8, 66]]); P.z = (t) => 330 - 92 * t; P.y = rasante(H, (t) => [P.x(t), P.z(t)], 8, 9); P.rl = curva([[0, .05], [2.2, .3], [4.4, .42], [6.6, -.1], [8, -.32]]); },
    nave: (t, P) => V(P.x(t), P.y(t), P.z(t)), rol: (t, P) => P.rl(t),
    cam: (t, n, P) => { const k = suave(0, 8, t); return { p: V(P.x(t - .4) + mist(17, -13, k), P.y(t - .3) + mist(15, 8, k), n.p.z + mist(46, 37, k)), a: n.p.clone().add(V(mist(-10, 2, k), mist(-3, 1, k), -40)), fov: mist(50, 46, k) }; },
  },
  rio: {   // dentro da cabine, a poucos metros da água
    ...LUZ, cabine: true, refl: 1, ob: 1 / 90, imagem: { expo: .8, contraste: 1.22, satur: 1.18, bloom: .06 }, neb: [.0016, 11, .0001, 1], dur: 8,
    pos: (t) => { const z = -330 - 78 * t; return V(rio(z) * .82 + rio(z - 50) * .18, 9.5 - 2.6 * suave(0, 3, t) + .4 * Math.sin(t * 1.1), z); }, rol: (t) => { const z = -330 - 78 * t; return limita(-(rio(z + 34) - 2 * rio(z) + rio(z - 34)) * .062, -.62, .62); },
    olha: (t) => [limita((rio(-330 - 78 * t - 150) - rio(-330 - 78 * t)) * -.0011, -.2, .2), -.10, 0], fov: 62, trem: .5, est: (t, k) => ({ pot: .78, lugar: 'Amazônia', rota: { lon: -58, lat: -6, graus: 17, nlon: -60.4, nlat: -2.9 } }),
  },
  espelho: {   // ao lado do motor, com o rio espelhado passando atrás
    ...LUZ, refl: 1, ob: 1 / 100, imagem: { expo: .74, contraste: 1.24, satur: 1.18, bloom: .06 }, neb: [.0026, 13, .0001, 1], dur: 8, pot: 1,
    nave: (t) => { const z = -980 - 74 * t; return V(rio(z) * .8 + rio(z - 60) * .2, 7.4 + .4 * Math.sin(t * .9), z); }, rol: (t) => { const z = -980 - 74 * t; return limita(-(rio(z + 34) - 2 * rio(z) + rio(z - 34)) * .05, -.5, .5); },
    cam: (t, n) => { const k = suave(0, 8, t), l = V(-n.d.z, 0, n.d.x).normalize(); return { p: n.p.clone().addScaledVector(n.d, mist(-31, -20, k)).addScaledVector(l, mist(-9, -21, k)).add(V(0, mist(3.2, 1.4, k), 0)), a: n.p.clone().addScaledVector(n.d, mist(9, -3, k)).add(V(0, .4, 0)), fov: mist(42, 38, k) }; },
  },
};
export async function cria(f) {
  const nuc = f.nuc; f.so ??= new (await import('../sombra.js')).Sombras(nuc);
  const b = await base(f, { comp: { nuvens: true, passosNuv: 200, neblina: NEB, sombraSol: VIS, passosNeb: 26, uniforms: { ...f.so.uni, uNebY: u(new THREE.Vector4(.004, 18, .0001, 1)) } }, cubo: 512, far: 60000 }), { camera, cena, q, nave } = b;
  const arv = planta(), H = alturas(arv), mata = await Mata.cria(nuc, f.so, arv, { vento: { U10: 7, dir: Math.PI } }); await b.prepCabine(); cena.add(mata.obj); q.uAO.value.set(0, 1); q.uChao.value.set(.018, .03, .01); q.uNeb.value.set(0, 1, 9000, .72); q.uNebCor.value.set(.97, .98, 1);
  // terreno
  const T = (d, k, s) => textura(`assets/tex/${d}/${k}.jpg`, nuc, { srgb: s }), [mC, mN, bC, bN, aC] = await Promise.all([T('forest_ground_04', 'diffuse', true), T('forest_ground_04', 'nor_gl'), T('brown_mud_rocks_01', 'diffuse', true), T('brown_mud_rocks_01', 'nor_gl'), T('aerial_beach_01', 'diffuse', true)]);
  const mt = remenda(new THREE.MeshStandardMaterial({ roughness: .95 }), f.so, { chave: 'solo', uniforms: { mC: u(mC), mN: u(mN), bC: u(bC), bN: u(bN), aC: u(aC) }, vtxCab: 'in float aM; out float vM;', vtx: 'vM=aM;', cab: 'in float vM; uniform sampler2D mC,mN,bC,bN,aC;',
    cor: 'float kB=smoothstep(9.,2.,vM); vec2 uvS=vPW.xz*.22; diffuseColor.rgb=mix(texture(mC,uvS).rgb*vec3(.34,.40,.20),mix(texture(bC,uvS*.8).rgb*.8,texture(aC,uvS*.3).rgb,smoothstep(.45,.7,texture(aC,vPW.xz*.004).g)*.6),kB)*mix(.35,1.,smoothstep(-.2,1.2,vPW.y));',
    norm: '{ vec3 n1=mix(texture(mN,vPW.xz*.22).xyz,texture(bN,vPW.xz*.176).xyz,smoothstep(9.,2.,vM))*2.-1.; vec3 w=normalize((vec4(normal,0.)*viewMatrix).xyz+vec3(n1.x,0.,-n1.y)*.8); normal=normalize(mat3(viewMatrix)*w); }', rug: 'roughnessFactor=mix(.95,.35,smoothstep(1.,.1,vPW.y));', ao: '{ float kM=smoothstep(16.,2.,vM); reflectedLight.indirectDiffuse*=mix(vec3(.050,.075,.028),vec3(.9),kM); reflectedLight.indirectSpecular*=mix(.04,1.,kM); }' });
  { const nx = 700, nz = 1100, P = new Float32Array((nx + 1) * (nz + 1) * 3), M = new Float32Array((nx + 1) * (nz + 1)), I = new Uint32Array(nx * nz * 6); for (let j = 0, k = 0; j <= nz; j++) { const s = j / nz, Z = 700 - (s < .75 ? s / .75 * 4600 : 4600 + (s - .75) * 4 * 7600); for (let i = 0; i <= nx; i++, k++) { const a = i / nx * 2 - 1, X = rio(limita(Z, -6000, 700)) + (Math.abs(a) < .6 ? a / .6 * 170 : Math.sign(a) * (170 + ((Math.abs(a) - .6) / .4) ** 2 * 6800)), d = margem(X, Z); P[k * 3] = X; P[k * 3 + 1] = chao(X, Z, d); P[k * 3 + 2] = Z; M[k] = d; } } for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; I[k++] = a; I[k++] = a + 1; I[k++] = c; I[k++] = a + 1; I[k++] = c + 1; I[k++] = c; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aM', new THREE.BufferAttribute(M, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); mt.side = THREE.DoubleSide; b.solo = new THREE.Mesh(g, mt); b.solo.frustumCulled = false; b.solo.renderOrder = 6; cena.add(b.solo); }
  // rio com reflexo desenhado de verdade (câmera espelhada)
  const rf = nuc.rt(2048, 1152, { depthBuffer: true }), cR = new THREE.PerspectiveCamera(), on = Oceano.nucleoOndas(nuc, { vento: 3.6, dir: Math.PI, fetch: 300, L: LR, semente: 9, prof: 5 });
  const uA = { ...f.so.uni, ...mata.vento.uni, tRef: u(rf.texture), uAmb: u(b.amb.cubo.texture), uMR: u(new THREE.Matrix4()), uCam: u(V(0, 0, 0)), uSolV: u(b.sol), uSolE: u(b.solE), uNav: u(new THREE.Vector4()), uNavD: u(new THREE.Vector4(0, -1, 75, 5)), uT: u(0), uPasso: u(new THREE.Vector2()), tS0: u(on.fim[0].textures[1]), tS1: u(on.fim[1].textures[1]), uVar: u(on.varia) };
  // faixa de água que acompanha o rio, com a distância à margem em cada vértice
  const ga = new THREE.BufferGeometry(); { const nx = 30, nz = 1900, P = [], M = [], I = []; for (let j = 0; j <= nz; j++) { const Z = 700 - (j < 1500 ? j * 3.6 : 5400 + (j - 1500) * 16), h = Math.sqrt(1 + drio(Z) ** 2); for (let i = 0; i <= nx; i++) { const X = rio(Z) + (i / nx * 2 - 1) * (larg(Z) + 17) * h; P.push(X, 0, Z); M.push(-margem(X, Z)); if (j < nz && i < nx) { const a = j * (nx + 1) + i, c = a + nx + 1; I.push(a, a + 1, c, a + 1, c + 1, c); } } } ga.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ga.setAttribute('aM', new THREE.Float32BufferAttribute(M, 1)); ga.setIndex(I); }
  const agua = new THREE.Mesh(ga, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: uA, vertexShader: 'in float aM; out vec3 vP; out float vM; void main(){ vP=position; vM=aM; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: F_AGUA })); agua.frustumCulled = false; agua.renderOrder = 7; cena.add(agua); b.agua = agua;
  const bor = new Tufos(nuc, f.ceu, b.luz, 9000, { tipo: 1 });
  camera._reversedDepth = cR._reversedDepth = nuc.r.capabilities.reversedDepthBuffer;   // sem isto o three refaz a projeção do reflexo no primeiro uso (r188) e o primeiro quadro sai diferente
  const plano = [new THREE.Plane(V(0, 1, 0), -.02)], M05 = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, 1, 0, 0, 0, 0, 1);
  b.reflexo = () => { // posição e orientação espelhadas em y=0
    const e = camera.matrixWorld.elements; cR.projectionMatrix.copy(camera.projectionMatrix); cR.projectionMatrixInverse.copy(camera.projectionMatrixInverse); cR.near = camera.near; cR.far = camera.far;
    const fr = V(-e[8], e[9], -e[10]), up = V(e[4], -e[5], e[6]).negate(); const p = V(e[12], -e[13], e[14]); cR.matrixAutoUpdate = false; const Z = fr.clone().negate(), X = V(e[0], -e[1], e[2]).negate(), Y = Z.clone().cross(X).normalize(); cR.matrix.makeBasis(X, Y, Z).setPosition(p); cR.matrixWorld.copy(cR.matrix); cR.matrixWorldInverse.copy(cR.matrix).invert(); cR.matrixWorldAutoUpdate = false;
    uA.uMR.value.copy(M05).multiply(cR.projectionMatrix).multiply(cR.matrixWorldInverse);
    const r = nuc.r; agua.visible = false; const cg = f.cab?.grupo, cv = cg?.visible; if (cg) cg.visible = false; r.clippingPlanes = plano; mata.uCorte.value = -.02; r.setRenderTarget(rf); r.setClearColor(0, 0); r.clear(true, true, false); r.render(cena, cR); r.clippingPlanes = []; mata.uCorte.value = -1e5; agua.visible = true; if (cg) cg.visible = cv;
  };
  b.PLANOS = PLANOS; b.plano = 'dossel'; b.mata = mata; const cs = new THREE.PerspectiveCamera();
  const poeNave = (t) => { const P = b.P, p = P.nave(t, P), d = P.nave(t + .04, P).sub(p).normalize(); nave.grupo.position.copy(p); aponta(nave.grupo, V(d.x, d.y + (P.arf || .02), d.z).normalize(), P.rol ? P.rol(t, P) : 0); nave.grupo.updateMatrixWorld(true); return { p, d }; };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = P.imagem; nuc.obturador = P.ob; if (P.prep && !P.ok) { P.ok = true; P.prep(P, H); } b.poeSol(P.sol, P.E, P.mie, 60); mata.uSolE.value.copy(b.solE); mata.uSolV.value.copy(b.sol); mata.tempo(t + 40);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]); q.uNebY.value.fromArray(P.neb);
    if (b.chaveAmb !== b.plano) { const v = f.so.uni.uSV.value, w = v.clone(); v.multiplyScalar(0); q.uTempo.value = 0; q.uAmbCima.value.set(1.2, 2, 4); q.uAmbBaixo.value.set(.4, .6, 1.2); b.ambiente(V(0, 40, 0), b.plano, .3); v.copy(w); }   // céu capturado sempre do mesmo estado: o quadro sai igual sozinho ou em sequência
    uA.uAmb.value = b.amb.cubo.texture; bor.uni.uSolE.value.copy(b.solE); bor.uni.uAmb.value.copy(b.amb.cima).multiplyScalar(1.1); bor.uni.uSuave.value = .35;
    let n; if (P.cabine) { const k = b.poeCabine(t, 0, P); n = b.n = { p: k.p, d: k.d }; b.sombraCabine(); b.telasCabine(t, P); } else { b.verNave(); n = b.n = poeNave(t); b.sombraNave(16); }
    q.uAO.value.set(P.cabine ? 1 : 0, P.cabine ? .1 : 1); const foco = n.p.clone().addScaledVector(n.d, 60);
    cs.position.copy(n.p); mata.uSopro.value.w = 0; mata.escolhe(cs, null, 0, { c: foco, r: 520 }, 1.6); f.so.faz(1, mata.somb, V(foco.x, 20, foco.z), b.sol, 210, 2600, { simples: false, vies: .00016 });
    mata.escolhe(cs, null, 0, { c: foco, r: 5200 }, 2.4); f.so.faz(2, mata.somb, V(foco.x, 30, foco.z - 900), b.sol, 1500, 9000, { simples: false, vies: .00024 });
  };
  b.atualiza = (t, i) => {
    const P = b.P; if (P.cabine) { const k = b.poeCabine(t, i, P); b.n = { p: k.p, d: k.d }; return; }
    const n = b.n = poeNave(t); nave.estado({ t, empuxo: P.pot, farol: P.farol || 0 }); b.jatos.estado({ t, pot: P.pot, abertura: .55, pres: 1 });
    const c = P.cam(t, n, P); camera.position.copy(c.p); camera.up.set(0, 1, 0); camera.lookAt(c.a); camera.fov = c.fov; camera.rotateZ((c.rola || 0) + tremor(t * .8, 1) * .006); camera.rotateX(tremor(t, 2) * .003); camera.updateMatrixWorld();
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => {
    pre(t, i, N, n); b.solVe = 0; b.vis = 1; mata.tempo(t + 40); const alt = b.n.p.y, a = limita(1 - (alt - 34) / 30); mata.uSopro.value.set(b.n.p.x, alt, b.n.p.z, a * 1.5); mata.uSoproV.value.set(b.n.d.x, b.n.d.y, b.n.d.z, 85);
    on.ondas(t + 30); const h = Math.hypot(b.n.d.x, b.n.d.z), dir = [b.n.d.x / h, b.n.d.z / h], fo = limita(1 - (alt - 5) / 16); uA.uT.value = t; uA.uCam.value.setFromMatrixPosition(camera.matrixWorld); uA.uNav.value.set(b.n.p.x, alt, b.n.p.z, fo); uA.uNavD.value.set(dir[0], dir[1], 75, 4.5); uA.uPasso.value.set(...dir).multiplyScalar(80 * b.P.ob / N);
    if (b.P.cabine || fo <= 0) bor.limpa(); else borrifo(bor, t, { nave: (q) => b.P.nave(q, b.P), dir, vel: 74, forca: fo, ar: [-1.5, 0], passo: b.P.ob / N, nevoa: .03 }); bor.pronto(n, camera, b.sol);
    mata.escolhe(camera, mata.frustum(camera), i); if (i % (b.P.refl || 4) === 0) b.reflexo(); if (b.P.cabine) { b.solVe = 1; b.ligaCabine(); b.bri.limpa(); b.bri.pronto(n, camera); } else b.luzesNave();
  };
  return b;
}