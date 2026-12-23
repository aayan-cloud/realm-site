// One Night on Main Street: the live street behind the page. Raw WebGL2, no libraries.
// Data format: tools/town/FORMAT.md. API: SPEC.md, plus step(dt), which draws one frame now (tests and stills).

const FRAME = `layout(std140) uniform Frame{
  mat4 VP; vec4 eye, cR, cU, cF, res, fog, glow, sky0, sky1; vec4 L[6]; vec4 pw, st, sg0, sg1; vec4 lamp[16]; vec4 lens; };`;
/* eye.w time | cR.w cU.w tangents | cF.w 1 in the mirrored pass | res w h 1/w 1/h | fog rgb density | glow rgb (sun side of the haze), w calms the road under the controls of the tall hero
   sky0 zenith, w dawn | sky1 horizon, w rain | L tinted light layers | pw time since switch, master, street progress, phone
   st lamp level, exposure, letters level, goose level | sg0 sign centre, w width | sg1 height, canvas pad, depth, pixel ratio | lamp xyz + level | lens x: picture shifted up or down without tilting the camera */

const LIB = `
uniform sampler2D uN;
const vec3 WARM=vec3(1.,.56,.24);
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
vec4 enc(vec4 c){
#ifdef LDR
  return vec4(sqrt(clamp(c.rgb*.1,0.,1.)),c.a);
#else
  return vec4(min(c.rgb,vec3(40.)),c.a);
#endif
}
vec3 dec(vec3 c){
#ifdef LDR
  return c*c*10.;
#else
  return c;
#endif
}
vec3 skyc(vec3 d){
  float z=max(d.z,0.),dawn=sky0.w; vec3 c=mix(sky1.rgb,sky0.rgb,pow(z,.42));
  vec2 q=d.xy/(z+.22); float t=eye.w*.0011;
  float n=texture(uN,q*.055+vec2(t,t*.3)).r*.62+texture(uN,q*.16-vec2(t*.6,-t)).g*.38, cl=smoothstep(.36,.74,n);
  float m=max(dot(d,normalize(vec3(-.62,.62,.52))),0.); vec3 moon=vec3(.30,.42,.72)*(pow(m,7.)*.10+pow(m,60.)*.13);
  float s=max(dot(d,normalize(vec3(.93,.36,.04))),0.);
  vec3 sun=vec3(1.,.50,.22)*(pow(s,4.)*.36+pow(s,24.)*1.3);
  c=mix(c,c*.55,cl*(1.-dawn)*.8)+moon*(1.-dawn)*(.25+cl*1.1)*smoothstep(-.02,.2,d.z);
  c+=sun*dawn*(.55+cl*.6)*exp(-z*1.6)+vec3(.50,.32,.24)*dawn*cl*.15*exp(-z*1.2);
  return c;
}
vec3 haze(vec3 c,vec3 P){
  vec3 d=P-eye.xyz; float l=length(d),h=max(.5*(P.z+abs(eye.z)),0.); d/=l;
  float f=1.-exp(-l*fog.w*(.35+.65*exp(-h*.22))), g=exp(-max(P.z,0.)*.55)*(1.-exp(-l*fog.w*1.6));
  f=clamp(f+g*.20*sky0.w,0.,1.);
  float s=max(dot(d,vec3(.95,.31,0.)),0.);
  return mix(c,fog.rgb+glow.rgb*s*s,f);
}
float strike(float t,float t0,float s){ float x=t-t0; if(x<0.)return 0.; if(x<.38)return h1(floor(x*26.)+s*37.)>.55-x*.8?.95:.1; return 1.+.3*exp((.38-x)*7.); }
`;

const MESH_VS = `
layout(location=0) in vec4 aP; layout(location=1) in vec2 aN; layout(location=2) in vec2 aK; layout(location=3) in vec2 aU;
uniform vec3 uO,uS; out vec3 P,N; out vec2 U; flat out vec2 K;
void main(){
  P=uO+aP.xyz*uS; float w=aP.w*.25*mix(1.,.4,sky0.w),t=eye.w;
  P+=w*vec3(.6*sin(t*.83+P.x*.12),sin(t*1.17+P.x*.12)+.4*sin(t*2.3+P.x*.12),.25*sin(t*1.7+P.x*.12));
  vec2 e=aN; N=vec3(e,1.-abs(e.x)-abs(e.y)); if(N.z<0.)N.xy=(1.-abs(N.yx))*vec2(N.x<0.?-1.:1.,N.y<0.?-1.:1.); N=normalize(N);
  U=aU; K=vec2(aK.x*255.,aK.y); gl_Position=VP*vec4(P,1.);
}`;

const STATIC_FS = `
in vec3 P,N; in vec2 U; flat in vec2 K; out vec4 o; uniform sampler2D uA,uLa,uLb,uR0,uR2,uR3; uniform vec3 uSa,uSb;
void main(){
  vec3 a=texture(uA,U).rgb, x=texture(uLa,U).rgb, y=texture(uLb,U).rgb; x*=x*uSa; y*=y*uSb;
  vec3 l=L[0].rgb*x.r+L[1].rgb*x.g+L[2].rgb*x.b+L[3].rgb*y.r+L[4].rgb*y.g+L[5].rgb*y.b;
  vec3 v=normalize(eye.xyz-P); float up=smoothstep(.75,.95,N.z)*smoothstep(.6,.3,P.z), wet=mix(1.,.45,sky0.w);
  vec3 c=a*l*mix(1.,.55,up*wet);
  if(pw.w>.003){ vec3 e=vec3(4.4,-.42,6.7)-P; float q=dot(e,e); c+=a*vec3(.30,.52,1.)*pw.w*1.5*max(dot(N,e/sqrt(q)),0.)*exp(-q*.9)/(.10+q); }
  float f=pow(1.-max(dot(N,v),0.),5.); c+=f*(1.-up)*.10*wet*skyc(normalize(reflect(-v,N)));
  if(up>.01&&cF.w<.5){                     // wet pavement borrows the road's blurred reflection
    vec2 s=gl_FragCoord.xy*res.zw; vec4 n=texture(uN,P.xy*.9),m=texture(uN,P.xy*.07); float p=smoothstep(.46,.58,m.r*.72+n.r*.28);
    s+=(n.bg-.5)*vec2(.006,.03); vec3 r=mix(dec(texture(uR3,s).rgb),mix(dec(texture(uR2,s).rgb),dec(texture(uR0,s).rgb),.55),p); r/=1.+max(r.r,r.b)*.10;
    c+=r*up*wet*mix((.13+.60*f)*(.5+.6*n.r),.20+.75*f,p);
  }
  o=enc(vec4(haze(c,P),1.));
}`;

