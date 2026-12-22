// Terra vista do alto: mapas da NASA e do Sentinel-2, nuvens reais de um ciclone (16/06/2023) usadas como cobertura das nuvens volumétricas.
import { THREE, u, imagem, textura } from './nucleo.js';

// vários ladrilhos numa textura só (nx por ny, L px cada); linha 0 = sul
export async function ladrilhos(nuc, urls, L, nx, ny, { canal = false, srgb = false } = {}) {
  const t = new THREE.DataTexture(null, L * nx, L * ny, canal ? THREE.RedFormat : THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = nx === 2 && ny === 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = nuc.anis; t.source.dataReady = false; t.needsUpdate = true; nuc.r.initTexture(t);
  const gl = nuc.gl, st = nuc.r.state, id = nuc.r.properties.get(t).__webglTexture; for (let i = 0; i < urls.length; i++) { const b = await imagem(urls[i]); st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, id); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, (i % nx) * L, Math.floor(i / nx) * L, canal ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); }
  gl.generateMipmap(gl.TEXTURE_2D); st.unbindTexture(); return t;
}

// base local num ponto do globo: colunas leste, zenite e sul em coordenadas da Terra
export function baseGeo(lat, lon) { const f = lat * Math.PI / 180, l = lon * Math.PI / 180, sf = Math.sin(f), cf = Math.cos(f), sl = Math.sin(l), cl = Math.cos(l); return new THREE.Matrix3().set(-sl, cf * cl, sf * cl, cl, cf * sl, sf * sl, 0, sf, -cf); }

export async function mapasTerra(nuc) {
  if (nuc.mapasT) return nuc.mapasT; const A = 'assets/terra/', o = {}; o.tNB = await ladrilhos(nuc, ['SO', 'SE', 'NO', 'NE'].map((k) => `${A}nuvem_${k}.jpg`), 8192, 2, 2, { canal: true }); o.tMu = await ladrilhos(nuc, ['O', 'L'].map((k) => `${A}mundo_${k}.jpg`), 8192, 2, 1, { srgb: true });
  o.tBR = await textura(A + 'brasil.jpg', nuc, { srgb: true, repete: false }); o.tSP = await textura(A + 'sp.jpg', nuc, { srgb: true, repete: false }); o.tSQ = await textura(A + 'sp10.jpg', nuc, { srgb: true, repete: false }); o.tNo = await textura(A + 'noite.jpg', nuc, { srgb: true }); o.tNS = await textura(A + 'noite_br.jpg', nuc, { srgb: true, repete: false }); o.tNM = await textura(A + 'nuvens.jpg', nuc); return nuc.mapasT = o;
}

export const G_COB = `
#define COM_RUIDO
uniform highp sampler3D uRuido,uDet; uniform sampler2D tNB,tNM; uniform mat3 uGeo; uniform vec4 uCob; uniform float uPixN; float gT=0.;
vec2 llDe(vec3 n){ vec3 e=uGeo*n; return vec2(atan(e.y,e.x),asin(clamp(e.z,-1.,1.)))*57.29578; }
// entorta a grade do ruído para as células de nuvem não formarem fileiras
vec3 torce(vec3 s){ s.xz+=vec2(sin(s.z*.31+sin(s.x*.17)*1.7),sin(s.x*.27+1.3+sin(s.z*.21)*1.9))*1.9+vec2(sin(s.z*.071+2.),sin(s.x*.063))*4.2; return s; }
// B-spline cúbica com 4 leituras: sem a trama dos pixels do satélite quando a câmera chega perto
float suaveB(sampler2D t,vec2 uv,float n){ vec2 p=uv*n-.5,i=floor(p),f=p-i,q=1.-f,w0=q*q*q/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/n,b=(i+1.5+w3/g1)/n; return (textureLod(t,a,0.).r*g0.x+textureLod(t,vec2(b.x,a.y),0.).r*g1.x)*g0.y+(textureLod(t,vec2(a.x,b.y),0.).r*g0.x+textureLod(t,b,0.).r*g1.x)*g1.y; }
// cobertura real; uCob: ganho, corte, variação por ruído, deslocamento em longitude (foge da emenda entre duas passagens do satélite)
float cobMapa(vec2 l,float lod){ vec2 a=(l+vec2(uCob.w,0.)-vec2(-75.,-50.))/60., b=min(a,1.-a); float k=smoothstep(0.,.03,min(b.x,b.y)), c=0.; if(k>0.){ c=lod<1.?suaveB(tNB,a,16384.):0.; if(lod>0.) c=mix(c,textureLod(tNB,a,lod).r,min(lod,1.)); } if(k<1.) c=mix(textureLod(tNM,vec2(l.x/360.+.5,l.y/180.+.5),max(0.,lod-3.5)).r,c,k); return c; }
float coberturaTerra(vec2 q){ vec3 n=vec3(q.x,sqrt(max(0.,RG*RG-dot(q,q))),q.y)/RG; float c=cobMapa(llDe(n),max(0.,log2(max(gT,1.)*uPixN/.407))); c=clamp((c-uCob.y)*uCob.x,0.,1.); q=torce(q.xyy).xz; float a=textureLod(uRuido,vec3(q*.021,.37),0.).r,b=textureLod(uRuido,vec3(q*.083+.31,.71),0.).g; return clamp(c+((a-.55)*.5+(b-.45)*.5)*uCob.z*(1.-smoothstep(60.,260.,gT))*smoothstep(.02,.25,c),0.,1.); }
#define COBERTURA(q) coberturaTerra(q)
#define LONGE smoothstep(40.,400.,gT)*.75
#define GT(t) gT=t
#define TOPO(c) mix(.24,1.,uNv3.w*pow(smoothstep(.35,.97,c),1.7))
`;

