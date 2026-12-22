// Bancada do jato: câmeras de lado, três quartos e por trás, perto e longe, de dia e no escuro, em cada regime do motor.
import { base, V, dirSol } from '../base.js';

// posição e alvo da câmera em relação à nave (m), abertura do campo
const CAM = { lado: [-24, 1.6, 21, 0, 0, 20, 42], tres: [-10, 4, 27, 0, -.2, 13.5, 44], tras: [0, 3, 36, 0, 0, 0, 36], eixo: [2.9, .9, 25, 2.9, 0, 0, 34], boca: [7.4, 1.5, 19.5, 2.9, 0, 11.6, 30], miolo: [3.7, .75, 17.6, 2.9, -.05, 11, 26], longe: [-34, 9, 48, 0, -1, 15, 34], cidade: [-11, 11, 42, 4, -6, -10, 44] };
export const REG = { mar60: { pot: .6, pres: 1 }, mar100: { pot: 1, pres: 1 }, alto: { pot: 1, pres: .055 }, vacuo: { pot: 1, pres: 0 } };
// chão em quadras, para o tremor do calor ter detalhe onde aparecer
const FUNDO = `uniform float uLuzC; float hC(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 fundo(vec3 ro,vec3 d,out float t){ t=1e7; if(d.y>=-1e-3) return CEU_FUNDO(d); float k=uCam.y/-d.y; t=k*.001; vec2 q=uCam.xz+d.xz*k, c=floor(q/22.), f=fract(q/22.), j=floor(q/3.1); float px=k*uPix/-d.y/3.1;
  float rua=step(min(min(f.x,f.y),min(1.-f.x,1.-f.y)),.12); vec3 a=mix(vec3(.30,.24,.18),vec3(.42,.40,.36),hC(c))*(.35+.9*hC(c+7.))*mix(mix(.55,1.35,hC(j)),.95,clamp(px,0.,1.)); a=mix(a,vec3(.055),rua);
  vec3 L=a/PI*(uE*transSol(RG+.001,uSol.y)*max(uSol.y,0.)+uAmbCima*PI); return L+vec3(1.,.8,.55)*uLuzC*step(.86,hC(j+3.))*(1.-rua)*clamp(1.5-px,0.,1.); }`;

export async function cria(f) {
  const b = await base(f, { comp: { fundo: FUNDO, uniforms: { uLuzC: { value: 0 } } }, cubo: 128 }), { camera, q, nave } = b, H = 260;
  b.plano = 'tres'; b.reg = 'mar100'; b.noite = 0; b.est = {}; q.uAO.value.set(.8, .6);
  b.preQuadro = () => {
    b.comNave(); b.poeSol(b.noite ? dirSol(38, 120) : dirSol(14, -62), b.noite ? V(.05, .06, .09) : V(20, 18.8, 17), b.noite ? 1 : 2, H); q.uEstrelas.value = b.noite ? .5 : 0; q.uLuzC.value = b.noite ? .35 : 0;
    b.imagem = b.noite ? { expo: 1.1, contraste: 1.2, satur: 1.14, bloom: .06 } : { expo: .8, contraste: 1.22, satur: 1.14, bloom: .06 }; b.nuc.obturador = 1 / 100;
    nave.grupo.position.set(0, H, 0); nave.grupo.rotation.set(0, 0, 0); b.ambiente(nave.grupo.position, 'jato' + b.noite, .5); b.sombraNave(16);
  };
  b.atualiza = (t) => {
    const e = { brilho: b.noite ? 1.7 : 1, ...REG[b.reg], ...b.est }, c = b.cam || CAM[b.plano]; nave.estado({ t, empuxo: e.pot, modo: e.modo || 0 }); b.jatos.estado({ t, abertura: .55, ...e }); nave.grupo.updateMatrixWorld(true);
    camera.position.set(c[0], H + c[1], c[2]); camera.lookAt(c[3], H + c[4], c[5]); camera.fov = c[6]; camera.updateMatrixWorld();
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => { pre(t, i, N, n); b.vis = 1; b.solVe = 0; b.luzesNave(); };
  return b;
}
