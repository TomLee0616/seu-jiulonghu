const SH = {
  "main.vert": `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 position;
layout(location=1) in float finish;
layout(location=2) in vec3 normalIn;
layout(location=3) in vec4 tree;
layout(location=4) in vec2 size;
uniform mat4 camera,transform;
uniform vec3 origin,span;
uniform int mode;
uniform float seconds;
out vec3 pos;
out vec3 normalW;
flat out int matId;
flat out float seed;
void main(){
 vec3 p=origin+span*position,n=normalIn;
 seed=0.5;
 if(mode==1){
  float c=cos(tree.w),s=sin(tree.w);
  mat2 t=mat2(c,s,-s,c);
  p.xy=size.x*(t*p.xy);p.z*=size.y;
  n.xy=t*n.xy;
  seed=fract(4398.71*fract(tree.w*8.497));
  p+=tree.xyz;
  float a=seconds*.98+.19*p.x+.025*p.y;
  p.xy+=vec2(.039,.032)*sin(a)*smoothstep(.23,.9,position.z);
 }else if(mode==2){
  p=(transform*vec4(p,1.)).xyz;n=mat3(transform)*n;
 }else if(mode==3){
  p.y+=.21*min(1.,abs(p.x)*.24)*sin(p.x*2.24+seconds*5.+.52*p.z);
 }
 pos=p;normalW=n;matId=int(finish+.5);gl_Position=camera*vec4(p,1.);
}
`,
  "main.frag": `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp sampler3D;
uniform vec3 sun,lightTint;
uniform sampler2D radiance;
uniform float sunU,seconds,exposure;
uniform vec2 viewport;
uniform bool reflected;
const vec3 luma=vec3(.2126,.7152,.0722);
float square(float t){return t*t;}
float sat(float p){return clamp(p,0.,1.);}
float hash(vec2 u){vec3 a=fract(vec3(u.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise2(vec2 q){
 vec2 f=fract(q),g=floor(q);f=f*f*(3.-2.*f);
 return mix(mix(hash(g),hash(g+vec2(1,0)),f.x),mix(hash(g+vec2(0,1)),hash(g+1.),f.x),f.y);
}
vec3 env(vec3 d){
 vec2 r=normalize(sun.xy);
 float x=atan(dot(d.xy,vec2(-r.y,r.x)),dot(d.xy,r))*.159154943+sunU+seconds*.000041;
 float a=asin(clamp(d.z,0.,.99999));
 float y=1.-(.088+a*(1.135-.148*a))*.63662;
 vec3 value=textureLod(radiance,vec2(x,clamp(y,.003,.995)),.0).rgb;
 float t=1.-max(dot(d,sun),0.);
 vec3 al=value*value*4.*vec3(.72,.872,1.146);
 float h=smoothstep(.24,.67,sun.z);al*=mix(vec3(1.04,.934,.847),vec3(.87,.986,1.06),h);
 return al+vec3(1.,.713,.42)*(.006/(.008+t)+.00035/(.00011+t)+10.*(1.-smoothstep(.000006,.00007,t)));
}
vec3 tone(vec3 c){
 if(reflected)return sqrt(clamp(c*.333,0.,1.));
 float lum=dot(c,luma);
 vec2 uv=gl_FragCoord.xy/viewport-.5;
 c=mix(c,vec3(lum),.068)*mix(vec3(.947,1.01,1.041),vec3(1.043,1.004,.954),smoothstep(.02,.43,lum));
 c=max(vec3(0.),c*exposure*(.807-.251*dot(uv,uv)));
 vec3 q=(c*(2.395*c+.065))/(c*(2.38*c+.632)+.157);
 float g=dot(q,luma);
 q=mix(vec3(g),q,.94+.155*smoothstep(.14,.81,g));
 vec3 v=sqrt(clamp(q,.0,1.))*vec3(.98,.974,.966)+vec3(.008,.014,.022);
 float dither=(hash(gl_FragCoord.xy)-.5)*.0031;
 return v+vec3(dither);
}

in vec3 pos;
in vec3 normalW;
flat in int matId;
flat in float seed;
uniform vec3 eye;
uniform sampler2D palette,planar;
uniform sampler3D occlusion;
uniform sampler2DShadow shadow,detail;
uniform mat4 sunVP,nearVP;
uniform bool shaded,closeShadows,hasMirror,highlight,proxy;
uniform vec2 depthScale;
uniform float fogFactor;
out vec4 frag;
float directShadow(highp sampler2DShadow depthBuffer,vec3 p,float texel){
 vec2 d=vec2(.438,.232)*texel;
 float a=texture(depthBuffer,p+vec3(d,0.));
 a+=texture(depthBuffer,p+vec3(-d.y,d.x,0.));
 a+=texture(depthBuffer,p-vec3(d,0.));
 a+=texture(depthBuffer,p+vec3(d.y,-d.x,0.));
 return .25*a;
}
float shadowTerm(vec3 p,vec3 n,float ndotl){
 if(!shaded)return 1.;
 float slope=sqrt(1.-clamp(ndotl*ndotl,0.,1.));
 vec3 a=(sunVP*vec4(p+n*(.12+.55*slope),1.)).xyz*.5+.5;
 float t=1.;
 if(all(lessThan(abs(a-.5),vec3(.497)))){
  a.z-=.000078;
  t=directShadow(shadow,a,depthScale.x);
 }
 if(closeShadows){
  vec3 b=(nearVP*vec4(p+n*(.009+.061*slope),1.)).xyz*.5+.5;
  float r=max(abs(b.x-.5),abs(b.y-.5));
  if(r<.497&&abs(b.z-.5)<.498){
   b.z-=.000047;
   t=mix(directShadow(detail,b,depthScale.y),t,smoothstep(.395,.496,r));
  }
 }
 return t;
}
float occlusionAt(vec3 p){
 vec2 tc=(p.xy+vec2(783,865))/vec2(1935.36,1582.08);
 if(any(lessThan(tc,vec2(.001)))||any(greaterThan(tc,vec2(.999)))||p.z>70.)return 1.;
 float lev=clamp((sqrt(max(p.z+.55,1.19))-.88)*1.27,0.,9.);
 return textureLod(occlusion,vec3(tc,.05+lev*.1),0.).r;
}
vec3 foyer(vec3 n,vec3 c,vec3 view,int kind,float strength){
 vec3 p=pos-vec3(409.9,337.72,0.);
 float pools=.0,glint=.0;
 for(int i=-2;i<=2;++i){
  float dx=p.x-float(i)*2.235;
  float y=dx+.55*view.x;
  pools+=exp(-.891*(square(dx/(.656+.49*sat(4.55-p.z)))+square((p.z-4.49)/1.28)));
  glint+=exp(-1.1*(square(y/.103)+square((p.z-4.66)/.075)));
 }
 float facing=max(0.,n.y);
 float j=1./(1.+.255*square(p.y));
 vec3 col=c*(vec3(.47,.476,.5)*(.63+.36*facing)+vec3(1.,.886,.71)*j*(.23+1.21*pools)*(.26+.686*facing+.39*max(0.,n.z)));
 if(kind==12){
  float grain=.91+.11*noise2(p.xz*8.1)+.095*noise2(p.xz*vec2(2.42,26.2));
  col=col*grain+vec3(1.,.91,.77)*(.93*glint+.053*pools)*facing;
  vec2 joints=abs(fract(vec2(p.x/2.235+.5,(p.z-.79)/1.611)+.5)-.5);
  if(facing>.8)col*=.832+.168*smoothstep(.0,.004,min(joints.x,joints.y));
 }else if(kind==5){
  float facingLight=max(0.,dot(view,n));
  float spec=.12*square(.54+.46*sin(7.*view.x+9.*view.z+4.3*p.x+.146*p.z));
  col=.28*col+c*vec3(1.16,1.09,1.03)*(.538+spec+.23*pools+.345*max(n.z,0.));
  if(strength>2.5)col+=vec3(.746,.684,.586)*(.98*facing+.13)*(.3+.7*facingLight);
 }else if(kind==11)col*=.71+max(n.z,.0)*.95;
 else if(kind==8)col=c*strength;
 return col*1.094;
}
void main(){
 if(reflected&&pos.z<.103)discard;
 vec3 norm=normalize(cross(dFdx(pos),dFdy(pos))+vec3(0.,0.,1.e-20));
 vec3 n=(length(normalW)>.24)?normalize(normalW):norm;
 vec3 v=eye-pos;float ds=max(length(v),.0001);v/=ds;
 if(dot(n,v)<0.)n=-n;
 vec4 base=texelFetch(palette,ivec2(matId,0),0);
 vec4 param=texelFetch(palette,ivec2(matId,1),0);
 int kind=int(param.x+.5);
 vec3 alb=base.rgb;
 float rough=param.y,metal=param.z,power=param.w;
 if(abs(pos.x-409.9)<11.94&&pos.y<=346.425&&pos.y>=337.33&&pos.z<6.7){
  frag=vec4(tone(foyer(n,alb,v,kind,power)),1.);return;
 }
 vec2 uv=abs(n.z)<.63?vec2(abs(n.x)>.62?pos.y:pos.x,pos.z):pos.xy;
 if(proxy&&abs(n.z)<.6){
  vec2 a=fract(uv*vec2(.30,.26));
  float q=fwidth(uv.x)*.06+fwidth(uv.y)*.037;
  float win=step(.289,a.x)*step(.306,a.y);
  alb=mix(alb,vec3(.034,.052,.079),mix(win,.505,sat(q)));
 }
 float grain=1.-smoothstep(60.,290.,ds);
 float leaf=.0;
 if(kind==1){
  alb*=.966+.056*noise2(uv*vec2(.65,.37))+.049*grain*(noise2(uv*12.51)-.5);
  if(abs(n.z)<.57)alb*=.884+.116*smoothstep(.18,2.2,pos.z);
 }else if(kind==2){
  float pane=hash(floor(uv*vec2(.709,.267)));
  float wobble=.004*sin(uv.x*5.66+uv.y*.87)+.006*(pane-.5);
  n=normalize(n+vec3(n.y*wobble,-n.x*wobble,.0034*sin(uv.y*2.28)));
  alb*=.646+.253*pane;
  if(pane>.949&&pos.z>3.6)alb+=vec3(.074,.054,.028);
 }else if(kind==4){
  alb=mix(alb,vec3(dot(luma,alb)),.113)*(.82+.14*noise2(uv*.21)+.162*noise2(uv*.69)+grain*.15*(noise2(uv*15.1)-.5));
 }else if(kind==6||kind==7){
  float p=kind==6?.107:.063;
  alb*=.997+grain*p*(noise2(uv*7.71)-.5);
  if(kind==6)alb*=1.-.155*grain*(1.-smoothstep(.002,.015,min(abs(fract(uv.x/power+.5)-.5),abs(fract(1.42*uv.y/power+.5)-.5))));
 }else if(kind==11){
  float a=noise2(pos.xy*1.36+pos.z*.48);float b=noise2(uv*7.63);
  alb=mix(alb,vec3(dot(alb,luma)),.074)*(.757+.42*seed)*(.77+a*.46+(b-.5)*.55*grain);
  n=normalize(n+vec3(.31*(a-.5),.42*(b-.5),.291));leaf=1.;
 }else if(kind==10){
  if(reflected)discard;
  float w=(.054/(1.+.0075*ds));
  float a=noise2(pos.xy*vec2(.73,4.81)+seconds*vec2(.38,-.54));
  float b=noise2(pos.xy*vec2(2.61,12.38)+seconds*vec2(-1.11,.77));
  n=normalize(vec3((a*1.27+b-1.135)*w,((a-.5)*2.+sin(pos.x*1.83+pos.y*3.15-seconds*1.17)+b-.5)*w,1.));
  alb*=.65+.18*noise2(pos.xy*.175);rough=.075;
 }
 vec3 r=reflect(-v,n);
 float lit=sat(dot(n,sun));float vis=lit>.003||leaf>0.?shadowTerm(pos,n,lit):0.;
 float ao=occlusionAt(pos+norm*.38);ao=.24+ao*.76;
 vec3 sky=vec3(.316,.414,.566);
 vec3 bounce=vec3(.176,.194,.144);
 float nz=n.z*.5+.5;
 vec3 sunCol=lightTint;
 vec3 ambient=mix(bounce,sky,nz)*(.92+.15*n.z)*ao;
 float opacity=sat(dot(n,v));float f=pow(1.-opacity,5.);
 float shine=sat(dot(r,sun));
 vec3 color=alb*(ambient+sunCol*(lit*vis)*.83);
 if(kind==8)color=alb*power;
 else if(kind==10){
  vec3 refl=env(r)*.85;
  if(hasMirror){
   vec2 uv0=gl_FragCoord.xy/viewport;
   vec3 px=texture(planar,clamp(uv0+vec2(n.x,n.y)*.17,vec2(.002),vec2(.998))).rgb;
   refl=px*px*3.;
  }
  color=mix(alb*(ambient+.126*sunCol*vis),refl,.247+.69*f)+sunCol*pow(shine,881.)*.86;
 }else if(kind==2){
  float fres=.12+.63*f;
  vec3 refl=mix(vec3(.061,.102,.116),env(r),smoothstep(-.18,.15,r.z));
  color=alb*(ambient*1.3+.152*sunCol*lit*vis)+refl*fres*ao+sunCol*.51*pow(shine,420.)*vis;
 }else if(leaf>0.){
  color=alb*(ambient*1.24+sunCol*(.136+lit*.643)*vis);
 }else if(kind==5||metal>.22){
  vec3 reflectance=mix(vec3(.05),alb,metal);
  vec3 light=mix(vec3(.18,.171,.105),env(r)*.7,smoothstep(-.48,.20,r.z));
  float h=max(16.,2./(rough*rough*rough+.0038));
  color*=1.-.52*metal;color+=((.22+.69*metal+.4*f)*light*ao+vis*sunCol*pow(shine,h)*1.58)*reflectance;
  if(kind==5&&power>=1.95)color+=alb*.218;
 }else if(kind==13){
  vec2 a=fract(uv*vec2(.28,.275));float pane=step(.286,a.x)*step(.325,a.y);
  color*=1.-.343*pane;
 }
 float fog=1.-exp(-fogFactor*(ds*.000627+square(ds*.000364))*clamp(1.05-pos.z*.00275,.55,1.18));
 float gleam=max(.0,dot(-v,sun));
 color=mix(color,vec3(.489,.621,.754)+vec3(.49,.31,.193)*gleam*gleam+vec3(.436,.31,.19)*pow(gleam,7.),fog);
 if(highlight)color=pow(max(color,vec3(.001)),vec3(.84))*vec3(1.21,.84,.59)+vec3(.095,.047,.024);
 frag=vec4(tone(color),1.);
}
`,
  "rush.frag": `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp sampler3D;
uniform vec3 sun,lightTint;
uniform sampler2D radiance;
uniform float sunU,seconds,exposure;
uniform vec2 viewport;
uniform bool reflected;
const vec3 luma=vec3(.2126,.7152,.0722);
float square(float t){return t*t;}
float sat(float p){return clamp(p,0.,1.);}
float hash(vec2 u){vec3 a=fract(vec3(u.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise2(vec2 q){
 vec2 f=fract(q),g=floor(q);f=f*f*(3.-2.*f);
 return mix(mix(hash(g),hash(g+vec2(1,0)),f.x),mix(hash(g+vec2(0,1)),hash(g+1.),f.x),f.y);
}
vec3 env(vec3 d){
 vec2 r=normalize(sun.xy);
 float x=atan(dot(d.xy,vec2(-r.y,r.x)),dot(d.xy,r))*.159154943+sunU+seconds*.000041;
 float a=asin(clamp(d.z,0.,.99999));
 float y=1.-(.088+a*(1.135-.148*a))*.63662;
 vec3 value=textureLod(radiance,vec2(x,clamp(y,.003,.995)),.0).rgb;
 float t=1.-max(dot(d,sun),0.);
 vec3 al=value*value*4.*vec3(.72,.872,1.146);
 float h=smoothstep(.24,.67,sun.z);al*=mix(vec3(1.04,.934,.847),vec3(.87,.986,1.06),h);
 return al+vec3(1.,.713,.42)*(.006/(.008+t)+.00035/(.00011+t)+10.*(1.-smoothstep(.000006,.00007,t)));
}
vec3 tone(vec3 c){
 if(reflected)return sqrt(clamp(c*.333,0.,1.));
 float lum=dot(c,luma);
 vec2 uv=gl_FragCoord.xy/viewport-.5;
 c=mix(c,vec3(lum),.068)*mix(vec3(.947,1.01,1.041),vec3(1.043,1.004,.954),smoothstep(.02,.43,lum));
 c=max(vec3(0.),c*exposure*(.807-.251*dot(uv,uv)));
 vec3 q=(c*(2.395*c+.065))/(c*(2.38*c+.632)+.157);
 float g=dot(q,luma);
 q=mix(vec3(g),q,.94+.155*smoothstep(.14,.81,g));
 vec3 v=sqrt(clamp(q,.0,1.))*vec3(.98,.974,.966)+vec3(.008,.014,.022);
 float dither=(hash(gl_FragCoord.xy)-.5)*.0031;
 return v+vec3(dither);
}

in vec3 pos;
in vec3 normalW;
flat in int matId;
flat in float seed;
uniform vec3 eye;
uniform sampler2D palette;
uniform sampler2DShadow shadow;
uniform mat4 sunVP;
uniform bool shaded,highlight,proxy;
uniform float fogFactor;
out vec4 frag;
void main(){
 vec3 n=length(normalW)>.12?normalize(normalW):normalize(cross(dFdx(pos),dFdy(pos))+vec3(.0,.0,.00000001));
 vec3 v=eye-pos;float d=max(.0001,length(v));v/=d;
 if(dot(n,v)<0.)n=-n;
 vec4 alb=texelFetch(palette,ivec2(matId,0),0);vec4 props=texelFetch(palette,ivec2(matId,1),0);
 int k=int(props.x+.5);float vis=1.;vec3 col=alb.rgb;float ca=sat(dot(n,sun));
 if(shaded){
  vec3 a=(sunVP*vec4(pos+n*.44,1.)).xyz*.5+.5;
  if(all(lessThan(abs(a-.5),vec3(.497))))vis=texture(shadow,a-vec3(.0,.0,.000128));
 }
 vec3 env0=mix(vec3(.147,.191,.168),vec3(.39,.466,.55),.5+.5*n.z);
 if(proxy&&abs(n.z)<.6){
  vec2 a=fract(vec2(abs(n.x)>.62?pos.y:pos.x,pos.z)*vec2(.299,.265));
  col=mix(col,vec3(.033,.06,.086),step(.263,a.x)*step(.33,a.y));
 }
 if(k==11){col*=.86+.21*seed;ca=.164+ca*.723;}
 col*=env0+lightTint*(ca*vis*.80);
 if(k==10)col=vec3(.189,.367,.48)*(.83+.178*vis);
 if(k==2||k==5){
  vec3 r=reflect(-v,n);
  col+=.168*env0+lightTint*vis*.341*pow(sat(dot(r,sun)),84.);
  if(k==5&&props.w>1.8)col+=.362*alb.rgb;
 }
 if(k==8)col=alb.rgb*props.w;
 if(highlight)col+=vec3(.226,.076,.033);
 float f=1.-exp(-fogFactor*.000713*d);
 vec3 a=mix(col,vec3(.566,.68,.799),f)*exposure*.8;
 frag=vec4(sqrt(clamp((a*(2.395*a+.065))/(a*(2.38*a+.632)+.157),0.,.98)),1.);
}
`,
  "leaf.vert": `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=3) in vec4 tree;
layout(location=4) in vec2 size;
uniform mat4 camera;
uniform vec3 eye;
uniform float seconds;
uniform vec3 atlasShape;
out vec3 pos;
out vec3 uvLayer;
out vec3 shell;
flat out vec2 variation;
void main(){
 vec3 base=tree.xyz;
 vec3 center=tree.xyz+vec3(0.,0.,atlasShape.x*.5*size.y);
 vec3 d=normalize(vec3(eye.xy-center.xy,max(0.,eye.z-center.z)));
 float a=atan(d.y,d.x),b=asin(clamp(d.z,0.,1.));
 float ax=mod(floor((a-tree.w)*.95492965855+.5),6.);
 int layer=b<.28798?0:b<.993105?1:2;
 vec3 right=vec3(-sin(a),cos(a),0.);
 float pitch=layer==0?0.:layer==1?.57596:1.39825;
 float sinp=sin(pitch),cosp=cos(pitch);
 vec3 up=vec3(-sinp*right.y,sinp*right.x,cosp);
 int img=layer==2?12:layer*6+int(ax);
 vec2 uv=position.xy;
 vec2 q=(uv*2.-1.)*atlasShape.y;
 vec3 v=q.x*right+q.y*up;
 v.xy*=size.x;v.z*=size.y;
 pos=center+v;
 pos.xy+=vec2(.057,.031)*sin(seconds*1.112+.188*tree.x+.11*tree.y)*uv.y*uv.y;
 uvLayer=vec3(uv,atlasShape.z+float(img));
 shell=normalize(.331*d+right*(uv.x-.5)*1.81+up*(uv.y-.573)*1.72);
 variation=vec2(fract(4398.71*fract(tree.w*8.497)),length(eye-center));
 gl_Position=camera*vec4(pos,1.);
}
`,
  "leaf.frag": `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp sampler3D;
uniform vec3 sun,lightTint;
uniform sampler2D radiance;
uniform float sunU,seconds,exposure;
uniform vec2 viewport;
uniform bool reflected;
const vec3 luma=vec3(.2126,.7152,.0722);
float square(float t){return t*t;}
float sat(float p){return clamp(p,0.,1.);}
float hash(vec2 u){vec3 a=fract(vec3(u.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise2(vec2 q){
 vec2 f=fract(q),g=floor(q);f=f*f*(3.-2.*f);
 return mix(mix(hash(g),hash(g+vec2(1,0)),f.x),mix(hash(g+vec2(0,1)),hash(g+1.),f.x),f.y);
}
vec3 env(vec3 d){
 vec2 r=normalize(sun.xy);
 float x=atan(dot(d.xy,vec2(-r.y,r.x)),dot(d.xy,r))*.159154943+sunU+seconds*.000041;
 float a=asin(clamp(d.z,0.,.99999));
 float y=1.-(.088+a*(1.135-.148*a))*.63662;
 vec3 value=textureLod(radiance,vec2(x,clamp(y,.003,.995)),.0).rgb;
 float t=1.-max(dot(d,sun),0.);
 vec3 al=value*value*4.*vec3(.72,.872,1.146);
 float h=smoothstep(.24,.67,sun.z);al*=mix(vec3(1.04,.934,.847),vec3(.87,.986,1.06),h);
 return al+vec3(1.,.713,.42)*(.006/(.008+t)+.00035/(.00011+t)+10.*(1.-smoothstep(.000006,.00007,t)));
}
vec3 tone(vec3 c){
 if(reflected)return sqrt(clamp(c*.333,0.,1.));
 float lum=dot(c,luma);
 vec2 uv=gl_FragCoord.xy/viewport-.5;
 c=mix(c,vec3(lum),.068)*mix(vec3(.947,1.01,1.041),vec3(1.043,1.004,.954),smoothstep(.02,.43,lum));
 c=max(vec3(0.),c*exposure*(.807-.251*dot(uv,uv)));
 vec3 q=(c*(2.395*c+.065))/(c*(2.38*c+.632)+.157);
 float g=dot(q,luma);
 q=mix(vec3(g),q,.94+.155*smoothstep(.14,.81,g));
 vec3 v=sqrt(clamp(q,.0,1.))*vec3(.98,.974,.966)+vec3(.008,.014,.022);
 float dither=(hash(gl_FragCoord.xy)-.5)*.0031;
 return v+vec3(dither);
}

precision highp sampler2DArray;
in vec3 pos;
in vec3 uvLayer;
in vec3 shell;
flat in vec2 variation;
uniform highp sampler2DArray atlas;
uniform sampler2DShadow shadow;
uniform mat4 sunVP;
uniform float fogFactor;
uniform bool shaded;
out vec4 frag;
void main(){
 vec4 p=texture(atlas,uvLayer,-.29);
 if(p.a<.35-.118*smoothstep(206.,1300.,variation.y)||(reflected&&pos.z<.09))discard;
 vec3 col=p.rgb/p.a;col*=col;
 float ca=sat(dot(sun,normalize(shell))*.8+.266);
 float vis=1.;
 if(shaded){
  vec3 a=(sunVP*vec4(pos+2.73*sun,1.)).xyz*.5+.5;
  if(all(lessThan(abs(a-.5),vec3(.497))))vis=texture(shadow,a-vec3(0,0,.00014));
 }
 float br=.751+.459*variation.x;
 col*=br*(vec3(.257,.334,.395)+lightTint*((.124+.613*ca)*(.291+.709*vis)));
 float f=1.-exp(-fogFactor*(variation.y*.000627+square(variation.y*.000364)));
 col=mix(col,vec3(.5,.628,.764),f);
 frag=vec4(tone(col),1.);
}
`,
  "shadow.frag": `#version 300 es
precision highp float;
void main(){}
`,
  "sky.vert": `#version 300 es
precision highp float;
uniform vec3 aim,rightAxis,upAxis;
out vec3 sight;
void main(){
 vec2 corner=(gl_VertexID==0)?vec2(-1,-1):((gl_VertexID==1)?vec2(3,-1):vec2(-1,3));
 sight=aim+corner.x*rightAxis+corner.y*upAxis;
 gl_Position=vec4(corner,1.,1.);
}
`,
  "sky.frag": `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp sampler3D;
uniform vec3 sun,lightTint;
uniform sampler2D radiance;
uniform float sunU,seconds,exposure;
uniform vec2 viewport;
uniform bool reflected;
const vec3 luma=vec3(.2126,.7152,.0722);
float square(float t){return t*t;}
float sat(float p){return clamp(p,0.,1.);}
float hash(vec2 u){vec3 a=fract(vec3(u.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise2(vec2 q){
 vec2 f=fract(q),g=floor(q);f=f*f*(3.-2.*f);
 return mix(mix(hash(g),hash(g+vec2(1,0)),f.x),mix(hash(g+vec2(0,1)),hash(g+1.),f.x),f.y);
}
vec3 env(vec3 d){
 vec2 r=normalize(sun.xy);
 float x=atan(dot(d.xy,vec2(-r.y,r.x)),dot(d.xy,r))*.159154943+sunU+seconds*.000041;
 float a=asin(clamp(d.z,0.,.99999));
 float y=1.-(.088+a*(1.135-.148*a))*.63662;
 vec3 value=textureLod(radiance,vec2(x,clamp(y,.003,.995)),.0).rgb;
 float t=1.-max(dot(d,sun),0.);
 vec3 al=value*value*4.*vec3(.72,.872,1.146);
 float h=smoothstep(.24,.67,sun.z);al*=mix(vec3(1.04,.934,.847),vec3(.87,.986,1.06),h);
 return al+vec3(1.,.713,.42)*(.006/(.008+t)+.00035/(.00011+t)+10.*(1.-smoothstep(.000006,.00007,t)));
}
vec3 tone(vec3 c){
 if(reflected)return sqrt(clamp(c*.333,0.,1.));
 float lum=dot(c,luma);
 vec2 uv=gl_FragCoord.xy/viewport-.5;
 c=mix(c,vec3(lum),.068)*mix(vec3(.947,1.01,1.041),vec3(1.043,1.004,.954),smoothstep(.02,.43,lum));
 c=max(vec3(0.),c*exposure*(.807-.251*dot(uv,uv)));
 vec3 q=(c*(2.395*c+.065))/(c*(2.38*c+.632)+.157);
 float g=dot(q,luma);
 q=mix(vec3(g),q,.94+.155*smoothstep(.14,.81,g));
 vec3 v=sqrt(clamp(q,.0,1.))*vec3(.98,.974,.966)+vec3(.008,.014,.022);
 float dither=(hash(gl_FragCoord.xy)-.5)*.0031;
 return v+vec3(dither);
}

in vec3 sight;
out vec4 frag;
void main(){
 vec3 d=normalize(sight);
 vec3 q=env(d);float fog=1.-smoothstep(-.044,.058,d.z);
 vec3 mist=vec3(.59,.742,.88)+vec3(.5,.39,.23)*pow(max(0.,dot(sun,d)),4.);
 frag=vec4(tone(mix(q,mist,.638*fog)),1);
}
`
};
