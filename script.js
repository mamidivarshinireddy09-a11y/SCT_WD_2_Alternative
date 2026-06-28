const STORAGE_KEYS = {
  history: 'calcnova-history',
  theme: 'calcnova-theme',
  memory: 'calcnova-memory',
}

const keypadLayout = [
  ['AC', 'DEL', '(', ')'],
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '-'],
  ['0', '.', '%', '+'],
  ['±', '(', ')', '='],
]

const buttonMeta = {
  AC: { type: 'function', label: 'AC' },
  DEL: { type: 'function', label: 'DEL' },
  '±': { type: 'function', label: '±' },
  '=': { type: 'equals', label: '=' },
  '+': { type: 'operator', label: '+' },
  '-': { type: 'operator', label: '-' },
  '×': { type: 'operator', label: '×' },
  '÷': { type: 'operator', label: '÷' },
  '%': { type: 'operator', label: '%' },
  '.': { type: 'number', label: '.' },
  '(': { type: 'function', label: '(' },
  ')': { type: 'function', label: ')' },
}

const state = {
  expression: '0',
  result: '0',
  history: [],
  memory: 0,
  theme: 'dark',
  calculationCount: 0,
  statusText: 'Ready for precise calculations',
}

const elements = {
  expressionDisplay: document.getElementById('expressionDisplay'),
  resultDisplay: document.getElementById('resultDisplay'),
  calculatorKeys: document.getElementById('calculatorKeys'),
  memoryRow: document.getElementById('memoryRow'),
  memoryValue: document.getElementById('memoryValue'),
  historyList: document.getElementById('historyList'),
  statusText: document.getElementById('statusText'),
  calcCounter: document.getElementById('calcCounter'),
  dateLabel: document.getElementById('dateLabel'),
  clockLabel: document.getElementById('clockLabel'),
  statusPill: document.getElementById('statusPill'),
  themeToggle: document.getElementById('themeToggle'),
  fullscreenToggle: document.getElementById('fullscreenToggle'),
  copyResultBtn: document.getElementById('copyResultBtn'),
  copyHistoryBtn: document.getElementById('copyHistoryBtn'),
  downloadHistoryBtn: document.getElementById('downloadHistoryBtn'),
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
}

const memoryActions = [
  { label: 'MC', action: 'MC' },
  { label: 'MR', action: 'MR' },
  { label: 'M+', action: 'M+' },
  { label: 'M-', action: 'M-' },
]

function init() {
  hydrateState();
  renderButtons();
  renderMemoryActions();
  renderHistory();
  bindEvents();
  updateClock();
  setInterval(updateClock, 1000);
  applyTheme();
  setStatus('Ready for precise calculations');
}

function hydrateState() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  const savedHistory = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || '[]');
  const savedMemory = Number(localStorage.getItem(STORAGE_KEYS.memory) || 0);
  state.theme = savedTheme || 'dark';
  state.history = savedHistory;
  state.memory = savedMemory;
  state.calculationCount = savedHistory.length;
}

function bindEvents() {
  elements.themeToggle.addEventListener('click', toggleTheme);
  elements.fullscreenToggle.addEventListener('click', toggleFullscreen);
  elements.copyResultBtn.addEventListener('click', copyResult);
  elements.copyHistoryBtn.addEventListener('click', copyHistory);
  elements.downloadHistoryBtn.addEventListener('click', downloadHistory);
  elements.clearHistoryBtn.addEventListener('click', clearHistory);
  document.addEventListener('keydown', handleKeyboardInput);
}

function renderButtons() {
  const fragment = document.createDocumentFragment();

  keypadLayout.flat().forEach((value) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `key ${getButtonType(value)}`;
    button.textContent = value;
    button.setAttribute('aria-label', value);
    button.addEventListener('click', () => handleInput(value));
    fragment.appendChild(button);
  });

  elements.calculatorKeys.appendChild(fragment);
}

function renderMemoryActions() {
  const fragment = document.createDocumentFragment();
  memoryActions.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = item.label;
    button.addEventListener('click', () => handleMemory(item.action));
    fragment.appendChild(button);
  });
  elements.memoryRow.appendChild(fragment);
}