const ROAD_VS = `out vec3 P; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; P=vec3(10.,10.,0.)+vec3(q*260.,0.); gl_Position=VP*vec4(P,1.); }`;
const ROAD_FS = `
in vec3 P; out vec4 o; uniform sampler2D uLa,uLb,uR0,uR2,uR3; uniform vec4 uRect; uniform vec3 uSa,uSb;
float bx(vec2 p,vec2 a,vec2 b,float e){ vec2 d=max(a-p,p-b); return smoothstep(e,-e,max(d.x,d.y)); }
vec2 ring(vec2 p,float t){ vec2 g=floor(p),f=fract(p)-.5; vec3 h=h3(g); float a=t*(.7+.5*h.z)+h.x*7.,k=floor(a); a-=k; h=h3(g+k*17.); f-=(h.xy-.5)*.4;
  float r=length(f)+1e-4,w=r-a*.30; return f/r*sin(w*62.)*exp(-w*w*900.)*(1.-a)*(1.-a); }
void main(){
  vec2 p=P.xy; vec3 v=eye.xyz-P; float dist=length(v); v/=dist; float px=dist*cU.w*2.*res.w/max(v.z,.08);
  float rain=sky1.w,dawn=sky0.w;
  vec4 n0=texture(uN,p*.031),n1=texture(uN,p*mat2(.8,.6,-.6,.8)*.117+.3),n2=texture(uN,p*mat2(.6,.8,-.8,.6)*.63),n3=texture(uN,p*mat2(.37,.93,-.93,.37)*2.3);
  float side=smoothstep(-2.6,-3.6,p.y);                                   // 1 on the main road, 0 up the side street
  float kerb=min(min(abs(p.y+3.4)+step(-12.6,p.x)*step(p.x,-3.)*9.,abs(p.y+27.)),min(abs(p.x+3.),abs(p.x+12.6))+side*9.);
  float gut=exp(-kerb*2.6);
  // painted lines, worn by tyres and years
  float e=max(.012,px*.6),pt=0.,yl=0.; float ruts=.5+.5*cos((p.y+15.2)*2.1);
  vec2 q=vec2(mod(p.x+11.8,1.02),p.y); if(p.x>-11.8&&p.x<-3.1)pt=bx(q,vec2(0.,-6.6),vec2(.5,-3.7),e);
  q=vec2(p.x,mod(p.y+12.8,1.02)); if(p.y>-26.6&&p.y<-4.05)pt=max(pt,bx(q,vec2(-2.4,0.),vec2(.6,.5),e));
  pt=max(pt,bx(p,vec2(1.7,-14.8),vec2(2.15,-3.9),e)); pt=max(pt,bx(p,vec2(-15.2,-26.5),vec2(-14.75,-15.6),e)); pt=max(pt,bx(p,vec2(-12.2,-2.9),vec2(-8.1,-2.45),e));
  float c1=max(step(2.6,p.x),step(p.x,-15.6)); yl=c1*max(bx(vec2(0.,p.y),vec2(-1.,-15.13),vec2(1.,-15.02),e),bx(vec2(0.,p.y),vec2(-1.,-15.38),vec2(1.,-15.27),e));
  yl=max(yl,step(-2.,p.y)*max(bx(vec2(p.x,0.),vec2(-7.73,-1.),vec2(-7.62,1.),e),bx(vec2(p.x,0.),vec2(-7.98,-1.),vec2(-7.87,1.),e)));
  float wear=smoothstep(.25,.50,n2.r*.55+n3.r*.25+n1.g*.35-ruts*.05); pt*=wear*(.78+.22*n3.r)*mix(.45,1.,smoothstep(-20.,-13.,p.y)); yl*=wear*.85;
  // tar seams, a patched trench and manhole covers
  float seam=smoothstep(.035+e,.0,abs(p.y+9.6+(n1.r-.5)*.7))*side+smoothstep(.03+e,0.,abs(p.x-7.4+(n1.g-.5)*.8))*side; seam=min(seam,1.)*(1.-pt);
  float patch_=bx(p,vec2(3.6,-13.2),vec2(9.4,-11.1),.03);
  vec2 mc=vec2(-4.7,-9.3); if(p.x>2.)mc=vec2(5.2,-7.6); if(p.y>0.)mc=vec2(-9.6,7.); if(p.x>20.)mc=vec2(24.,-8.4); if(p.y<-16.)mc=vec2(-6.6,-19.4); vec2 md=p-mc; float mr=length(md),lid=smoothstep(.36+e,.36-e,mr),rim=smoothstep(.035+e,.0,abs(mr-.385));
  float bump=lid*(smoothstep(.2,.8,abs(sin(mr*42.)))*smoothstep(-.3,.3,sin(atan(md.y,md.x)*16.))-.4);
  // water: a film everywhere, standing water where the noise dips, in the ruts and along the kerb
  float dep=n0.r*.62+n1.r*.30+texture(uN,p*vec2(.035,.19)).g*.26-.57+gut*.33+patch_*.045-pt*.03-lid*.1;
  float pud=smoothstep(.0,.10,dep)*mix(1.,.8,dawn), damp=smoothstep(-.14,.03,dep);
  vec2 g=(vec2(n3.r,n3.g)-.5)*1.1+(n2.rg-.5)*.35; vec2 nn=g*mix(.9,.03,pud)*(1.-.4*pt)+bump*md*1.2*(1.-pud);
  float rf=rain*smoothstep(20.,5.,dist); if(rf>.01){ vec2 rp=ring(p*2.7,eye.w)+ring(p*4.3+7.7,eye.w*1.13)*.8+ring(p*3.3+3.1,eye.w*.9+.5); nn+=rp*rf*mix(.10,.42,pud); }
  nn+=(texture(uN,p*.4+eye.w*vec2(.013,.009)).rg-.5)*.05*pud;
  vec2 tilt=vec2(dot(nn,cR.xy),dot(nn,normalize(cF.xy))); vec2 s=gl_FragCoord.xy*res.zw,s0=s+tilt*vec2(.035,.11);
  vec3 r0=dec(texture(uR0,s0).rgb),r2=dec(texture(uR2,s+tilt*vec2(.02,.07)).rgb),r3=dec(texture(uR3,s+tilt*vec2(.012,.05)).rgb);
  float grit=smoothstep(.25,.8,n3.b*.35+n3.r*.7); grit=mix(grit,.6,.4+.6*smoothstep(7.,22.,dist)); r0=mix(r0,r2,.18+.5*smoothstep(12.,34.,dist)); r0=r0/(1.+max(r0.r,r0.b)*.16);
  float fr=pow(1.-max(v.z,0.),5.);
  vec3 film=(r2*.42*damp+r3*(1.-.42*damp))*(.45+.80*grit)*(.55+.45*damp);
  float calm=1.-glow.w*smoothstep(.36,.22,s.y); vec3 spec=mix(film*(.15+.85*fr),r0*(.03+.93*fr)*mix(.16,1.,smoothstep(4.5,12.,dist)),pud);
  spec*=mix(1.,.75,pt*(1.-pud))*(1.-seam*.35)*mix(1.,.5,dawn*(1.-pud))*calm;
  // light from the road's own bake
  vec2 u=(p-uRect.xy)/(uRect.zw-uRect.xy); u.y=1.-u.y; vec3 x=texture(uLa,u).rgb,y=texture(uLb,u).rgb; x*=x*uSa;y*=y*uSb;
  vec3 l=L[0].rgb*x.r+L[1].rgb*x.g+L[2].rgb*x.b+L[3].rgb*y.r+L[4].rgb*y.g+L[5].rgb*y.b;
  vec3 alb=vec3(.040,.042,.047)*(.55+.9*n3.r)*(.75+.5*n1.g)*mix(1.,.72,patch_)*(1.-.45*seam); alb=mix(alb,vec3(.06,.055,.05)*(.6+.8*lid*max(bump,0.)),max(lid,rim)); alb*=1.-.6*rim;
  alb=mix(alb,vec3(.31,.31,.30),pt*(1.-lid)); alb=mix(alb,vec3(.42,.27,.05),yl); alb*=mix(1.,.55,damp*(1.-.5*dawn)); 
  o=enc(vec4(haze(alb*l*mix(1.,.7,pud)+spec,P),1.));
}`;

