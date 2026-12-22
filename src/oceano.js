// Água por FFT em cascatas de 512²: espectro de Elfouhaily (pico JONSWAP pela pista) fechado em Cox–Munk, fundo finito (TMA), rajadas, espuma de Monahan, esteira da nave, cáusticas e recife.
import { THREE, passeMat, u, semente, textura, limita, suave } from './nucleo.js';
import { G_ATM, G_LUZSOL } from './ceu.js';
import { G_SOMBRA } from './sombra.js';
import { Vento, G_VENTO, mar as atrito } from './vento.js';

const N = 512, G = 9.81, L = [907, 191, 36, 6], KM = 370;   // KM: número de onda em que tensão superficial e gravidade se igualam (rad/m)
const F_INI = `precision highp float; uniform sampler2D h0; uniform float t,L,prof; layout(location=0) out vec4 a; layout(location=1) out vec4 b; in vec2 vUv;
vec2 m(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec2 n=vec2(q); n-=step(256.,n)*512.; vec2 k=n*6.28318530718/L; float kl=max(length(k),1e-6); vec4 h=texelFetch(h0,q,0);
  // ω² = gk(1+k²/km²)·tanh(kh); a onda anda para onde o vento sopra. TMA (Bouws 1985): fundo raso corta a energia das ondas longas
  float w=sqrt(9.81*kl*(1.+kl*kl/136900.)*tanh(min(kl*prof,20.))), oh=w*sqrt(prof/9.81), fi=oh<1.?.5*oh*oh:oh<2.?1.-.5*(2.-oh)*(2.-oh):1.; vec2 e=vec2(cos(w*t),-sin(w*t)); vec2 H=(m(h.xy,e)+m(h.zw,vec2(e.x,-e.y)))*sqrt(fi); vec2 iH=vec2(-H.y,H.x); vec2 u=k/kl;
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
// espuma: nasce onde o jacobiano dobra a crista e decai com e-folding de 3,85 s (Monahan); acima de ~0,7 ainda é crista quebrando (idade < 1 s)
const F_ESP = `precision highp float; uniform sampler2D ta,tb,ant; uniform float ch,lim,gan,dec; in vec2 vUv; out vec4 o;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 B=texelFetch(tb,q,0); float Jc=texelFetch(ta,q,0).w; float J=(1.+ch*B.z)*(1.+ch*B.w)-ch*ch*Jc*Jc, n=clamp((lim-J)*gan,0.,1.); o=vec4(max(texelFetch(ant,q,0).r*dec,n),0.,0.,1.); }`;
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

// clarão dos dois jatos na água: o raio refletido contra o eixo de cada chama, borrado pela rugosidade, e a luz que chega espalhada. uChP: centro e raio; uChL: meia distância entre os motores; uChE: meio comprimento; uChC: radiância (base.js, b.chama)
export const uChama = () => ({ uChP: u(new THREE.Vector4(0, 0, 0, 1)), uChL: u(new THREE.Vector3()), uChE: u(new THREE.Vector3(0, 0, 1)), uChC: u(new THREE.Vector3()) });
export const G_CHAMA = `uniform vec4 uChP; uniform vec3 uChL,uChE,uChC;
void chamaAgua(vec3 P,vec3 N,vec3 R,float sg,out vec3 esp,out vec3 dif){ esp=vec3(0); dif=vec3(0); if(uChC.r+uChC.b<=0.) return; float c=dot(uChE,uChE),r2=uChP.w*uChP.w,e=0.,f=0.;
  for(int i=0;i<2;i++){ vec3 A=uChP.xyz+uChL*(i==0?-1.:1.)-P; float b=dot(R,uChE),k=clamp((b*dot(R,A)-dot(uChE,A))/max(c-b*b,1e-3),-1.,1.); vec3 Q=A+uChE*k; float t=dot(R,Q),d2=dot(Q,Q),w2=r2*(1.-.35*k)+3.*sg*sg*d2; if(t>0.) e+=exp(-(d2-t*t)/w2)*r2/w2*(1.-.55*k); float a2=dot(A,A); f+=max(dot(N,A),0.)/sqrt(a2)*4.*uChP.w*sqrt(c)/(a2+c); }
  esp=uChC*e; dif=uChC*f; }`;
// passagem da nave rente à água. uNav: posição e força; uNavD: direção do voo no plano xz, velocidade, meia largura do jato. Devolve inclinação (xy), agitação (z) e altura (w)
export const G_ESTEIRA = `uniform vec4 uNav,uNavD;
vec4 esteira(vec2 p){ if(uNav.w<=0.) return vec4(0); vec2 D=uNavD.xy,L=vec2(-D.y,D.x),e=p-uNav.xz; float at=-dot(e,D),la=dot(e,L),a=abs(la),ta=max(at,0.)/uNavD.z,w=uNavD.w+.10*max(at,0.);   // jato turbulento abre ~0,1 m por metro
  float k=uNav.w*smoothstep(-4.,9.,at)*exp(-ta/3.6), f=2.6*(a-w)-5.05*ta, en=exp(-pow((a-w-.97*ta)/(1.7+.9*ta),2.))+.5*exp(-pow((a-w*.5)/(w*.35),2.));   // ondas soltas pela borda: ω²=gk (λ=2,4 m), grupo a meia velocidade de fase
  float R2=uNavD.w*uNavD.w*2.2, h=-.13*uNav.w*exp(-dot(e,e)/R2);   // depressão Δh = Δp/ρg
  return vec4(L*sign(la)*cos(f)*.17*en*k-2.*h*e/R2,k*exp(-pow(a/w,4.)),h); }