function getButtonType(value) {
  if (value === '=' ) return 'equals';
  if (['+', '-', '×', '÷', '%'].includes(value)) return 'operator';
  if (['AC', 'DEL', '±', '(', ')'].includes(value)) return 'function';
  return 'number';
}

function handleInput(value) {
  if (value === 'AC') {
    clearDisplay();
    setStatus('Display cleared');
    return;
  }

  if (value === 'DEL') {
    if (state.expression === '0' || state.expression.length <= 1) {
      clearDisplay();
    } else {
      state.expression = state.expression.slice(0, -1);
      renderDisplay();
    }
    setStatus('Last entry removed');
    return;
  }

  if (value === '=') {
    evaluateExpression();
    return;
  }

  if (value === '±') {
    toggleSign();
    return;
  }

  if (state.expression === '0') {
    state.expression = value;
  } else {
    state.expression += value;
  }

  renderDisplay();
  setStatus('Expression updated');
}

function clearDisplay() {
  state.expression = '0';
  state.result = '0';
  renderDisplay();
}

function renderDisplay() {
  elements.expressionDisplay.textContent = state.expression;
  elements.resultDisplay.textContent = state.result;
  elements.memoryValue.textContent = formatNumber(state.memory);
  elements.calcCounter.textContent = `${state.calculationCount} calculations`;
}

