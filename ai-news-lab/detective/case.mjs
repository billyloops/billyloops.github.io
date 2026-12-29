export const tools = ['Video','Audio','Source']
export const evidence = [
 ['Video','Nova’s lips stop moving while the last word is still playing. A delay could also cause this.'],
 ['Audio','The viral clip says “Launch canceled.” That’s the claim to verify.'],
 ['Source','The mission archive has an earlier copy with the same images. The final word is “confirmed.”']
]
export const files=[
 ['Fan repost','11:08 · Shared from a group chat'],
 ['Mission archive','10:52 · Mission Control feed'],
 ['Viral highlights','11:02 · Edited by a fan channel']
]
export const verdicts=[
 ['The launch was canceled','Read the final word in the mission archive. Which recording came first?'],
 ['The audio was replaced',''],
 ['The entire video was AI-generated','The pictures match the archive. Which part of the recording actually changed?']
]
export function solve(has,played,index){
 return has.length===3 && has.every(Boolean) && played.length===2 && played.every(Boolean) && index===1
}
export const nextTool=arr=>arr.findIndex(c=>!c)
