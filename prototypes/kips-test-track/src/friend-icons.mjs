export function face(r, sleep = false) {
  const color = r ? "#45dda5" : "#fff1cf",
    accent = r ? "#ffd34d" : "#ff9841",
    eye = r ? "#fff25d" : "#36ffff";
  return (
    '<svg aria-hidden="true" viewBox="0 0 100 88">' +
    '<ellipse cx="50" cy="78" rx="36" ry="7" fill="#081739" opacity=".34"/>' +
    '<path d="M50 27V10" stroke="#d08b39" stroke-width="6"/>' +
    (r
      ? '<path d="M50 16Q28 19 29 2Q45 1 50 16" fill="#39dea8"/><path d="M50 16Q47 4 69 2Q67 19 50 16" fill="#ffd642"/>'
      : '<circle cx="50" cy="9" r="7" fill="#ff9231"/>') +
    '<rect x="16" y="56" width="68" height="22" rx="11" fill="' +
    (r ? "#005963" : "#2266d2") +
    '"/>' +
    '<rect x="3" y="34" width="94" height="27" rx="11" fill="' +
    accent +
    '"/>' +
    '<rect x="11" y="17" width="78" height="55" rx="' +
    (r ? 19 : 25) +
    '" fill="' +
    color +
    '"/>' +
    '<rect x="17" y="27" width="66" height="39" rx="17" fill="#05142b"/><path d="M25 39Q27 31 43 31" stroke="#456886" stroke-linecap="round" fill="none" stroke-width="3"/>' +
    [33, 60]
      .map(
        (x) =>
          '<rect x="' +
          x +
          '" y="' +
          (sleep ? 45 : 38) +
          '" width="8" height="' +
          (sleep ? 3 : 15) +
          '" rx="4" fill="' +
          eye +
          '"/>',
      )
      .join("") +
    '<path d="M46 55Q50 ' +
    (sleep ? 53 : 61) +
    ' 54 55" fill="none" stroke="' +
    eye +
    '" stroke-linecap="round" stroke-width="3"/>' +
    (r
      ? '<path d="M24 54h6m40 0h6" stroke="#fb8f7b" stroke-width="4" stroke-linecap="round"/>'
      : "") +
    "</svg>"
  );
}
