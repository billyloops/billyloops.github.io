// Keep the shared challenge markup intact for standalone games and no-script readers.
const progress = document.querySelector('.df-progress');
progress.append(document.querySelector('#dailyStats'), document.querySelector('.round-guide'));
document.querySelector('#df-support').addEventListener('click', () => {
  document.querySelector('#prefs').close();
  document.querySelector('#openSupportBtn').click();
});
// This fallback works even when the game module fails to import.
const fallback = document.getElementById('df-fallback');
function checkReady() {
  fallback.hidden = Boolean(document.querySelector('#hallucinationList button, #pickPhotoA:enabled'));
}
setTimeout(checkReady, 5500);
new MutationObserver(checkReady).observe(document.getElementById('hallucinationList'), {childList:true});

