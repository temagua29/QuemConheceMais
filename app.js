const socket = io();
const app = document.getElementById('app');
let S = null;            // último estado recebido
let myAnswers = [];      // respostas locais da fase de perguntas
let lastPhase = null;

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isHost = () => S && S.hostId === S.you;

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 2800);
}
socket.on('err', toast);
socket.on('state', s => {
  if (s.phase === 'answer' && lastPhase !== 'answer') myAnswers = Array(s.questions.length).fill(null);
  lastPhase = s.phase; S = s; render();
});
socket.on('disconnect', () => toast('Conexão perdida. Recarregue a página.'));

function render() {
  if (!S) return renderHome();
  ({ lobby: renderLobby, answer: renderAnswer, guess: renderGuess, end: renderEnd })[S.phase]();
}

function renderHome() {
  app.innerHTML = `
    <div class="card">
      <h2>Bem-vindo(a)! 👋</h2>
      <p class="sub">Responda perguntas sobre você e veja quem te conhece de verdade.</p>
      <input id="name" placeholder="Seu nome" maxlength="16" autocomplete="off">
      <button class="btn" id="create">Criar sala</button>
      <div class="divider">— ou entre em uma sala —</div>
      <input id="code" placeholder="CÓDIGO" maxlength="4" autocomplete="off">
      <button class="btn alt" id="join">Entrar na sala</button>
    </div>`;
  const name = () => document.getElementById('name').value;
  document.getElementById('create').onclick = () => socket.emit('create', name());
  document.getElementById('join').onclick = () => socket.emit('join', { name: name(), code: document.getElementById('code').value });
}

function playerList(showScore) {
  return `<ul class="players">${S.players.map(p => `
    <li class="${p.online ? '' : 'off'}"><span>${esc(p.name)} ${p.id === S.hostId ? '<span class="tag">anfitrião</span>' : ''}${p.id === S.you ? ' (você)' : ''}</span>
    <span>${showScore ? p.score + ' pts' : (S.phase === 'answer' ? (p.done ? '✅' : '✍️') : '')}</span></li>`).join('')}</ul>`;
}

function renderLobby() {
  app.innerHTML = `
    <div class="card">
      <p class="sub center">Compartilhe o código com seus amigos</p>
      <div class="room-code" id="copy" title="Clique para copiar">${S.code}</div>
      <p class="sub center" style="font-size:.85rem">toque no código para copiar</p>
      <h2>Jogadores (${S.players.length})</h2>
      ${playerList(false)}
      ${isHost()
        ? `<button class="btn" id="start" ${S.players.length < 2 ? 'disabled' : ''}>Começar jogo</button>`
        : '<p class="sub center">Aguardando o anfitrião começar…</p>'}
    </div>`;
  document.getElementById('copy').onclick = () => { navigator.clipboard?.writeText(S.code); toast('Código copiado!'); document.getElementById('toast').style.background = 'var(--ok)'; };
  const st = document.getElementById('start'); if (st) st.onclick = () => socket.emit('start');
}

function renderAnswer() {
  const me = S.players.find(p => p.id === S.you);
  if (me.done) {
    app.innerHTML = `<div class="card center"><div class="big">⏳</div><h2>Respostas enviadas!</h2>
      <p class="sub">Aguardando os outros jogadores…</p>${playerList(false)}</div>`;
    return;
  }
  app.innerHTML = `
    <div class="card"><h2>Suas respostas ✍️</h2>
      <p class="sub">Responda com sinceridade — os outros vão tentar adivinhar!</p>
      ${S.questions.map((q, i) => `
        <div class="q-block"><div class="q-title">${i + 1}. ${esc(q.q)}</div>
        <div class="opts">${q.o.map((o, j) => `<button class="opt ${myAnswers[i] === j ? 'sel' : ''}" data-q="${i}" data-o="${j}">${esc(o)}</button>`).join('')}</div></div>`).join('')}
      <button class="btn" id="send" ${myAnswers.includes(null) ? 'disabled' : ''}>Enviar respostas</button>
    </div>`;
  app.querySelectorAll('.opt').forEach(b => b.onclick = () => { myAnswers[+b.dataset.q] = +b.dataset.o; renderAnswer(); });
  document.getElementById('send').onclick = () => socket.emit('answer', myAnswers);
}

function renderGuess() {
  const r = S.round, subject = r.subjectId === S.you;
  const who = subject ? 'você' : esc(r.subjectName);
  let opts = '';
  r.options.forEach((o, i) => {
    let cls = '', dis = 'disabled';
    if (r.revealed) { cls = i === r.correct ? 'correct' : (r.picks.some(p => p.choice === i) ? 'wrong' : ''); }
    else if (!subject && !r.youGuessed) dis = '';
    opts += `<button class="opt ${cls}" data-o="${i}" ${dis}>${esc(o)}</button>`;
  });
  let extra = '';
  if (r.revealed) {
    extra = `<div class="picks">${r.picks.map(p => `<div>${p.hit ? '✅' : '❌'} <b>${esc(p.name)}</b> chutou “${esc(r.options[p.choice])}”</div>`).join('')}</div>
      ${isHost() ? `<button class="btn" id="next" style="margin-top:16px">${r.n === r.total ? 'Ver resultado final' : 'Próxima'}</button>` : '<p class="sub center" style="margin-top:14px">Aguardando o anfitrião…</p>'}`;
  } else if (subject) extra = '<p class="sub center" style="margin-top:14px">Os outros estão tentando adivinhar sua resposta 😏</p>';
  else if (r.youGuessed) extra = '<p class="sub center" style="margin-top:14px">Palpite enviado! Aguardando os outros…</p>';

  app.innerHTML = `
    <div class="card">
      <div class="progress"><span>Pergunta ${r.n} de ${r.total}</span><span>Palpites: ${r.guessed}/${r.needed}</span></div>
      <p class="subject">${subject ? 'Esta é sobre <b>você</b>!' : `O que <b>${who}</b> respondeu?`}</p>
      <div class="q-title" style="font-size:1.15rem;margin-bottom:12px">${esc(r.question)}</div>
      <div class="opts">${opts}</div>${extra}
    </div>
    <div class="card"><h2>Placar</h2>${playerList(true)}</div>`;
  app.querySelectorAll('.opt:not(:disabled)').forEach(b => b.onclick = () => socket.emit('guess', +b.dataset.o));
  const n = document.getElementById('next'); if (n) n.onclick = () => socket.emit('next');
}

function renderEnd() {
  const sorted = [...S.players].sort((a, b) => b.score - a.score);
  const top = sorted[0].score;
  const winners = sorted.filter(p => p.score === top).map(p => esc(p.name)).join(' e ');
  app.innerHTML = `
    <div class="card center"><div class="big">🏆</div><h2>${winners} conhece${sorted.filter(p => p.score === top).length > 1 ? 'm' : ''} mais!</h2>
      <div class="rank">${sorted.map((p, i) => `<div><span>${i + 1}º ${esc(p.name)}</span><span>${p.score} pts</span></div>`).join('')}</div>
      ${isHost() ? '<button class="btn" id="again">Jogar de novo</button>' : '<p class="sub">Aguardando o anfitrião reiniciar…</p>'}
    </div>`;
  const a = document.getElementById('again'); if (a) a.onclick = () => socket.emit('restart');
}

renderHome();
