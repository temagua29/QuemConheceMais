const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, 'public')));

const BANK = [
  { q: 'Qual é a sua comida favorita?', o: ['Pizza', 'Churrasco', 'Macarronada', 'Sushi'] },
  { q: 'Praia ou montanha?', o: ['Praia', 'Montanha', 'Campo', 'Cidade grande'] },
  { q: 'Qual é o seu maior medo?', o: ['Altura', 'Baratas', 'Ficar sozinho(a)', 'Escuro'] },
  { q: 'Você é mais...', o: ['Coruja (noite)', 'Madrugador(a)', 'Depende do dia', 'Dorminhoco(a)'] },
  { q: 'Qual superpoder você escolheria?', o: ['Voar', 'Ficar invisível', 'Ler mentes', 'Parar o tempo'] },
  { q: 'Qual estilo de música você mais ouve?', o: ['Sertanejo', 'Funk', 'Pop', 'Rock'] },
  { q: 'Seu maior defeito é...', o: ['Atraso', 'Teimosia', 'Ciúme', 'Preguiça'] },
  { q: 'Em uma festa, você...', o: ['Dança até o fim', 'Fica conversando', 'Vai embora cedo', 'Fica no celular'] },
  { q: 'Qual viagem você faria agora?', o: ['Europa', 'Nordeste', 'Estados Unidos', 'Japão'] },
  { q: 'Como você lida com uma briga?', o: ['Resolve na hora', 'Fica emburrado(a)', 'Evita o assunto', 'Chora'] },
  { q: 'O que você mais gosta de fazer no tempo livre?', o: ['Assistir séries', 'Jogar', 'Sair com amigos', 'Dormir'] },
  { q: 'Qual bebida você pediria?', o: ['Refrigerante', 'Suco', 'Cerveja', 'Água'] },
  { q: 'Você acredita em...', o: ['Destino', 'Sorte', 'Esforço', 'Horóscopo'] },
  { q: 'Qual é o seu maior sonho?', o: ['Ficar rico(a)', 'Viajar o mundo', 'Ter uma família', 'Ser famoso(a)'] },
  { q: 'Qual animal mais combina com você?', o: ['Gato', 'Cachorro', 'Leão', 'Preguiça'] },
];
const NUM_Q = 5;
const rooms = {};

const code = () => {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let r;
  do { r = Array.from({ length: 4 }, () => c[Math.floor(Math.random() * c.length)]).join(''); } while (rooms[r]);
  return r;
};
const pick = (arr, n) => [...arr].sort(() => Math.random() - 0.5).slice(0, n);

function view(room, id) {
  const players = [...room.players.values()];
  const v = {
    code: room.code, phase: room.phase, hostId: room.host, you: id,
    players: players.map(p => ({ id: p.id, name: p.name, score: p.score, done: !!p.answers, online: p.online })),
  };
  if (room.phase === 'answer') v.questions = room.questions;
  if (room.phase === 'guess') {
    const r = room.rounds[room.idx];
    const subj = room.players.get(r.subject);
    const needed = guessers(room, r.subject);
    v.round = {
      n: room.idx + 1, total: room.rounds.length,
      subjectId: r.subject, subjectName: subj.name,
      question: room.questions[r.q].q, options: room.questions[r.q].o,
      guessed: needed.filter(p => room.guesses[p.id] !== undefined).length,
      needed: needed.length, youGuessed: room.guesses[id] !== undefined,
      revealed: room.revealed,
    };
    if (room.revealed) {
      v.round.correct = subj.answers[r.q];
      v.round.picks = needed.map(p => ({ name: p.name, choice: room.guesses[p.id], hit: room.guesses[p.id] === subj.answers[r.q] }));
    }
  }
  return v;
}
const guessers = (room, subject) => [...room.players.values()].filter(p => p.id !== subject && p.online);
function send(room) { for (const id of room.players.keys()) io.to(id).emit('state', view(room, id)); }

