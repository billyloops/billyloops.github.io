// Keep the shared challenge markup intact for standalone games and no-script readers.
const progress = document.querySelector('.df-progress');
if (progress) {
  const dailyStats = document.querySelector('#dailyStats');
  const roundGuide = document.querySelector('.round-guide');
  if (dailyStats) progress.prepend(dailyStats);
  if (roundGuide) progress.append(roundGuide);
}
document.querySelector('#df-support')?.addEventListener('click', () => {
  document.querySelector('#prefs')?.close();
  document.querySelector('#openSupportBtn')?.click();
});
// This fallback works even when the game module fails to import.
const fallback = document.getElementById('df-fallback');
const list = document.getElementById('hallucinationList');
function checkReady() {
  if (!fallback) return;
  fallback.hidden = Boolean(document.querySelector('#hallucinationList button, #pickPhotoA:enabled'));
}
if (fallback && list) {
  setTimeout(checkReady, 5500);
  new MutationObserver(checkReady).observe(list, { childList: true });
}