// nave no espelho da água: o raio refletido sobe até o plano das asas e cai dentro ou fora da planta dela, com a borda borrada pela rugosidade
float naveAgua(vec3 P,vec3 R,float sg){ float h=uNav.y-P.y; if(h<=0.||R.y<.02) return 0.; float s=h/R.y,b=.15+1.6*sg*s; vec2 e=P.xz+R.xz*s-uNav.xz; float z=-dot(e,uNavD.xy),x=abs(dot(e,vec2(-uNavD.y,uNavD.x))); if(abs(z)>12.3+b||x>8.5+b) return 0.;
  float w=z<.8?1.8*smoothstep(-12.3,-3.5,z):z<6.1?mix(3.95,8.5,(z-.8)/5.3):z<8.2?8.5:mix(8.5,3.9,min((z-8.2)/1.7,1.)); return clamp(.5+(w-x)/b*.5,0.,1.)*clamp(.5+(12.3-abs(z))/b*.5,0.,1.); }
`;

// filtro do obturador: entre duas amostras o pixel varre uPasso metros de água; o eixo mais alinhado cresce esse tanto, senão a onda curta aparece repetida N vezes
export const G_VARRE = `if(abs(dot(fx,uPasso))*length(fy)>abs(dot(fy,uPasso))*length(fx)) fx+=2.*uPasso*sign(dot(fx,uPasso)); else fy+=2.*uPasso*sign(dot(fy,uPasso));`;

// espuma na superfície. Nasce cheia na crista e, ao envelhecer, abre furos e vira renda (o acumulado decai em 3,85 s); faixas ao longo do vento (Langmuir). Devolve cobertura, frescor e acumulado
const G_ESPUMA = `uniform sampler2D tE,tEspuma; uniform vec4 uEsp;
vec3 espumaMar(vec2 x,vec2 wd,float lav,vec2 fx,vec2 fy){ vec3 e=vec3(textureGrad(tE,x/L0,fx/L0,fy/L0).r,textureGrad(tE,x/L1,fx/L1,fy/L1).g,textureGrad(tE,x/L2,fx/L2,fy/L2).b), t1=textureGrad(tEspuma,x/7.3,fx/7.3,fy/7.3).rgb, t2=textureGrad(tEspuma,x.yx/19.7+.3,fx.yx/19.7,fy.yx/19.7).rgb; vec2 q=vec2(dot(x,wd),dot(x,vec2(-wd.y,wd.x)));
  float fai=smoothstep(.35,.70,texture(tEspuma,q/vec2(420.,38.)).b), mac=texture(tEspuma,x/640.).b, fino=textureGrad(tEspuma,x/2.3,fx/2.3,fy/2.3).r, ru=t2.b-.5+(t1.b-.5)*.6;
  float re=max(max(e.x*(.62+ru*1.5),e.y*(.92+ru*1.2)),e.z*(.70+ru))*mix(.80,1.15,fai)+uEsp.w*.30*fai*smoothstep(.42,.75,mac)+lav*(.35+.5*fai);
  float r2=clamp(re,0.,1.1), c=r2*1.12, renda=smoothstep(.20,.46,t1.r*.62+t2.r*.26+fino*.34), viva=smoothstep(.72,1.,r2+ru*.25);
  float med=.27*smoothstep(0.,.32,c)+.49*max(c-.3,0.)+.25*smoothstep(.95,1.25,c), lon=smoothstep(.2,2.,max(length(fx),length(fy)));   // ao longe a renda não se resolve: vale a cobertura média dela (medida na textura)
  return vec3(mix(smoothstep(1.-c,1.30-c,renda),med,lon)*mix(.50,1.,smoothstep(.25,.9,r2)),viva,r2); }
