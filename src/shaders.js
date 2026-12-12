// Orthographic projection. Store 1/192 of scene depth per unit of window Z.
const common=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 basis;  // cos and sin of camera azimuth, then elevation
uniform vec4 screen; // canvas width, height, centre X, centre Y (down)
uniform float scale, clock, wind, clarity;
uniform int sky;
uniform vec3 shake;
uniform highp sampler2D image, zMap;
vec4 project(vec3 p){
 float d=dot(p.xz,basis.yx);
 vec2 xy=vec2(p.x*basis.x-p.z*basis.y,d*basis.w-p.y*basis.z);
 vec2 clip=(screen.zw+scale*xy)*2./screen.xy-1.;
 return vec4(clip.x,-clip.y,-(d*basis.z+p.y*basis.w)/96.,1.);
}
`
const shading=`vec3 haze(vec3 c){
 float v=length((gl_FragCoord.xy-screen.xy*vec2(.34,.82))/(screen.y*.6));
 return mix(c,sky==2?vec3(.71,.81,1):vec3(1,.98,.85),max(0.,1.-v)*(sky==2?.035:.129));
}
`

export const terrainVert=common+`
layout(location=0) in vec4 pos;
layout(location=1) in vec4 attr;
out vec4 colour;
void main(){
 vec3 p=pos.xyz;
 if(attr.w>0.){
  float s=.10*sin(p.x*.69+p.z*.46+clock*2.7)+.13*sin(p.z*.3+clock*1.65+p.y*.28);
  s+=.48*max(0.,shake.z-clock)*sin(20.*clock+p.y)*max(0.,1.-length(shake.xy-p.xz)*.16);
  p.x+=s*wind;
 }
 gl_Position=project(p);
 colour=vec4(attr.rgb, pos.w < -8. ? .5 : 1.);
}`
export const terrainFrag=common+`
in vec4 colour;
out vec4 pixel;
void main(){ pixel=colour; }`

export const fullVert=`#version 300 es
void main(){
 vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`
export const sceneFrag=common+shading+`
uniform highp sampler2D background;
out vec4 pixel;
vec3 backdrop(vec2 uv){
 // The cached sky and clouds drift independently of the orbit camera.
 uv.x+=.004*sin(clock*.038+uv.y*4.);
 return texture(background,uv).rgb;
}
void main(){
 vec4 c=texelFetch(image,ivec2(gl_FragCoord.xy),0);
 pixel=vec4(haze(c.a==0.?backdrop(gl_FragCoord.xy/screen.xy):c.rgb),1.);
}`

export const waterVert=common+`
layout(location=0) in vec4 pos;
layout(location=1) in vec4 attr;
out vec3 world;
out vec4 data;
flat out int cell;
void main(){
 world=pos.xyz;
 data=attr;
 cell=int(pos.w)>>3;
 gl_Position=project(world);
}`

export const waterFrag=common+shading+`
uniform highp usampler3D grid;
uniform highp sampler2D background;
uniform vec3 palette[24];
uniform vec3 lamps[16], impacts[24], ripples[6];
uniform int lampCount, impactCount, rippleCount;
in vec3 world;
in vec4 data;
flat in int cell;
out vec4 pixel;
vec3 tone(vec3 c,float f){
 c*=f;
 if(sky==1)c=c*vec3(1.12,.77,.75)+vec3(9,6,21)/255.;
 else if(sky==2)c=c*vec3(.39,.52,.78)+vec3(5,7,24)/255.;
 else c+=max(0.,1.-f)*vec3(12,12,34)/255.;
 return min(c,vec3(1));
}
vec3 reflected(vec2 xz,int y,float bend,vec3 base){
 vec2 p=xz+vec2(basis.x,-basis.y)*bend;
 vec2 ray=basis.yx*basis.z/max(.28,basis.w);
 for(int j=1;j<=16;j++){
  ivec2 f=ivec2(floor(p-float(j)*ray))+32;
  if(any(lessThan(f,ivec2(2)))||any(greaterThan(f,ivec2(62)))||y+j>45)break;
  int b=int(texelFetch(grid,ivec3(f,y+j+1),0).r);
  if(b>0&&b!=8&&b!=19&&(b<14||b>18)){
   return mix(base,palette[b],b==9?.68:(.26+.12*basis.z)*(1.-float(j)*.026));
  }
 }
 vec3 tint=sky==0?vec3(145,232,255):sky==1?vec3(255,200,167):vec3(122,172,255);
 return mix(base,tint/255.,.06+.21*pow(basis.z,4.));
}
void main(){
 ivec2 coord=ivec2(gl_FragCoord.xy);
 float bed=texelFetch(zMap,coord,0).r;
 float dist=(bed-gl_FragCoord.z)*192.;
 if(dist<-.0002)discard;
 vec4 old=texelFetch(image,coord,0);
 if(data.w<0.){
  // Free-falling sheets carry their own colours and transmissivity.
  vec3 bg=old.a>0.?old.rgb:texture(background,gl_FragCoord.xy/screen.xy).rgb;
  pixel=vec4(haze(mix(data.rgb,bg,(-data.w-1.)*(old.a>0.?1.:.76))),1.);
  return;
 }
 int flags=int(data.z+.5), dir=flags>>5, y=(cell>>12)-1;
 vec2 p=world.xz;
 vec2 uv=clamp(p-vec2(cell&63,(cell>>6)&63)+32.,0.,1.);
 float a=dot(p,vec2(basis.x,-basis.y)), b=dot(p,basis.yx), t=clock;
 float wave=sin(a*1.37+b*4.82-t*1.78)+.61*sin(b*8.15+t*2.7+sin(a*1.95))+.39*sin(b*14.1-a*3.3-t*3.8);
 float bend=wave*.43+sin(b*3.22+a+t)*.3;
 vec3 shallow=vec3(92,228,207)/255.,lagoon=vec3(19,188,202)/255.;
 vec3 base=mix(mix(shallow,lagoon,clamp(data.x-1.,0.,1.)),vec3(9,99,155)/255.,clamp((data.x-2.)*.34,0.,1.));
 float caustic=abs(sin(p.x*3.1+sin(p.y*3.5+t*.8))+cos(p.y*3.25+sin(p.x*2.7-t*.85)));
 float shine=max(0.,1.-caustic*6.)*.17;
 vec3 c=tone(reflected(p,y,bend,base),data.y*(1.+.042*wave+shine));
 float edge=min(min((flags&1)!=0?uv.x:1.,(flags&2)!=0?1.-uv.x:1.),
                min((flags&4)!=0?uv.y:1.,(flags&8)!=0?1.-uv.y:1.));
 c=mix(c,tone(shallow,.96),.34*max(0.,1.-edge/.35));
 float rim=edge<.055+.045*wave?.68:0.;
 if(dir!=0){
  float approach=dir==1?uv.x:dir==2?1.-uv.x:dir==3?uv.y:1.-uv.y;
  float velocity=sin(approach*8.-t*8.+wave);
  c=mix(c,tone(vec3(100,219,250)/255.,1.),approach*approach*(.35+.08*velocity));
  rim=max(rim,(velocity-.7)*approach);
 }
 for(int j=0;j<impactCount;j++){
  vec3 d=impacts[j]-world;
  if(abs(d.y)>1.||any(greaterThan(abs(d.xz),vec2(1.7))))continue;
  float r=length(d.xz);
  rim=max(rim,min(.96,1.5-r*1.62+wave*.25));
  if(r>1.&&r<1.6)rim=max(rim,.36*(1.-(r-1.)*1.6)*sin(r*16.-t*6.));
 }
 for(int j=0;j<rippleCount;j++){
  float age=t-ripples[j].z,dr=length(p-ripples[j].xy)-age*4.1,f=max(0.,1.-age*.52);
  if(abs(dr)<.085||abs(dr+.58)<.055)rim=max(rim,(.57+.14*wave)*f);
  else if(dr<0.&&dr>-.7)c*=1.-.16*f;
 }
 if((flags&16)!=0&&abs(length(uv-.5)-(.13+.29*fract(t*.9+float(cell%17)*.13)))<.065)rim=.43;
 rim=max(rim,min(.96,(wave-1.51)*2.25));
 float glow=0.;
 for(int j=0;j<lampCount;j++){
  vec3 d=world-lamps[j];
  if(d.y< -7.||any(greaterThan(abs(d.xz),vec2(5))))continue;
  float along=dot(d.xz,basis.yx),across=dot(d.xz,vec2(basis.x,-basis.y))+bend*.52;
  float f=max(0.,1.-abs(across)*1.6)*max(0.,1.-abs(along-1.4)*.35);
  c=mix(c,palette[9],f*(sky==0?.34:.9));glow=max(glow,f);
 }
 vec3 sheen=sky==0?vec3(229,255,255):sky==1?vec3(255,219,172):vec3(179,185,255);
 c=mix(c,sheen/255.,rim);
 float mask=(1.-.94*rim)*(1.-.68*glow)*(.77+.24*basis.w);
 float light=1.+(.74*shine+.022*wave)*(sky==2?.34:data.y);
 if(old.a>.0&&old.a<.75){
  c=mix(c,min(vec3(1.),old.rgb*light),min(.91,1.15*clarity*mask)/(1.+dist*.072));
 }else if(old.a>0.){
  ivec2 offset=ivec2(round(scale*vec2(.034*bend,-.027*wave)));
  ivec2 q=clamp(coord+offset,ivec2(0),ivec2(screen.xy)-1);
  float nearZ=texelFetch(zMap,q,0).r;
  vec4 sampleBed=texelFetch(image,q,0);
  if(nearZ>gl_FragCoord.z+.00021&&abs(nearZ-bed)<.00833&&sampleBed.a>.75)old=sampleBed;
  float path=dist*(.65*basis.w+.35);
  vec3 tint=vec3(1./(1.+path*.4),1./(1.+path*.039),1.+.018*path);
  c=mix(c,min(vec3(1),old.rgb*tint*light),min(.96,clarity*mask/(1.+path*.089)));
 }
 pixel=vec4(haze(c),1.);
}`

export const fxVert=common+`
layout(location=0) in vec4 pos;
layout(location=1) in vec4 attr;
out vec4 tint;
out vec2 uv;
void main(){
 gl_Position=vec4(pos.xy*vec2(2,-2)/screen.xy+vec2(-1,1),0,1);
 int rgb=int(attr.x);
 tint=vec4(vec3(rgb>>16,(rgb>>8)&255,rgb&255)/255.,attr.y);
 if(attr.z> -100.){
  vec2 center=pos.xy-pos.zw*attr.w;
  float depth=textureLod(zMap,vec2(center.x,screen.y-center.y)/screen.xy,0.).x;
  if((.5-depth)*192.>attr.z)tint.w=0.;
 }
 uv=pos.zw;
}`
export const fxFrag=common+`
in vec4 tint;
in vec2 uv;
out vec4 pixel;
void main(){
 float f=tint.w;
 if(f<0.)f=-f*max(0.,1.-length(uv));
 pixel=vec4(tint.rgb,f);
}`
