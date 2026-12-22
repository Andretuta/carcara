// Carro visto de perto na avenida: carroceria numa casca contínua (normais lisas), com vidros, vincos, faróis, lanternas e placa pintados no shader; rodas, retrovisores e sombra de contato à parte.
// Eixos do carro: −z = frente, y = altura a partir do asfalto. aS: 0..9 carroceria (do assoalho ao teto), 20+raio rodas, 30 retrovisor, 40 sombra.
import { THREE, curva, mist, suave } from './nucleo.js';
const topo = curva([[-2.12, .50], [-2.08, .62], [-1.95, .71], [-1.5, .80], [-1.0, .90], [-.86, .945], [-.34, 1.345], [-.05, 1.415], [.35, 1.43], [.85, 1.39], [1.04, 1.335], [1.52, 1.045], [1.72, 1.005], [2.0, .985], [2.08, .93], [2.14, .60]]),
  cinta = curva([[-2.12, .49], [-2.0, .64], [-1.5, .74], [-.9, .84], [0, .885], [1, .915], [1.7, .93], [2.0, .915], [2.1, .82], [2.14, .58]]), larg = curva([[-2.12, .52], [-2.05, .66], [-1.85, .76], [-1.4, .82], [-.6, .845], [.6, .845], [1.5, .81], [1.95, .75], [2.08, .68], [2.14, .56]]),
  fundo = curva([[-2.12, .42], [-2.05, .30], [-1.8, .22], [0, .20], [1.8, .24], [2.05, .34], [2.14, .45]]), teto = curva([[-2.12, .5], [-.95, .74], [-.3, .60], [.3, .585], [.95, .575], [1.6, .69], [2.14, .5]]);
const secao = (z) => { const y0 = fundo(z), w = larg(z), b = cinta(z), t = Math.max(topo(z), b + .01), d = t - b, r = Math.min(teto(z), w * .93), g = suave(.08, .30, d), m = (a, c) => [mist(a[0], c[0], g), mist(a[1], c[1], g)];
  return [[0, y0], [.8 * w, y0], [w * .985, y0 + .07], [w + .03, mist(y0, b, .62)], [w, b], m([w - .05, b + .45 * d], [w - .045, b + .035]), m([w * .8, b + .72 * d], [r + .035, t - .15]), m([w * .62, b + .86 * d], [r - .04, t - .055]), m([w * .34, b + .96 * d], [r * .55, t - .012]), [0, t]]; };

// a luz do ambiente é medida acima dos prédios: no fundo da rua o céu baixo fica tapado, e a lataria não pode espelhar o pôr do sol
export const AO_RUA = `{ vec3 nM=inverseTransformDirection(normal,viewMatrix), rM=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix); reflectedLight.indirectSpecular*=mix(.07,1.,smoothstep(.10,.80,rM.y)); reflectedLight.indirectDiffuse*=mix(.34,.9,smoothstep(-.3,.9,nM.y)); }`;