const FULL_VS = `out vec2 U; void main(){ U=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(U*2.-1.,1.,1.); }`;
const SKY_FS = `in vec2 U; out vec4 o; void main(){ vec2 q=U*2.-1.; vec3 d=normalize(cF.xyz+cR.xyz*q.x*cR.w+cU.xyz*(q.y-lens.x)*cU.w); vec3 c=skyc(d);
  float s=max(dot(d,vec3(.95,.31,0.)),0.); c=mix(c,fog.rgb+glow.rgb*s*s,exp(-max(d.z,0.)*mix(16.,9.,sky0.w))); o=enc(vec4(c,1.)); }`;

const EMIT_FS = `
in vec3 P,N; in vec2 U; flat in vec2 K; out vec4 o;
void main(){
  int k=int(K.x+.5); float a=K.y,t=pw.x,m=pw.y; vec3 c,off=vec3(.010,.013,.018); float I=0.;
  if(k==0){I=st.x;c=vec3(1.,.60,.27)*13.;}
  else if(k==1){I=m*smoothstep(0.,.18,t-.8-a*.4);c=vec3(1.,.70,.38)*9.;}
  else if(k==2){I=m*strike(t,.32+a*.42,a);c=vec3(1.,.66,.33)*11.;}
  else if(k==3){float x=t-1.15;I=m*(x<0.?0.:x<.75?(h1(floor(x*19.))>.5?1.:.06):1.-.08*step(.985,h1(floor(eye.w*13.))));c=vec3(1.,.20,.05)*7.;off=vec3(.05,.045,.045);}
  else if(k==4){I=smoothstep(0.,.05,pw.z-a*.9);float w=texture(uN,vec2(P.x*.11+a,.3)).r;c=vec3(1.,.55,.25)*(.6+2.2*w)*(.45+.55*U.y*U.y);c*=1.-.6*smoothstep(.38,.62,texture(uN,vec2(P.x*.05,P.z*.03)+a).g)*(1.-U.y);}
  else if(k==5){I=smoothstep(.0,.06,.5-abs(fract(eye.w*.45)-.5)-.24);c=vec3(1.,.42,.05)*11.;off=vec3(.05,.022,.004);}
  else if(k==6){float s=.5+.5*sin(eye.w*1.5);I=.12+s*s*s;c=vec3(1.,.09,.04)*6.;}
  else {I=pw.w;c=vec3(.42,.64,1.)*(.75+3.6*exp(-3.2*length((U-vec2(.5,.08))*vec2(1.,.8))));if(I<.004)discard;}
  o=enc(vec4(haze(off+c*I,P),1.));
}`;

// the sign: instance 0 is the glow on the fascia, then the letters' metal sides from back to front, then the lit face
const SIGN_VS = `out vec2 M; flat out float D; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)-.5; int i=gl_InstanceID;
  float g=i==0?1.8:sg1.y*2.; M=q*(vec2(sg0.w,sg1.x)+g); D=float(i)/7.; gl_Position=VP*vec4(sg0.x+M.x,sg0.y+sg1.z*(1.-D),sg0.z+M.y,1.); if(i==0)gl_Position.z-=.0004*gl_Position.w; }`;
const SIGN_FS = `
in vec2 M; flat in float D; out vec4 o; uniform sampler2D uT;
float lit(vec2 u){ float r=textureLod(uT,u,0.).g; return pw.y*strike(pw.x,1.35+r*.62,r*3.)*(1.-.05*step(.99,h1(floor(eye.w*17.)+r*9.))); }
void main(){
  vec2 z=vec2(sg0.w,sg1.x)+2.*sg1.y,u=M/z+.5; u.y=1.-u.y; vec3 c; float a;
  vec3 dull=L[0].rgb*.30+L[1].rgb*.10+L[3].rgb*.55+L[5].rgb*.20;
  if(D==0.){ a=0.; float w=0.; for(int i=0;i<28;i++){ float t=float(i)*2.4,r=.10*sqrt(float(i)+.3),k=exp(-r*r*8.); vec2 d=vec2(cos(t),sin(t))*r/z; vec2 s=clamp(u+d,.002,.998); a+=k*textureLod(uT,s,5.2).r*lit(s); w+=k; }
    a/=w; a*=smoothstep(.9,.2,max(abs(M.y)-sg1.x*.5,abs(M.x)-sg0.w*.5)); c=vec3(1.,.33,.065)*a*1.8; o=vec4(enc(vec4(c,0.)).rgb,0.); return; }
  float m=texture(uT,u).r; a=smoothstep(.35,.65,m); if(a<.01)discard; float I=lit(u);
  if(D<.99){ c=dull*vec3(.22,.21,.2)*(.4+.6*D)+vec3(1.,.34,.07)*I*.55*D; }
  else { float in_=smoothstep(.55,.98,textureLod(uT,u,2.6).r); vec2 du=vec2(0.,.022/z.y); float hi=clamp(texture(uT,u).r-textureLod(uT,u-du,1.).r,0.,1.);
    c=dull*(vec3(.40,.41,.43)*(.75+.25*smoothstep(-.5,.5,M.y/sg1.x))+hi*.5); c+=mix(vec3(1.,.34,.06)*1.8,vec3(1.,.70,.36)*3.0,in_)*I; }
  vec3 P=vec3(sg0.x+M.x,sg0.y,sg0.z+M.y); o=vec4(enc(vec4(haze(c,P),1.)).rgb*a,a);
}`;

const GLASS_FS = `
in vec3 P,N; in vec2 U; flat in vec2 K; out vec4 o;
void main(){
  vec3 v=eye.xyz-P; float d=length(v); v/=d; vec3 n=normalize(cross(dFdx(P),dFdy(P))); if(dot(n,v)<0.)n=-n;
  vec2 q=vec2(abs(n.x)>.7?P.y:P.x,P.z); float wob=texture(uN,q*.13).r-.5; vec3 r=reflect(-v,normalize(n+vec3(wob*.05,0.,wob*.04)));
  float f=.04+.96*pow(1.-max(dot(n,v),0.),5.); vec3 c=skyc(vec3(r.xy,abs(r.z)))*f*1.6; float a=f*.8+(K.x>.5?.55:.06); c+=vec3(.012,.017,.028)*(1.-sky0.w)*(K.x>.5?1.:.25)*U.y;
  float near=smoothstep(17.,7.,d)*mix(.35,1.,sky1.w);
  if(near>.01&&K.x<1.5){ for(int i=0;i<2;i++){ float s=i==0?11.:23.; vec2 g=q*s; float col=floor(g.x); if(i==0)g.y+=eye.w*.35*step(.8,h1(col+3.))*sky1.w+h1(col)*9.; vec2 id=floor(g); vec3 h=h3(id+float(i)*31.); vec2 e=fract(g)-.5-(h.xy-.5)*.5; e.y*=.8;
      float R=.10+.20*h.z*h.z,l=length(e)/R; if(l<1.&&h.y>.35){ float b=(1.-l*l)*near; vec3 k=(L[2].rgb*.22+L[1].rgb*.06)*smoothstep(-.2,.9,-e.y/R)+skyc(vec3(0.,.3,.6))*1.2*smoothstep(.3,.9,e.y/R)+L[3].rgb*.10*smoothstep(.75,1.,1.-length(e/R-vec2(-.3,.35))); c=mix(c,k,b*.75); a=max(a,b*.35); } } }
  float h=1.-exp(-d*fog.w*.6); o=vec4(enc(vec4(c,1.)).rgb*(1.-h),clamp(a,0.,.95)*(1.-h));
}`;

