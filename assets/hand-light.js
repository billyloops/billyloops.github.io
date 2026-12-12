// Directional studio light in the original finish, plus a split edge light
// from the moving ribbon. Keep the film grain and engraved details in the UVs.
export const vertex = `#version 300 es
layout(location=0) in vec4 anchor;
layout(location=1) in vec4 surface;
layout(location=2) in vec4 coord;
uniform mat4 joints[17];
uniform float studioMode;
uniform vec4 light;
out vec3 position;
out vec3 normal;
flat out float kind;
flat out float segment;
out vec4 tex;
void main(){
  mat4 joint = joints[int(anchor.w)];
  position = (joint * vec4(anchor.xyz,1.)).xyz;
  normal = mat3(joint) * surface.xyz;
  kind = surface.w;segment=anchor.w;
  tex = coord;
  if(kind>5.5) {
    if(studioMode<1.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    float t=coord.x;
    if(kind<6.5 || (kind>8.5 && kind<11.5)){
      bool outer=kind>8.5 && coord.z>3.5;
      float wt=outer?0.:1.-smoothstep(.16,.84,t);
      vec3 pt=anchor.xyz;
      if(kind>8.5){
        // Relative roll is measured in the forearm frame, so the harness
        // follows wrist load even when the viewer moves the pointer.
        float roll=dot(joints[1][2].xyz,joints[2][1].xyz);
        float yaw=dot(joints[1][1].xyz,joints[2][0].xyz);
        float phase=light.z*.5;
        float side=coord.z<2.?-1.:1.;
        float torque=clamp(roll*4.0+yaw*2.2,-1.,1.);
        float lag=sin(phase*2.-t*2.1-coord.z*.39);
        float ease=outer?smoothstep(.10,.53,t)*(1.-smoothstep(.6,1.,t)):smoothstep(.17,.49,t)*(1.-smoothstep(.5,.83,t));
        float dy=outer?(10.*torque+3.8*lag):(side*(6.8*torque+3.9*lag));
        pt.y+=dy*ease;
        pt.z+=ease*(2.2*lag-2.5*torque);if(outer)pt.z-=78.*smoothstep(1516.,1547.,pt.x);
      }
      position=mix((joints[1]*vec4(pt,1.)).xyz,(joints[2]*vec4(pt,1.)).xyz,wt);
      normal=mix(mat3(joints[1])*surface.xyz,mat3(joints[2])*surface.xyz,wt);
    }
  }

  gl_Position = vec4(position.x/768.-1.,1.-position.y/512.,-position.z/900.,1.);
}`;