export function geoCarro() {
  const P = [], S = [], I = [], NZ = 72, K = 4, M = 9 * K * 2, cr = (a, b, c, d, f) => .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);
  for (let i = 0; i <= NZ; i++) { const z = mist(-2.12, 2.14, .5 - .5 * Math.cos(Math.PI * i / NZ)), q = secao(z), at = (k) => (k < 0 ? [-q[-k][0], q[-k][1]] : k > 9 ? [-q[18 - k][0], q[18 - k][1]] : q[k]);
    for (let j = 0; j < M; j++) { const s = (j <= M / 2 ? j : M - j) / K, k = Math.min(8, Math.floor(s)), f = s - k, [a, b, c, d] = [k - 1, k, k + 1, k + 2].map(at); P.push((j <= M / 2 ? 1 : -1) * cr(a[0], b[0], c[0], d[0], f), cr(a[1], b[1], c[1], d[1], f), z); S.push(s); } }
  for (let i = 0; i < NZ; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; I.push(a, b, a + M, b, b + M, a + M); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); g.computeVertexNormals();
  const N = Array.from(g.attributes.normal.array), malha = (geo, aS) => { const k = P.length / 3, p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); S.push(aS(i)); } for (const i of geo.index.array) I.push(i + k); };
  for (const [i, nz] of [[0, -1], [NZ, 1]]) { const k = P.length / 3; for (let j = 0; j < M; j++) { P.push(...P.slice((i * M + j) * 3, (i * M + j) * 3 + 3)); N.push(0, 0, nz); S.push(3); } for (let j = 1; j < M - 1; j++) nz < 0 ? I.push(k, k + j + 1, k + j) : I.push(k, k + j, k + j + 1); }
  const perfil = [[0, .055], [.055, .06], [.06, .045], [.185, .05], [.2, .085], [.214, .098], [.288, .104], [.314, .088], [.322, .05], [.322, -.07], [.3, -.1]], roda = new THREE.LatheGeometry(perfil.map(([r, x]) => new THREE.Vector2(r, x)), 40); roda.rotateZ(-Math.PI / 2);   // eixo em +x
  for (const s of [1, -1]) for (const z of [-1.3, 1.32]) { const r = roda.clone(); if (s < 0) r.rotateY(Math.PI); r.translate(s * .757, .322, z); malha(r, (i) => 20 + perfil[i % perfil.length][0]); }
  for (const s of [1, -1]) malha(new THREE.SphereGeometry(1, 14, 10).scale(.105, .072, .055).translate(s * .925, .955, -.6), () => 30);
  malha(new THREE.PlaneGeometry(2.3, 5.2).rotateX(-Math.PI / 2).translate(0, .014, 0), () => 40);
  const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); o.setIndex(I); return o;
}

