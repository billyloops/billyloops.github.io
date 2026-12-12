// Directional studio light in the original finish, plus a split edge light
// from the moving ribbon. Keep the film grain and engraved details in the UVs.
export const vertex = `#version 300 es
layout(location=0) in vec4 anchor;
layout(location=1) in vec4 surface;
layout(location=2) in vec4 coord;
uniform mat4 joints[17];
out vec3 position;
out vec3 normal;
flat out float kind;
out vec4 tex;
void main(){
  mat4 joint = joints[int(anchor.w)];
  position = (joint * vec4(anchor.xyz,1.)).xyz;
  normal = mat3(joint) * surface.xyz;
  kind = surface.w;
  tex = coord;
  gl_Position = vec4(position.x/768.-1.,1.-position.y/512.,-position.z/900.,1.);
}`;

export const fragment = `#version 300 es
precision highp float;
in vec3 position;
in vec3 normal;
flat in float kind;
in vec4 tex;
uniform sampler2D art;
uniform vec4 light;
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
void main(){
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
  float socket = falloff((position.x-light.x)/92.) * falloff((position.y-light.y-338.)/32.);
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
  color = vec4(finish,1.);
}`;
