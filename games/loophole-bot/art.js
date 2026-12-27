import {x,y,origin} from './round.js';
export const icon=name=>'<svg aria-hidden="true" viewBox="0 0 64 64"><use href="#'+name+'"/></svg>';

function map(r){
  const {board,path,won}=r;
  const cells=Array.from({length:40},(_,i)=>{
    const fill=board.walls.includes(i)?'#6669ac':path.some(p=>p.cell===i)?won?'#1e6561':'#735332':'#252948';
    return '<rect x="'+(x(i)-.45)+'" y="'+(y(i)-.45)+'" width=".9" height=".9" rx=".14" fill="'+fill+'"/>';
  });
  const route=path.map(s=>x(s.cell)+','+y(s.cell)).join(' ');
  const pin=(i,color,radius)=>'<circle cx="'+x(i)+'" cy="'+y(i)+'" r="'+radius+'" fill="'+color+'"/>';
  return '<svg viewBox="-.1 -.1 8.2 5.2" aria-hidden="true">'+cells.join('')+
    '<polyline fill="none" stroke="'+(won?'#72ffda':'#ffcb62')+'" points="'+route+'" stroke-width=".13" stroke-linejoin="round"/>'+
    pin(origin,'#eeeaff',.21)+pin(board.coin,'#ffcc43',.26)+
    (won?'':'<path d="M2.5 2.54a.53 .38 0 1 1 1.06 0a.53 .38 0 1 1-1.06 0" fill="none" stroke="#ffcb62" stroke-width=".075"/>')+
    '<use href="#flag" x="6.95" y="1.93" width="1.08" height="1.08"/></svg>';
}
export function compare(before,after){
  const half=(r,label)=>'<div><b>'+label+'</b>'+map(r)+'<strong>'+(r.lap>0?'+':'−')+Math.abs(r.lap)+' per lap</strong><small>'+(r.won?'Flag reached':'Coin loop')+'</small></div>';
  return '<div class="twins">'+half(before,'Before')+half(after,'After')+'</div>';
}
const drawings={
  recycle:'<ellipse cx="160" cy="212" rx="89" ry="10" fill="#050d27"/><path d="M94 83h132l-12 119q-1 10-10 10h-88q-9 0-10-10z" fill="url(#body)"/><path d="M94 84h131l-2 17H96z" fill="#05293e" opacity=".45"/><rect x="82" y="69" width="156" height="22" rx="9" fill="url(#lip)"/><path d="M144 145l16-28 13 22m8 15 12 20h-28m-16 0h-21l10-17" fill="none" stroke="white" stroke-width="8" stroke-linejoin="round"/><g transform="rotate(-20 160 42)"><rect x="140" y="11" width="40" height="51" rx="7" fill="#ff8649"/><path d="M140 16h40m-40 41h40" stroke="#f3eaff" stroke-width="5"/><path d="M142 42l36-14" stroke="#ffdb6a" stroke-width="10"/></g>',
  delivery:'<ellipse cx="160" cy="212" rx="117" ry="11" fill="#050d27"/><path d="M70 80l92-49 93 49-93 45z" fill="#ffdf86"/><path d="M70 80l92 45v90l-92-48z" fill="#ffb955"/><path d="M162 125l93-45v89l-93 46z" fill="#cf6e32"/><path d="M105 60l92 47v36l19-10V97l-92-47z" fill="#fff0b8"/><g transform="translate(85 101) skewY(26)"><rect width="60" height="46" rx="4" fill="white"/><path stroke="#161633" stroke-dasharray="2 3 4 2" stroke-width="25" d="M7 22h46"/></g><path d="M51 128h208" stroke="#ff7f8d" stroke-width="6"/><path d="M51 128h208" stroke="white" stroke-width="2"/>',
  garden:[82,160,238].map((v,i)=>'<g transform="translate('+v+' 0)"><ellipse cx="0" cy="205" rx="38" ry="9" fill="#050d27"/><path d="M-33 132h66l-9 71h-48z" fill="#e58b56"/><rect x="-37" y="125" width="74" height="16" rx="5" fill="#ffcc86"/><path d="M0 126V89" stroke="#41ddab" stroke-width="6"/><path d="M0 111q-33 0-33-36 33 0 33 36m0-7q36 0 36-42-36 0-36 42" fill="url(#lip)"/>'+(i===0?'<path d="M-3 15q-24 33 0 38 24-5 0-38" fill="#5deaff"/>':'')+'</g>').join('')
};
export function scenarioArt(q){
  return '<div class="drawing"><svg viewBox="0 0 320 235" aria-hidden="true"><defs><linearGradient id="body" x2="1" y2=".4"><stop stop-color="#2ae5bf"/><stop offset="1" stop-color="#007987"/></linearGradient><linearGradient id="lip" x2=".3" y2="1"><stop stop-color="#b3ffba"/><stop offset="1" stop-color="#0fbd91"/></linearGradient></defs><g fill="#cfbcff"><path d="M49 52l3 12 10 3-10 2-3 12-3-12-10-2 10-3zM264 127l3 10 8 3-8 2-3 11-2-11-9-2 9-3zM245 34l2 7 7 2-7 1-2 8-1-8-7-1 7-2z"/></g>'+drawings[q.id]+'</svg><strong>'+q.stage+'</strong></div>';
}