export const G_FUNDO = `
uniform sampler2D tMu,tBR,tSP,tSQ,tNo,tNS; uniform vec4 uTer;   // ganho do solo, luzes da cidade, brilho do mar, airglow
float linha(float x,float s,float w){ float k=w/s; return mix(smoothstep(w,0.,abs(fract(x/s+.5)-.5)*s)/max(k,.001),1.,smoothstep(.10,.30,k)); }
// rede de ruas (km): bairros de 9 km com rumo próprio, vias expressas, avenidas, ruas e focos soltos. Média 1: some na mancha do satélite quando o pixel passa do quarteirão
float malha(vec2 k,float px){ k+=vec2(sin(k.y*.9+sin(k.x*.37)*2.),sin(k.x*.8+sin(k.y*.41)*2.))*.34; vec2 c=k/9.,i=floor(c),f=c-i,id=i; float m=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),e=g+fract(sin(vec2(dot(i+g,vec2(127.1,311.7)),dot(i+g,vec2(269.5,183.3))))*43758.5453)-f; float d=dot(e,e); if(d<m){ m=d; id=i+g; } }
  float a=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453)*1.5708; vec2 r=vec2(k.x*cos(a)+k.y*sin(a),k.y*cos(a)-k.x*sin(a)), ce=floor(r/.42), o=fract(sin(vec2(dot(ce,vec2(41.3,289.1)),dot(ce,vec2(97.7,53.1))))*43758.5453), q=(fract(r/.42)-.25-.5*o)*.42; float w=.05+px;
  return .15+.10*(linha(r.x,3.7,.09+px)+linha(r.y,2.3,.09+px))*.5+.19*(linha(r.x,.83,.02+px)+linha(r.y,.61,.02+px))*.5+.18*(linha(r.x,.145,.012+px)+linha(r.y,.112,.012+px))*.5+.38*mix(pow(o.x*o.y,1.6)*7.5*exp(-dot(q,q)/(w*w))*.0562/(w*w),1.,smoothstep(.05,.16,px)); }
vec3 soloTerra(vec3 p,vec3 d,float t){
  vec3 n=normalize(p), eT=uGeo*n; float la=asin(clamp(eT.z,-1.,1.)), lo=atan(eT.y,eT.x), cl=max(.02,cos(la)); vec3 E=vec3(-sin(lo),cos(lo),0.)*uGeo, N=vec3(-sin(la)*cos(lo),-sin(la)*sin(lo),cos(la))*uGeo; vec2 l=vec2(lo,la)*57.29578;
  vec3 R=uCamW[0].xyz*uPix, U=uCamW[1].xyz*uPix; float dn=min(dot(d,n),-.004); vec3 px=t*(R-d*dot(R,n)/dn), py=t*(U-d*dot(U,n)/dn); vec2 gx=vec2(dot(px,E)/cl,dot(px,N))/RG*57.29578*.6, gy=vec2(dot(py,E)/cl,dot(py,N))/RG*57.29578*.6;
  vec2 um=vec2(l.x/360.+.5,l.y/180.+.5); vec3 c=textureGrad(tMu,um,gx/vec2(360.,180.),gy/vec2(360.,180.)).rgb; vec2 ub=(l-vec2(-65.,-35.))/35., b=min(ub,1.-ub); float k=smoothstep(0.,.02,min(b.x,b.y)); if(k>0.) c=mix(c,textureGrad(tBR,ub,gx/35.,gy/35.).rgb,k);
  vec2 us=(l-vec2(-48.,-25.))/3.; b=min(us,1.-us); k=smoothstep(0.,.07,min(b.x,b.y)); if(k>0.) c=mix(c,textureGrad(tSP,us,gx/3.,gy/3.).rgb,k);
  us=(l-vec2(-47.06,-23.96))/.8; b=min(us,1.-us); k=smoothstep(0.,.08,min(b.x,b.y)); if(k>0.) c=mix(c,textureGrad(tSQ,us,gx/.8,gy/.8).rgb,k); { float y=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(y),c,1.3)*vec3(.90,1.05,.84),0.); }
  float ag=smoothstep(1.25,1.9,(c.b+.0002)/(c.g+.0007))*smoothstep(1.5,2.6,(c.b+.0002)/(c.r+.0007)); c=mix(c*uTer.x,vec3(.0030,.0082,.0215)+c*vec3(.05,.12,.10),ag);
  float mu=dot(n,uSol); vec2 sh=normalize(uSol.xz-n.xz*mu+1e-6)*min(2.2*sqrt(max(0.,1.-mu*mu))/max(mu,.06),30.); gT=t; float cb=COBERTURA(p.xz+sh), som=1.-.8*smoothstep(.2,.75,cb);
  vec3 Ts=transSol(RG+.001,mu), L=c/PI*(uE*Ts*max(mu,0.)*som+uAmbCima*PI*mix(.22,1.,smoothstep(-.12,.2,mu))); float cv=max(dot(-d,n),.02), F=.02+.98*pow(1.-cv,5.);
  if(ag>0.){ vec3 H=normalize(uSol-d); float nh=max(dot(n,H),.01), tg=(1.-nh*nh)/(nh*nh), s2=.03; L+=ag*uTer.z*uE*Ts*som*(.02+.98*pow(1.-max(dot(H,-d),0.),5.))*exp(-tg/s2)/(PI*s2*nh*nh*nh*nh*4.*max(cv,.08))*smoothstep(0.,.05,mu); L+=ag*F*uAmbCima*.55*smoothstep(-.1,.2,mu); }
  if(uTer.y>0.){ // luzes: rede de ruas dentro da mancha do satélite e o halo tênue que o ar espalha em volta
    vec3 nc=textureGrad(tNo,um,gx/vec2(360.,180.),gy/vec2(360.,180.)).rgb, nh=textureLod(tNo,um,3.).rgb; vec2 un=(l-vec2(-65.,-35.))/30.; b=min(un,1.-un); k=smoothstep(0.,.03,min(b.x,b.y)); float pk=sqrt(length(px)*length(py));
    if(k>0.){ vec2 tor=vec2(textureLod(uDet,vec3(p.xz*.11,.2),0.).a,textureLod(uDet,vec3(p.zx*.11,.6),0.).a)-.5; nc=mix(nc,textureGrad(tNS,un+tor*2.4/8192.,gx/30.,gy/30.).rgb,k); nh=mix(nh,textureLod(tNS,un,4.6).rgb*.6+textureLod(tNS,un,6.2).rgb*.4,k); }
    // só o azul fraco do fundo é descontado (o centro das cidades é branco no mapa); a média da vizinhança devolve o degradê do centro para a beira
    float lz=pow(max(0.,nc.r-min(nc.b,.12)*.75-.004),1.6), hz=max(0.,nh.r-min(nh.b,.12)*.75-.004), g1=textureLod(uDet,vec3(p.xz*.05,.3),0.).g; lz*=mix(.16,1.5,smoothstep(.05,.95,hz))*mix(.60,1.55,smoothstep(.25,.80,textureLod(uDet,vec3(p.xz*.23,dot(p.xz,vec2(.031,.047))),0.).g)); /* grão de bairros claros e escuros */ L+=uTer.y*smoothstep(.06,-.10,mu)*(mix(vec3(1.,.42,.11),vec3(1.,.74,.46),smoothstep(.45,1.2,g1*.5+hz*.8))*lz*1.15*malha(p.xz,pk)+vec3(1.,.45,.16)*pow(hz,1.3)*.09); }
  return L; }
vec3 fundo(vec3 ro,vec3 d,out float t){ vec2 g=esfera(ro,d,RG); t=1e7; if(g.x>0.&&g.x<1e8){ t=g.x; return soloTerra(ro+d*t,d,t); }
  vec3 c=CEU_FUNDO(d); if(uTer.w>0.){ float b=dot(ro,d); if(b<0.){ float h=length(ro-b*d)-RG-95.; c+=uTer.w*vec3(.46,.66,.30)*(h>0.?exp(-h*h/30.):1./sqrt(1.-h*.30)); } } return c; }
`;

// monta as opções da composição para uma cena com o planeta
export async function opTerra(f, lat, lon, extra = {}) {
  const m = await mapasTerra(f.nuc), uni = { uGeo: u(baseGeo(lat, lon)), uCob: u(new THREE.Vector4(1.04, .03, .5, 8)), uPixN: u(.0003), uTer: u(new THREE.Vector4(1.5, .6, 1, 0)) }; for (const k in m) uni[k] = u(m[k]);
  return { nuvens: true, passosNuv: 190, limNuv: '(r0>RG+200.?.012:1e9)' /* da órbita, o passo de 2% da distância pulava a camada de nuvens inteira; mais baixo ele fica como estava */, passosAtm: 26, alcance: '1500.', visAtm: 'mix(1.,.1,smoothstep(.0,.35,sqrt(max(0.,1.-(dot(p,p)-dot(p,d)*dot(p,d))/(RG*RG)))))' /* menos névoa azul só nos raios que chegam ao chão: o contraste das fotos da estação, com a borda intacta */, cobertura: G_COB, fundo: G_FUNDO, ...extra, uniforms: { ...uni, ...(extra.uniforms || {}) } };
}