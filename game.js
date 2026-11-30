'use strict';

const app = document.getElementById('app');
const soundButton = document.getElementById('soundBtn');
const arabicNumber = new Intl.NumberFormat('ar-SA-u-nu-arab');
const praise = ['أحسنتِ يا بطلة!', 'واو، ممتازة!', 'مبدعة!', 'استمري يا بطلة!'];
let studentName = '';
const answerLog = [];
let context;
let effects;
let soundOn = true;
let praiseIndex = 0;
let level = 0;
let score = 0;

function unlockSound() {
  if (!soundOn) return;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  try {
    if (!context) {
      context = new AudioEngine();
      effects = context.createGain();
      effects.connect(context.destination);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch {
    // The game remains playable if the device cannot initialize audio.
  }
}


function tone(frequency, offset, duration, type = 'sine') {
  const start = context.currentTime + offset;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(0.055, start);
  envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(envelope);
  envelope.connect(effects);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function applause() {
  const sample = context.createBuffer(1, Math.ceil(context.sampleRate * 0.08), context.sampleRate);
  const wave = sample.getChannelData(0);
  for (let i = 0; i < wave.length; i++) {
    wave[i] = (Math.random() * 2 - 1) * Math.exp(-i / (wave.length * 0.22)) * 0.21;
  }
  for (let i = 0; i < 12; i++) {
    const clap = context.createBufferSource();
    clap.buffer = sample;
    clap.connect(effects);
    clap.start(context.currentTime + 0.3 + i * 0.044 + Math.random() * 0.02);
  }
}

function playEffect(kind, count = 0) {
  if (!soundOn) return;
  unlockSound();
  if (!effects) return;
  if (kind === 'success') {
    tone(540, 0, 0.1);
    tone(810, 0.1, 0.17);
  } else if (kind === 'error') {
    tone(250, 0, 0.15, 'triangle');
    tone(175, 0.13, 0.17, 'triangle');
  } else if (kind === 'stars') {
    [1047, 1319, 1568].slice(0, count).forEach((note, index) => tone(note, index * 0.15, 0.14));
  } else if (kind === 'finish') {
    [523, 659, 784, 1047].forEach((note, index) => tone(note, index * 0.09, 0.21));
    applause();
  } else {
    tone(460, 0, 0.12);
  }
}

function feedback(kind, text) {
  const message = app.querySelector('#feedback');
  message.dataset.kind = kind;
  message.textContent = text;
}

function celebrate(text) {
  const words = praise[praiseIndex++ % praise.length];
  feedback('good', words + ' ' + text);
  playEffect('success');
}

function mistake(text) {
  feedback('bad', text);
  playEffect('error');
}

function updateSoundButtons() {
  soundButton.textContent = soundOn ? '🔊' : '🔇';
  soundButton.setAttribute('aria-pressed', soundOn);
  const homeSound = app.querySelector('#homeSound');
  if (homeSound) {
    homeSound.textContent = soundOn ? '🔊 كتم الصوت' : '🔇 تشغيل الصوت';
  }
}

function toggleSound() {
  soundOn = !soundOn;
  if (effects) effects.gain.value = soundOn ? 1 : 0;
  if (soundOn) playEffect('start');
  else if (context) context.suspend().catch(() => {});
  updateSoundButtons();
}

function show(content, focus = true) {
  app.innerHTML = content;
  if (focus) {
    app.querySelector('.section-title').focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
}

function home(focus = true) {
  show(`
    <section class="hero">
      <img src="mascot.webp" width="720" height="788" alt="مستكشفة صغيرة وقطرة ماء مرحة وحيوانات لطيفة">
      <div class="hero-copy">
        <h1 class="section-title" tabindex="-1">مغامرة قطرة الماء</h1>
        <p>انطلقي مع قطرة الماء واجمعي النجوم في أربعة تحديات!</p>
        <form id="startForm" class="start-form" novalidate>
          <label for="studentName">✏️ اسم الطالبة</label>
          <input id="studentName" name="studentName" type="text" maxlength="70" autocomplete="name" placeholder="اكتبي اسمك هنا" value="${escapeHtml(studentName)}" aria-describedby="nameError" required>
          <p id="nameError" role="alert"></p>
          <button class="primary" id="start" type="submit">▶️ ابدئي المغامرة</button>
        </form>
      </div>
    </section>
    <section class="card center">
      <h2 class="h2">كيف نلعب؟</h2>
      <p>اكتشفي المحيطات، وصنّفي الماء العذب والمالح، وأجيبي عن أسئلة سهلة عن الماء.</p>
      <p class="mini">يظهر اسمك في تقرير النتيجة. تقدرين تشاركينه مع المعلمة بعد إنهاء اللعبة.</p>
      <button class="secondary" id="homeSound"></button>
    </section>`, focus);
  const input = app.querySelector('#studentName');
  const error = app.querySelector('#nameError');
  app.querySelector('#startForm').onsubmit = event => {
    event.preventDefault();
    const name = input.value.trim();
    if (name.length < 2) {
      error.textContent = 'اكتبي اسم الطالبة أولًا.';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    studentName = name;
    start();
  };
  input.oninput = () => {
    error.textContent = '';
    input.removeAttribute('aria-invalid');
  };
  app.querySelector('#homeSound').onclick = toggleSound;
  updateSoundButtons();
}

function start() {
  answerLog.length = 0;
  level = 0;
  score = 0;
  praiseIndex = 0;
  playEffect('start');
  oceanGame();
}

function nextLevel() {
  level++;
  [oceanGame, sortGame, flowGame, needsGame, finish][level]();
}

function screen(title, content, message, nextLabel = 'التحدي التالي') {
  const progress = [0, 1, 2, 3].map(i => {
    const state = i < level ? 'done' : i === level ? 'current' : '';
    return `<div class="${state}"></div>`;
  }).join('');
  show(`<section class="card">
    <div class="progress" aria-hidden="true">${progress}</div>
    <div class="center"><span class="badge">التحدي ${arabicNumber.format(level + 1)} من ٤</span></div>
    <h1 class="question section-title" tabindex="-1">${title}</h1>
    ${content}
    <div id="feedback" class="feedback" role="status">${message}</div>
    <div class="buttons" id="actions"><button class="primary hide" id="next">${nextLabel}</button></div>
  </section>`);
}

function enableNext(action = nextLevel, label = '') {
  const next = app.querySelector('#next');
  next.classList.remove('hide');
  if (label) next.textContent = label;
  next.onclick = action;
}

function choice(icon, label, extra) {
  return `<button class="choice" ${extra}><span class="emoji" aria-hidden="true">${icon}</span>${label}</button>`;
}

function oceanGame() {
  const answers = [['🌊', 'المحيطات'], ['🏜️', 'الصحاري'], ['🏔️', 'الجبال'], ['🌳', 'الغابات']];
  screen('أين توجد معظم مياه الأرض؟', `
    <div class="earth" role="img" aria-label="مجسم كوكب الأرض"></div>
    <div class="choices">${answers.map(([icon, label], i) => choice(icon, label, `data-answer="${i}"`)).join('')}</div>`,
  'اختاري إجابة واحدة.');
  const buttons = [...app.querySelectorAll('[data-answer]')];
  for (const button of buttons) {
    button.onclick = () => {
      buttons.forEach(option => { option.disabled = true; });
      buttons[0].classList.add('correct');
      if (button === buttons[0]) {
        score += 25;
        answerLog.push(['أين توجد معظم مياه الأرض؟','المحيطات','صحيحة']);
        celebrate('توجد معظم مياه الأرض في المحيطات، وماؤها مالح.');
      } else {
        button.classList.add('wrong');
        answerLog.push(['أين توجد معظم مياه الأرض؟',button.lastChild.textContent.trim(),'خطأ – الصحيح المحيطات']);
        mistake('الإجابة الصحيحة هي المحيطات. فيها معظم مياه الأرض.');
      }
      enableNext();
    };
  }
}

const sources = [
  ['🌊', 'البحر', 'مالح'], ['🏞️', 'النهر', 'عذب'], ['💦', 'الجدول المائي', 'عذب'],
  ['🌐', 'المحيط', 'مالح'], ['🧊', 'جليد الجبال', 'عذب'], ['🏞️', 'البحيرة العذبة', 'عذب'],
];

function sortGame() {
  let index = 0;
  let correct = 0;
  screen('هل هذا الماء عذب أم مالح؟', `
    <p class="center muted">اضغطي المجموعة المناسبة لكل مصدر.</p>
    <div class="item" id="source" aria-live="polite"></div>
    <p class="mini" id="counter"></p>
    <div class="sort-choices">
      <button data-type="عذب">💧 ماء عذب</button>
      <button data-type="مالح">🌊 ماء مالح</button>
    </div>`, 'اختاري نوع الماء.');
  const buttons = [...app.querySelectorAll('[data-type]')];
  const source = app.querySelector('#source');
  const counter = app.querySelector('#counter');
  const next = app.querySelector('#next');

  function showSource() {
    const [icon, name] = sources[index];
    source.textContent = icon + ' ' + name;
    counter.textContent = `المصدر ${arabicNumber.format(index + 1)} من ${arabicNumber.format(sources.length)}`;
    feedback('', 'اختاري نوع الماء.');
    buttons.forEach(button => { button.disabled = false; });
    if (index > 0) buttons[0].focus({preventScroll: true});
    next.classList.add('hide');
  }

  for (const button of buttons) {
    button.onclick = () => {
      const [, name, type] = sources[index];
      buttons.forEach(option => { option.disabled = true; });
      const description = `نوع الماء في هذا المثال (${name}) هو الماء ال${type}.`;
      const accurate = button.dataset.type === type;
      answerLog.push([name,button.dataset.type,accurate ? 'صحيحة' : 'خطأ – الصحيح '+type]);
      if (accurate) {
        correct++;
        celebrate(description);
      } else {
        mistake(description);
      }
      if (index === sources.length - 1) {
        score += Math.round(correct * 25 / sources.length);
        counter.textContent = `صنّفتِ ${arabicNumber.format(correct)} من ${arabicNumber.format(sources.length)} بشكل صحيح.`;
        enableNext(nextLevel, 'التحدي التالي');
      } else {
        enableNext(() => {
          index++;
          showSource();
        }, 'المصدر التالي');
      }
    };
  }
  showSource();
}

function flowGame() {
  screen('عندما يذوب الثلج على الجبال، أين يجري الماء؟',
    '<p class="center muted">اختاري الإجابة الصحيحة.</p><div class="choices">'
    + choice('🏞️','في الأنهار والجداول','data-flow="0"')
    + choice('🏜️','في الرمال الجافة','data-flow="1"')
    + choice('☁️','داخل الغيوم مباشرة','data-flow="2"')
    + '</div>', 'اختاري الإجابة.', 'التحدي الأخير');
  const buttons = [...app.querySelectorAll('[data-flow]')];
  buttons.forEach(button => button.onclick = () => {
    buttons.forEach(b => b.disabled = true);
    const good = button.dataset.flow === '0';
    buttons[0].classList.add('correct');
    if (!good) button.classList.add('wrong');
    answerLog.push(['أين يجري الماء بعد ذوبان الثلج؟',button.lastChild.textContent.trim(),good?'صحيحة':'خطأ – الصحيح الأنهار والجداول']);
    if (good) { score += 25; celebrate('صحيح! يجري الماء في الأنهار والجداول.'); }
    else mistake('الإجابة الصحيحة: في الأنهار والجداول.');
    enableNext();
  });
}

function needsGame() {
  const answers = [
    ['🌱', 'تحتاج النباتات إلى الماء', true],
    ['🧒', 'يحتاج الإنسان إلى الماء', true],
    ['🪨', 'تحتاج الصخور إلى شرب الماء', false],
    ['🦌', 'تحتاج الحيوانات إلى الماء', true],
  ];
  const explanation = 'تحتاج النباتات والإنسان والحيوانات إلى الماء.';
  screen('مَن يحتاج إلى الماء ليعيش؟', `
    <div class="choices">${answers.map(([icon, label], i) => choice(icon, label, `data-need="${i}" aria-pressed="false"`)).join('')}</div>`,
  'اختاري ٣ إجابات.', 'عرض نتيجتي 🏆');
  const buttons = [...app.querySelectorAll('[data-need]')];
  const selected = new Set();
  const check = document.createElement('button');
  check.className = 'primary';
  check.textContent = 'تحققي من إجابتك';
  check.disabled = true;
  app.querySelector('#actions').prepend(check);
  buttons.forEach((button, index) => {
    button.onclick = () => {
      if (selected.has(index)) selected.delete(index);
      else selected.add(index);
      button.classList.toggle('selected', selected.has(index));
      button.setAttribute('aria-pressed', selected.has(index));
      check.disabled = selected.size === 0;
      feedback('', `عدد العبارات المختارة ${arabicNumber.format(selected.size)}.`);
    };
  });
  check.onclick = () => {
    const correct = answers.every((answer, index) => answer[2] === selected.has(index));
    buttons.forEach((button, index) => {
      button.disabled = true;
      button.classList.remove('selected');
      if (answers[index][2]) button.classList.add('correct');
      else if (selected.has(index)) button.classList.add('wrong');
    });
    answerLog.push(['من يحتاج إلى الماء؟',Array.from(selected).map(i => answers[i][1]).join('، ') || 'بدون اختيار',correct?'صحيحة':'خطأ – الصحيح الإنسان والنبات والحيوان']);
    if (correct) {
      score += 25;
      celebrate(explanation);
    } else {
      mistake(explanation);
    }
    check.hidden = true;
    enableNext();
  };
}

function finish() {
  const stars = score >= 90 ? 3 : score >= 60 ? 2 : score > 0 ? 1 : 0;
  playEffect('finish');
  playEffect('stars', stars);
  show(`<section class="card results">
    <div class="confetti" aria-hidden="true">🎉 🎊 🎉</div>
    <div class="stars" aria-hidden="true">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <h1 class="h2 section-title" tabindex="-1">أحسنتِ يا عالمة الماء!</h1>
    <p class="question">نتيجتك <strong id="score">${arabicNumber.format(score)}</strong> من ١٠٠</p>
    <p>👩🏻‍🎓 الطالبة: <strong>${escapeHtml(studentName)}</strong></p>
    <p>النجوم ${arabicNumber.format(stars)} من ٣</p>
    <details class="report-details" open><summary style="cursor:pointer;font-weight:900">📋 عرض إجاباتي وتقييمي</summary>
      <ol>${answerLog.map(r => '<li><strong>' + escapeHtml(r[0]) + '</strong><div>إجابتي: '+escapeHtml(r[1])+'</div><div>التقييم: '+escapeHtml(r[2])+'</div></li>').join('')}</ol>
    </details>
    <div class="buttons">
      <button class="primary" id="replay">🔄 العبي من جديد</button>
      <button class="secondary" id="shareResult">📤 مشاركة النتيجة مع المعلمة</button>
      <button class="secondary" id="copyResult">📋 نسخ النتيجة</button>
      <button class="secondary" id="printResult">🖨️ طباعة أو حفظ PDF</button>
      <button class="secondary" id="backHome">🏠 الرئيسية</button>
    </div>
    <p id="resultStatus" class="mini" role="status"></p>
    <div class="manual-copy" id="manualCopy" hidden>
      <label for="reportText">حددي نص التقرير وانسخيه</label>
      <textarea dir="rtl" id="reportText" rows="8" readonly></textarea>
    </div>
  </section>`);
  app.querySelector('#replay').onclick = start;
  app.querySelector('#backHome').onclick = () => home();
  app.querySelector('#shareResult').onclick = shareResult;
  app.querySelector('#copyResult').onclick = copyResult;
  app.querySelector('#printResult').onclick = () => {
    app.querySelector('.report-details').open = true;
    window.print();
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function resultText() {
  const details = answerLog.map((r,i) => (i+1) + ' - ' + r[0] + '\nإجابتها: ' + r[1] + '\nالتقييم: ' + r[2]).join('\n\n');
  return '💧 نتيجة مغامرة قطرة الماء\nالطالبة: ' + studentName + '\nالصف: الثاني الابتدائي\nالدرجة: ' + score + ' / 100\nالتاريخ: ' + new Date().toLocaleDateString('ar-SA') + '\n\nالإجابات:\n' + details + '\n\nرابط اللعبة: ' + window.location.href;
}
async function shareResult() {
  const status = app.querySelector('#resultStatus');
  status.textContent = '';
  const payload = {title: 'نتيجة مغامرة قطرة الماء', text: resultText()};
  try {
    if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(payload))) {
      await navigator.share(payload);
      return;
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
  }
  status.textContent = 'قائمة المشاركة غير متاحة الآن. اضغطي «نسخ النتيجة» والصقيها في محادثة المعلمة.';
}

async function copyResult() {
  const text = resultText();
  const status = app.querySelector('#resultStatus');
  const manual = app.querySelector('#manualCopy');
  try {
    await navigator.clipboard.writeText(text);
    manual.hidden = true;
    status.textContent = 'تم نسخ التقرير. الصقيه في محادثة المعلمة.';
  } catch {
    const field = manual.querySelector('textarea');
    status.textContent = 'تقدرين تنسخين التقرير يدويًا من الخانة أدناه.';
    manual.hidden = false;
    field.value = text;
    field.focus();
    field.select();
  }
}

soundButton.onclick = toggleSound;
document.getElementById('homeBtn').onclick = () => home();
home(false);