export const fragment = `#version 300 es
precision highp float;
in vec3 position;
in vec3 normal;
flat in float kind;
flat in float segment;
in vec4 tex;
uniform sampler2D art;
uniform sampler2D studioMap;
uniform vec4 light;
uniform float studioMode;
uniform vec3 beads[3];
out vec4 color;
const vec3 sapphire = vec3(.085,.31,1.);
const vec3 ice = vec3(.07,.83,1.);
const vec3 orchid = vec3(.80,.20,1.);
// The two lobes illuminate opposite sides of the castings. Only the
// reflected warm key in the original metal receives the new light.
vec3 ribbonLight(float x) {
  float offset = x - light.x + 65.*sin(light.z);
  vec3 left = mix(ice,sapphire,smoothstep(-470.,-45.,offset));
  return mix(left,orchid,smoothstep(40.,368.,offset));
}
const vec3 platinum = vec3(0.68,0.81,1.);
float sq(float x){ return x*x; }
float falloff(float x){ return exp(-sq(x)); }
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(0.06711,0.005838))));}
vec3 bearing(vec2 p, vec3 N, vec3 L, vec3 coating, vec3 rimLight) {
  float k = length(p);
  vec2 radial = p/max(k,0.001);
  float a = atan(p.y,p.x+0.00001);
  float top = dot(radial,L.xy);
  float stripe = falloff((k-.41)*42.) + .76*falloff((k-.62)*47.) + .42*falloff((k-.74)*47.);
  float reflection = pow(abs(dot(radial,normalize(vec2(-.56,.82)))),10.);
  vec3 metal = vec3(.057,.047,.046);
  metal += vec3(.12,.12,.14)*(reflection+.23*top);
  metal += vec3(.042,.021,.012)*sin(k*99.) + (grain(p*130.)-.5)*.028;
  metal *= .78+.21*cos(k*43.-.7);
  metal += stripe*(vec3(.078,.062,.056)+platinum*.39*reflection);
  metal += rimLight*(.135+.36*stripe)*max(0.,top)*(1.-smoothstep(.45,.71,k));
  float notch = smoothstep(.93,.99,cos(6.*a+.4))*smoothstep(.49,.53,k)*(1.-smoothstep(.56,.61,k));
  metal *= 1.-notch*.92;
  metal = mix(vec3(.012,.008,.009)+.052*rimLight*max(0.,-top),metal,smoothstep(.29,.35,k));
  float rim = smoothstep(.72,.9,k);
  vec3 collar = vec3(.025,.022,.024) + platinum*.15*reflection*falloff((k-.91)*19.);
  collar += rimLight * pow(max(0.,dot(N,L)),4.) * (.94+.06*cos(k*125.));
  collar *= .94+.06*cos(44.*a);
  metal = mix(metal,collar,rim);
  vec3 film = mix(coating*1.05, metal, .32+.68*smoothstep(.78,1.,k));
  float thread = falloff((k-.65)*42.);
  float cut = smoothstep(.97,.998,cos(a*4.-.32));
  film += rimLight*thread*(.48+.35*light.w)*smoothstep(.1,.85,cos(a+1.4));
  film += vec3(.46,.47,.45)*cut*falloff((k-.54)*20.);
  film += platinum*stripe*.095*(1.+sin(3.*a));
  film += rimLight*falloff((k-.88)*16.)*pow(max(0.,top),7.)*.73;
  return film;
}
float strip(float v,float a,float w){return 1.-smoothstep(w*.6,w,abs(v-a));}
vec3 wristFinish(vec3 N){
  vec3 col=vec3(.07);
  vec3 env=texture(studioMap,.5+.491*N.xy).rgb;
  vec3 sky=vec3(.38,.55,.98),rose=vec3(.8,.36,1.);
  float l=max(0.,dot(N,normalize(vec3(-.42,-.82,.55))));
  float f=pow(1.-clamp(N.z,0.,1.),2.);
  float noise=grain(tex.xy*315.)-.5;
  float edge=pow(max(0.,dot(N,normalize(vec3(-.25,-.58,.88)))),22.);
  vec3 metal=vec3(.12,.124,.158)+vec3(.12,.114,.15)*l+env*.79+sky*.16*f+rose*.29*edge;
  vec3 black=vec3(.016,.017,.029)+env*.16+sky*.048*l+.03*f;
  if(kind>12.5){
    float x=tex.x,a=tex.y;
    float rim=strip(x,1547.,7.)+.76*strip(x,1577.,6.);
    float panel=abs(cos(a*4.+.33));
    float lightLine=strip(x,1560.,2.)*smoothstep(.3,.75,cos(26.*a));
    float grooves=strip(panel,.05,.035);
    vec3 casing=mix(black,metal*.51,.5+.39*cos(8.*a-.5));
    casing+=metal*.17*strip(panel,.115,.05);
    casing*=1.-.9*grooves;
    vec3 band=mix(black*.85,metal,.17+.6*rim);
    band+=vec3(.18,.37,.84)*lightLine;
    band*=1.-.75*strip(x,1544.,1.4);
    band+=.11*metal*sin(x*1.64);
    float bolt=length(vec2(x-1575.,mod(168.*a+37.,74.)-37.));
    band=mix(band,black*.5+metal*strip(bolt,4.3,1.1)*.76,1.-smoothstep(5.,6.,bolt));
    return mix(band,casing,smoothstep(1588.,1594.,x))+.027*noise;
  }

  if(kind>11.5){
    float t=tex.x, r=abs(tex.y);
    float satin=.16+.19*sin(3.14159*t)+.31*pow(max(0.,1.-abs(tex.y+.46)),4.);
    vec3 cap=mix(black,metal,satin);
    cap+=metal*(strip(r,.81,.051)*.35+strip(t,.903,.041)*.6);
    cap*=1.-.84*strip(t,.82,.021);
    cap*=1.-.51*strip(r,.69,.024);
    if(tex.z>.5){
      cap=mix(metal*(.70+.26*cos(tex.y*4.)+.24*sin(t*8.)),black,smoothstep(.60,.66,r));
      cap+=metal*.78*strip(r,.52,.032);
      cap*=.33+.67*(1.-smoothstep(.52,.70,t));
      float seat=length(vec2((t-.422)*2.78,tex.y));
      cap=mix(cap,black*.25+.44*metal*strip(seat,.14,.039),1.-smoothstep(.17,.2,seat));
    }else{
      cap+=metal*.18*strip(r,.1,.067);
    }
    cap*=.5+.5*smoothstep(.21,.6,t);
    return cap*(.17+.83*smoothstep(-15.,0.,tex.w))+.042*noise+vec3(.19,.12,.34)*pow(l,8.)*.54;
  }
  if(kind<6.5){
    return (black+metal*.13)*(.21+.65*tex.y)*(.22+.78*smoothstep(.03,.27,abs(tex.z)));
  }
  if(kind<7.5){
    float v=abs(tex.y);
    float d=length(vec2((tex.x-1159.)/.88,tex.y*65.));
    col=mix(metal*.63,black,smoothstep(.86,.94,v));
    col+=metal*(strip(v,.879,.031)*.7+strip(v,.96,.02)*.22);
    col*=1.-.73*strip(v,.75,.023);
    col*=.12+.88*smoothstep(66.,87.,d);
    col*=1.-.77*smoothstep(1232.,1255.,tex.x);
    col+=noise*.03;
    return col;
  }
  if(kind<8.5) {
    vec2 uv=tex.xy;
    float r=length(uv),a=atan(uv.y,uv.x+.0001);
    float anodized=.5+.5*cos(2.*a+.65+light.z*.075);
    float brush=.047*sin(364.*r)+noise*.075;
    float ray=pow(anodized,7.)+.53*pow(.5+.5*sin(4.*a-.2),10.);
    vec3 silver=metal*.8+vec3(.09,.025,.15)*smoothstep(.17,.8,sin(a-.78))+vec3(.67,.66,.79)*(.36*ray+.19*anodized+brush);
    vec3 gun=black+.24*silver;
    col=gun;
    if(tex.z<.5) {
      col=mix(gun,silver,smoothstep(.93,.98,r)*(1.-smoothstep(.997,1.09,r)));
      col+=silver*.75*strip(r,.98,.018);
      col*=1.-.8*strip(r,.932,.023);
      col=mix(col,silver*.71,(1.-smoothstep(.855,.898,r))*smoothstep(.64,.68,r));
      col+=silver*.45*(strip(r,.864,.015)+strip(r,.69,.013));
      col*=.16+.84*smoothstep(.626,.67,r);
      float sector=6.2831853/8.;
      float b=mod(a+.12+.5*sector,sector)-.5*sector;
      vec2 p=vec2(cos(b),sin(b))*r-vec2(.778,0.);
      float k=length(p);
      if(k<.081){
        float w=atan(p.y,p.x+.0001);
        float hex=k*cos(mod(w+.5236,1.0472)-.5236);
        vec3 bolt=silver*(.44+.32*cos(w-.86))+vec3(.08);
        bolt=mix(vec3(.008,.007,.014),bolt,smoothstep(.027,.038,hex));
        col=mix(bolt,vec3(.013,.013,.021),smoothstep(.052,.063,k));
        col+=metal*.63*strip(k,.075,.007)*max(0.,sin(w));
      }
    }else{
      col=mix(gun,silver*.73,smoothstep(.44,.49,r));
      col*=1.-.81*strip(r,.422,.027);
      col+=silver*.7*strip(r,.542,.014);
      col+=mix(sky,rose,.5+.5*cos(a))*strip(r,.474,.016)*(.31+1.28*smoothstep(.1,.35,cos(3.*a-.44)));
      float hex=r*cos(mod(a+.3,1.0472)-.5236);
      col=mix(silver*.92,col,smoothstep(.26,.32,r));
      col=mix(black*.4+metal*.13*step(.126,hex),col,smoothstep(.138,.171,hex));
      col+=silver*.54*strip(hex,.165,.02);
    }
    return col*(.57+.37*smoothstep(-6.,13.,tex.w));
  }
  // Woven sleeves, double helix conductors and machined ferrules.
  float t=tex.x;
  float b=tex.y;
  bool harness=tex.z>3.5;
  float u=harness?t:min(t,1.-t);
  float capWidth=harness?.115:.188;
  float q=u/capWidth;
  float cyl=max(0.,dot(N,normalize(vec3(.04,-.52,.86))));
  if(q<1.){
    col=mix(black*1.4,metal*.76,smoothstep(.16,.2,q)*(1.-smoothstep(.83,.88,q)));
    col+=metal*.66*(strip(q,.28,.052)+strip(q,.76,.056));
    col*=1.-.85*strip(q,.50,.042);
    col*=.25+.75*smoothstep(.02,.21,q);
    return col*(.56+.46*pow(cyl,8.));
  }
  float s=t*(harness?124.:83.);
  float h1=cos(s+b*5.);
  float h2=cos(s-b*5.);
  float weave=.5+.5*mix(h1,h2,smoothstep(-.16,.16,cos(s*.5)*sin(2.5*b)));
  float line=.5+.5*sin(s*2.2-b*10.);
  float vis=clamp(.45+.41*weave+.14*line,0.,1.);
  float specular=pow(cyl,15.);
  if(kind<9.5){
    vec3 copper=vec3(.57,.226,.132)*(.23+.74*cyl)+env*vec3(.46,.31,.26)+vec3(.36,.27,.28)*specular;
    col=copper*vis*vis+vec3(.17,.085,.09)*pow(weave,5.)*cyl;
  }else{
    col=(black+metal*(kind<10.5?.42:.17))*vis+sky*.21*specular*vis;
  }
  return col*(.37+.63*smoothstep(.99,1.17,q))*(.77+.15*cyl);
}

uniform vec4 caught;
uniform sampler2D filaments;
void paintMetal(){
  if(kind>5.5){color=vec4(wristFinish(normalize(normal)),1.);return;}
  vec2 uv = tex.xy/vec2(1536.,1024.);
  vec3 base = texture(art,uv).rgb;
  vec3 N = normalize(normal);
  vec3 rimLight = ribbonLight(position.x - 142.*N.x);
  float gold = max(0.,base.r-base.g);
  float key = max(0.,base.r - base.b);
  float polished = smoothstep(.08,.54,base.r);
  // Preserve the neutral grain, silver and braided copper in the wrist.
  float casing = 1. - .86*smoothstep(1120.,1260.,tex.x);
  vec3 foil = vec3(base.b,base.b,base.b)+key*rimLight+platinum*(base.g-base.b)*.48;
  base = mix(base,foil,step(.002,key)*casing*.96);
  vec3 toLight = vec3(light.xy,320.) - position;
  vec3 L = normalize(toLight);
  float heat = clamp(1.24-length(toLight)*.00145,.08,1.);
  float edge = max(0.,dot(N,L));
  if(kind>4.5){
    float cable = .5+.5*cos(tex.z*124.+tex.w*15.)*cos(tex.z*32.-tex.w*28.);
    vec3 wire = vec3(.076,.032,.017)+vec3(.58,.225,.09)*pow(cable,4.);
    vec3 band = vec3(.08,.07,.068)+platinum*.105*pow(abs(N.z),6.);
    band *= .74+.26*cos(tex.z*115.);
    vec3 drive = mix(band,wire,smoothstep(.34,.42,tex.z)*(1.-smoothstep(.66,.75,tex.z)));
    color=vec4(drive*(.56+.4*N.z)+rimLight*.43*pow(edge,5.),1.);return;
  }
  if(kind>3.5) { color = vec4(vec3(.042,.039,.045)+.1*rimLight*edge,1.);return; }
  if(kind>2.5) { color = vec4(bearing(tex.zw,N,L,base,rimLight),1.); return; }
  vec3 H = normalize(L+vec3(0.,0.,1.));
  float spec = pow(max(0.,dot(N,H)),38.);

  float edgeLight = pow(edge,4.)*heat;
  float travel = light.z + .0019*position.x;
  float sheen = pow(max(0., dot(N,normalize(vec3(.32*sin(travel),-.48,.92)))),55.);
  vec3 reflection = rimLight*(.125*edgeLight + .34*spec*heat + .12*gold*light.w);
  reflection += platinum*.14*sheen*smoothstep(.065,.4,base.g);
  if(kind>1.5){
    reflection += rimLight*(.14+.24*light.w)*gold*heat;
    reflection += mix(ice,platinum,.65)*spec*heat*.19;
  }
  float close = falloff((toLight.y+134.)/126.) * falloff((toLight.x-229.*sin(light.z))/245.);
  reflection += mix(rimLight,platinum,.32)*close*(.31+light.w*.28)*(.55+edge);
  float socket = (1.-.99*caught.w)*falloff((position.x-light.x)/92.) * falloff((position.y-light.y-338.)/32.);
  reflection += vec3(.19,.64,1.)*socket*(.58+.34*cos(light.z)+.47*light.w);
  // Satin blue fill on the lower facets and a fine reflected edge.
  reflection += sapphire*(.042+.072*sheen)*max(0.,N.y);
  reflection += rimLight*.11*heat*pow(1.-max(0.,N.z),2.);
  vec3 finish = base + reflection*(.28+.72*polished);
  // Recessed indicator lights on the knurled inner cuff. Surface UVs turn
  // with the casing while the brighter reflection travels around the ring.
  if(tex.x>1220. && tex.x<1380.){
    float v = clamp((tex.y-820.)/137.,-1.,1.);
    float u = tex.x-(1253.-10.*v+69.*sqrt(1.-v*v));
    float a = asin(v);
    float lit = (.32+.68*falloff(2.7*(a-.86*sin(light.z-.7))))*(1.-smoothstep(.8,.97,abs(v)));
    float slot = smoothstep(-.54,-.15,cos(42.*a)) * (1.-smoothstep(2.,3.6,abs(u)));
    finish += (mix(ice,orchid,.5+.5*v)*slot + sapphire*.53*falloff(u/9.))*lit*(1.+.5*light.w);
  }
  if(studioMode > .5) {
    // Light capLight by the same three moving heads that the ribbon draws.
    vec3 shine=vec3(0.);
    for(int j=0;j<3;j++){
      vec2 delta = beads[j].xy-position.xy;
      vec3 l = normalize(vec3(delta,187.-position.z));
      vec3 h = normalize(l+vec3(0.,0.,1.));
      float specular = pow(max(0.,dot(N,h)),64.);
      float broader = pow(max(0.,dot(N,h)),12.);
      float facing=max(dot(N,l),0.);
      float attenuation=1./(1.+dot(delta,delta)*.000011);
      vec3 tint=mix(vec3(.02,.85,1.),vec3(.12,.28,1.),smoothstep(-265.,0.,beads[j].z));
      tint=mix(tint,vec3(1.,.106,.58),smoothstep(12.,250.,beads[j].z));
      shine += (tint*(.29*facing+.31*broader)+mix(tint,vec3(1.),.44)*specular*.79)*attenuation;
    }
    float grazing=pow(clamp(1.-abs(N.z),0.,1.),2.5);
    float sheenLine=pow(max(0.,dot(N,normalize(vec3(.45*cos(light.z*.58),-.70,1.)))),110.);
    float scan=falloff((position.x+position.y*.27-949.-666.*sin(.53*light.z))/116.);
    float mask=smoothstep(.02,.38,max(base.r,max(base.g,base.b)));
    float lamp=smoothstep(0.,1.,abs(N.y)+N.z*.26);
    vec3 edgeHue=mix(ice,vec3(.64,.26,1.),smoothstep(450.,1130.,position.x));
    vec3 studio = shine*(.31+.76*mask)+edgeHue*(.17*grazing+.056*lamp)+platinum*(.19*sheenLine+.18*scan*mask);
    studio += mix(platinum,edgeHue,.26)*(.17*mask*lamp+.034*polished);
    studio += vec3(.14,.33,1.)*socket*(.36+.36*sin(light.z));
    // Blender's lighting sphere is in camera space. Positive Y points down in this mesh.
    vec3 nn=normalize(N+vec3(.048*sin(light.z*.6),.023*cos(.7*light.z),0.));
    vec3 cap=texture(studioMap,vec2(.5)+.493*nn.xy).rgb;
    float detail=smoothstep(.025,.33,max(base.r,max(base.g,base.b)));
    vec3 capLight=mix(cap,cap*edgeHue*1.5,.32);
    float reflectivity=.13+.46*detail+.16*grazing;
    vec3 reflected=capLight*capLight*reflectivity;
    vec3 contact=smoothstep(vec3(.05),vec3(.55),base);
    studio=studio*.61+reflected*(.72+.28*contact);
    finish *= .91+.075*detail;
    finish += studio*(1.-.80*clamp(finish,0.,1.))*(.93+.19*light.w);
  }
  if(studioMode>1.5 && tex.x>1000.){
    // Darken the seat under the flange and the channel behind the harness.
    float d=length((tex.xy-vec2(1159.,804.))/vec2(.88,1.));
    finish*=.16+.84*smoothstep(64.,89.,d);
    float under=falloff((tex.x-1096.)/43.)*falloff((tex.y-803.)/54.);
    under+=falloff((tex.x-1096.)/38.)*(falloff((tex.y-725.)/26.)+falloff((tex.y-884.)/26.));
    under+=falloff((tex.x-1394.)/32.)*falloff((tex.y-847.)/36.);
    finish*=1.-.80*min(1.,under);
    float seat=smoothstep(1102.,1144.,tex.x)*(1.-smoothstep(1237.,1264.,tex.x));
    finish*=1.-.69*seat*(1.-smoothstep(85.,123.,abs(tex.y-803.)));
    float channel=tex.y-852.+.39*(tex.x-1400.);
    float trough=smoothstep(1381.,1406.,tex.x)*smoothstep(-49.,-28.,channel)*(1.-smoothstep(24.,35.,channel));
    finish=mix(finish,vec3(.017,.014,.025)+.012*grain(tex.xy),.94*trough);
  }
  color = vec4(finish,1.);
}

void main(){
  paintMetal();
  if(caught.w>.001) {
    // Add the actual canvas light only on the far surfaces. The nearer
    // phalanges occlude it. Light wraps softly around the front castings.
    vec2 uv=position.xy/vec2(1536.,1024.);
    vec4 glow=texture(filaments,uv);
    float rear=1.-smoothstep(-32.,47.,position.z-caught.z);
    vec2 d=position.xy-caught.xy;
    float nearLoop=exp(-dot(d*vec2(.0044,.0068),d*vec2(.0044,.0068)));
    vec3 tint=mix(vec3(.02,.66,1.),vec3(1.,.09,.63),smoothstep(-145.,133.,d.x));
    vec3 toward=normalize(vec3(-d,caught.z-position.z+45.));
    float key=max(0.,dot(normalize(normal),toward));
    float footprint=exp(-pow(abs(d.y-45.)/29.,2.)-pow(abs(d.x)/149.,2.));
    vec3 fill=tint*(.06+.43*key)*nearLoop+tint*footprint*.47;
    color.rgb*=1.-caught.w*.4*exp(-pow(abs(d.y-58.)/18.,2.)-pow(abs(d.x)/182.,2.));
    float seat=1.-.9*smoothstep(23.,52.,d.y)*smoothstep(.58,1.,caught.w);
    // The front of the thumb presses the pink arc into the palm.
    // Cover only the contact patch while the thumb rolls over it.
    float clampPad=segment>14.5 ? smoothstep(66.,115.,d.x)*smoothstep(.88,1.,caught.w):0.;
    rear*=1.-.92*clampPad;
    vec3 lightPass=glow.rgb*glow.a*(rear*seat+.014);
    color.rgb+=caught.w*(fill+lightPass)*(1.-clamp(color.rgb,0.,1.));
  }
}
`;
