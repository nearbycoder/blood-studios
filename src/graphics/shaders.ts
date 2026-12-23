// GLSL ES 3.0 shared between the browser stage and the surfaceless film renderer.
const header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
`
export const vertex =
  header +
  `
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 data;
uniform sampler2D bones;
uniform sampler2D paint;
uniform vec3 eye;
uniform int mode;
uniform mat4 vp;
uniform mat4 lightVP;
uniform float time;
out vec3 N;
out vec3 P;
out vec3 rest;
out vec3 lpos;
out vec2 stagePoint;
out float shade;
flat out int material;
flat out int joint;
void main(){
  int j=int(data.x+.5);
  joint=j;
  mat4 model=mat4(texelFetch(bones,ivec2(0,j),0),texelFetch(bones,ivec2(1,j),0),texelFetch(bones,ivec2(2,j),0),texelFetch(bones,ivec2(3,j),0));
  P=(model*vec4(vertex,1.)).xyz;
  mat3 basis=mat3(model);
  vec3 scales=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  N=normalize(basis*(normal/max(scales,vec3(.000001))));
  rest=vertex;
  shade=data.z;
  material=int(data.y+.5);
  vec3 position=P;
  if(mode==1 && texelFetch(paint,ivec2(1,material),0).w< -1.5){
    // Orthographic characters sit on a shallow stage. Compress the set
    // behind them toward a common horizon, so its layers pan at different
    // speeds without changing the silhouette of a single foreground rig.
    float layer=1./(1.+max(0.,-P.z)*.30);
    position.x=mix(eye.x,P.x,layer);
    position.yz*=layer;
    position.y-=position.z*.148;
  }
  gl_Position=vp*vec4(position,1.);
  stagePoint=position.xy;
  lpos=(lightVP*vec4(P+N*.0055,1.)).xyz*.5+.5;
}`
const paper = `
uniform highp sampler2DArray art;
vec4 illustration(vec3 point,float layer){
  return texture(art,vec3(point.x+.5,.5-point.y,layer));
}
`
export const depth =
  header +
  paper +
  `
uniform sampler2D paint;
flat in int material;
in vec3 rest;
void main(){
  float layer=texelFetch(paint,ivec2(1,material),0).w;
  if(layer>=0. && illustration(rest,layer).a<.42)discard;
}`
export const surface =
  header +
  paper +
  `
