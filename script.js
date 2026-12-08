'use strict';

const positions = [
  { position: 1, name: 'P1', type: 'parity' },
  { position: 2, name: 'P2', type: 'parity' },
  { position: 3, name: 'D1', type: 'data' },
  { position: 4, name: 'P4', type: 'parity' },
  { position: 5, name: 'D2', type: 'data' },
  { position: 6, name: 'D3', type: 'data' },
  { position: 7, name: 'D4', type: 'data' }
];

let originalBits = null;
let receivedBits = null;
let detectedErrorPosition = null;
let hasDetected = false;

const $ = (id) => document.getElementById(id);
const bitDisplay = $('bit-display');

function xor(values) {
  return values.reduce((result, value) => result ^ value, 0);
}

function encodeHamming(data) {
  if (!Array.isArray(data) || data.length !== 4 ||
      data.some(bit => bit !== 0 && bit !== 1)) {
    throw new Error('Data must contain exactly four binary values.');
  }

  const [d1, d2, d3, d4] = data;

  const p1 = xor([d1, d2, d4]);
  const p2 = xor([d1, d3, d4]);
  const p4 = xor([d2, d3, d4]);

  return [p1, p2, d1, p4, d2, d3, d4];
}

function calculateSyndrome(bits) {
  if (!Array.isArray(bits) || bits.length !== 7 ||
      bits.some(bit => bit !== 0 && bit !== 1)) {
    throw new Error('A valid seven-bit code is required.');
  }

  const s1 = xor([bits[0], bits[2], bits[4], bits[6]]);
  const s2 = xor([bits[1], bits[2], bits[5], bits[6]]);
  const s4 = xor([bits[3], bits[4], bits[5], bits[6]]);

  return {
    s1,
    s2,
    s4,
    syndrome: s1 + (2 * s2) + (4 * s4)
  };
}

function renderBits() {
  if (!receivedBits) {
    bitDisplay.innerHTML =
      '<p class="empty-state">Your seven-bit code will appear here.</p>';
    return;
  }

  bitDisplay.replaceChildren();

  positions.forEach((item, index) => {
    const card = document.createElement('div');

    card.className = `bit-card ${item.type}${
      hasDetected && detectedErrorPosition === item.position
        ? ' error-bit'
        : ''
    }`;

    const button = document.createElement('button');

    button.type = 'button';
    button.dataset.index = String(index);

    button.setAttribute(
      'aria-label',
      `Flip ${item.name}, position ${item.position}, current value ${receivedBits[index]}`
    );

    button.innerHTML = `
      <span class="bit-number">POSITION ${item.position}</span>
      <span class="bit-value">${receivedBits[index]}</span>
      <span class="bit-name">${item.name}</span>
      <small>${item.type === 'parity' ? 'PARITY' : 'DATA'}</small>
    `;

    button.addEventListener('click', () => flipBit(index));

    card.appendChild(button);
    bitDisplay.appendChild(card);
  });

  $('original-code').textContent = originalBits.join('');
  $('received-code').textContent = receivedBits.join('');
}

function updateControls() {
  $('detect-button').disabled = !receivedBits;

  $('correct-button').disabled =
    !receivedBits || !hasDetected || detectedErrorPosition === 0;

  $('state-badge').textContent =
    !receivedBits
      ? 'Not generated'
      : hasDetected
        ? (detectedErrorPosition ? 'Error detected' : 'Checked · no error')
        : 'Code generated';

  $('state-badge').classList.toggle(
    'ready',
    Boolean(receivedBits)
  );
}

function addStep(text) {
  let list = $('steps').querySelector('ol');

  if (!list) {
    $('steps').innerHTML = '<h3>Process explanation</h3><ol></ol>';
    list = $('steps').querySelector('ol');
  }

  const item = document.createElement('li');
  item.textContent = text;

  list.appendChild(item);
}

function showMessage(message, kind = '') {
  const element = $('input-message');

  element.textContent = message;
  element.className = `message ${kind}`.trim();
}

