export const paints=[
 ['Delivery Orange',0,'#ff830d'],['Midnight Black',3,'#181d2e'],['Electric Blue',6,'#095aff'],
 ['Neon Purple',9,'#a422fb'],['Chrome Silver',12,'#c3d4eb'],['Legendary Gold',15,'#ffb516'],
 ['Jade Rush',null,'#00dd9c'],['Cherry Turbo',null,'#ef154c']
]
export const boxes=[
 ['Classic Slice',0,'#d32216','#fff0d9'],['Neon Sunset',6,'#421b86','#ff63d8'],
 ['Storm Chaser',9,'#062443','#32edff'],['Victory Box',15,'#171629','#ffbe32'],
 ['Frost Box',null,'#0c4375','#8efaff'],['Solar Flare',null,'#810c3a','#ffd581']
]
export const badges=[
 ['First Flight','Sunset District','pizza'],['Lift Rider','Neon Heights','layers'],['Drone Dodger','Drone Alley','drone'],
 ['Storm Rider','Storm City','wind'],['Peak Courier','Skyline Summit','up'],['Skyline Legend','all 15 stars','star']
]
export const collections=[paints,boxes,badges]
export const gearKey='billy.rooftop.garage.v1'
export const total=list=>list.reduce((sum,row)=>sum+(row?.stars||0),0)
export const milestones=[{days:1,tab:1,i:4},{days:3,tab:0,i:6},{days:5,tab:1,i:5},{days:7,tab:0,i:7}]
export const goalFor=(tab,i)=>milestones.find(m=>m.tab===tab&&m.i===i)?.days
export function earned(list,tab,n,days=0){
 const goal=goalFor(tab,n)
 if(goal)return days>=goal
 if(!collections[tab]?.[n])return false
 return tab===2?(n===5?total(list)===15:!!list[n]):total(list)>=collections[tab][n][1]
}
export function sanitize(list,raw,days=0){
 let input
 try{input=JSON.parse(raw)}catch{}
 return [0,1].map(tab=>Number.isInteger(input?.[tab])&&earned(list,tab,input[tab],days)?input[tab]:0)
}
export function rewards(before,after){
 const awards=[]
 for(const [tab,set] of collections.entries())for(const [i,[name]] of set.entries()){
  if(earned(after,tab,i)&&!earned(before,tab,i))awards.push({tab,i,name})
 }
 return awards
}
export const sprite=([p,b])=>'gear/'+p+'-'+b+'.webp'
