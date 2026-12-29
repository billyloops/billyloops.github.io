import {peaks} from './peaks.js'
// Same video track for both versions. The repost delays and replaces the final audio.
const visemes=[[0,0],[.19,3],[.34,0],[.42,3],[.55,2],[.72,1],[.8,3],[.88,1],[1.04,3],[1.14,0],[1.28,2],[1.42,3],[1.59,0],[1.67,3],[1.79,0],[1.88,2],[2,0],[2.07,3],[2.18,0],[2.36,1],[2.56,2],[2.68,3],[2.79,0],[2.93,2],[3.08,3],[3.18,1],[3.36,3],[3.49,0]]
const callsign=[[.16,.38,'This'],[.38,.54,'is'],[.54,1,'Nova,'],[1,1.64,'reporting'],[1.64,1.83,'from'],[1.83,2.22,'orbit.']]
const transmissions=[
 [...callsign,[3.1,3.68,'Launch'],[3.93,4.73,'canceled.']],
 [...callsign,[2.33,2.8,'Launch'],[2.82,3.7,'confirmed.']]
]
export const timing=Object.fromEntries(['viral','original'].map((k,j)=>{
 const words=transmissions[j]
 return [k,{start:words[0][0],launch:2.27,word:words.at(-1)[0],end:words.at(-1)[1],duration:5,visemes,words,peaks:peaks[k]}]
}))