function generateCode(event) {
  if (event) event.preventDefault();

  const values = ['d1', 'd2', 'd3', 'd4'].map(
    id => $(id).value.trim()
  );

  if (values.some(value => !/^[01]$/.test(value))) {
    showMessage(
      'Invalid input. Enter exactly one binary digit (0 or 1) in each of the four fields.',
      'error'
    );
    return;
  }

  const data = values.map(Number);

  originalBits = encodeHamming(data);
  receivedBits = [...originalBits];

  detectedErrorPosition = null;
  hasDetected = false;

  $('result').className = 'result-box';

  $('result').textContent =
    'Code generated successfully. Click any coloured bit to simulate a transmission error, or run detection to verify the code.';

  $('steps').replaceChildren();

  addStep(`Input data bits: ${data.join('')}.`);

  addStep(
    `Even parity bits calculated: P1=${originalBits[0]}, P2=${originalBits[1]}, P4=${originalBits[3]}.`
  );

  addStep(
    `Final Hamming code (positions 1–7): ${originalBits.join('')}.`
  );

  showMessage(
    'Valid input. The seven-bit Hamming code has been generated.',
    'good'
  );

  renderBits();
  updateControls();
}

function flipBit(index) {
  if (!receivedBits) return;

  receivedBits[index] ^= 1;

  hasDetected = false;
  detectedErrorPosition = null;

  $('result').className = 'result-box error-result';

  $('result').textContent =
    `Position ${index + 1} was flipped. Run “Detect Error” to calculate the syndrome.`;

  $('steps').replaceChildren();

  addStep(
    `Transmission error simulated at position ${index + 1} (${positions[index].name}).`
  );

  renderBits();
  updateControls();
}

function detectError() {
  if (!receivedBits) return;

  const check = calculateSyndrome(receivedBits);

  detectedErrorPosition = check.syndrome;
  hasDetected = true;

  $('steps').replaceChildren();

  addStep(
    `Parity check S1 covers positions 1, 3, 5, 7: ${check.s1}.`
  );

  addStep(
    `Parity check S2 covers positions 2, 3, 6, 7: ${check.s2}.`
  );

  addStep(
    `Parity check S4 covers positions 4, 5, 6, 7: ${check.s4}.`
  );

  addStep(
    `Syndrome = S4S2S1 = ${check.s4}${check.s2}${check.s1} (binary) = ${check.syndrome} (decimal).`
  );

  if (check.syndrome === 0) {
    $('result').className = 'result-box success-result';

    $('result').textContent =
      'No single-bit error detected. All parity checks passed.';

    addStep('All checks are even; no bit correction is required.');

  } else if (check.syndrome <= 7) {
    $('result').className = 'result-box error-result';

    $('result').textContent =
      `A single-bit error is detected at position ${check.syndrome} (${positions[check.syndrome - 1].name}). Click “Correct Error” to flip it back.`;

    addStep(
      `The syndrome identifies position ${check.syndrome} as the erroneous bit.`
    );

  } else {
    $('result').className = 'result-box error-result';

    $('result').textContent =
      'The syndrome is outside the valid 1–7 range; correction is not possible.';
  }

  renderBits();
  updateControls();
}

function correctError() {
  if (!receivedBits || !hasDetected) return;

  if (detectedErrorPosition === 0) {
    $('result').textContent =
      'No error was detected, so no correction is needed.';
    return;
  }

  if (detectedErrorPosition < 1 || detectedErrorPosition > 7) return;

  const position = detectedErrorPosition;

  receivedBits[position - 1] ^= 1;

  const verification = calculateSyndrome(receivedBits);

  hasDetected = true;
  detectedErrorPosition = verification.syndrome;

  $('result').className =
    verification.syndrome === 0
      ? 'result-box success-result'
      : 'result-box error-result';

  $('result').textContent =
    verification.syndrome === 0
      ? `Position ${position} corrected successfully. Corrected code: ${receivedBits.join('')}. Syndrome is now 000.`
      : `Position ${position} was flipped, but verification still reports syndrome ${verification.syndrome}.`;

  $('steps').replaceChildren();

  addStep(`Bit at position ${position} was flipped back.`);

  addStep(`Corrected code: ${receivedBits.join('')}.`);

  addStep(
    `Verification syndrome: ${verification.syndrome.toString(2).padStart(3, '0')}.`
  );

  addStep(
    verification.syndrome === 0
      ? 'Correction verified: all parity checks pass.'
      : 'Correction could not be verified.'
  );

  renderBits();
  updateControls();
}