function checkReveal(room) {
  if (room.phase !== 'guess' || room.revealed) return;
  const r = room.rounds[room.idx];
  const g = guessers(room, r.subject);
  if (g.every(p => room.guesses[p.id] !== undefined)) {
    room.revealed = true;
    const correct = room.players.get(r.subject).answers[r.q];
    g.forEach(p => { if (room.guesses[p.id] === correct) p.score++; });
  }
}
function checkAnswers(room) {
  if (room.phase !== 'answer') return;
  const on = [...room.players.values()].filter(p => p.online);
  if (on.length && on.every(p => p.answers)) {
    room.rounds = [];
    for (const p of on) for (let q = 0; q < NUM_Q; q++) room.rounds.push({ subject: p.id, q });
    room.phase = 'guess'; room.idx = 0; room.guesses = {}; room.revealed = false;
    checkReveal(room);
  }
}

io.on('connection', socket => {
  let room = null;
  const join = (name, c, create) => {
    name = String(name || '').trim().slice(0, 16);
    if (!name) return socket.emit('err', 'Digite seu nome.');
    if (create) {
      room = { code: code(), host: socket.id, phase: 'lobby', players: new Map(), questions: [], rounds: [], idx: 0, guesses: {}, revealed: false };
      rooms[room.code] = room;
    } else {
      room = rooms[String(c || '').trim().toUpperCase()];
      if (!room) return socket.emit('err', 'Sala não encontrada.');
      if (room.phase !== 'lobby') { room = null; return socket.emit('err', 'O jogo dessa sala já começou.'); }
      if (room.players.size >= 10) { room = null; return socket.emit('err', 'Sala cheia.'); }
    }
    room.players.set(socket.id, { id: socket.id, name, score: 0, answers: null, online: true });
    send(room);
  };
  socket.on('create', name => join(name, null, true));
  socket.on('join', ({ name, code }) => join(name, code, false));

  socket.on('start', () => {
    if (!room || room.host !== socket.id || room.phase !== 'lobby') return;
    if (room.players.size < 2) return socket.emit('err', 'Precisam de pelo menos 2 jogadores.');
    room.questions = pick(BANK, NUM_Q);
    room.phase = 'answer';
    send(room);
  });
  socket.on('answer', arr => {
    if (!room || room.phase !== 'answer') return;
    if (!Array.isArray(arr) || arr.length !== NUM_Q || arr.some(x => !Number.isInteger(x) || x < 0 || x > 3)) return;
    room.players.get(socket.id).answers = arr;
    checkAnswers(room); send(room);
  });
  socket.on('guess', i => {
    if (!room || room.phase !== 'guess' || room.revealed) return;
    const r = room.rounds[room.idx];
    if (socket.id === r.subject || !Number.isInteger(i) || i < 0 || i > 3) return;
    room.guesses[socket.id] = i;
    checkReveal(room); send(room);
  });
  socket.on('next', () => {
    if (!room || room.host !== socket.id || room.phase !== 'guess' || !room.revealed) return;
    room.idx++;
    if (room.idx >= room.rounds.length) room.phase = 'end';
    else { room.guesses = {}; room.revealed = false; checkReveal(room); }
    send(room);
  });
  socket.on('restart', () => {
    if (!room || room.host !== socket.id || room.phase !== 'end') return;
    room.phase = 'lobby';
    for (const p of [...room.players.values()]) { if (!p.online) room.players.delete(p.id); else { p.score = 0; p.answers = null; } }
    send(room);
  });
  socket.on('disconnect', () => {
    if (!room) return;
    const p = room.players.get(socket.id);
    if (room.phase === 'lobby' || room.phase === 'end') room.players.delete(socket.id);
    else if (p) p.online = false;
    const online = [...room.players.values()].filter(x => x.online);
    if (!online.length) { delete rooms[room.code]; return; }
    if (room.host === socket.id) room.host = online[0].id;
    checkAnswers(room); checkReveal(room); send(room);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Quem conhece mais rodando em http://localhost:${PORT}`));