const CONE_VS = `out vec2 U; flat out vec4 C; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec4 l=lamp[gl_InstanceID]; bool g=gl_InstanceID>7; float R=g?.75:2.3,H=g?1.5:l.z+.5;
  vec3 d=eye.xyz-l.xyz; vec2 s=normalize(vec2(-d.y,d.x)); U=vec2(q.x*2.-1.,q.y); vec3 P=l.xyz+vec3(s*U.x*R,.5*(g?.2:1.)-q.y*H); if(g)P.y+=q.y*.45;
  C=vec4(g?vec3(1.,.55,.24)*.26:vec3(1.,.58,.27)*.24,l.w*smoothstep(.95,.5,abs(normalize(d).z))*exp(-length(d)*.018)); gl_Position=l.w<.003?vec4(2.,2.,2.,1.):VP*vec4(P,1.); }`;
const CONE_FS = `in vec2 U; flat in vec4 C; out vec4 o; void main(){ float y=U.y-.11,w=.07+max(y,0.)*.95,x=abs(U.x)/w; float b=smoothstep(1.,.1,x)*smoothstep(-.005,.02,y)*exp(-max(y,0.)*2.7)*smoothstep(.89,.45,y);
  float h=exp(-dot(vec2(U.x,(U.y-.11)*2.2),vec2(U.x,(U.y-.11)*2.2))*26.)*1.1*smoothstep(1.,.7,abs(U.x))*smoothstep(0.,.06,U.y); b=b*(.8+.5*texture(uN,vec2(U.x*.2,U.y*.22-eye.w*.05)).r)+h; o=vec4(enc(vec4(C.rgb*C.w*b,0.)).rgb,0.); }`;

const RAIN_VS = `out vec2 U; out vec3 C; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); float i=float(gl_InstanceID); vec3 r=vec3(h1(i+.1),h1(i+.37),h1(i+.73)),B=vec3(20.,20.,11.);
  float sp=8.5+3.*r.x; vec3 vel=vec3(-1.1,.35,-sp),c=eye.xyz+vec3(normalize(cF.xy)*8.5,2.2),p=c+mod(r*B+vel*eye.w-c,B)-.5*B; float d=dot(p-eye.xyz,cF.xyz);
  float len=.16+.30*r.y,w=max(.0022,d*cU.w*res.w*(.75+.35*sg1.w)); vec3 dir=normalize(vel); vec3 s=normalize(cross(dir,p-eye.xyz)); p+=dir*len*(q.y-.5)+s*w*(q.x*2.-1.);
  vec3 k=vec3(.10,.14,.22)*.30; for(int j=0;j<8;j++){ vec3 e=lamp[j].xyz-p; k+=vec3(1.,.62,.32)*lamp[j].w*1.5/(1.2+dot(e,e)*1.1); }
  vec3 b=max(vec3(0.),max(vec3(0.,-3.5,0.)-p,p-vec3(11.5,-.2,4.6))); k+=vec3(1.,.62,.30)*(L[2].w*.13+st.z*.07)*exp(-dot(b,b)*.35);
  U=q; float th=.0022/w; C=k*sky1.w*smoothstep(.9,2.6,d)*smoothstep(15.,8.,d)*clamp(th*1.6,.22,1.); gl_Position=p.z<.02||d<.5?vec4(2.,2.,2.,1.):VP*vec4(p,1.); }`;
const RAIN_FS = `in vec2 U; in vec3 C; out vec4 o; void main(){ float x=1.-abs(U.x*2.-1.),y=U.y*(1.-U.y)*4.; o=vec4(enc(vec4(C*x*y,0.)).rgb,0.); }`;

const COPY_FS = `in vec2 U; out vec4 o; uniform sampler2D uX,uY,uZ; void main(){ vec2 u=vec2(U.x,U.y); o=vec4(texture(uX,u).r,texture(uY,u).r,texture(uZ,u).r,1.); }`;
const BLUR_FS = `in vec2 U; out vec4 o; uniform sampler2D uX,uY; uniform vec4 uB; uniform int uM; vec3 t(vec2 d){ return dec(texture(uX,U+d*uB.xy).rgb); }
void main(){ vec3 c=vec3(0.);
  if(uM==0){ c=(t(vec2(-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.))+t(vec2(1.)))*.25; }
  else if(uM==1){ c=t(vec2(0.))*.28+(t(vec2(-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.))+t(vec2(1.)))*.18; if(uB.z>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(l-uB.z,0.)/max(l,1e-4); } }
  else if(uM==2){ c=t(vec2(0.))*4.+(t(vec2(1.,0.))+t(vec2(-1.,0.))+t(vec2(0.,1.))+t(vec2(0.,-1.)))*2.+t(vec2(1.))+t(vec2(-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.)); c=c/16.*uB.z+dec(texture(uY,U).rgb)*uB.w; }
  else { float s=0.; for(int i=-7;i<=7;i++){ float x=float(i),w=exp(-x*x*.055); c+=w*t(vec2(mod(x,2.)*.9-.45,x)); s+=w; } c/=s; }
  o=enc(vec4(c,1.)); }`;
const FINAL_FS = `in vec2 U; out vec4 o; uniform sampler2D uX,uY; uniform float uG;
void main(){
  vec3 c=dec(texture(uX,U).rgb)+dec(texture(uY,U).rgb)*mix(.85,.45,sky0.w); vec2 q=U-.5; q.x*=mix(1.,res.x*res.w,.35);
  c*=st.y*(1.-smoothstep(.25,.95,length(q))*mix(.55,.22,sky0.w));
  c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
  c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  float l=dot(c,vec3(.2126,.7152,.0722)); c+=mix(vec3(-.004,.002,.018),vec3(.012,.004,-.010),smoothstep(0.,.55,l))*(1.-l); c=mix(vec3(l),c,mix(1.06,1.16,sky0.w)); c=mix(c,c*c*(3.-2.*c),.28*sky0.w);
  vec2 g=gl_FragCoord.xy; float n=h3(g+uG*61.7).x+h3(g+uG*61.7+19.3).y-1.; c+=n*mix(.022,.012,l)*mix(1.,.8,sky0.w);
  o=vec4(clamp(c,0.,1.),1.);
}`;

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const h1 = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const strike = (t, t0, s) => { const x = t - t0; return x < 0 ? 0 : x < .38 ? (h1(Math.floor(x * 26) + s * 37) > .55 - x * .8 ? .95 : .1) : 1 + .3 * Math.exp((.38 - x) * 7); };