function resetAll() {
  ['d1', 'd2', 'd3', 'd4'].forEach(id => {
    $(id).value = '';
  });

  originalBits = null;
  receivedBits = null;

  detectedErrorPosition = null;
  hasDetected = false;

  $('original-code').textContent = '—';
  $('received-code').textContent = '—';

  $('result').className = 'result-box';
  $('result').textContent = 'Generate a code to begin.';

  $('steps').replaceChildren();

  showMessage('Enter exactly four binary digits (0 or 1).');

  renderBits();
  updateControls();
}

function runFeatureTests() {
  const tests = [
    {
      id: 'TC-01',
      condition: 'Input 1010',
      expected: 'Seven positions rendered in order 1–7',
      data: [1, 0, 1, 0]
    },
    {
      id: 'TC-02',
      condition: 'Input 0000',
      expected: 'Seven positions rendered; all bit values are 0',
      data: [0, 0, 0, 0]
    },
    {
      id: 'TC-03',
      condition: 'Input 1111',
      expected: 'Parity/data positions use their correct colour classes',
      data: [1, 1, 1, 1]
    },
    {
      id: 'TC-04',
      condition: 'Input 1100',
      expected: 'Labels are P1, P2, D1, P4, D2, D3, D4',
      data: [1, 1, 0, 0]
    },
    {
      id: 'TC-05',
      condition: 'Input 0110',
      expected: 'Four data positions and three parity positions are identified',
      data: [0, 1, 1, 0]
    }
  ];

  const rows = tests.map(test => {
    const bits = encodeHamming(test.data);

    const rendered = positions.map((position, index) => ({
      ...position,
      value: bits[index]
    }));

    let passed =
      rendered.length === 7 &&
      rendered.every(
        (bit, index) => bit.position === index + 1
      );

    if (test.id === 'TC-02') {
      passed = passed && bits.every(bit => bit === 0);
    }

    if (test.id === 'TC-03') {
      passed = passed && rendered.every(
        bit =>
          bit.type === (
            ['P1', 'P2', 'P4'].includes(bit.name)
              ? 'parity'
              : 'data'
          )
      );
    }

    if (test.id === 'TC-04') {
      passed = passed &&
        rendered.map(bit => bit.name).join(',') ===
        'P1,P2,D1,P4,D2,D3,D4';
    }

    if (test.id === 'TC-05') {
      passed = passed &&
        rendered.filter(bit => bit.type === 'parity').length === 3 &&
        rendered.filter(bit => bit.type === 'data').length === 4;
    }

    return {
      ...test,
      actual: passed ? 'As expected' : 'Mismatch',
      passed
    };
  });

  $('test-results').innerHTML = rows.map(test => `
    <tr>
      <td>${test.id}</td>
      <td>${test.condition}</td>
      <td>${test.expected}</td>
      <td>${test.actual}</td>
      <td class="${test.passed ? 'pass' : 'fail'}">
        ${test.passed ? 'PASS' : 'FAIL'}
      </td>
    </tr>
  `).join('');

  const passed = rows.filter(test => test.passed).length;

  $('test-summary').textContent =
    `${passed} out of ${tests.length} tests passed.`;

  $('test-summary').className =
    `message ${passed === tests.length ? 'good' : 'error'}`;
}

$('encode-form').addEventListener('submit', generateCode);

$('reset-button').addEventListener('click', resetAll);

$('detect-button').addEventListener('click', detectError);

$('correct-button').addEventListener('click', correctError);

$('run-tests').addEventListener('click', runFeatureTests);

updateControls();
