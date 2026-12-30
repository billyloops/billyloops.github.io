// Keep the permanent library entry after the weekly promotion ends.
{
  const pick = document.currentScript.previousElementSibling;
  if (Date.now() < Date.parse(pick.dataset.until)) pick.hidden = false;
}