in vec3 N;
in vec3 P;
in vec3 rest;
in vec3 lpos;
in vec2 stagePoint;
in float shade;
flat in int material;
flat in int joint;
uniform vec3 eye;
uniform vec3 sun;
uniform vec3 lightTint;
uniform vec3 fogColor;
uniform vec3 lighting;
uniform sampler2D paint;
uniform sampler2DShadow shadow;
uniform sampler2D noiseMap;
uniform float time;
uniform float texel;
uniform int style;
uniform int mode;
uniform int pick;
uniform int selected;
uniform int contactCount;
uniform vec4 contact[12];
out vec4 color;
float vis(vec3 n){
  if(mode==1 || lpos.x<=0. || lpos.x>=1. || lpos.y<=0. || lpos.y>=1. || lpos.z>=1.)return 1.;
  float bias=.00011+.00034*(1.-max(0.,dot(n,sun)));
  float v=0.;
  vec3 ref=vec3(lpos.xy,lpos.z-bias);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
    v+=texture(shadow,ref+vec3(float(i),float(j),0.)*texel*2.25);
  return v/9.;
}
void main(){
  vec4 base=texelFetch(paint,ivec2(0,material),0);
  vec4 attr=texelFetch(paint,ivec2(1,material),0);
  if(attr.w>=0.){
    vec4 sprite=illustration(rest,attr.w);
    if(sprite.a<.42)discard;
    if(pick==0){
      color=vec4(sprite.rgb*base.rgb,1.);
      return;
    }
  }
  if(pick>0){
    int id=pick==2?joint:int(attr.z);
    color=vec4(float(id%256)/255.,float(id/256)/255.,0.,1.);
    return;
  }
  vec3 n=normalize(N);
  vec3 v=normalize(eye-P);
  vec3 q=rest*attr.y;
  vec3 albedo=base.rgb*shade;
  int kind=int(base.w+.5);
  float rough=attr.x;
  float rim=1.-max(0.,dot(n,v));
  vec2 uv=vec2(q.x+q.z*.458,q.y+q.z*.319);
  vec3 grain=texture(noiseMap,uv*.68).rgb-.5;
  float m=1.;
  float light=0.;
  if(kind==1 || kind==5) {
    m+=.081*grain.r+.049*grain.g;
    n=normalize(n+grain*.086);
    if(kind==5)m+=.022*sin(uv.y*492.)*sin(uv.x*469.);
    light=pow(rim,3.)*.14;
  }else if(kind==2 || kind==3){
    vec2 t=kind==3?uv:vec2(uv.y,uv.x);
    float w=texture(noiseMap,t*vec2(.023,.008)).g;
    float rings=sin(t.x*96.+w*11.+2.3*sin(t.y*5.));
    m+=.071*rings+.078*grain.g+.17*(w-.5);
    n=normalize(n+vec3(rings*.082,0.,0.));
  }else if(kind==6) {
    m+=grain.g*.099+n.y*.096;
    light=.067*rim;
  }else if(kind==7 || kind==8 || kind==14){
    vec3 f=texture(noiseMap,q.xz*.128).rgb;
    m+=grain.g*.055+.094*(f.g-.5)+.055*(texture(noiseMap,q.xz*.018).g-.5);
    if(kind==7)m+=.075*sin(q.x*2.+q.z*1.5)+.055*(f.b-.5);
    if(kind==14)m+=.12*step(.86,f.r);
  }else if(kind==11){
    float waves=sin(q.z*20.+3.*sin(q.x*4.+time)+time*1.8);
    m+=.09*waves+.165*step(.92,waves);
    n=normalize(n+vec3(waves*.173,0.,sin(q.z+time)*.085));
  }else if(kind==12){
    m-=.25*step(.48,fract((q.x+q.y)*6.));
  }else if(kind==13){
    m-=.26*mod(floor(uv.x*8.)+floor(uv.y*8.),2.);
  }
  if(style==1){m=1.+.021*grain.r;rough=.84;}
  if(style==2)m*=.915+sin(q.y*93.+grain.b*6.)*.062;
  float sh=vis(n);
  float ndl=dot(n,sun);
  float diffuse=max((ndl+.17)/1.17,0.);
  vec3 sky=mix(vec3(.51,.365,.31),vec3(.5,.62,.77),n.y*.5+.5);
  vec3 fill=(vec3(.281,.237,.263)+sky*.52)*lighting.y;
  float spec=pow(max(0.,dot(normalize(sun+v),n)),mix(138.,5.,rough))*(1.04-rough)*.62;
  float edge=pow(rim,2.7)*clamp(dot(n,normalize(vec3(.01,.83,-.74)))+.23,0.,1.);
  vec3 lit=albedo*m*(fill+lightTint*(.13+.685*diffuse)*(.13+.87*sh)*lighting.x);
  lit+=lightTint*lighting.x*(vec3(spec*sh)+edge*.68+light*.55);
  lit+=albedo*light;
  if(kind==4)lit+=vec3(.089,.123,.2)*(.3+rim)+vec3(pow(max(.0,n.y),5.)*.14);
  if(kind==9)lit+=vec3(.092,.09,.1)*rim*rim;
  if(kind==10)lit=albedo*1.04;
  if(kind==15)lit=albedo*mix(vec3(.84,.81,.78),vec3(1.11),n.y*.5+.5);
  float d=length(eye-P);
  float fog=1.-exp(-pow(max(d-6.,0.)*.065*lighting.z,1.42));
  lit=mix(lit,fogColor,min(.965,fog));
  if(style==3)lit=lit*.87+vec3(.151,.134,.141);
  if(style==4)lit=vec3(dot(lit,vec3(.213,.715,.072)))*vec3(1.04,1.01,.98);
  if(mode==1){
    float bands=ndl<.0?.86:ndl<.6?.96:1.075;
    float layer=smoothstep(33.,55.,d);
    vec3 paintLight=vec3(.76*lighting.y)+.24*lighting.x*lightTint;
    lit=mix(albedo*bands*paintLight,fogColor,min(.86,.025+layer*.37*lighting.z));
    if(attr.w< -1.5 && P.y<.145){
      float shade=0.;
      for(int i=0;i<12;i++){
        if(i>=contactCount)break;
        vec4 shadow=contact[i];
        vec2 q=(stagePoint-shadow.xy)*vec2(1.,5.5)/shadow.z;
        shade=max(shade,(1.-smoothstep(.38,1.,dot(q,q)))*shadow.w);
      }
      lit*=vec3(1.)-vec3(.38,.405,.255)*shade;
    }
    if(style==3)lit=lit*.87+vec3(.151,.134,.141);
    if(style==4)lit=vec3(dot(lit,vec3(.213,.715,.072)))*vec3(1.04,1.01,.98);
    if(kind==10)lit=albedo;
  }
  if(mode==2)lit=vec3(.32,.35,.41)*(.89+diffuse*.8)+spec*.2;
  if(mode==3)lit=n*.5+.5;
  if(selected>0 && int(attr.z)==selected)lit=mix(lit,vec3(1.,.53,.16),.63*pow(rim,3.));
  color=vec4(lit,1.);
}`

export const screen =
  header +
  `
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  uv=p;gl_Position=vec4(p*2.-1.,0.,1.);
}`
export const post =
  header +
  `
