// The meter and the skyline share one clock. A jump locks the scene at contact.
export const titles=['Classic','Sky Lifts','Drone Patrol','Crosswinds','Storm Shift'];
export const intro=['',
 'The rooftops ride lifts. Jump on green when the next roof lines up with its landing lights.',
 'Watch the drone. Jump when it flies up and its light turns mint.',
 'Gusts push the green zone sideways. Follow the stripes as they move.',
 'Lifts, drones and gusts at once! The green stripes show when all three line up.'];
export const stages=[null,
 {world:0,color:0,power:0,speed:0,roofs:1,base:1,hazard:1},
 {world:1,color:1,power:1,speed:1,roofs:1,base:2,hazard:2},
 {world:2,color:2,power:3,speed:1,roofs:2,base:2,hazard:3},
 {world:1,color:3,power:1,speed:2,roofs:2,base:2,bonus:2,hazard:4}
];
export const mechanics=['',
 'Move each next rooftop vertically. Lock the lift at takeoff only inside its alignment window.',
 'Patrol the active gap with a drone. It climbs out of the way and turns mint inside the safe window. Otherwise the bot bounces back.',
 'Gusts move the safe launch window sideways and bend the flight path. The bot must compensate for drift.',
 'Combine vertical lifts, patrolling drones and wind on every jump. Move the launch window with the wind. Only inside the safe window does the lift align and the drone turn mint.'];
export function conditions(d,window,phase,pos,assist=false){
 const kind=d?.hazard||0;
 const lift=kind===1||kind===4, drone=kind===2||kind===4, wind=kind>=3;
 const gust=wind?Math.sin(phase*1.7+.75):0;
 const center=.5-.21*gust;
 const radius=kind?Math.min(window/100,[0,.24,.21,.20,.155][kind]+(d.power===0?.04:0)):window/100;
 const error=assist?0:pos-center;
 const safe=Math.abs(error)<=radius+1e-9;
 const delta=Math.max(-1,Math.min(1,error/.5));
 return {lift,drone,wind,center,gust,radius,safe,delta,
   offset:lift?Math.round(24*delta):0,
   failure:safe?null:drone&&(kind===2||error<0)?'drone':wind?'wind':'lift'};
}
export const recovery={
 lift:'The roof moved past the lights. Tap when the marker enters the stripes.',
 drone:'The drone blocked the gap. Watch for its mint light before you jump.',
 wind:'The wind pushed you off course. Wait for the white marker to meet the moving stripes.'
};
