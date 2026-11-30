# 🤔 Quem Conhece Mais?

Jogo multiplayer em tempo real para descobrir quem realmente conhece você. Os jogadores entram em uma sala por meio de um código, respondem perguntas pessoais e depois tentam adivinhar as respostas uns dos outros.

## Como funciona

1. **Criar ou entrar:** uma pessoa cria a sala e recebe um código de 4 letras. As outras entram com esse código e um nome (de 2 a 10 jogadores).
2. **Responder:** o anfitrião inicia o jogo. Cada jogador responde às mesmas 5 perguntas pessoais, escolhendo entre 4 opções.
3. **Adivinhar:** cada pergunta vira uma rodada sobre um jogador. Os outros tentam acertar o que ele respondeu.
4. **Pontuar:** cada acerto vale 1 ponto. Quem tem mais pontos no final é quem **conhece mais**.

O anfitrião controla o avanço das rodadas e pode reiniciar a partida no fim.

## Requisitos

- [Node.js](https://nodejs.org/) 18 ou superior

## Como rodar

```bash
npm install
npm start
```

Depois abra **http://localhost:3000** no navegador.

> ⚠️ Não abra o `index.html` direto no navegador (`file://`) nem use hospedagem estática (GitHub Pages, Netlify, Vercel estático). O jogo precisa do servidor Node rodando.

### Jogando com amigos

- **Mesma rede Wi-Fi:** descubra o IP da sua máquina (ex.: `192.168.0.10`) e peça para os amigos acessarem `http://192.168.0.10:3000`.
- **Pela internet:** publique em um serviço que rode Node.js, como Render, Railway ou Glitch. O comando de início é `npm start`, e a porta é lida da variável `PORT`.

## Estrutura do projeto

```
quem-conhece-mais/
├── server.js        # Servidor Express + Socket.IO (salas, rodadas, pontuação)
├── package.json
├── README.md
└── public/
    ├── index.html   # Página com header e footer
    ├── style.css    # Estilos (tema claro/escuro automático)
    └── app.js       # Interface e comunicação com o servidor
```

## Personalização

No `server.js`:

- **Perguntas:** edite a lista `BANK`. Cada item tem `q` (pergunta) e `o` (exatamente 4 opções).
- **Quantidade de perguntas por partida:** altere `NUM_Q` (padrão: 5).
- **Limite de jogadores:** altere o valor `10` na verificação "Sala cheia".

No `public/style.css`, as cores ficam nas variáveis do `:root` (`--brand`, `--brand-2`, etc.).

## Detalhes técnicos

- Comunicação em tempo real com [Socket.IO](https://socket.io/).
- O estado das salas fica na memória do servidor: se ele reiniciar, as salas são perdidas.
- Quem sai no meio da partida é ignorado nas rodadas seguintes, e a vez do anfitrião passa para outro jogador se ele sair.
- Quem entra depois que o jogo começou não é aceito naquela sala.

## Ideias para evoluir

- Respostas livres com votação para validar os palpites
- Categorias de perguntas (engraçadas, românticas, família)
- Perguntas criadas pelos próprios jogadores
- Reconexão automática ao recarregar a página
