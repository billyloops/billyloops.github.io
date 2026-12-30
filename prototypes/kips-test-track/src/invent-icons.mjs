const art = {
  magnet:
    '<path d="M20 12v24a14 14 0 0 0 28 0V12" fill="none" stroke="#fc4957" stroke-width="14"/><path d="M20 11v11M48 11v11" stroke="#fff0d2" stroke-width="14"/>',
  grip: '<circle cx="32" cy="32" r="24" fill="#081731" stroke="#4ce1cd" stroke-width="6" stroke-dasharray="9 3"/><circle cx="32" cy="32" r="16" fill="#ec9631"/><circle cx="32" cy="32" r="10" fill="#224877"/><circle cx="32" cy="32" r="5" fill="#fff2c4"/>',
  boost:
    '<path fill="#ff8633" d="M8 17h14v30H8l5-15z"/><rect x="20" y="12" width="32" height="40" rx="10" fill="#ffac27"/><path d="M26 13v38M44 13v38" stroke="#ffe8ad" stroke-width="5"/><path d="M53 18l7 7v14l-7 7z" fill="#88ffff"/>',
  battery:
    '<rect x="24" y="5" width="16" height="12" rx="3" fill="#ffc76a"/><rect x="13" y="12" width="38" height="46" rx="9" fill="#46dacc"/><path d="M19 23h26M19 33h26M19 43h26" stroke="#15616e" stroke-width="5"/>',
  wing: '<path d="M2 34L32 12 62 34 36 30 32 53 28 30z" fill="#5ff5e9"/><path d="M2 34l25 10 5-32-14 18zM62 34L37 44l-5-32 14 18z" fill="#23a9bf"/><path d="M32 12v41" stroke="#ffc049" stroke-width="5"/>',
  eye: '<rect x="6" y="13" width="52" height="38" rx="13" fill="#ffbe39"/><circle cx="32" cy="32" r="18" fill="#062447"/><circle cx="32" cy="32" r="12" fill="#39ccff"/><circle cx="36" cy="27" r="5" fill="white"/>',
};
export const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 64 64"><g transform="rotate(-14 32 32)">' +
  art[k] +
  "</g></svg>";