// ------------------------------------------------------------------ data
async function loadData(base, phone, ver = '') {
  const get = async f => { const r = await fetch(new URL(f + ver, base)); if (!r.ok) throw new Error(`town: ${f} ${r.status}`); return r; };
  if (typeof DecompressionStream === 'undefined') throw new Error('town: DecompressionStream is unavailable');
  const m = await (await get('town.json')).json(), set = m.files[phone ? 'm' : 'd'], names = [...set.albedo, ...set.atlas, ...set.road];
  const [bin, ...blobs] = await Promise.all([get(m.bin).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), ...names.map(f => get(f).then(r => r.blob()))]);
  const b = new Uint8Array(bin), n = m.verts, S = []; let at = 0;
  for (let s = 0; s < 8; s++) { const a = new Uint16Array(n); let p = 0; for (let i = 0; i < n; i++) { const z = b[at + i] | b[at + n + i] << 8; p = p + (z >>> 1 ^ -(z & 1)) & 65535; a[i] = p; } S.push(a); at += 2 * n; }
  const vert = new Uint16Array(n * 8), order = [0, 1, 2, 3, 6, 7, 4, 5]; for (let k = 0; k < 8; k++) { const a = S[order[k]]; for (let i = 0; i < n; i++) vert[i * 8 + k] = a[i]; }
  const N = m.indices, index = new Uint32Array(N); for (let i = 0, p = 0; i < N; i++) { const z = b[at + i] | b[at + N + i] << 8 | b[at + 2 * N + i] << 16; p += z >>> 1 ^ -(z & 1); index[i] = p; }
  return { m, blobs, vert, index };
}
const decode = async blob => {
  try { return await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
  catch { const i = new Image(), u = URL.createObjectURL(blob); i.src = u; await i.decode(); URL.revokeObjectURL(u); return i; }
};
function noisePixels() {
  const n = 256, o = new Uint8Array(n * n * 4); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let c = 0; c < 2; c++) {
    const acc = new Float32Array(n * n);
    for (let f = 8, amp = .5; f <= 64; f *= 2, amp *= .5) { const g = Float32Array.from({ length: f * f }, rnd), k = n / f;
      for (let y = 0; y < n; y++) { const Y = y / k | 0, v = ss(0, 1, y / k - Y), a = Y * f, b = (Y + 1) % f * f; for (let x = 0; x < n; x++) { const X = x / k | 0, u = ss(0, 1, x / k - X), X1 = (X + 1) % f; acc[y * n + x] += amp * lerp(lerp(g[a + X], g[a + X1], u), lerp(g[b + X], g[b + X1], u), v); } } }
    for (let i = 0; i < n * n; i++) o[i * 4 + c] = clamp((acc[i] / .9375 - .5) * 1.45 + .5) * 255;
  }
  for (let i = 0; i < n * n; i++) { o[i * 4 + 2] = rnd() * 255; o[i * 4 + 3] = rnd() * 255; }
  return o;
}

// ------------------------------------------------------------------ sign artwork: red = letters, green = one random value per letter
const JOINED = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff\ufb1d-\ufefc]/;
const STRETCH = ['expanded', 'semi-expanded', 'normal', 'semi-condensed', 'condensed'];
// Some WebKit builds ignore the weight axis of a variable font: the ink of a bold H tells, and the letters are then thickened with a stroke.
let thinFor = '', isThin = false;
function thin(family) {
  if (thinFor === family) return isThin; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true });
  const ink = w => { g.clearRect(0, 0, 64, 64); g.font = `${w} 50px ${family}`; g.fillText('H', 6, 52); const p = g.getImageData(0, 0, 64, 64).data; let a = 0; for (let i = 3; i < p.length; i += 4) a += p[i]; return a; };
  thinFor = family; return isThin = ink(800) < ink(200) * 1.25;
}
function paintSign(cv, text, W, H, pad, family) {
  const px = cv.width / (W + 2 * pad), g = cv.getContext('2d', { willReadFrequently: false }), font = (s, z) => `800 ${s} ${z}px ${family}`, E = 200, words = text.split(' ');
  const fat = thin(family) ? .10 : 0, TR = .035 + fat * .3;
  const measure = (s, str) => { g.font = font(s, E); return (g.measureText(str).width + E * TR * (str.length - 1)) / E; }; g.font = font('normal', E); const cap = (g.measureText('H').actualBoundingBoxAscent || E * .72) / E;
  const fit = (lines, h) => { let r = null; for (const s of STRETCH) { const w = Math.max(...lines.map(l => measure(s, l))), z = Math.min(h / cap, W * .985 / w); if (!r || z > r.z * 1.03) r = { s, z, lines }; if (z * cap >= h * .98) break; } return r; };
  let best = fit([text], H * .94);
  if (words.length > 1 && best.z * cap < H * .40) { // two lines, broken where they come out most even
    const long = l => Math.max(...l.map(s => measure('condensed', s))), two = fit(words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).reduce((a, b) => long(b) < long(a) ? b : a), H * .42); if (two.z > best.z * 1.08) best = two;
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter'; g.textBaseline = 'alphabetic';
  const z = best.z * px, n = best.lines.length; let id = 1;
  best.lines.forEach((line, k) => {
    g.font = font(best.s, z); const tr = z * TR, w = g.measureText(line).width + tr * (line.length - 1), c = cap * z, gap = H * px * .13, y = cv.height / 2 + c / 2 + (k - (n - 1) / 2) * (c + gap); let x = (cv.width - w) / 2, x0 = 0;
    const top = k ? y - c - gap / 2 : 0, bot = k === n - 1 ? cv.height : y + gap / 2;
    // letters light up one by one, except in scripts that join their letters or run right to left: those stay in one piece
    const each = JOINED.test(line) ? [line] : line; if (each !== line) x = (cv.width - g.measureText(line).width) / 2;
    for (let i = 0; i < each.length; i++) {
      const a = x + g.measureText(line.slice(0, i)).width + tr * i, e = i === each.length - 1 ? cv.width : x + g.measureText(line.slice(0, i + 1)).width + tr * (i + .5);
      g.fillStyle = `rgb(0,${Math.floor(h1(id++ * 1.7) * 255)},0)`; g.fillRect(Math.round(x0), Math.round(top), Math.round(e) - Math.round(x0), Math.round(bot) - Math.round(top)); x0 = e;
      g.fillStyle = '#f00'; g.fillText(each[i], a, y); if (fat) { g.strokeStyle = '#f00'; g.lineWidth = z * fat; g.lineJoin = 'miter'; g.miterLimit = 3; g.strokeText(each[i], a, y); }
    }
  });
}

