// Turbina vista pela entrada de ar: ventoinha com perfil e torção, cone com espiral, estatores, divisor de fluxo, forro acústico e lábio.
// Eixo em +z, frente em −z, metros a partir do centro da nacele. As duas giram no mesmo sentido (é o mesmo motor nos dois lados).
import { THREE, u, mist, limita } from './nucleo.js';
import { remenda } from './sombra.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { param, torno } from './nave.js';

// ponta de pá a 430 m/s: w = 430 / .7965 = 540 rad/s (5155 rpm). Escoamento axial de 175 m/s na face da ventoinha.
export const VENT = { n: 24, r0: .262, r1: .7965, z: -.93, w: 540, K: 8 };
// rotação N1 a partir do empuxo: F ~ N², marcha lenta em 27%; o pós-combustor não acelera a ventoinha
export const giroDe = (e) => VENT.w * Math.sqrt(.07 + .93 * limita(e, 0, 1.04));
// inércia do rotor como média exponencial pura do comando (tau em s): 12 fatias de igual peso
export const giroLento = (f, t, tau = .9) => { let s = 0; for (let j = 0; j < 12; j++) s += giroDe(f(t + tau * Math.log(1 - (j + .5) / 12))); return s / 12; };
// fase no meio da exposição, função só do tempo do quadro; o avanço dentro da exposição (w·dt) vem do índice da amostra, em arco()
export const faseDe = (t, w) => ((w < 40 ? w : 443) * Math.round(t * 30) / 30) % (2 * Math.PI);

const G = Math.PI / 180;
// fileira de pás: corda, passo (ângulo da corda com o eixo) e curvatura mudam da raiz à ponta; dir = sentido do giro
function fileira({ n, r0, r1, z, corda, esp, passo, vira, dir = 1, ns = 14, nv = 22, flecha = () => 0 }) {
  const g = param(ns, nv, (s, v) => {
    const r = mist(r0, r1, s), c = corda(s), b = passo(s) * G, psi = v * 2 * Math.PI, x = (1 + Math.cos(psi)) / 2, t = esp(s);
    const yt = 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), h = Math.tan(vira(s) * G / 4) / 2;
    const m = (x - .42) * c, k = (-4 * h * x * (1 - x) + (psi < Math.PI ? 1 : -1) * yt) * c, ang = dir * (-m * Math.sin(b) + k * Math.cos(b)) / r;
    return [Math.cos(ang) * r, Math.sin(ang) * r, z + flecha(s) + m * Math.cos(b) + k * Math.sin(b)];
  });
  const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, (1 + Math.cos(U.getY(i) * 2 * Math.PI)) / 2);   // uv = (envergadura, fração da corda)
  return mergeGeometries(Array.from({ length: n }, (_, i) => g.clone().rotateZ(i / n * 2 * Math.PI)));   // mantém o índice: 5 vezes menos vértices
}

// luz dentro do duto: só entra pela boca (raio .9 em z = −1.985). Difusa pelo fator de forma, reflexo pelo raio refletido
const G_DUTO = `in vec3 vPN; in vec3 vNN; flat in vec3 vOlho; in vec2 vUvP; flat in float vIn; uniform vec4 uGiro; uniform sampler2D tI,tM;
float hT(float n){ return fract(sin(n*91.345)*47453.5453); }
float abre(){ float d=max(0.,vPN.z+1.985), r=length(vPN.xy), k=d/1.8, w=(k*k+.5)/sqrt(k*k+1.)-k, disco=.81/(.81+d*d); vec3 n=normalize(vNN)*(gl_FrontFacing?1.:-1.); float F=mix(w,disco,clamp(-n.z,0.,1.)); F=mix(F,F*.25,clamp(n.z,0.,1.)); F=mix(1.,F,smoothstep(-.02,.05,d-(r-.905)*3.)); return F/(1.-.45*(1.-F)); }
float espelho(vec3 n,float rug){ vec3 rd=reflect(normalize(vPN-vOlho),n); float d=vPN.z+1.985; if(d<=0.) return 1.; float par=mix(.34,.10,smoothstep(-.5,.3,rd.z)); if(rd.z>=-.02) return par; vec2 q=vPN.xy+rd.xy*d/-rd.z; float b=.05+rug*d*.9; return mix(par,1.,smoothstep(.9+b,.9-b,length(q))); }   // o resto é a parede clara do duto
`;
const V_DUTO = 'out vec3 vPN; out vec3 vNN; flat out vec3 vOlho; out vec2 vUvP; flat out float vIn; uniform vec4 uGiro;';
const V_POS = 'vUvP=uv; vIn=float(gl_InstanceID); vPN=position; vNN=normal; vOlho=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);';

