export async function copyText(text, container = document.body) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* Use a selectable field when clipboard access is restricted. */ }

  const field = document.createElement('textarea');
  const previous = document.activeElement;
  field.value = text;
  field.readOnly = true;
  field.className = 'copy-buffer';
  container.append(field);
  field.focus({preventScroll: true});
  field.select();
  try { return document.execCommand('copy'); }
  catch { return false; }
  finally {
    field.remove();
    previous?.focus({preventScroll: true});
  }
}