// ------------------------------------------------------------------ GPU
function makeGPU(gl, d, imgs, opt) {
  const m = d.m, fl = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const progs = [], tex = (w, h, f, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (f) gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const fbo = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
  let hdr = false; if (fl && opt.hdr !== false) { const t = tex(4, 4, gl.RGBA16F), f = fbo(t); hdr = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.deleteFramebuffer(f); gl.deleteTexture(t); }
  const FMT = hdr ? gl.RGBA16F : gl.RGBA8, samples = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, FMT, gl.SAMPLES) || [0])[0] || 0), HEAD = `#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n${hdr ? '' : '#define LDR\n'}${FRAME}`;
  const program = (vs, fs, lib = LIB) => {
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, HEAD + (vs === RAIN_VS ? 'float h1(float n){return fract(sin(n*12.9898)*43758.5453);}' : '') + vs], [gl.FRAGMENT_SHADER, HEAD + lib + fs]].map(([k, s]) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; });
    gl.linkProgram(p); const o = { p, sh, u: {} }; progs.push(o); return o;
  };
  const P = { stat: program(MESH_VS, STATIC_FS), road: program(ROAD_VS, ROAD_FS), sky: program(FULL_VS, SKY_FS), emit: program(MESH_VS, EMIT_FS), sign: program(SIGN_VS, SIGN_FS), glass: program(MESH_VS, GLASS_FS), cone: program(CONE_VS, CONE_FS), rain: program(RAIN_VS, RAIN_FS), copy: program(FULL_VS, COPY_FS), blur: program(FULL_VS, BLUR_FS), final: program(FULL_VS, FINAL_FS) };
  // all programs compile in parallel, then link status is read
  const UNIT = { uN: 0, uA: 1, uLa: 2, uLb: 3, uR0: 4, uR2: 5, uR3: 6, uT: 7, uX: 8, uY: 9, uZ: 10 };
  for (const o of progs) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('town shader: ' + (o.sh.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(o.p)));
    o.sh.forEach(s => gl.deleteShader(s)); gl.useProgram(o.p); const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(o.p, i), l = a && gl.getUniformLocation(o.p, a.name); if (l) { o.u[a.name] = l; if (a.name in UNIT) gl.uniform1i(l, UNIT[a.name]); } }
    const b = gl.getUniformBlockIndex(o.p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(o.p, b, 0);
  }
  const ubo = [0, 1].map(() => { const b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, UB * 4, gl.DYNAMIC_DRAW); return b; }); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo[0]);
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }, vaoNone = gl.createVertexArray(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d.vert, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.index, gl.STATIC_DRAW);
  [[4, gl.UNSIGNED_SHORT, 0], [2, gl.BYTE, 8], [2, gl.UNSIGNED_BYTE, 10], [2, gl.UNSIGNED_SHORT, 12]].forEach(([n, t, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, true, 16, o); }); gl.bindVertexArray(vaoNone);
  // static textures; three gray light maps are merged into one RGB texture
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.activeTexture(gl.TEXTURE8);
  const mip = (t, max, an) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (max) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, max); if (an && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, an); gl.generateMipmap(gl.TEXTURE_2D); return t; };
  const upload = (img, fmt) => { const t = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, gl.RGBA, gl.UNSIGNED_BYTE, img); return t; };
  const albedo = mip(upload(imgs[0], gl.SRGB8_ALPHA8), 4, 4), merge = k => {
    const s = imgs[k], t = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, s.width, s.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const src = [0, 1, 2].map(i => upload(imgs[k + i], gl.RGBA8)), f = fbo(t);
    gl.viewport(0, 0, s.width, s.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.copy.p); src.forEach((x, i) => bind(8 + i, x)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteFramebuffer(f); src.forEach(x => gl.deleteTexture(x)); gl.activeTexture(gl.TEXTURE8); return mip(t, 3, 4); };
  const La = merge(1), Lb = merge(4), Ra = merge(7), Rb = merge(10), noise = tex(0, 0, 0, gl.LINEAR, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels()); mip(noise, 0, 8);
  const sign = tex();
  bind(0, noise); bind(1, albedo); bind(7, sign); gl.depthFunc(gl.LEQUAL);
  for (const [p, k] of [[P.stat, 'atlas'], [P.road, 'road']]) { const s = m.layers.map(l => l[k]); gl.useProgram(p.p); gl.uniform3f(p.u.uSa, s[0], s[1], s[2]); gl.uniform3f(p.u.uSb, s[3], s[4], s[5]); }
  gl.uniform4f(P.road.u.uRect, ...m.road);

  let T = null;
  const free = () => { if (T) { T.tx.forEach(t => gl.deleteTexture(t)); T.fb.forEach(f => gl.deleteFramebuffer(f)); T.rb.forEach(r => gl.deleteRenderbuffer(r)); T = null; } };
  const targets = (w, h) => {
    free(); gl.activeTexture(gl.TEXTURE11); T = { w, h, tx: [], fb: [], rb: [], bloom: [] };
    const tg = (w, h, depth) => { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const t = tex(w, h, FMT), f = fbo(t); T.tx.push(t); T.fb.push(f); if (depth) { const r = rb(0, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); } return { t, f, w, h }; };
    const rb = (s, f, w, h) => { const r = gl.createRenderbuffer(); T.rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); s > 1 ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); return r; };
    T.main = tg(w, h, samples < 2);
    if (samples > 1) { const c = rb(samples, FMT, w, h), z = rb(samples, gl.DEPTH_COMPONENT24, w, h), f = fbo(); T.fb.push(f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); T.ms = { f, w, h }; if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) T.ms = null; }
    if (!T.ms && samples > 1) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.main.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(0, gl.DEPTH_COMPONENT24, w, h)); }
    T.r0 = tg(w / 2, h / 2, true); T.r1 = tg(w / 4, h / 4); T.r2 = tg(w / 4, h / 4); T.r3 = tg(w / 4, h / 4);
    for (let i = 0, W = w / 2, H = h / 2; i < 6 && Math.min(W, H) > 6; i++, W /= 2, H /= 2) T.bloom.push([tg(W, H), tg(W, H)]);
  };
  const pass = (t, clear) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : T.w, t ? t.h : T.h); if (clear) { gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } };
  const filter = (dst, src, mode, x, y, a = 0, b = 0, src2) => { pass(dst); bind(8, src.t); if (src2) bind(9, src2.t); gl.uniform1i(P.blur.u.uM, mode); gl.uniform4f(P.blur.u.uB, x / src.w, y / src.h, a, b); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const Q = m.quant, R = m.ranges, mesh = (p, range, q) => { if (!range[1]) return; gl.uniform3f(p.u.uO, Q[q].o[0], Q[q].o[1], Q[q].o[2]); gl.uniform3f(p.u.uS, Q[q].s[0], Q[q].s[1], Q[q].s[2]); gl.drawElements(gl.TRIANGLES, range[1], gl.UNSIGNED_INT, range[0] * 4); };
  const scene = (mirror, rain, cones) => {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo[mirror ? 1 : 0]); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); if (mirror) { bind(5, null); bind(6, null); bind(4, null); }
    gl.bindVertexArray(vao); bind(2, La); bind(3, Lb); if (!mirror) bind(4, T.r0.t); gl.useProgram(P.stat.p); mesh(P.stat, R.near, 0); mesh(P.stat, R.far, 1); gl.useProgram(P.emit.p); mesh(P.emit, R.emit, 1); gl.bindVertexArray(vaoNone);
    if (!mirror) { bind(2, Ra); bind(3, Rb); gl.useProgram(P.road.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.useProgram(P.sky.p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.useProgram(P.sign.p); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 8);
    if (!mirror) { gl.bindVertexArray(vao); gl.useProgram(P.glass.p); mesh(P.glass, R.glass, 1); gl.bindVertexArray(vaoNone); }
    gl.blendFunc(gl.ONE, gl.ONE); if (cones) { gl.useProgram(P.cone.p); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 16); }
    if (!mirror && rain) { gl.useProgram(P.rain.p); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rain); }
  };
  const INV = [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT], INVD = [gl.DEPTH_ATTACHMENT];
  return {
    hdr, samples, targets,
    signImage(cv) { bind(7, sign); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.generateMipmap(gl.TEXTURE_2D); },
    draw(main, mirror, rain, grain) {
      gl.bindBuffer(gl.UNIFORM_BUFFER, ubo[0]); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, main); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo[1]); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, mirror);
      gl.clearColor(0, 0, 0, 1); pass(T.r0, true); scene(true, 0, true); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INVD);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.blur.p); filter(T.r1, T.r0, 0, 1, 1); filter(T.r2, T.r1, 3, 1, 1.4); filter(T.r3, T.r2, 3, 2, 4.2); bind(5, T.r2.t); bind(6, T.r3.t);
      pass(T.ms || T.main, true); scene(false, rain, true);
      if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.main.f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, INV); }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.blur.p); const B = T.bloom, n = B.length;
      for (let i = 0; i < n; i++) filter(B[i][0], i ? B[i - 1][0] : T.main, 1, 1, 1, i ? 0 : .55);
      for (let i = n - 2; i >= 0; i--) filter(B[i][1], i === n - 2 ? B[n - 1][0] : B[i + 1][1], 2, 1, 1, .72, .30, B[i][0]);
      pass(null); gl.useProgram(P.final.p); bind(8, T.main.t); bind(9, B[0][1].t); gl.uniform1f(P.final.u.uG, grain); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