export class Turbina {
  constructor(nuc, sombras, det) {
    this.nuc = nuc; this.w = 0; this.fase = 0; this.uGiro = u(new THREE.Vector4(0, 0, 0, 0));   // x fase, y arco varrido numa amostra, z deslocamento das K cópias, w fase-alvo
    const uni = { uGiro: this.uGiro, tI: u(det.imp), tM: u(det.micro) };
    const mat = (chave, cor, rug, met, o = {}) => remenda(new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, side: THREE.DoubleSide }), sombras, {
      chave: 'tb' + chave, uniforms: uni, luzMul: o.luz || '1.', vtxCab: V_DUTO, vtx: V_POS + (o.vtx || ''), cab: G_DUTO, cor: o.cor || '', rug: o.rug || '', norm: o.norm || '',
      ao: '{ float oc=abre(); reflectedLight.indirectDiffuse*=oc; vec3 nN=normalize(vNN)*(gl_FrontFacing?1.:-1.); reflectedLight.indirectSpecular*=espelho(nN,material.roughness); }',
    });
    const suja = 'float sj=texture(tI,vec2(atan(vPN.y,vPN.x)*1.3,vPN.z*.9)).r;';
    // ventoinha: K cópias espalhadas no arco da amostra; cada pixel fica com uma, trocando a cada amostra, e a soma dá o borrão contínuo sem estroboscópio
    const gira = `{ float an=uGiro.x+uGiro.z+uGiro.y*((float(gl_InstanceID)+.5)/${VENT.K}.-.5), c=cos(an), s=sin(an); mat2 R=mat2(c,s,-s,c); transformed.xy=R*transformed.xy; vPN=transformed; vNN=vec3(R*normal.xy,normal.z); vNormal=normalize(normalMatrix*vNN); }`;
    const mPa = mat('pa', '#cbc6bd', .36, .72, {
      vtx: gira, cor: `if(uGiro.y>1e-4||vIn>.5){ float k=0.; if(uGiro.y>1e-4){ float o=sIgn(floor(gl_FragCoord.xy*.5)); k=fract(o+uGiro.w)*${(VENT.K * 2 * Math.PI / VENT.n).toFixed(6)}/uGiro.y; k=floor(k<${VENT.K}.?k:fract(o+uSJ.z)*${VENT.K}.); } if(abs(k-vIn)>.5) discard; }
        float gr=smoothstep(0.,.1,uGiro.y), at=mix(smoothstep(.055,.045,vUvP.y),.05,gr), pt=smoothstep(.985,.992,vUvP.x), rs=texture(tM,vec2(vPO.z*2.8+vUvP.x,vUvP.x*1.6)).b, sj=texture(tI,vec2(vUvP.x*.7,vUvP.y*.4+hT(floor(atan(vPO.y,vPO.x)*3.82)))).r;
        diffuseColor.rgb*=mix(.62+.22*sj,1.05,at)*(1.-.35*smoothstep(.12,0.,vUvP.x)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.29,.27),pt*.8);`,
      rug: 'roughnessFactor=mix(mix(.30+.22*sj+.15*rs,.14,at),.52,.7*gr); roughnessFactor=mix(roughnessFactor,.6,pt); metalnessFactor=mix(metalnessFactor,1.,at);',
    });
    // (gr: girando, o fio polido da borda de ataque entra pela média da corda; solto, poucas amostras o acertavam e sobrava uma trama)
    const tras = '(vPN.z>-.9?.5:1.)';   // atrás da ventoinha chega metade do sol (cheio/vazio das pás)
    // cone: a espiral branca é integrada no arco varrido (sobreposição exata de dois intervalos de ângulo)
    const mCone = mat('cone', '#1b1c1e', .34, .0, {
      cor: `${suja} { float r=length(vPN.xy), a=atan(vPN.y,vPN.x), meia=mix(.55,.20,smoothstep(.03,.2,r)), arc=max(uGiro.y,fwidth(r)/max(r,.004)); float d=mod(a-uGiro.x-r*21.+3.14159265,6.2831853)-3.14159265; float cob=0.; for(int i=-1;i<=1;i++){ float c=d+6.2831853*float(i); cob+=max(0.,min(c+arc*.5,meia)-max(c-arc*.5,-meia)); } cob=min(1.,cob/arc)*smoothstep(.022,.028,r)*smoothstep(.236,.228,r); diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.5*sj),vec3(.72,.71,.67)*(.85+.15*sj),cob); diffuseColor.rgb*=1.-.5*smoothstep(.0016,.0006,abs(vPN.z+.90)); }`,
      rug: 'roughnessFactor=.28+.3*sj;',
    });
    const mTit = mat('tit', '#a29e96', .36, .8, { luz: tras, cor: `${suja} diffuseColor.rgb*=.7+.4*sj;`, rug: 'roughnessFactor=.3+.3*sj;' });
    const mEst = mat('est', '#a4a7a8', .42, .25, { luz: tras, cor: `${suja} diffuseColor.rgb*=.72+.4*sj; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62),smoothstep(.06,.04,vUvP.y)*.6);`, rug: 'roughnessFactor=.35+.3*sj;' });
    // lábio: alumínio polido, com picadas de granizo e areia que ficam foscas
    const mLab = mat('lab', '#dedbd4', .16, 1, { cor: 'float a=atan(vPN.y,vPN.x); vec4 mi=texture(tM,vec2(a*2.6,(vPN.z+length(vPN.xy))*2.9)), m2=texture(tM,vec2(a*7.1,(vPN.z-length(vPN.xy))*6.7)); float ga=smoothstep(.80,.97,mi.a*.55+m2.a*.45+.10*smoothstep(-1.95,-1.985,vPN.z)); diffuseColor.rgb*=(1.-.45*ga)*(1.-.12*mi.b); diffuseColor.rgb*=1.-.75*clamp((.0011-abs(vPN.z+1.9))/max(fwidth(vPN.z),1e-5)+.5,0.,1.);', rug: 'roughnessFactor=.13+.12*mi.a+.4*ga+.18*mi.b;' });
    // parede: garganta pintada, forro acústico perfurado (furos de 1,7 mm a cada 4 mm), faixa de atrito diante das pás
    const mPar = mat('par', '#9a9d9d', .5, 0, {
      cor: `${suja} float ru=.45+.25*sj; { float z=vPN.z, a=atan(vPN.y,vPN.x), arc=a*.83, f=max(max(length(dFdx(vPN)),length(dFdy(vPN))),1e-5), em=mod(a+.4,2.0943951)-1.0471976, eme=abs(em)*.83;
        float pz=step(-1.62,z)*step(z,-1.06)*step(.03,eme); vec2 q=vec2(arc,z/.866)/.004; q.x+=.5*mod(floor(q.y),2.); vec2 g=vec2(fract(q.x)-.5,(fract(q.y)-.5)*.866)*.004; float fu=mix(clamp((.00085-length(g))/f+.5,0.,1.),.164,smoothstep(.0011,.0028,f))*pz;
        diffuseColor.rgb*=.80+.3*sj; diffuseColor.rgb*=1.-.93*fu; float fx=step(-1.045,z)*step(z,-.80); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.108,.098)*(.75+.5*texture(tM,vec2(a*.35,z*4.7)).a),fx); ru=mix(ru,.85,fx); ru=mix(ru,.9,fu);
        float j=min(min(abs(z+1.62),abs(z+1.05)),min(abs(z+.80),mix(9.,abs(eme-.03),step(-1.62,z)*step(z,-1.06)))); diffuseColor.rgb*=1.-.85*clamp((.001-j)/f+.5,0.,1.); diffuseColor.rgb*=1.-.22*exp(-j*120.);
        vec2 pf=vec2((fract(arc/.052)-.5)*.052,min(min(abs(z+1.645),abs(z+1.032)),abs(z+.785))); float dp=length(pf); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33),clamp((.0042-dp)/f+.5,0.,1.)*.8); diffuseColor.rgb*=1.-.6*clamp((.0006-abs(dp-.0046))/f+.5,0.,1.)*(1.-smoothstep(.0015,.004,f)); }`,
      rug: 'roughnessFactor=ru;',
    });
    const gPa = fileira({ n: VENT.n, r0: VENT.r0, r1: VENT.r1, z: VENT.z, corda: (s) => .17 + .13 * Math.sin(Math.min(1, s * 1.25) * Math.PI / 2) - .035 * s * s, esp: (s) => mist(.10, .032, Math.sqrt(s)), passo: (s) => 25 + 39 * (1 - Math.pow(1 - s, 1.9)), vira: (s) => mist(48, 4, Math.pow(s, .6)), flecha: (s) => -.03 * Math.sin(s * Math.PI) + .035 * s * s });
    const gi = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(gPa.attributes)) gi.setAttribute(k, gPa.attributes[k]); gi.setIndex(gPa.index); gi.instanceCount = VENT.K;
    const elip = Array.from({ length: 19 }, (_, i) => { const a = (i / 18 - .5) * Math.PI; return [-1.9 - .088 * Math.cos(a), .9045 - .0405 * Math.sin(a)]; }).reverse();   // de fora (r .945) para dentro (r .864)
    this.pecas = [
      [gi, mPa], [torno(Array.from({ length: 33 }, (_, i) => { const t = i / 32; return [-1.5 + .64 * t, .0005 + .2715 * Math.pow(1 - Math.pow(1 - t, 1.55), .74)]; }), 128), mCone],
      [torno([[-.86, .268], [-.858, .272], [-.80, .285], [-.745, .30], [-.742, .28]], 128), mTit], [torno([[-.735, .28], [-.735, .302], [-.5, .325], [.2, .33]], 128), mTit],
      [torno([[.3, .52], [-.2, .50], [-.5, .478], [-.6, .468], [-.628, .462], [-.638, .456], [-.640, .451], [-.636, .446], [-.62, .443], [-.4, .44], [.2, .42]], 160), mTit],
      [mergeGeometries([fileira({ n: 38, r0: .47, r1: .822, z: -.40, corda: () => .17, esp: () => .07, passo: () => 15, vira: () => 34, dir: -1, ns: 6, nv: 18 }), fileira({ n: 44, r0: .31, r1: .446, z: -.50, corda: () => .075, esp: () => .08, passo: () => 18, vira: () => 30, dir: -1, ns: 3, nv: 14 })]), mEst],
      [torno(elip, 192), mLab], [torno([[-1.9, .864], [-1.8, .8565], [-1.7, .850], [-1.5, .838], [-1.3, .822], [-1.1, .8045], [-1.0, .8005], [-.84, .80], [-.6, .806], [-.3, .815], [.5, .84]].reverse(), 192), mPar],
    ];
  }
  // instala uma cópia no grupo da nacele
  monta(grupo) {
    for (const [i, [g, m]] of this.pecas.entries()) {
      const o = new THREE.Mesh(g, m); o.frustumCulled = false; grupo.add(o);
      o.onBeforeRender = (r, c, cam, geo, mat) => {
        this.arco(); if (i === 0) g.instanceCount = mat === m ? VENT.K : 0;   // no mapa de sombra as pás não entram: parariam na parede
        // o miolo só aparece pela boca: com a câmera atrás do plano da entrada, nada dele é desenhado (só o lábio)
        const A = grupo.matrixWorld.elements, B = cam.matrixWorld.elements; if (i !== 6) g.setDrawRange(0, !cam.isPerspectiveCamera || [0, 1, 2].reduce((s, k) => s + (B[12 + k] - A[12 + k]) * A[8 + k], 0) < -1.98 ? Infinity : 0);
      };
    }
  }
  // w: leva cada pixel a fases da pá em razão áurea ao longo das amostras; sortear a cópia deixava uma trama no borrão
  arco() { const { obturador: o, nAm: n = 1, am: i = 0, jit } = this.nuc, d = this.w * o / n, x = this.fase + d * (i + .5 - n / 2), z = ((jit?.[0] ?? .5) - .5) * d / VENT.K; this.uGiro.value.set(x, d, z, i * .618034 - (x + z - d / 2) * VENT.n / (2 * Math.PI)); }
  estado(t, empuxo, giro = null) { this.w = giro ?? (typeof empuxo === 'function' ? giroLento(empuxo, t) : giroDe(empuxo)); this.fase = faseDe(t, this.w); }
}
