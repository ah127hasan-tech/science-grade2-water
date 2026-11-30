'use strict';

const app = document.getElementById('app');
const soundButton = document.getElementById('soundBtn');
const arabicNumber = new Intl.NumberFormat('ar-SA-u-nu-arab');
const praise = [
  ['great', 'أحسنتِ يا بطلة!'],
  ['wow', 'واو، ممتازة!'],
  ['creative', 'مبدعة!'],
  ['continue', 'استمري يا بطلة!'],
];
const voice = new Audio();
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

function playVoice(clip) {
  if (!soundOn) return;
  // Reuse the player and call play directly during a tap for Safari.
  voice.pause();
  voice.src = 'audio/' + clip + '.mp3';
  voice.play().catch(() => {});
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

function playEffect(kind) {
  if (!soundOn) return;
  unlockSound();
  if (!effects) return;
  if (kind === 'success') {
    tone(540, 0, 0.1);
    tone(810, 0.1, 0.17);
  } else if (kind === 'error') {
    tone(250, 0, 0.15, 'triangle');
    tone(175, 0.13, 0.17, 'triangle');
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
  const [clip, words] = praise[praiseIndex++ % praise.length];
  feedback('good', words + ' ' + text);
  playEffect('success');
  playVoice(clip);
}

function mistake(text) {
  feedback('bad', text);
  playEffect('error');
  playVoice('retry');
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
  else voice.pause();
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
  voice.pause();
  show(`
    <section class="hero">
      <img src="mascot.webp" width="720" height="788" alt="مستكشفة صغيرة وقطرة ماء مرحة وحيوانات لطيفة">
      <div class="hero-copy">
        <h1 class="section-title" tabindex="-1">مغامرة قطرة الماء</h1>
        <p>انطلقي مع قطرة الماء واجمعي النجوم في أربعة تحديات!</p>
        <div style="margin-top:15px"><button class="primary" id="start">▶️ ابدئي المغامرة</button></div>
      </div>
    </section>
    <section class="card center">
      <h2 class="h2">كيف نلعب؟</h2>
      <p>اضغطي الإجابة، وصنّفي الماء إلى عذب ومالح، ثم رتّبي رحلة الماء من الجبل إلى البحر.</p>
      <button class="secondary" id="homeSound"></button>
    </section>`, focus);
  app.querySelector('#start').onclick = start;
  app.querySelector('#homeSound').onclick = toggleSound;
  updateSoundButtons();
}

function start() {
  level = 0;
  score = 0;
  praiseIndex = 0;
  playEffect('start');
  playVoice('start');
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
        celebrate('توجد معظم مياه الأرض في المحيطات، وماؤها مالح.');
      } else {
        button.classList.add('wrong');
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
      if (button.dataset.type === type) {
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

const path = [
  ['🏔️', 'يذوب الثلج على قمم الجبال'],
  ['🏞️', 'يجري الماء في الأنهار والجداول وعبر الأودية'],
  ['🌊', 'يصب الماء في البحار والمحيطات'],
];

function flowGame() {
  let step = 0;
  let firstTry = true;
  let correctFirstTries = 0;
  screen('رتّبي رحلة الماء من الجبل إلى البحر', `
    <p class="center muted">اضغطي المراحل بالترتيب.</p>
    <div class="choices">${[2, 0, 1].map(i => choice(...path[i], `data-stage="${i}"`)).join('')}</div>
    <div class="steps" id="steps" aria-label="المراحل المرتبة"></div>`, 'أي مرحلة تأتي أولًا؟');
  const steps = app.querySelector('#steps');
  for (const button of app.querySelectorAll('[data-stage]')) {
    button.onclick = () => {
      if (Number(button.dataset.stage) !== step) {
        firstTry = false;
        mistake('جرّبي اختيار مرحلة ثانية.');
        return;
      }
      if (firstTry) correctFirstTries++;
      firstTry = true;
      const [icon, label] = path[step];
      step++;
      button.disabled = true;
      button.classList.add('correct');
      steps.insertAdjacentHTML('beforeend', `<span class="step"><span class="number">${arabicNumber.format(step)}</span>${icon} ${label}</span>`);
      if (step === path.length) {
        score += Math.round(correctFirstTries * 25 / path.length);
        celebrate('رتّبتِ رحلة الماء كاملة.');
        enableNext();
      } else {
        celebrate('اختاري المرحلة اللي بعدها.');
      }
    };
  }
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
  playEffect('finish');
  playVoice('finish');
  const stars = score >= 90 ? 3 : score >= 60 ? 2 : score > 0 ? 1 : 0;
  show(`<section class="card results">
    <div class="confetti" aria-hidden="true">🎉 🎊 🎉</div>
    <div class="stars" aria-hidden="true">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <h1 class="h2 section-title" tabindex="-1">أحسنتِ يا عالمة الماء!</h1>
    <p class="question">نتيجتك <strong id="score">${arabicNumber.format(score)}</strong> من ١٠٠</p>
    <p>النجوم ${arabicNumber.format(stars)} من ٣</p>
    <div class="buttons">
      <button class="primary" id="replay">🔄 العبي من جديد</button>
      <button class="secondary" id="backHome">🏠 الرئيسية</button>
    </div>
  </section>`);
  app.querySelector('#replay').onclick = start;
  app.querySelector('#backHome').onclick = () => home();
}

soundButton.onclick = toggleSound;
document.getElementById('homeBtn').onclick = () => home();
home(false);
