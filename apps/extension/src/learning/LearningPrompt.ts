/**
 * LearningPrompt
 *
 * A small floating card injected into the webpage to ask the user
 * whether to save a value they just typed.
 *
 * The card renders inside a closed Shadow DOM root so page CSS never
 * interferes with the styling. Only one prompt is visible at a time.
 */

const HOST_ID = 'formmemory-learning-prompt-host';
const AUTO_DISMISS_MS = 15000;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LearningPromptOptions {
  fieldLabel: string;
  canonicalFieldLabel: string;
  value: string;
  onSave: () => void;
  onDismiss: () => void;
}

// ─── State ───────────────────────────────────────────────────────────────────

let activePromptCleanup: (() => void) | null = null;

// ─── API ─────────────────────────────────────────────────────────────────────

export function showLearningPrompt(options: LearningPromptOptions): void {
  if (activePromptCleanup) {
    activePromptCleanup();
    activePromptCleanup = null;
  }

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647;';

  const shadow = host.attachShadow({ mode: 'closed' });

  const root = buildPromptDom(options, () => cleanup());
  shadow.appendChild(root);

  document.documentElement.appendChild(host);

  const autoDismissTimer = window.setTimeout(() => {
    options.onDismiss();
    cleanup();
  }, AUTO_DISMISS_MS);

  const cleanup = (): void => {
    window.clearTimeout(autoDismissTimer);
    if (host.parentElement) host.parentElement.removeChild(host);
    activePromptCleanup = null;
  };

  activePromptCleanup = cleanup;
}

export function dismissLearningPrompt(): void {
  if (activePromptCleanup) {
    activePromptCleanup();
  }
}

// ─── DOM Construction ────────────────────────────────────────────────────────

function buildPromptDom(
  options: LearningPromptOptions,
  cleanup: () => void
): HTMLElement {
  const container = document.createElement('div');
  container.setAttribute('role', 'dialog');
  container.setAttribute('aria-label', 'FormMemory learning prompt');

  const styles = document.createElement('style');
  styles.textContent = PROMPT_CSS;
  container.appendChild(styles);

  const card = document.createElement('div');
  card.className = 'card fade-in';

  card.appendChild(buildHeader());
  card.appendChild(buildBody(options));
  card.appendChild(buildActions(options, cleanup));

  container.appendChild(card);
  return container;
}

function buildHeader(): HTMLElement {
  const header = document.createElement('div');
  header.className = 'header';

  const logo = document.createElement('div');
  logo.className = 'logo';
  logo.textContent = 'FM';
  header.appendChild(logo);

  const text = document.createElement('div');
  text.className = 'header-text';

  const title = document.createElement('div');
  title.className = 'header-title';
  title.textContent = 'Remember this?';
  text.appendChild(title);

  const subtitle = document.createElement('div');
  subtitle.className = 'header-subtitle';
  subtitle.textContent = 'FormMemory';
  text.appendChild(subtitle);

  header.appendChild(text);
  return header;
}

function buildBody(options: LearningPromptOptions): HTMLElement {
  const body = document.createElement('div');
  body.className = 'body';

  const fieldRow = document.createElement('div');
  fieldRow.className = 'field-row';

  const fieldTypeLabel = document.createElement('div');
  fieldTypeLabel.className = 'field-type';
  fieldTypeLabel.textContent = options.canonicalFieldLabel;
  fieldRow.appendChild(fieldTypeLabel);

  const valuePreview = document.createElement('div');
  valuePreview.className = 'value-preview';
  const truncatedValue =
    options.value.length > 42 ? options.value.slice(0, 40) + '…' : options.value;
  valuePreview.textContent = truncatedValue;
  fieldRow.appendChild(valuePreview);

  body.appendChild(fieldRow);
  return body;
}

function buildActions(
  options: LearningPromptOptions,
  cleanup: () => void
): HTMLElement {
  const actions = document.createElement('div');
  actions.className = 'actions';

  const notNow = document.createElement('button');
  notNow.className = 'button button-secondary';
  notNow.textContent = 'Not now';
  notNow.addEventListener('click', () => {
    options.onDismiss();
    cleanup();
  });
  actions.appendChild(notNow);

  const save = document.createElement('button');
  save.className = 'button button-primary';
  save.textContent = 'Save';
  save.addEventListener('click', () => {
    options.onSave();
    cleanup();
  });
  actions.appendChild(save);

  return actions;
}

// ─── CSS ─────────────────────────────────────────────────────────────────────

const PROMPT_CSS = `
:host, .card, .card * {
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', Roboto, sans-serif;
}

.card {
  position: fixed;
  bottom: 24px;
  right: 24px;
  width: 320px;
  background: #ffffff;
  border: 1px solid #eaecf0;
  border-radius: 12px;
  box-shadow:
    0 12px 24px -6px rgba(16, 24, 40, 0.12),
    0 4px 8px -2px rgba(16, 24, 40, 0.06);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@keyframes fadeInPrompt {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.fade-in {
  animation: fadeInPrompt 240ms cubic-bezier(0.16, 1, 0.3, 1);
}

.header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: linear-gradient(135deg, #7a5af8 0%, #5925dc 100%);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: -0.03em;
  flex-shrink: 0;
}

.header-text {
  display: flex;
  flex-direction: column;
}

.header-title {
  font-size: 13px;
  font-weight: 600;
  color: #101828;
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.header-subtitle {
  font-size: 10px;
  font-weight: 500;
  color: #98a2b3;
  letter-spacing: 0.02em;
  margin-top: 1px;
}

.body {
  display: flex;
  flex-direction: column;
}

.field-row {
  padding: 10px 12px;
  background: #f4f3ff;
  border: 1px solid #ebe9fe;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.field-type {
  font-size: 10px;
  font-weight: 700;
  color: #5925dc;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.value-preview {
  font-size: 13px;
  font-weight: 600;
  color: #4a1fb8;
  letter-spacing: -0.005em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.actions {
  display: flex;
  gap: 8px;
}

.button {
  flex: 1;
  padding: 9px 14px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: -0.005em;
  border: none;
  cursor: pointer;
  transition: transform 120ms ease, background-color 120ms ease, box-shadow 120ms ease;
}

.button-primary {
  background: linear-gradient(180deg, #7a5af8 0%, #6938ef 100%);
  color: #ffffff;
  box-shadow: 0 1px 2px 0 rgba(105, 56, 239, 0.05), 0 8px 24px -8px rgba(105, 56, 239, 0.25);
}

.button-primary:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px -2px rgba(105, 56, 239, 0.35);
}

.button-secondary {
  background: #ffffff;
  color: #475467;
  border: 1px solid #eaecf0;
}

.button-secondary:hover {
  background: #f9fafb;
}
`;