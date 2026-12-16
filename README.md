# QG

Sua biblioteca de jogos do Windows com cara de console. Abre em tela cheia, anda com o controle e tem três visuais: **QG**, **PlayStation 5** e **Xbox**.

![Menu rápido no tema Xbox](docs/img/menu-rapido-xbox.jpg)

## O que ele faz

- **Janela própria e tela inicial**: barra de título do QG (sem a moldura do Windows), com atalhos e seu perfil; na abertura, seu perfil, amigos online e jogos recentes.
- **Uma biblioteca só**: acha sozinho os jogos da Steam, Epic, GOG e do app Xbox, e você adiciona qualquer outro `.exe`.
- **Para baixar**: os jogos da sua conta Steam (e Epic) que não estão instalados aparecem à parte, com um botão que abre a loja para instalar.
- **Visual automático**: ao adicionar um jogo, o QG busca na loja pública da Steam banner, logo, capa, fotos e trailer, e tira a cor do banner. Funciona para qualquer jogo vendido lá, mesmo comprado em outra loja; nada disso vem no instalador, cada PC baixa só para os seus jogos.
- **Modo console**: tela cheia, tudo pelo controle, com banner, logo, vídeo e música de cada jogo.
- **Três temas**: o QG, um inspirado no PlayStation 5 e outro no Xbox (menu rápido, avisos e contador acompanham).
- **Menu rápido por cima do jogo** (botão Guia; no tema Xbox, LB/RB trocam entre Início, Amigos, Mensagens, Controle e PC, e Conquistas): voltar, salvar replay, fechar o jogo, música, volume, saída de som, microfone, plano de energia, desligar o PC depois.
- **Salvar replay**: guarda os últimos 30 segundos pela Xbox Game Bar ou pelo Instant Replay da NVIDIA.
- **Bateria do controle**, **contador de FPS, placa, CPU e RAM** e **conquistas** (para emuladores que gravam o progresso).
- **Horas jogadas, histórico e retrospectiva** de cada jogo.
- **Modo PC**: a biblioteca numa janela, com mouse e teclado: "Continuar jogando", grade de capas que acendem na cor do jogo, página de cada jogo com banner, logo, números e fotos.
- **Conta online** (obrigatória: o QG abre por uma janela de entrada, como a de uma loja de jogos; com a sessão salva ele entra sozinho): perfil com foto, nome de jogador, horas jogadas e conquistas. O QG não manda e-mails nem recupera senha: guarde a sua (dá para trocá-la em "Sua conta"). No Xbox e no PS5, sua foto e seu nome aparecem no topo.
- **Amigos**: procure pelo nome de jogador, mande e aceite pedidos, veja quem está online e jogando o quê (também no menu rápido, por cima do jogo), bloqueie quem quiser e escolha quem vê suas horas e conquistas.
- **Chat com amigos**: mensagens na hora, prints e replays, respostas prontas pelo controle e "mandar último print/replay" direto do menu rápido, por cima do jogo.

| PlayStation 5 | QG |
|---|---|
| ![Menu rápido no tema PS5](docs/img/menu-rapido-ps5.jpg) | ![Menu rápido no tema QG](docs/img/menu-rapido-padrao.jpg) |

## Instalar

1. Baixe o `QG_x.y.z_x64-setup.exe` da [última versão](../../releases/latest).
2. Abra o instalador. Ele instala só para o seu usuário, sem pedir administrador.
3. O Windows pode mostrar "O Windows protegeu o computador", porque o instalador ainda não tem assinatura digital. Clique em **Mais informações → Executar assim mesmo**.

Precisa de Windows 10 ou 11 (64 bits). O WebView2 já vem no Windows 11; no 10, o instalador baixa se faltar.

Na primeira vez, crie sua conta (nome de jogador, e-mail e senha). Seus dados (biblioteca, artes, horas) ficam na pasta `dados`, ao lado do programa. Desinstalar não apaga essa pasta.

## Adicionar jogos com o Claude

O QG vem **sem nenhuma arte de jogo**: banners, fotos, vídeos, músicas e logos são de quem fez cada jogo e não podem ser distribuídos aqui. Você deixa cada jogo do seu jeito, na sua máquina.

O jeito mais fácil é com o [Claude Code](https://claude.com/claude-code), usando as skills que vêm neste repositório:

```powershell
git clone https://github.com/janderjr2004/qg
cd qg
claude
```

Depois é só pedir:

- **"adicione o Hollow Knight no QG"**: a skill [`adicionar-jogo`](.claude/skills/adicionar-jogo/SKILL.md) acha o jogo, baixa banner, logo, fotos, trailer e música, ajusta a cor e mostra uma prévia antes de salvar.
- **"confira o visual do QG"**: a skill [`conferir-qg`](.claude/skills/conferir-qg/SKILL.md) fotografa cada tela nos três temas e mede alinhamento, espaçamento, contraste (WCAG), cortes e sobreposições.

Sem o Claude, o próprio QG faz quase tudo: **Adicionar jogo** já oferece o **Visual automático** (e há **Completar visuais** no menu QG para todos de uma vez). A música e ajustes finos ficam em **Mais → Trocar banner / Adicionar foto / Trocar vídeo / Trocar música**.

## Compilar

Precisa de [Rust](https://rustup.rs) e [Node.js](https://nodejs.org) (só para o empacotador).

```powershell
cargo build --release                 # o programa: target\release\central.exe
npx @tauri-apps/cli@2 build           # o instalador: target\release\bundle\nsis\
cargo test                            # os testes
```

Para mexer sem tocar no QG que você usa, compile uma cópia de teste, com identidade e dados próprios:

```powershell
$env:TAURI_CONFIG='{"identifier":"teste.central.copia"}'; cargo build --release; Copy-Item target\release\central.exe teste\Central.exe
```

O código tem um mapa gerado pelo [graphify](https://github.com/Graphify-Labs/graphify) em `graphify-out/`, que o Claude consulta antes de abrir arquivos. Depois de mexer no código: `graphify update .`

### Onde fica cada coisa

| Pasta | O quê |
|---|---|
| `src/` | O programa (Rust + Tauri 2): biblioteca, lojas, sessões, conquistas, menu rápido, controle |
| `ui/` | As telas (HTML, CSS e JS, sem framework): `console.*` modo console, `app.js` modo PC, `pausa.*` menu rápido, `tema-*.css` temas |
| `.claude/skills/` | As skills para o Claude |
| `docs/PLANO.md` | O que vem por aí |

## O que vem por aí

Teclado na tela para o controle, conversas em grupo e entrar com o Discord. Veja o [plano](docs/PLANO.md).

## Avisos

- O QG é um lançador. Ele **não** traz jogos, emuladores nem nada que permita jogar o que você não tem.
- PlayStation, PS5, Xbox e os nomes de jogos e lojas citados são marcas de seus donos. Os temas são inspirados nos consoles e não usam logos, fontes nem sons deles. Este projeto não tem ligação com a Sony, a Microsoft ou qualquer editora.

## Licença

[MIT](LICENSE). As fontes Barlow Condensed seguem a [SIL Open Font License](ui/fontes/OFL.txt).