`;

export class Oceano {
  // só as ondas (sem malha nem material): o rio usa isto com cascatas pequenas
  static nucleoOndas(nuc, o) {
    const s = new Oceano(); s.nuc = nuc; s.L = o.L || L; s.o = { vento: 10, dir: .5, fetch: 160e3, choppy: 1.15, swell: 0, semente: 5, prof: 4000, ...o };
    const f32 = (n) => nuc.rt(N, N, { type: THREE.FloatType, count: n, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    s.pp = [f32(2), f32(2)]; s.fim = s.L.map(() => { const r = nuc.rt(N, N, { count: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); for (const t of r.textures) t.anisotropy = nuc.anis; return r; });
    s.mI = passeMat(F_INI, { h0: u(null), t: u(0), L: u(1), prof: u(s.o.prof) }); s.mF = passeMat(F_FFT, { ta: u(null), tb: u(null), s: u(2), hor: u(true) }); s.mZ = passeMat(F_FIM, { ta: u(null), tb: u(null) }); s.espectro(); return s;
  }
  static async cria(nuc, ceu, sombras, o = {}) {
    const s = Oceano.nucleoOndas(nuc, { swell: .8, raso: false, linhas: 1300, colunas: 1900, ...o }); s.ceu = ceu; s.vento = new Vento({ U10: s.o.vento, dir: s.o.dir, turb: .12, copa: 0 });
    s.esp = L.slice(0, 3).map(() => [0, 1].map(() => nuc.rt(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })));
    s.mE = passeMat(F_ESP, { ta: u(null), tb: u(null), ant: u(null), ch: u(1), lim: u(.6), gan: u(2), dec: u(.9) });
    s.mJ = passeMat('uniform sampler2D a,b,c; in vec2 vUv; out vec4 o; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(a,q,0).r,texelFetch(b,q,0).r,texelFetch(c,q,0).r,1.); }', { a: u(null), b: u(null), c: u(null) });
    s.espJ = nuc.rt(N, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); s.espJ.texture.anisotropy = 8;
    const et = nuc.rt(4096, 4096, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); et.texture.anisotropy = nuc.anis;
    nuc.passe(passeMat(F_ESPTEX), et); s.tEsp = et.texture;
    if (s.o.raso) {
      const T = (d, f, srgb) => textura(`assets/tex/${d}/${f}.jpg`, nuc, { srgb });
      [s.tAreia, s.tAreiaN, s.tRocha, s.tRochaN, s.tCoral] = await Promise.all([T('aerial_beach_01', 'diffuse', true), T('aerial_beach_01', 'nor_gl'), T('coast_sand_rocks_02', 'diffuse', true), T('coast_sand_rocks_02', 'nor_gl'), T('coral_ground_02', 'diffuse', true)]);
      s.caus = nuc.rt(4096, 4096, { type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); s.caus.texture.anisotropy = 8;
      const g = new THREE.PlaneGeometry(1, 1, 1023, 1023); s.mCaus = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { tc: u(null), td: u(null), sol: u(new THREE.Vector3()), prof: u(3), of: u(new THREE.Vector2()) }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
        vertexShader: `precision highp float; uniform sampler2D tc,td; uniform vec3 sol; uniform float prof; uniform vec2 of; out vec2 a; out vec2 b;
          void main(){ vec2 q=position.xy+.5; vec2 s=textureLod(tc,q,2.).xy+textureLod(td,q*6.,5.).xy; vec3 n=normalize(vec3(-s.x,1.,-s.y)); vec3 r=refract(-sol,n,.752), r0=refract(-sol,vec3(0,1,0),.752); vec2 p=q*36.+(r.xz/-r.y-r0.xz/-r0.y)*prof; a=q*36.; b=p; gl_Position=vec4((p/36.+of)*2.-1.,0.,1.); }`,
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
    const { vento: U, dir, fetch: F, swell, semente: se, choppy } = this.o, L = this.L, R = semente(se), g = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.28318530718 * R());
    // Elfouhaily et al. 1997: idade da onda pela pista, pico com realce JONSWAP, cauda de capilares pelo atrito u*
    const us = atrito(U).us, Om = limita(.84 * Math.pow(Math.tanh(Math.pow(G * F / (U * U) / 2.2e4, .4)), -.75), .84, 5), kp = G / (U * U) * Om * Om, cp = U / Om, cm = .23, ap = 6e-3 * Math.sqrt(Om), am = .01 * Math.max(.05, us < cm ? 1 + Math.log(us / cm) : 1 + 3 * Math.log(us / cm)), sg = .08 * (1 + 4 / Om ** 3), ga = 1.7 + 6 * Math.max(0, Math.log10(Om));
    const om = (k) => Math.sqrt(G * k * (1 + (k / KM) ** 2)), wp = om(kp), B = (k) => { const c = om(k) / k, q = Math.sqrt(k / kp), l = Math.exp(-1.25 * (kp / k) ** 2); return [.5 * ap * cp / c * l * Math.pow(ga, Math.exp(-((q - 1) ** 2) / (2 * sg * sg))) * Math.exp(-Om / Math.sqrt(10) * (q - 1)), .5 * am * cm / c * l * Math.exp(-.25 * (k / KM - 1) ** 2)]; };
    const De = (k) => { const c = om(k) / k; return Math.tanh(.1733 + 4 * Math.pow(c / cp, 2.5) + .13 * us / cm * Math.pow(cm / c, 2.5)); }, soma = (k0, k1, f) => { let s = 0; const n = 600, d = Math.log(k1 / k0) / n; for (let i = 0; i < n; i++) s += f(k0 * Math.exp((i + .5) * d)) * d; return s; };
    // a cauda curta é ajustada para a soma das inclinações dar o valor medido por Cox e Munk (1954): 0,003 + 0,00512 U
    const mss = .003 + .00512 * U, ml = soma(kp / 8, 6000, (k) => B(k)[0]), mh = soma(kp / 8, 6000, (k) => B(k)[1]), kh = Math.max(.15, (mss - ml) / mh), BT = (k) => { const b = B(k); return b[0] + b[1] * kh; };
    const lg = (x) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .001208650973866179, -.000005395239384953]; let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const q of c) s += q / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
    const e = (q, d) => Math.pow(2, 2 * q - 1) / Math.PI * Math.exp(lg(q + 1) * 2 - lg(2 * q + 1)) * Math.pow(Math.abs(Math.cos(d / 2)), 2 * q);   // Hasselmann: cos^2s
    const S = (kx, kz) => { const k = Math.hypot(kx, kz); if (k < 1e-5) return 0; const th = Math.atan2(kz, kx) - dir, w = om(k), a = 1 - suave(1.5, 5, k / kp), lq = (1 + De(k) * Math.cos(2 * th)) / 6.2831853 * (1 + Math.tanh(4 * Math.cos(th))), es = w <= wp ? 6.97 * Math.pow(w / wp, 4.06) : 9.77 * Math.pow(w / wp, -2);
      let v = BT(k) / k ** 4 * (a > 0 ? a * e(Math.max(.4, es), th) + (1 - a) * lq : lq); if (swell) { const r = Math.exp(-((w - .62) ** 2) / (2 * (w <= .62 ? .07 : .09) ** 2 * .3844)); v += swell * .0016 * G * G * Math.pow(w, -5) * Math.exp(-1.25 * Math.pow(.62 / w, 4)) * Math.pow(6, r) * e(26, th - .55) * .5 * Math.sqrt(G / k) / k; } return v; };
    // variância de inclinação que cada nível de mip deixa de fora, ao longo do vento (0..39) e de través (40..79)
    this.varia = new Array(80).fill(0); this.sj = []; const nl = L.length, kn = Math.PI * N / L[nl - 1], cx = Math.cos(dir), cz = Math.sin(dir);
    this.h0 = L.map((l, i) => {
      const dk = 2 * Math.PI / l, k0 = i ? 2 * Math.PI / l * 6 : 0, k1 = i < nl - 1 ? 2 * Math.PI / L[i + 1] * 6 : 1e9, A = new Float32Array(N * N * 2), D = new Float32Array(N * N * 4); let vj = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const kx = (x < N / 2 ? x : x - N) * dk, kz = (y < N / 2 ? y : y - N) * dk, k = Math.hypot(kx, kz), a = g(), b = g(); if (k >= k0 && k < k1 && x !== N / 2 && y !== N / 2) { const s = S(kx, kz) * dk * dk, m = .5 * Math.sqrt(s), al = (kx * cx + kz * cz) ** 2 * s, tv = k * k * s - al; vj += k * k * s; for (let q = 0; q < 10; q++) if (k > Math.PI * N / (l * 2 ** q)) { this.varia[i * 10 + q] += al; this.varia[40 + i * 10 + q] += tv; } A[(y * N + x) * 2] = a * m; A[(y * N + x) * 2 + 1] = b * m; } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (y * N + x), q = ((N - y) % N) * N + (N - x) % N; D.set([A[p * 2], A[p * 2 + 1], A[q * 2], -A[q * 2 + 1]], p * 4); }
      this.sj.push(choppy * Math.sqrt(vj)); const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
    });
    const fu = soma(kn, 6000, (k) => BT(k) * (.5 + .25 * De(k))), fv = soma(kn, 6000, (k) => BT(k) * (.5 - .25 * De(k))); for (let q = 0; q < 10; q++) { this.varia[(nl - 1) * 10 + q] += fu; this.varia[40 + (nl - 1) * 10 + q] += fv; }
    this.med = { us, Om, lp: 2 * Math.PI / kp, mss, fora: fu + fv, cobre: 3.84e-6 * Math.pow(U, 3.41) };
  }

  // vento do plano: cada espectro é calculado uma vez e guardado
  clima(U) {
    if (U === this.o.vento) return; const g = this.climas ??= new Map(), k = ['h0', 'varia', 'sj', 'med'], q = this.uni; g.set(this.o.vento, k.map((i) => this[i])); this.o.vento = U;
    const v = g.get(U); if (v) k.forEach((i, j) => { this[i] = v[j]; }); else this.espectro();
    this.vento.poe({ U10: U }); q.uVar.value = this.varia; q.uFina.value.set(Math.sqrt(this.med.fora / (this.sj[3] / this.o.choppy) ** 2), this.med.fora, this.med.mss);
  }

  fft(i, t) {   // devolve o alvo com os campos no espaço
    const n = this.nuc, [A, B] = this.pp, q = this.mI.uniforms, f = this.mF.uniforms; q.h0.value = this.h0[i]; q.t.value = t; q.L.value = this.L[i]; q.prof.value = this.o.prof; n.passe(this.mI, A);
    let de = A, pa = B; for (const hor of [true, false]) for (let s = 2; s <= N; s *= 2) { f.ta.value = de.textures[0]; f.tb.value = de.textures[1]; f.s.value = s; f.hor.value = hor; n.passe(this.mF, pa); [de, pa] = [pa, de]; }
    return de;
  }
  // por quadro: espuma acumulada nos últimos 5 s (função só de t). O limiar do jacobiano sai da cobertura de Monahan e O'Muircheartaigh (1980): W = 3,84e-6 U^3,41
  espuma(t, K = 20, dt = .25) {
    const e = this.mE.uniforms, n = this.nuc, W = this.med.cobre * (this.o.quebra ?? 1); e.ch.value = this.o.choppy; e.dec.value = Math.exp(-dt / 3.85);
    const z = (w) => { const q = Math.sqrt(-2 * Math.log(w)); return q - (2.515517 + .802853 * q + .010328 * q * q) / (1 + 1.432788 * q + .189269 * q * q + .001308 * q ** 3); };
    for (let i = 0; i < 3; i++) {
      let [a, b] = this.esp[i]; const sj = Math.max(this.sj[i], 1e-4); n.r.setRenderTarget(a); n.r.setClearColor(0, 0); n.r.clear(true, false, false); e.lim.value = 1 - sj * z(limita(.0545 * Math.cbrt(W * W) * [2, 4, 2.4][i], 1e-7, .2)); e.gan.value = 2 / sj;
      for (let j = K - 1; j >= 0; j--) { const c = this.fft(i, t - j * dt); e.ta.value = c.textures[0]; e.tb.value = c.textures[1]; e.ant.value = a.texture; n.passe(this.mE, b); [a, b] = [b, a]; }
      this.mJ.uniforms['abc'[i]].value = a.texture;
    }
    n.passe(this.mJ, this.espJ);
  }
  // confere: fração do mar coberta (média em 900 × 900 m, vista com pixels de px metros); deve ficar perto de med.cobre·quebra
  mede(px = .1) { const n = this.nuc, r = n.rt(256, 256, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), q = this.uni, m = passeMat(`precision highp float; ${this.LG} ${G_ESPUMA} uniform vec4 uVento; in vec2 vUv; out vec4 o; void main(){ vec3 s=vec3(0); for(int i=0;i<16;i++) s+=espumaMar((vUv+vec2(i%4,i/4)/1024.)*900.,uVento.xy,0.,vec2(${px.toFixed(4)},0.),vec2(0.,${px.toFixed(4)})); o=vec4(s/16.,1.); }`, { tE: q.tE, tEspuma: q.tEspuma, uEsp: q.uEsp, uVento: q.uVento }), b = new Float32Array(256 * 256 * 4); n.passe(m, r); n.r.readRenderTargetPixels(r, 0, 0, 256, 256, b); let s = 0; for (let i = 0; i < b.length; i += 4) s += b[i]; r.dispose(); return { medida: s / 65536, monahan: this.med.cobre * (this.o.quebra ?? 1) }; }
  // por amostra
  ondas(t) {
    this.vento?.tempo(t); for (let i = 0; i < this.L.length; i++) { const c = this.fft(i, t); this.mZ.uniforms.ta.value = c.textures[0]; this.mZ.uniforms.tb.value = c.textures[1]; this.nuc.passe(this.mZ, this.fim[i]); }
  }
  causticas(sol, prof = 10) {   // ondas de 0,6 a 4 m com o foco a 10 m: malha de 1 a 2 m, a que se lê do alto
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
      ...ceu.uni, ...so.uni, ...this.vento.uni, uCh: u(this.o.choppy), uGr: u(new THREE.Vector4(0, 1, 4, 60000)), uAng: u(1), uCx: u(new THREE.Vector2()), uAlt: u(20), uAmb: u(null), uAmbCima: u(new THREE.Vector3()), uT: u(0), uPix: u(.0005),
      tEspuma: u(this.tEsp), uAgua: u(new THREE.Vector3(.0016, .0095, .029)), uSSS: u(new THREE.Vector3(.006, .095, .088)), uEsp: u(new THREE.Vector4(1, 1, .8, .2)), uDirV: u(this.o.dir), uSolE: u(new THREE.Vector3(18, 17, 15)),
      tRel: u(this.tRel || null), tAreia: u(this.tAreia || null), tAreiaN: u(this.tAreiaN || null), tRocha: u(this.tRocha || null), tRochaN: u(this.tRochaN || null), tCoral: u(this.tCoral || null), tCaus: u(this.caus?.texture || null), uRasoA: u(900), uRasoB: u(1500),
      uAbs: u(new THREE.Vector3(.35, .070, .046)), uEspalha: u(new THREE.Vector3(.0018, .050, .060)), uPol: u(.82), uNav: u(new THREE.Vector4(0, 0, 0, 0)), uNavD: u(new THREE.Vector4(0, -1, 60, 5)), uLodCubo: u(8), uPasso: u(new THREE.Vector2()), ...uChama(),
    };
    for (let i = 0; i < 4; i++) { q['tD' + i] = u(this.fim[i].textures[0]); q['tS' + i] = u(this.fim[i].textures[1]); }
    // nomes antigos da lavagem sob a nave (cena sonico): gravam na esteira nova
    q.uLava = { value: { set: (x, z, larg, f) => { q.uNav.value.set(x, 0, z, f); q.uNavD.value.w = larg; } } }; q.uLavaDir = { value: { set: (x, z) => { q.uNavD.value.x = x; q.uNavD.value.y = z; q.uNavD.value.z = 300; } } };
    q.tE = u(this.espJ.texture); q.uVar = u(this.varia); q.uFina = u(new THREE.Vector3(Math.sqrt(this.med.fora / (this.sj[3] / this.o.choppy) ** 2), this.med.fora, this.med.mss));
    const LG = this.LG = `const float L0=${L[0]}.,L1=${L[1]}.,L2=${L[2]}.,L3=${L[3]}.;`;
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: q, defines: raso ? { RASO: 1, SOMBRA_UMA: 1 } : { SOMBRA_UMA: 1 }, side: THREE.DoubleSide,
      vertexShader: `precision highp float; ${LG} uniform sampler2D tD0,tD1,tD2; uniform float uCh,uAng,uAlt; uniform vec4 uGr; uniform vec2 uCx; ${G_ESTEIRA} out vec2 vX; out vec3 vP; out float vH;
        void main(){ float an=uGr.x+(position.x-.5)*uAng; float r=1./mix(1./uGr.z,1./uGr.w,pow(position.y,.94)); vec2 d=vec2(sin(an),-cos(an)); vec2 x=uCx+d*r; vX=x;
          float dr=r*r*(1./uGr.z)/${H}., da=r*uAng/${W}., sp=max(min(dr,r*.02),da); vec3 D=vec3(0);
          #define AM(T,LL) { float l=max(0.,log2(sp*512./LL)); D+=textureLod(T,x/LL,l).xzy*vec3(uCh,1.,uCh)*(1.-smoothstep(6.5,8.5,l)); }
          AM(tD0,L0) AM(tD1,L1) AM(tD2,L2)
          vH=D.y; vec3 w=vec3(x.x+D.x,D.y,x.y+D.z); w.y+=esteira(w.xz).w-r*r/12742000.; vP=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `precision highp float; precision highp int; precision highp sampler3D; ${LG} in vec2 vX; in vec3 vP; in float vH; out vec4 o;
        ${G_ATM}${G_LUZSOL}${G_SOMBRA}${G_ESPUMA}${G_VENTO.replace('uniform sampler2D tVento;', '').replace(/tVento/g, 'tEspuma').replace(/,0\.\)\.[rg]/g, ',4.).b')}${G_ESTEIRA}
        ${G_CHAMA} uniform sampler2D tS0,tS1,tS2,tS3,tCaus; uniform float uVar[80]; uniform vec3 uFina; uniform samplerCube uAmb; uniform vec3 uAmbCima,uAgua,uSSS,uSolE,uAbs,uEspalha; uniform float uCh,uT,uPix,uDirV,uLodCubo,uPol; uniform vec2 uPasso;
        ${raso ? G_FUNDO : ''}
        float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        void main(){
          vec3 V=cameraPosition-vP; float dist=length(V); V/=dist;
          vec2 fx=dFdx(vX),fy=dFdy(vX); ${G_VARRE} vec4 s0=textureGrad(tS0,vX/L0,fx/L0,fy/L0),s1=textureGrad(tS1,vX/L1,fx/L1,fy/L1),s2=textureGrad(tS2,vX/L2,fx/L2,fy/L2),s3=textureGrad(tS3,vX/L3,fx/L3,fy/L3);
          // rajada: as ondas curtas respondem na hora (pata de gato); variância de inclinação proporcional ao vento local
          vec2 wd=uVento.xy, wt=vec2(-wd.y,wd.x); float fv=clamp(1.+4.2*uVento.w*rajada(vX,uVT),.22,2.), fa=sqrt(fv); vec4 s4=textureGrad(tS3,vec2(vX.y,-vX.x)*7.3/L3+.37,vec2(fx.y,-fx.x)*7.3/L3,vec2(fy.y,-fy.x)*7.3/L3)*uFina.x; vec4 S=s0+s1+(s2+s3)*fa+vec4(-s4.y,s4.x,0.,0.)*fa;
          float ma=max(dot(fx,fx),dot(fy,fy)), area=abs(fx.x*fy.y-fx.y*fy.x), l0=.5*log2(max(max(area,ma/256.),1e-9)); vec2 var=vec2(.0002); vec4 lv=clamp(l0+vec4(log2(512./L0),log2(512./L1),log2(512./L2),log2(512./L3)),0.,8.99); for(int i=0;i<4;i++){ int a=i*10+int(lv[i]); var+=mix(vec2(uVar[a],uVar[a+40]),vec2(uVar[a+1],uVar[a+41]),fract(lv[i]))*(i>1?fv:1.); }
          { float l4=clamp(l0+log2(512.*7.3/L3),0.,8.99); int a=30+int(l4); vec2 g=mix(vec2(uVar[a],uVar[a+40]),vec2(uVar[a+1],uVar[a+41]),fract(l4))-.5*uFina.y; var+=(max(g,0.)*uFina.x*uFina.x-.42*uFina.y)*fv; var=max(var,vec2(.0006)); }
          vec2 sl=S.xy/max(vec2(.35),1.+uCh*S.zw); vec4 est4=esteira(vP.xz); float lav=est4.z; sl+=est4.xy; var+=lav*.035;
          vec3 Ng=vec3(-sl.x,1.,-sl.y), Nn=normalize(Ng); if(dot(Nn,V)<.02) Nn=normalize(Nn+V*(.02-dot(Nn,V)+.01));
          float sg=sqrt(var.x+var.y); float cv=max(dot(Nn,V),.0);
          // Fresnel com a rugosidade não resolvida
          float F0=.02, fr=F0+(1.-F0)*pow(1.-cv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); fr=clamp(fr,0.,1.);
          vec3 R=reflect(-V,Nn); R.y=abs(R.y)+.004; float lod=clamp(log2(1.+sg*uLodCubo*18.),0.,7.); vec3 ceu=min(textureLod(uAmb,vec3(-R.x,R.y+sg*.22,R.z),lod).rgb,vec3(30.)); ceu=mix(ceu,uAmbCima*.08,naveAgua(vP,R,sg));
          float sb=uNav.y>44.*uSol.y?1.:sombraSol(vP); vec3 sol=uSolE*sb;   // o mapa de sombra da nave alcança 60 m: com ela alta e o sol baixo, a sombra cai fora dele
          // brilho do sol: distribuição de inclinações anisotrópica
          vec3 Hh=normalize(V+uSol); vec2 z=Hh.xz/max(Hh.y,.02)+sl; z=vec2(dot(z,wd),dot(z,wt));
          // cintilação: num pixel cabem poucas facetas; até 3/4 da variância viram um sorteio preso à água, em células do tamanho do pixel. No centro do reflexo muitas facetas acertam juntas e o sorteio pesa menos
          float e4=floor(l0+fract(sIgn(gl_FragCoord.xy)+uSJ.x)), ca=exp2(e4), pa=3.*length(uPasso);   /* no sentido do voo a célula cobre três passos do obturador: menos que isso e o brilho sai em pente, uma cópia por amostra */
          vec2 pd=pa>ca?uPasso/length(uPasso):vec2(1,0), ce=mod(floor(vec2(dot(vX,pd)/max(ca,pa),dot(vX,vec2(-pd.y,pd.x))/ca)),4093.)+e4*37.; float g1=h1(ce+71.7)*6.2831853; float sor=.75*(1.-.7*exp(-.5*dot(z*z/var,vec2(1)))); z+=sqrt(-2.*log(max(h1(ce),1e-4)))*vec2(cos(g1),sin(g1))*sqrt(var*sor); vec2 vs=var*(1.-sor);
          float px=exp(-.5*(z.x*z.x/vs.x+z.y*z.y/vs.y))/(6.2831853*sqrt(vs.x*vs.y)); float Fh=F0+(1.-F0)*pow(1.-max(dot(V,Hh),0.),5.); vec3 spec=sol*Fh*px/(4.*max(cv,.06)*pow(max(Hh.y,.1),4.)); { float al=max(V.y,.004)/sqrt(max(1.-V.y*V.y,1e-4))/sqrt(uFina.z*fv); float La=al<1.6?(1.-1.259*al+.396*al*al)/(3.535*al+2.181*al*al):0.; spec=min(spec/(1.+La),vec3(110.)); }
          // corpo da água
          float nl=max(dot(Nn,uSol),0.); vec3 E=sol*(.35+.65*uSol.y)*.9+uAmbCima*PI;
          vec3 agua=uAgua*E/PI*1.6;
          float contra=pow(max(dot(normalize(vec3(uSol.x,uSol.y*.35,uSol.z)),-V),0.),3.); float cris=max(0.,vH*.55+.18+.5*length(sl)); float fina=pow(.5-.5*dot(uSol,Nn),2.);
          agua+=uSSS*sol/PI*(cris*contra*fina*1.5+max(0.,vH)*.05*cv*cv+.012*nl);
        #ifdef RASO
          { vec3 T=refract(-V,Nn,.752); vec2 p=vP.xz; float dz=prof(p); for(int i=0;i<4;i++){ float tt=(dz+vP.y)/max(-T.y,.12); p=vP.xz+T.xz*tt; dz=prof(p); }
            float cam=(dz+vP.y)/max(-T.y,.12); float d2=max(dz,.2); vec2 e=vec2(.35,0); vec3 nf=normalize(vec3(prof(p+e.xy)-prof(p-e.xy),.7,prof(p+e.yx)-prof(p-e.yx)));
            vec4 rr=textureLod(tRel,p/420.,0.); vec4 gg=textureLod(tRel,p/2600.+.31,0.); float rec=smoothstep(.56,.68,rr.g+(gg.b-.5)*.35);
            vec2 dx=fx,dy=fy; vec3 ar=textureGrad(tAreia,p/9.,dx/9.,dy/9.).rgb*textureGrad(tAreia,p/61.,dx/61.,dy/61.).rgb*2.6+.1; vec3 ro=mix(textureGrad(tRocha,p/6.,dx/6.,dy/6.).rgb,textureGrad(tCoral,p/5.,dx/5.,dy/5.).rgb,smoothstep(.35,.75,rr.b)); ro*=mix(vec3(.5,.55,.4),vec3(1.1,.8,.6),rr.r); vec3 alb=mix(ar*vec3(1.05,1.,.9),ro*.34,rec);
            vec3 st=refract(-uSol,vec3(0,1,0),.752); vec2 pc=p-st.xz/-st.y*d2; float cl=max(1.5+smoothstep(2.,14.,d2)*2.5,log2(length(uPasso)*113.8+1e-6)); vec3 cs=vec3(textureLod(tCaus,(pc+.012*d2)/36.,cl).r,textureLod(tCaus,pc/36.,cl).r,textureLod(tCaus,(pc-.012*d2)/36.,cl).r); { vec4 mz=textureLod(tRel,p/131.+.17,0.); cs=mix(cs,vec3(textureLod(tCaus,mat2(.73,-.68,.68,.73)*pc/44.+.37,cl).r),smoothstep(.40,.60,mz.g)); cs=mix(vec3(1.),cs,mix(.48,.88,smoothstep(.30,.68,mz.r))*exp(-d2*.05)); }
            float sbf=sombraSol(vec3(pc.x,0.,pc.y)); vec3 Es=uSolE*mix(.22,1.,sbf)*cs*max(dot(nf,-st),0.)*.95*exp(-uAbs*d2/max(-st.y,.3)); vec3 Ea=uAmbCima*PI*exp(-uAbs*d2*1.2)*.8;
            vec3 fun=alb/PI*(Es+Ea); vec3 ab=exp(-uAbs*cam*1.05); vec3 esp=uEspalha*(uSolE*mix(.34,1.,sb)*.55+uAmbCima*PI)/PI*(1.-exp(-(uAbs+.055)*cam*1.7)); float fnd=1.-smoothstep(18.,45.,d2);
            agua=mix(agua*1.0,fun*ab+esp,fnd); }
        #endif
          vec3 chE,chD; chamaAgua(vP,Nn,R,sg,chE,chD); vec3 c=agua*(1.-fr)+(ceu*uPol+chE)*fr+spec+chD*vec3(.010,.014,.016);
          // espuma
          vec3 ee=espumaMar(vX,wd,lav,fx,fy);
          c+=vec3(.004,.050,.058)*(sol*.6+uAmbCima*PI)/PI*smoothstep(.35,1.,ee.z)*(1.-fr)*.6;   // bolhas logo abaixo da superfície
          vec3 cE=mix(vec3(.60,.66,.68),vec3(.84,.88,.90),ee.y)*(sol*(nl*.75+.25*max(uSol.y,.1))+mix(uAmbCima,vec3(dot(uAmbCima,vec3(.3,.5,.2))),.55)*PI)/PI; c=mix(c,cE+chD*.26,ee.x*.94);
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
