import { validRun } from './notebook-store.js?v=paired1';
import { labUrl } from './routes.js';

// Share only the visible prompt and controls. Prefix/suffix lengths recover the
// reset point and highlighted sample without putting hidden text in a link.
export function replaySuffix(run) {
  const q = new URLSearchParams({
    replay: '1', prompt: run.prompt, head: run.head, tok: run.focus,
    t: run.temperature, p: run.topP, fork: Number(run.forkOpen)
  });
  if (run.prompt !== run.base && run.prompt.startsWith(run.base)) q.set('start', run.base.length);
  if (run.steps) q.set('steps', run.steps);
  if (run.selection && run.prompt.endsWith(run.selection)) q.set('tail', run.selection.length);
  if (run.forkOpen) {
    q.set('depth', run.forkSteps);
    q.set('draw', run.forkRun);
  }
  if (run.exercise) {
    q.set('try', run.exercise);
    if (run.ran) q.set('ran', '1');
  }
  return '&' + q.toString();
}

export function readReplay(q) {
  const prompt = q.get('prompt');
  if (q.get('replay') !== '1' || !prompt || prompt.length > 4096) return null;
  const number = (key, fallback) => q.has(key) ? Number(q.get(key)) : fallback;
  const start = number('start', Math.min(180, prompt.length));
  const tail = number('tail', 0);
  if (!Number.isInteger(start) || start < 0 || start > prompt.length ||
      !Number.isInteger(tail) || tail < 0 || tail > prompt.length ||
      !['0', '1'].includes(q.get('fork'))) return null;
  const run = {
    prompt, base: prompt.slice(0, start), steps: number('steps', 0),
    selection: tail ? prompt.slice(-tail) : null, head: number('head'), focus: number('tok'),
    temperature: number('t'), topP: number('p'), forkOpen: q.get('fork') === '1',
    forkSteps: number('depth', 6), forkRun: number('draw', 1),
    exercise: q.get('try'), ran: q.get('ran') === '1'
  };
  return validRun(run) ? run : null;
}

export function discoveryURL(entry) {
  return labUrl(entry.mode, entry.run ? replaySuffix(entry.run).slice(1) : '');
}