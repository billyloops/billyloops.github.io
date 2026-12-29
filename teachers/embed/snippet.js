export function buildEmbedSnippet(theme = 'light') {
  const safeTheme = theme === 'dark' ? 'dark' : 'light';
  const src = safeTheme === 'dark'
    ? 'https://billyloops.com/teachers/embed/?theme=dark'
    : 'https://billyloops.com/teachers/embed/?theme=light';
  return `<iframe src="${src}" title="Billy Loops Daily AI Bell-Ringer for Grades 6-8" width="100%" height="260" loading="lazy" style="border:0;border-radius:16px;max-width:680px"></iframe>`;
}