const UB = 4 * (4 + 9 + 6 + 4 + 16 + 1);

// ------------------------------------------------------------------ the town
export async function createTown(canvas, opts = {}) {
  const base = new URL(opts.base || 'assets/town/', document.baseURI), still = !!opts.reducedMotion;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  if (!gl) throw new Error('town: WebGL2 is unavailable');
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, phone = opts.quality ? opts.quality === 'phone' : gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || (coarse && Math.min(screen.width, screen.height) < 900) || (navigator.deviceMemory || 8) <= 3;
  let family = 'sans-serif'; const font = new FontFace('Mona Sans', `url("${new URL(opts.font || '../fonts/mona-sans.woff2', base)}") format("woff2")`, { weight: '200 900', stretch: '75% 125%' });
  const fontReady = Promise.race([font.load().then(f => { document.fonts.add(f); family = '"Mona Sans", sans-serif'; }), new Promise(r => setTimeout(r, 4000))]).catch(() => {});
  const d = await loadData(base, phone, opts.v ? '?v=' + opts.v : ''), m = d.m; await fontReady;
  let gpu = makeGPU(gl, d, await Promise.all(d.blobs.map(decode)), opts);

  const PAD = .3, art = document.createElement('canvas'); art.width = 2048; art.height = Math.round(2048 * (m.sign.h + 2 * PAD) / (m.sign.w + 2 * PAD));
  const DPR = 1.75, MAXPX = phone ? 1.6e6 : 4.2e6, RAIN = phone ? 520 : 1100, cam = new Float64Array(7), key = [], U0 = new Float32Array(UB), U1 = new Float32Array(UB);
  const order = opts.order || [0, 1, 2, 3, 4], far = k => order[k] >= 3 ? 1 : 0; // opening, window, bedroom, whole street, dawn
  for (const k of order) key.push([m.cams.tall[k], m.cams.wide[k]]);
  let name = '', time = 20, last = 0, raf = 0, wanted = false, lost = false, dead = false, dirty = true, sized = false, scale = 1, W = 0, H = 0;
  let goal = 0, prog = 0, low = 0, drop = 0, on = false, since = 0, master = 0, phoneAt = -99, px = 0, py = 0, sx = 0, sy = 0, pending = null, grain = 0;
  let ms = 16.7, slow = 0, fast = 0, warm = 0, drops = 0, frames = 0;

  const paint = () => { paintSign(art, name, m.sign.w, m.sign.h, PAD, family); gpu.signImage(art); };
  const size = () => {
    const w = canvas.clientWidth || canvas.width || 1, h = canvas.clientHeight || canvas.height || 1; let r = Math.min(window.devicePixelRatio || 1, DPR); r = Math.min(r, Math.sqrt(MAXPX / (w * h))) * scale;
    const nw = Math.max(2, Math.round(w * r)), nh = Math.max(2, Math.round(h * r)); sized = true; if (nw === W && nh === H) return; W = canvas.width = nw; H = canvas.height = nh; gpu.targets(W, H);
  };
  const v4 = (i, a, b, c, w) => { U0[i * 4] = a; U0[i * 4 + 1] = b; U0[i * 4 + 2] = c; U0[i * 4 + 3] = w; };
  const basis = (U, x, y, z, f, r, u, tx, ty, s, w, h) => { // the row for y carries the lens shift
    const dy = U0[UB - 4];
    const n = .15, F = 420, a = (F + n) / (F - n), b = 2 * F * n / (F - n), fz = f[2] * s, rz = r[2] * s, uz = u[2] * s, Z = z * s; U.set(U0);
    const rd = r[0] * x + r[1] * y + rz * Z, ud = u[0] * x + u[1] * y + uz * Z, fd = f[0] * x + f[1] * y + fz * Z;
    U[0] = r[0] / tx; U[4] = r[1] / tx; U[8] = rz / tx; U[12] = -rd / tx; U[1] = u[0] / ty + dy * f[0]; U[5] = u[1] / ty + dy * f[1]; U[9] = uz / ty + dy * fz; U[13] = -ud / ty - dy * fd;
    U[2] = f[0] * a; U[6] = f[1] * a; U[10] = fz * a; U[14] = -fd * a - b; U[3] = f[0]; U[7] = f[1]; U[11] = fz; U[15] = -fd;
    U[16] = x; U[17] = y; U[18] = Z; U[19] = time % 3600; U[20] = r[0]; U[21] = r[1]; U[22] = rz; U[23] = tx; U[24] = u[0]; U[25] = u[1]; U[26] = uz; U[27] = ty; U[28] = f[0]; U[29] = f[1]; U[30] = fz; U[31] = s < 0 ? 1 : 0; U[32] = w; U[33] = h; U[34] = 1 / w; U[35] = 1 / h;
  };
  const f = [0, 0, 0], r = [0, 0, 0], u = [0, 0, 0], lampsN = (m.lights.lamps || []).slice(0, 8), gooseN = (m.lights.goose || []).slice(0, 8);

  function update(dt) {
    time += dt; const ease = still ? 1 : 1 - Math.exp(-dt * 5.5); prog += (goal - prog) * ease; if (Math.abs(goal - prog) < 1e-4) prog = goal; drop += (low - drop) * ease; sx += (px - sx) * ease * .7; sy += (py - sy) * ease * .7;
    if (on) { since += dt; master = Math.min(1, master + dt * 8); } else { master = Math.max(0, master - dt * 3.2); if (master === 0) since = 0; }
    if (pending && since >= 2.4) { pending.done(); pending = null; }
    grain = still ? 3 : Math.floor(time * 24) % 97;
  }
  function uniforms() {
    // camera: Catmull-Rom through the keys, tall and wide framings blended by aspect ratio
    const asp = W / H, wide = clamp(Math.log(asp / .4615) / Math.log(1.7778 / .4615)), i = Math.min(3, Math.floor(prog)), t = prog - i, a = key[Math.max(0, i - 1)], b = key[i], c = key[i + 1], e = key[Math.min(4, i + 2)];
    for (let k = 0; k < 7; k++) { const A = lerp(a[0][k], a[1][k], wide), B = lerp(b[0][k], b[1][k], wide), C = lerp(c[0][k], c[1][k], wide), E = lerp(e[0][k], e[1][k], wide); cam[k] = .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - E) * t * t + (3 * B - A - 3 * C + E) * t * t * t); }
    const br = still ? 0 : 1; let x = cam[0] + br * .035 * Math.sin(time * .31), y = cam[1] + br * .03 * Math.sin(time * .23 + 1), z = cam[2] + br * .02 * Math.sin(time * .41 + 2);
    let fx = cam[3] - x, fy = cam[4] - y, fz = cam[5] - z, l = Math.hypot(fx, fy); const ox = fy / l, oy = -fx / l; x += ox * sx * .16; y += oy * sx * .16; z += -sy * .07; fx = cam[3] + ox * sx * .05 - x; fy = cam[4] + oy * sx * .05 - y; fz = cam[5] - z; l = Math.hypot(fx, fy, fz);
    f[0] = fx / l; f[1] = fy / l; f[2] = fz / l; l = Math.hypot(f[0], f[1]); r[0] = f[1] / l; r[1] = -f[0] / l; r[2] = 0; u[0] = r[1] * f[2]; u[1] = -r[0] * f[2]; u[2] = r[0] * f[1] - r[1] * f[0];
    const ty = Math.tan(cam[6] * Math.PI / 360) * (asp > 1.95 ? Math.sqrt(1.95 / asp) : 1), tx = ty * asp;
    // time of night and the state of every light
    const dawn = ss(3.2, 3.95, prog), night = 1 - dawn, rain = 1 - ss(3.15, 3.65, prog), street = lerp(far(i), far(i + 1), ss(.2, 1, t)), T = since, sag = on && T < .7 ? 1 - .8 * ss(0, .05, T) * (1 - ss(.28, .7, T)) : 1;
    const lamp = night * sag * (1 - .04 * (h1(Math.floor(time * 9)) > .985)), pend = master * ss(.8, 1.35, T), neon = master * (T > 1.15 ? T < 1.9 ? .5 : 1 : 0); let goose = 0, let_ = 0;
    for (let k = 0; k < 4; k++) goose += strike(T, .32 + k / 3 * .42, k / 3) / 4; for (let k = 0; k < 6; k++) let_ += strike(T, 1.35 + k / 5 * .62, k * .6) / 6; goose *= master; let_ *= master;
    const ph = clamp((time - phoneAt) / .12) * (1 - ss(3.1, 4.1, time - phoneAt)) * (.92 + .08 * Math.sin(time * 9)), k = .85;
    v4(9, lerp(.0230, .88, dawn), lerp(.0410, .73, dawn), lerp(.080, .64, dawn), lerp(.0085, .0040, dawn) + .003 * ss(3, 3.4, prog) * (1 - ss(3.6, 4, prog))); v4(10, .012 + 1.15 * dawn, .010 + .60 * dawn, .012 + .20 * dawn, .8 * (1 - ss(.15, .75, wide)) * (1 - ss(.05, .5, prog)));
    v4(11, lerp(.0085, .17, dawn), lerp(.0200, .41, dawn), lerp(.052, .82, dawn), dawn); v4(12, lerp(.0300, 1.42, dawn), lerp(.0570, 1.02, dawn), lerp(.115, .74, dawn), rain);
    const mo = night * 1.8 + dawn * .50, sh = pend * lerp(1, .42, dawn), si = (goose * .62 + let_ * .30 + neon * .08) * lerp(1, .4, dawn), sr = street * lerp(1.1, .35, dawn);
    v4(13, .44 * mo, .62 * mo, 1.05 * mo, mo); v4(14, 1.2 * lamp * k, .69 * lamp * k, .33 * lamp * k, lamp); v4(15, 1.05 * sh, .66 * sh, .35 * sh, sh); v4(16, 1.05 * si, .54 * si, .22 * si, si); v4(17, 1 * sr, .60 * sr, .30 * sr, sr); v4(18, 1.56 * dawn, 1.08 * dawn, .72 * dawn, dawn);
    v4(19, since, master, street, ph); v4(20, lamp, lerp(1.12 + .5 * street, 1.02, dawn), let_, goose); v4(21, m.sign.c[0], m.sign.c[1], m.sign.c[2], m.sign.w); v4(22, m.sign.h, PAD, .085, W / Math.max(1, canvas.clientWidth || W));
    for (let j = 0; j < 8; j++) { const a = lampsN[j], b = gooseN[j]; a ? v4(23 + j, a[0], a[1], a[2], lamp) : v4(23 + j, 0, 0, -99, 0); b ? v4(31 + j, b[0], b[1], b[2], master * strike(T, .32 + b[3] * .42, b[3]) * lerp(1, .25, dawn)) : v4(31 + j, 0, 0, -99, 0); }
    v4(39, -2 * drop * (1 - ss(0, .7, prog)), 0, 0, 0);
    basis(U1, x, y, z, f, r, u, tx, ty, -1, Math.round(W / 2), Math.round(H / 2)); basis(U0, x, y, z, f, r, u, tx, ty, 1, W, H); return rain;
  }
  function render() { if (lost || dead) return; if (!sized) size(); if (dirty) { dirty = false; paint(); } const rain = uniforms(); gpu.draw(U0, U1, Math.round(RAIN * rain), grain); frames++; }
  function adapt(dt) {
    if (dt > .25 || ++warm < 30) return; ms += (dt * 1000 - ms) * .06; const lim = drops > 3 ? 27 : 21;
    slow = ms > lim ? slow + 1 : 0; fast = ms < 17.6 ? fast + 1 : 0;
    if (slow > 24 && scale > .5) { scale = Math.max(.5, scale * .84); drops++; warm = slow = fast = 0; sized = false; } else if (fast > 900 && scale < 1 && drops < 3) { scale = Math.min(1, scale / .84); warm = fast = 0; sized = false; }
  }
  function tick(now) { raf = 0; if (!wanted) return; const dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (!still) adapt(dt); update(Math.min(dt, .1)); render(); if (!still) queue(); }
  const queue = () => { if (!raf && wanted && !lost && !dead && !document.hidden) raf = requestAnimationFrame(tick); }, halt = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }, poke = () => { if (still) queue(); };
  const vis = () => { halt(); warm = 0; queue(); }, onLost = e => { e.preventDefault(); lost = true; halt(); };
  const onBack = async () => { try { const g = makeGPU(gl, d, await Promise.all(d.blobs.map(decode)), opts); if (dead) return; gpu = g; W = H = 0; sized = false; dirty = true; lost = false; queue(); } catch (e) { console.warn(e); } };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { sized = false; poke(); }) : null; if (ro) ro.observe(canvas);
  document.addEventListener('visibilitychange', vis); canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  const town = {
    setName(s) { s = String(s ?? '').replace(/[\s\u0000-\u001f]+/g, ' ').trim().slice(0, 56).trim().toUpperCase() || 'YOUR NAME HERE'; if (s !== name) { name = s; dirty = true; poke(); } },
    setPower(v, { instant = false } = {}) {
      v = !!v; instant = instant || still; if (v && on && pending && !instant) return pending.p; if (pending) { pending.done(); pending = null; }
      if (!v) { on = false; if (instant) { master = 0; since = 0; } poke(); return Promise.resolve(); }
      if (!on) { on = true; since = 0; master = 0; } if (instant) { since = 99; master = 1; } poke(); if (since >= 2.4) return Promise.resolve();
      pending = {}; pending.p = new Promise(r => { pending.done = r; }); return pending.p;
    },
    setProgress(p) { p = +p; if (Number.isFinite(p)) { goal = clamp(p, 0, 4); poke(); } },
    setDrop(v) { low = clamp(+v || 0, 0, .3); if (!frames) drop = low; poke(); }, // how far the opening view sits lower, as a part of the height
    setPointer(x, y) { if (!still) { px = clamp(+x || 0, -1, 1); py = clamp(+y || 0, -1, 1); } },
    notify() { phoneAt = still ? time - 1 : time; if (still) { poke(); setTimeout(() => { phoneAt = -99; poke(); }, 4000); } },
    start() { if (!dead) { wanted = true; warm = 0; queue(); } }, stop() { wanted = false; halt(); }, resize() { sized = false; poke(); },
    step(dt = 1 / 60) { if (dead) return; update(dt); render(); },
    stats() { return { ms: +ms.toFixed(2), fps: Math.round(1000 / ms), scale: +scale.toFixed(2), width: W, height: H, frames, triangles: m.indices / 3, hdr: gpu.hdr, samples: gpu.samples, set: phone ? 'phone' : 'desktop', progress: prog, power: on, lost }; },
    destroy() { if (dead) return; town.stop(); dead = true; if (pending) { pending.done(); pending = null; } if (ro) ro.disconnect(); document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
  town.setName(opts.name || 'YOUR NAME HERE'); return town;
}
