import { copyText } from './clipboard.js';
import {
  LAB_CLASSROOM_PROMPTS,
  MISSION_CLASSROOM_PROMPTS,
  buildTeacherPresetUrl,
  getLabClassroomPrompt,
} from './telemetry-share.js';

export function initLabClassroom(controller) {
  const by = (name) => document.getElementById(name);
  const dialog = by('ikLab');
  const projBtn = by('labProjectorToggle');
  const teacherBtn = by('labTeacherBtn');
  const banner = by('labClassBanner');
  if (!dialog || !projBtn || !teacherBtn || !banner) {
    return { applyPreset() {}, syncMode() {} };
  }

  let projectorOn = false;
  let activePromptIdx = null;

  const modal = document.createElement('dialog');
  modal.id = 'labTeacherModal';
  modal.className = 'lab-teacher-modal';
  modal.setAttribute('aria-labelledby', 'labTeacherTitle');
  modal.innerHTML = `
    <header class="lab-teacher-head">
      <div>
        <span class="lab-teacher-kicker">0 Student Logins · Zero Backend</span>
        <h3 id="labTeacherTitle">Create Classroom Launch Link</h3>
      </div>
      <button type="button" id="labTeacherClose" aria-label="Close teacher link builder">×</button>
    </header>
    <p class="lab-teacher-sub">Pick an investigation prompt. Students who open this URL land directly in the current simulation with your question pinned at the top.</p>
    <fieldset class="lab-teacher-prompts">
      <legend>Choose classroom prompt</legend>
      <div id="labTeacherOptions" class="lab-teacher-list"></div>
    </fieldset>
    <label class="lab-teacher-check">
      <input type="checkbox" id="labTeacherProjCheck" checked />
      <span>Open in Smartboard / Chromebook Projector Mode (1.25× HUD legibility)</span>
    </label>
    <div class="lab-teacher-actions">
      <button type="button" id="labTeacherCopy" class="lab-teacher-primary">📋 Copy Student Launch Link</button>
      <button type="button" id="labTeacherPreview">Pin on This Screen Now</button>
    </div>
    <p id="labTeacherStatus" class="lab-teacher-status" role="status" aria-live="polite"></p>`;
  dialog.append(modal);

  const optionsHost = modal.querySelector('#labTeacherOptions');
  const projCheck = modal.querySelector('#labTeacherProjCheck');
  const statusEl = modal.querySelector('#labTeacherStatus');
  let chosenIdx = 1;

  function renderBanner() {
    const mode = controller.mode || 'llm';
    const promptText =
      getLabClassroomPrompt(mode, activePromptIdx) ||
      (projectorOn ? getLabClassroomPrompt(mode, 1) : null);

    dialog.classList.toggle('is-projector', projectorOn);
    projBtn.setAttribute('aria-pressed', String(projectorOn));

    if (!promptText) {
      banner.hidden = true;
      banner.replaceChildren();
      return;
    }

    banner.hidden = false;
    banner.replaceChildren();
    const badge = document.createElement('span');
    badge.className = 'lab-class-tag';
    badge.textContent = projectorOn ? '📽 Smartboard Mode' : '🎓 Class Mission';
    const text = document.createElement('p');
    text.className = 'lab-class-text';
    text.textContent = promptText;
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'lab-class-dismiss';
    dismiss.setAttribute('aria-label', 'Hide classroom prompt');
    dismiss.textContent = '×';
    dismiss.onclick = () => {
      activePromptIdx = null;
      if (projectorOn) {
        projectorOn = false;
      }
      renderBanner();
    };
    banner.append(badge, text, dismiss);
  }

  function populateModal() {
    const mode = controller.mode || 'llm';
    const prompts = LAB_CLASSROOM_PROMPTS[mode] || LAB_CLASSROOM_PROMPTS.llm;
    if (!activePromptIdx) chosenIdx = 1;
    else chosenIdx = activePromptIdx;
    optionsHost.replaceChildren();
    prompts.forEach((line, idx) => {
      const n = idx + 1;
      const row = document.createElement('label');
      row.className = 'lab-teacher-opt';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'labClassPrompt';
      radio.value = String(n);
      radio.checked = n === chosenIdx;
      radio.onchange = () => {
        chosenIdx = n;
        statusEl.textContent = '';
      };
      const span = document.createElement('span');
      span.textContent = line;
      row.append(radio, span);
      optionsHost.append(row);
    });
    statusEl.textContent = '';
  }

  projBtn.addEventListener('click', () => {
    projectorOn = !projectorOn;
    if (projectorOn && !activePromptIdx) activePromptIdx = 1;
    renderBanner();
  });

  teacherBtn.addEventListener('click', () => {
    populateModal();
    modal.showModal();
    modal.querySelector('input[name="labClassPrompt"]:checked')?.focus();
  });

  modal.querySelector('#labTeacherClose').addEventListener('click', () => modal.close());
  modal.addEventListener('keydown', (e) => e.stopPropagation());
  modal.addEventListener('cancel', (e) => e.stopPropagation());

  modal.querySelector('#labTeacherCopy').addEventListener('click', async () => {
    const mode = controller.mode || 'llm';
    const url = buildTeacherPresetUrl({
      mode,
      baseHash: controller.hash,
      promptIndex: chosenIdx,
      projector: projCheck.checked,
    });
    const ok = await copyText(url, modal);
    statusEl.textContent = ok
      ? 'Copied! Paste into Google Classroom, Canvas, or your slide deck.'
      : url;
  });

  modal.querySelector('#labTeacherPreview').addEventListener('click', () => {
    activePromptIdx = chosenIdx;
    projectorOn = projCheck.checked;
    renderBanner();
    modal.close();
  });

  return {
    applyPreset({ promptIndex = null, projector = false } = {}) {
      activePromptIdx = promptIndex;
      projectorOn = Boolean(projector);
      renderBanner();
    },
    syncMode() {
      if (projectorOn || activePromptIdx) renderBanner();
    },
  };
}

export function initMissionProjector() {
  const dialog = document.getElementById('mission');
  const btn = document.getElementById('missionProjector');
  const banner = document.getElementById('missionClassBanner');
  if (!dialog || !btn || !banner) return { syncMission() {} };

  let projectorOn = false;
  let currentId = null;

  function render() {
    dialog.classList.toggle('is-projector', projectorOn);
    btn.setAttribute('aria-pressed', String(projectorOn));
    const text = projectorOn && currentId ? MISSION_CLASSROOM_PROMPTS[currentId] : null;
    if (!text) {
      banner.hidden = true;
      banner.textContent = '';
      return;
    }
    banner.hidden = false;
    banner.textContent = '📽 ' + text;
  }

  btn.addEventListener('click', () => {
    projectorOn = !projectorOn;
    render();
  });

  return {
    syncMission(id) {
      currentId = id || null;
      render();
    },
  };
}