in vec2 uv;
uniform sampler2D frame;
uniform sampler2D zmap;
uniform sampler2D noiseMap;
uniform vec3 sky1;
uniform vec3 sky2;
uniform vec2 px;
uniform vec4 lens;
uniform vec3 skyInfo;
uniform int mode;
uniform float time;
uniform int quality;
out vec4 color;
float depthAt(vec2 p) {
  float z=texture(zmap,p).r;
  return mode==1?mix(.05,120.,z):6./(120.-z*119.95);
}
float hash(vec2 v){
  vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
vec3 sky(vec2 p){
  float height=(p.y-.5)*lens.z+skyInfo.x;
  vec3 c=mix(sky2,sky1,smoothstep(-.072,.254,height));
  if(skyInfo.y>1.5){
    vec2 sun=vec2(.73-skyInfo.z*.004,.675-skyInfo.x*.7);
    float d=length((p-sun)*vec2(px.y/px.x,1.));
    vec3 horizon=mix(vec3(1.,.67,.44),vec3(.99,.44,.396),smoothstep(-.086,.12,height));
    horizon=mix(horizon,sky1,smoothstep(.064,.307,height));
    c=mix(horizon,vec3(1.,.872,.532),.63*exp(-d*6.9));
    if(skyInfo.y<2.5)c=mix(c,vec3(1.,.963,.714),1.-smoothstep(.077,.078+px.y,d));
  }else if(skyInfo.y>.5){
    vec2 star=(p-.5)*vec2(1.,px.x/px.y)*61.+vec2(skyInfo.z*1.2,0.);
    float n=hash(floor(star));
    float point=1.-smoothstep(0.,.115,length(fract(star)-.5));
    c+=.887*step(.964,n)*point*(.83+.16*sin(time*1.95+n*345.));
    c+=pow(max(0.,.37-abs(height-.09+sin(p.x*3.6)*.21)),2.)*vec3(.57,.31,.77);
  }else{
    float glow=distance((p-vec2(.21,.93))*vec2(px.y/px.x,1.),vec2(0.));
    c+=vec3(.27,.16,.055)*exp(-glow*2.17);
  }
  return c;
}
vec3 readColor(vec2 p){
  vec4 stored=textureLod(frame,p,0.);
  return stored.a<.999?stored.rgb+(1.-stored.a)*sky(p):stored.rgb;
}
void main(){
  float z=depthAt(uv);
  vec3 c=readColor(uv);
  if(mode==1) {
    float e=0.;
    for(int i=0;i<4;i++){
      vec2 s=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);
      float other=depthAt(uv+s*px*max(1.,.0015/px.y));
      e=max(e,smoothstep(.075,.15,other-z));
    }
    c=mix(c,vec3(.112,.082,.115),e*.64);
  }else if(mode==0){
    float coc=min(1.,abs(1.-lens.x/max(.1,z))*.94)*lens.y;
    float radius=clamp((coc-.064)*.034,0.,.018);
    float lod=max(0.,log2(max(1.,radius/px.y*.95)));
    if(quality==1&&lod>.04){
      vec4 blur=textureLod(frame,uv,lod);
      float w=0.;
      vec2 d=vec2(px.x/px.y,1.)*radius*.44;
      for(int i=0;i<4;i++){
        vec2 off=vec2(i<2?-1.:1.,i%2==0?-1.:1.);
        blur+=textureLod(frame,uv+off*d,lod);
      }
      blur*=.2;
      c=mix(c,blur.rgb+(1.-blur.a)*sky(uv),smoothstep(0.,1.,lod));
    }
    if(z<lens.x+5.){
      float ao=0.;
      vec2 dir=vec2(.96,.28);
      float r=clamp(.076/(lens.z*z),.002,.049);
      for(int i=0;i<6;i++){
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        vec2 stepUv=dir*vec2(px.x/px.y,1.)*r*(.31+.19*float(i));
        float l=z-depthAt(uv+stepUv),h=z-depthAt(uv-stepUv);
        vec2 delta=vec2(l,h);
        vec2 a=smoothstep(vec2(.005),vec2(.074),delta)*(1.-smoothstep(vec2(.14),vec2(.43),delta));
        ao+=max(0.,a.x+a.y-.83*min(1.,max(0.,-min(l,h)/.075)));
      }
      c*=1.-clamp(ao*.043,0.,.40);
    }
    float edge=length((uv-.5)*vec2(.96,.92));
    c*=1.-.23*smoothstep(.28,.81,edge);
    c=(c-.5)*1.065+.5;
    c+=vec3(.09,.05,.012)*pow(max(0.,1.-length(uv-vec2(.16,.965))),2.5);
    c=mix(c,vec3(.033,.045,.087),.064*(1.-smoothstep(0.,.53,c.g)));
    c+=vec3(.017,.003,-.009)+.014*(hash(gl_FragCoord.xy)-.5);
  }
  color=vec4(c,skyInfo.y<0.?textureLod(frame,uv,0.).a:1.);
}`
export const overlay =
  header +
  `
in vec2 uv;
uniform sampler2D layer;
out vec4 color;
void main(){
  color=texture(layer,vec2(uv.x,1.-uv.y));
}`
