// Copyright 2026 Ronny Trommer <ronny@no42.org>
// SPDX-License-Identifier: Apache-2.0
//
// Replays the sample demo on a page: the runbook in #steps moves to a step,
// then #term types its command and prints the output. #timer counts down.
// Each step becomes an <li> with the class from #steps' data-item (default
// "step"), holding <b> title, <code> command, .cue and .talk. The current one
// carries aria-current="step"; the page's CSS decides what each part looks like.
// Optional: data-prompt on #term sets the prompt text (default "$ ").
(() => {
  const STEPS = [
    { title: 'Show empty directory', cmd: 'ls -la', cue: 'PAUSE 1.5s, calm smile',
      talk: "No slides today. We're starting with an empty directory and building this live.",
      out: 'total 0\ndrwxr-xr-x  2 you  staff  64 .\ndrwxr-xr-x  9 you  staff 288 ..' },
    { title: 'Inspect minimal config', cmd: 'cat config.yaml', cue: 'PAUSE 2.5s, let the audience read',
      talk: "Here's the smallest config that actually works. Fifteen lines you can read in five seconds.",
      out: 'service: shop\nreplicas: 3\nport: 8080' },
    { title: 'Apply config', cmd: 'acme deploy -f config.yaml', cue: 'WAIT for the green Ready line',
      talk: 'Under two hundred milliseconds. No manual networking, no glue scripts.',
      out: 'Ready  shop  3/3  184ms' },
    { title: 'Simulate packet drop', cmd: 'acme chaos --drop-traffic 50%', cue: 'PAUSE 2s, watch the retries',
      talk: "Anybody can show a happy path on stage. Let's pull the plug and watch how it handles trouble.",
      out: 'retry 1/3  shop-2  timeout\nretry 2/3  shop-2  ok' },
  ];

  const term = document.getElementById('term');
  const list = document.getElementById('steps');
  const timer = document.getElementById('timer');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prompt = term.dataset.prompt ?? '$ ';
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const items = STEPS.map(s => {
    const li = document.createElement('li');
    li.className = list.dataset.item || 'step';
    for (const [tag, cls, text] of [['b', '', s.title], ['code', '', '$ ' + s.cmd], ['span', 'cue', s.cue], ['span', 'talk', s.talk]]) {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      el.textContent = text;
      li.append(el);
    }
    list.append(li);
    return li;
  });

  function line(cls) {
    const div = document.createElement('div');
    if (cls) div.className = cls;
    term.append(div);
    return div;
  }
  function promptLine() {
    const div = line('');
    const p = document.createElement('span');
    p.className = 'p';
    p.textContent = prompt;
    const cmd = document.createElement('span');
    const cursor = document.createElement('span');
    cursor.className = 'cursor';
    div.append(p, cmd, cursor);
    return { cmd, cursor };
  }

  async function show(i) {
    items.forEach(li => li.removeAttribute('aria-current'));
    items[i].setAttribute('aria-current', 'step');
    term.textContent = '';
    const { cmd, cursor } = promptLine();
    if (still) {
      cmd.textContent = STEPS[i].cmd;
    } else {
      await wait(900);
      for (const ch of STEPS[i].cmd) { cmd.textContent += ch; await wait(55 + Math.random() * 60); }
      await wait(500);
    }
    cursor.remove();
    line('out').textContent = STEPS[i].out;
    promptLine();
  }

  if (timer && !still) {
    let left = 600;
    setInterval(() => {
      left = left > 0 ? left - 1 : 600;
      timer.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
    }, 1000);
  }

  (async () => {
    for (let i = 0; ; i = (i + 1) % STEPS.length) {
      await show(i);
      if (still) return;
      await wait(4200);
    }
  })();

  for (const btn of document.querySelectorAll('[data-copy]')) {
    btn.addEventListener('click', async () => {
      const label = btn.textContent;
      await navigator.clipboard.writeText(btn.dataset.copy);
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = label; }, 1500);
    });
  }
})();