function evaluateExpression() {
  const sanitized = sanitizeExpression(state.expression);
  if (!sanitized) {
    setStatus('Enter a valid expression');
    return;
  }

  try {
    const result = calculate(sanitized);
    state.result = formatNumber(result);
    state.history.unshift({
      expression: state.expression,
      answer: state.result,
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    state.history = state.history.slice(0, 10);
    state.calculationCount += 1;
    persistHistory();
    renderDisplay();
    renderHistory();
    setStatus('Calculation completed');
  } catch (error) {
    state.result = error.message;
    renderDisplay();
    setStatus(error.message);
  }
}

function sanitizeExpression(expression) {
  const normalized = String(expression)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/%/g, '/100');
  const trimmed = normalized.replace(/\s+/g, '');
  if (!trimmed || trimmed === '0') return '';
  return trimmed;
}

function calculate(expression) {
  const tokens = [];
  let current = '';

  for (let index = 0; index < expression.length; index += 1) {
    const char = expression[index];

    if (/\d|\./.test(char)) {
      current += char;
      continue;
    }

    if (current) {
      tokens.push(current);
      current = '';
    }

    if (char === '(' || char === ')') {
      tokens.push(char);
      continue;
    }

    if (['+', '-', '*', '/'].includes(char)) {
      const previous = tokens[tokens.length - 1];
      if (char === '-' && (!previous || previous === '(' || ['+', '-', '*', '/'].includes(previous))) {
        tokens.push('u-');
      } else {
        tokens.push(char);
      }
      continue;
    }

    throw new Error('Invalid expression');
  }

  if (current) {
    tokens.push(current);
  }

  const output = [];
  const operators = [];
  const precedence = { '+': 1, '-': 1, '*': 2, '/': 2, 'u-': 3 };

  const applyOperator = (op) => {
    if (op === 'u-') {
      const value = output.pop();
      output.push(-value);
      return;
    }

    const right = output.pop();
    const left = output.pop();

    if (op === '+') output.push(left + right);
    if (op === '-') output.push(left - right);
    if (op === '*') output.push(left * right);
    if (op === '/') {
      if (right === 0) throw new Error('Cannot divide by zero');
      output.push(left / right);
    }
  };

  for (const token of tokens) {
    if (/^\d+(\.\d+)?$/.test(token)) {
      output.push(Number(token));
      continue;
    }

    if (token === '(') {
      operators.push(token);
      continue;
    }

    if (token === ')') {
      while (operators.length && operators[operators.length - 1] !== '(') {
        applyOperator(operators.pop());
      }
      if (operators.length === 0) {
        throw new Error('Invalid parentheses');
      }
      operators.pop();
      continue;
    }

    if (['+', '-', '*', '/', 'u-'].includes(token)) {
      while (operators.length && operators[operators.length - 1] !== '(' && precedence[operators[operators.length - 1]] >= precedence[token]) {
        applyOperator(operators.pop());
      }
      operators.push(token);
    }
  }

  while (operators.length) {
    const operator = operators.pop();
    if (operator === '(') {
      throw new Error('Invalid parentheses');
    }
    applyOperator(operator);
  }

  if (output.length !== 1) {
    throw new Error('Invalid expression');
  }

  return output[0];
}

function toggleSign() {
  const current = String(state.expression);
  if (current === '0') {
    state.expression = '-';
  } else if (current.startsWith('-')) {
    state.expression = current.slice(1);
  } else {
    state.expression = `-${current}`;
  }
  renderDisplay();
}

function renderHistory() {
  if (!state.history.length) {
    elements.historyList.innerHTML = '<div class="empty-state">No calculations yet</div>';
    return;
  }

  elements.historyList.innerHTML = state.history
    .map(
      (item) => `
        <article class="history-entry">
          <strong>${item.expression} = ${item.answer}</strong>
          <small>${item.date} • ${item.time}</small>
        </article>
      `,
    )
    .join('');
}

function persistHistory() {
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
  localStorage.setItem(STORAGE_KEYS.memory, String(state.memory));
}

function handleMemory(action) {
  if (action === 'MC') {
    state.memory = 0;
    setStatus('Memory cleared');
  } else if (action === 'MR') {
    state.expression = String(state.memory);
    setStatus('Memory recalled');
  } else if (action === 'M+') {
    state.memory += Number(state.result);
    setStatus('Value added to memory');
  } else if (action === 'M-') {
    state.memory -= Number(state.result);
    setStatus('Value subtracted from memory');
  }
  renderDisplay();
  persistHistory();
}

function copyResult() {
  navigator.clipboard.writeText(state.result).then(() => setStatus('Result copied')).catch(() => setStatus('Copy failed'));
}

function copyHistory() {
  const text = state.history.map((item) => `${item.expression} = ${item.answer}`).join('\n');
  navigator.clipboard.writeText(text).then(() => setStatus('History copied')).catch(() => setStatus('History copy failed'));
}

function downloadHistory() {
  const text = state.history.map((item) => `${item.expression} = ${item.answer}`).join('\n');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'calcnova-history.txt';
  link.click();
  URL.revokeObjectURL(url);
  setStatus('History downloaded');
}

function clearHistory() {
  state.history = [];
  state.calculationCount = 0;
  renderHistory();
  persistHistory();
  setStatus('History cleared');
}

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  elements.themeToggle.innerHTML = state.theme === 'dark' ? '<span aria-hidden="true">☀️</span>' : '<span aria-hidden="true">🌙</span>';
  setStatus(`Theme switched to ${state.theme}`);
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  elements.themeToggle.innerHTML = state.theme === 'dark' ? '<span aria-hidden="true">☀️</span>' : '<span aria-hidden="true">🌙</span>';
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
    elements.fullscreenToggle.innerHTML = '<span aria-hidden="true">🗗</span>';
    setStatus('Fullscreen mode enabled');
  } else {
    document.exitFullscreen?.();
    elements.fullscreenToggle.innerHTML = '<span aria-hidden="true">⛶</span>';
    setStatus('Fullscreen mode exited');
  }
}

function updateClock() {
  const now = new Date();
  elements.dateLabel.textContent = now.toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  elements.clockLabel.textContent = now.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function setStatus(message) {
  state.statusText = message;
  elements.statusText.textContent = message;
  elements.statusPill.textContent = `Live • ${message}`;
}

function handleKeyboardInput(event) {
  const key = event.key;
  if (/^[0-9.+\-*/()]$/.test(key)) {
    handleInput(key.replace('*', '×').replace('/', '÷'));
    return;
  }
  if (key === '%') handleInput('%');
  if (key === 'Enter') {
    event.preventDefault();
    evaluateExpression();
  }
  if (key === 'Backspace') handleInput('DEL');
  if (key === 'Delete' || key === 'Escape') clearDisplay();
}

function formatNumber(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '—';
  return numeric.toLocaleString('en-US', { maximumFractionDigits: 12 });
}

init();