export const TINTA_CARRO = {
  chave: 'carroPerto',
  vtxCab: 'in vec4 iA,iB; in float aS; out float vS; flat out vec3 vC; flat out float vR;',
  vtx: `vS=aS; vC=iB.xyz; vR=iB.w; vec3 pc=position; if(iB.w>.86&&(aS<10.||aS==30.)) pc.y+=max(0.,pc.y-.55)*.24; float ca=cos(iA.w),sa=sin(iA.w); transformed=vec3(ca*pc.x+sa*pc.z,pc.y,-sa*pc.x+ca*pc.z)+iA.xyz; vNormal=normalize(mat3(viewMatrix)*vec3(ca*normal.x+sa*normal.z,normal.y,-sa*normal.x+ca*normal.z));`,
  cab: `in float vS; flat in vec3 vC; flat in float vR; uniform float uT; vec3 gEm=vec3(0.); float gRu=.24, gMe=.25;
    float deg(float a){ float w=fwidth(a)*.7+1e-5; return smoothstep(-w,w,a); } float lin(float d,float w){ return deg(w-abs(d)); } float cx(vec2 p,vec2 c,vec2 m){ vec2 d=m-abs(p-c); return deg(min(d.x,d.y)); }`,
  cor: `{ vec3 c=vC; float x=abs(vPO.x), y=vPO.y, z=vPO.z, s=vS;
    if(s<10.){
      float ar=min(length(vec2(z+1.3,y-.33)),length(vec2(z-1.32,y-.33))); if(x>.5&&ar<.37&&s>.9&&s<4.95) discard;
      float la=deg(min(min(s-5.05,6.05-s),min(z+.68,1.24-z-(y-.95)*.5))), pa=deg(min(s-7.05,min(z+.84,-.31-z))), tr=deg(min(s-7.1,min(z-1.06,1.49-z)));
      float mo=max(deg(min(min(s-4.93,6.2-s),min(z+.72,1.28-z-(y-.95)*.5))),max(deg(min(s-6.85,min(z+.875,-.285-z))),deg(min(s-6.95,min(z-1.02,1.53-z)))));
      float vi=max(la*(1.-lin(z-.22,.035))*(1.-lin(z-.98,.012)),max(pa,tr)), fr=step(z,-1.75), tz=step(1.85,z);
      float vn=step(2.1,s)*step(s,4.93)*max(lin(z+.68,.005),max(lin(z-.22,.005),lin(z-1.03,.005)))*step(.33,y); vn=max(vn,step(s,4.93)*step(2.1,s)*lin(y-.33,.005)*step(abs(z),1.0)); vn=max(vn,step(4.95,s)*max(step(z,-.88)*lin(x-.69,.005),lin(z+.885,.007))); vn=max(vn,tz*step(5.,s)*lin(z-1.60,.005)); vn=max(vn,(tz+fr)*lin(y-.575,.004)*step(x,.8));
      c*=1.-.92*vn; float ma=cx(vec2(z,y),vec2(.09,.80),vec2(.085,.013))+cx(vec2(z,y),vec2(.90,.82),vec2(.085,.013)); c=mix(c,vec3(.05),ma*step(3.,s)*step(s,4.9)*.8);
      float pl=max(deg(.285-y),max(fr*max(cx(vec2(x,y),vec2(0.,.36),vec2(.55,.055)),cx(vec2(x,y),vec2(0.,.545),vec2(.36,.028))),tz*cx(vec2(x,y),vec2(0.,.36),vec2(.62,.07)))); c=mix(c,vec3(.012)+.05*step(.6,fract(y*45.))*fr*step(x,.36),pl); gRu=mix(gRu,.6,pl); gMe*=1.-pl;
      float fa=fr*cx(vec2(x,y-.10*(x-.6)),vec2(.63,.645),vec2(.165,.05)); c=mix(c,vec3(.30),fa); gRu=mix(gRu,.08,fa); gEm+=fa*vec3(1.,.95,.87)*(.25+9.*exp(-dot(vec2(x-.60,y-.645),vec2(x-.60,y-.645))/.0009));
      float ln=tz*cx(vec2(x,y),vec2(.63,.775),vec2(.17,.068)), re=ln*cx(vec2(x,y),vec2(.55,.735),vec2(.05,.018)); c=mix(c,mix(vec3(.30,.008,.008),vec3(.5),re),ln); gRu=mix(gRu,.1,ln); gEm+=ln*(1.-re)*vec3(1.,.035,.02)*(.35+2.6*exp(-dot(vec2((x-.67)*.6,y-.79),vec2((x-.67)*.6,y-.79))/.0011));
      float pc=max(fr*cx(vec2(x,y),vec2(0.,.465),vec2(.2,.045)),tz*cx(vec2(x,y),vec2(0.,.715),vec2(.2,.062))); c=mix(c,y>.755&&tz>.5?vec3(.02,.06,.32):vec3(.62)*(1.-.85*step(.45,fract(vPO.x*17.+.2))*step(abs(y-(tz>.5?.70:.462)),.024)*step(x,.17)),pc); gRu=mix(gRu,.5,pc); gMe*=1.-pc;
      c=mix(c,vec3(.010),mo); gRu=mix(gRu,.45,mo); gMe*=1.-mo; c=mix(c,vec3(.012,.015,.017),vi); gRu=mix(gRu,.035,vi);
      if(!gl_FrontFacing){ c=vec3(.003); gRu=1.; gMe=0.; gEm=vec3(0.); }
    } else if(s<25.){ float r=s-20., a=atan(y-.322,z-(z<0.?-1.3:1.32))+uT*27.*sign(vPO.x)+vR*40.; if(r>.2){ c=vec3(.016)*(1.+.5*lin(r-.25,.004)); gRu=.88; gMe=0.; } else { float ra=smoothstep(.15,.55,cos(a*5.)+.35*r/.2); c=mix(vec3(.012),vec3(.50,.51,.52),r<.055||r>.178?1.:ra); gRu=.32; gMe=.55; } }
    else if(s>35.){ vec2 q=max(abs(vPO.xz)-vec2(.62,1.75),0.)/vec2(.5,.8); float a=.93*pow(max(1.-length(q),0.),1.6); if(a<=fract(52.9829189*fract(dot(gl_FragCoord.xy+floor(fract(uT*977.13)*64.)*5.588238,vec2(.06711056,.00583715))))) discard; c=vec3(.003); gRu=1.; gMe=0.; }
    diffuseColor.rgb=c; }`,
  rug: 'roughnessFactor=gRu; metalnessFactor=gMe;', emi: 'totalEmissiveRadiance+=gEm;', ao: AO_RUA,
};
