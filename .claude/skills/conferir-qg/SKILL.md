---
name: conferir-qg
description: Revisão completa e minuciosa do visual (front) do QG (a biblioteca de jogos deste repositório) em todos os temas - tela inicial de cada jogo, listas, conquistas, fotos, menu rápido, contador, avisos e modo PC. Fotografa cada tela na cópia de teste e confere cada componente e cada grupo de componentes - alinhamento, espaçamento, ícones centralizados, contraste (WCAG, lido nos pixels), cores, tamanhos de letra e cantos que destoam, textos e imagens cortados, esticados ou sobrepostos - e a distância de cada parte até onde o PS5 e o Xbox de verdade a põem. Use quando o usuário pedir para conferir, revisar ou checar o visual do QG, os temas PS5/Xbox, se as fotos estão centralizadas, ou depois de mexer na tela do QG.
argument-hint: [padrao,ps5,xbox]
---

# Conferir o QG

Fale em português do Brasil, simples e com frases curtas.

Temas pedidos: $ARGUMENTS (vazio = os três: `padrao,ps5,xbox`).

## Antes

1. **Nenhum jogo aberto.** A cópia abre em tela cheia por alguns minutos. Se houver jogo, pare e avise.
   **De preferência no monitor secundário**: o script passa `QG_MONITOR=2` e `QG_SEM_CONTA=1` (a cópia de teste pula a janela de entrada; só ela aceita isso), e a cópia, o menu rápido, o contador e os avisos vão para o segundo monitor da esquerda para a direita. Qualquer outra vez que abrir a cópia de teste, passe `QG_MONITOR=2` também. Com isso a cópia não fotografa a tela do usuário para o fundo do menu rápido.
2. **Nunca feche nem mexa no QG que a pessoa usa** (o instalado). Tudo roda na cópia de teste, em `teste\` dentro do repositório, com dados próprios (o script copia os do usuário para lá).
3. **A cópia de teste precisa estar em dia com o código.** Se o script avisar que há mudanças mais novas, compile antes:
   ```
   TAURI_CONFIG='{"identifier":"teste.central.copia"}' cargo build --release; cp target/release/central.exe teste/Central.exe
   ```
   Depois de compilar a cópia, a versão instalada só muda quando você compilar **sem** `TAURI_CONFIG` e trocar o exe (veja "Instalar").

## Rodar

```
python -I .claude\skills\conferir-qg\scripts\conferir.py --temas padrao,ps5,xbox
```

Leva uns 2 minutos por tema. Para cada um, ele:
- passa por todas as telas: abertura, cada jogo da fileira, os botões (PS5 e Xbox), o "⋯" do PS5, conquistas (e rolada), versão, configurações, mais, menu QG, ajustes, retrospectiva, espaço, cada foto do jogo, menu rápido, contador, aviso, a tela de "abrindo", e o modo PC;
- **nunca aperta Jogar**: chama os botões direto, e só os que não abrem jogo;
- grava, em `teste\conferencia\<data>\<tema>\`, uma foto por tela, `medidas.json` e `relatorio.md`; e uma folha com todas as telas, `folha-<tema>.jpg`.

## O que é conferido

Em cada tela, cada peça visível (`auditar.js`, dentro da página) e a foto da tela (`analisar.py`):

| Conferência | Como | Grau |
|---|---|---|
| texto por cima de texto | caixas das letras (sem a folga da linha) que se cobrem | bloqueio |
| imagem quebrada | arquivo que não abriu | bloqueio |
| contraste baixo | cor das letras e do que está atrás, lidas **nos pixels da foto** (vale para texto sobre foto e vídeo). WCAG 2.2: 4,5:1 texto, 3:1 texto grande (24px, ou 18,66px negrito). Abaixo de 3:1 é alto | alto / médio |
| fora do alinhamento do grupo | filhos de um mesmo pai em fila ou coluna: a borda comum (início, centro ou fim) que menos varia; quem sai dela até 12px é deslize | alto |
| fora da tela, sobreposição de partes, texto cortado, texto saindo da caixa | caixas, com o corte de cada pai que esconde o que passa | alto |
| nenhum item em foco | tela do console sem nada marcado onde o controle está | alto |
| espaçamento desigual | vãos entre vizinhos do mesmo tipo diferentes do vão comum por mais de 2px | médio |
| ícone fora do centro | ícone ou letra em botão, tecla, avatar ou bloco redondo/quadrado a mais de 1,5px (ou 6%) do centro | médio |
| quase alinhado | bordas esquerdas (ou direitas, do lado direito da tela) de partes grandes que ficam a 2–10px uma da outra | médio |
| texto encostado na borda | menos de 4px entre as letras e a lateral da caixa pintada em volta | médio |
| imagem esticada / achatada / muito cortada | mostrada 1,5× maior que o arquivo; deformada; corte de mais de 45% | médio / alto |
| medida diferente do console | parte a mais de 0,4em de onde o console de verdade a põe (`referencias.json`) | médio |
| texto pequeno para a TV | menos de 0,7em da tela (14px em 1080p) | detalhe |
| cores / tamanhos de letra / cantos quase iguais | no tema todo, valores usados 4+ vezes tão próximos que deviam ser um só (cor a menos de ΔE 4,5; tamanho a menos de 6%) | detalhe |

**De propósito:** o que é diferente por escolha fica em `referencias.json` → `<tema>.de_proposito` (`tipo`, `el`, `motivo`). Sai da contagem e aparece no fim do relatório com o motivo. Só ponha ali o que tiver razão clara (medida da tela real, desenho do tema).

## Ler o resultado

`relatorio.md` de cada tema vem em ordem de gravidade: **Bloqueio**, **Alto**, **Médio**, **Detalhe** e **De propósito**. As telas com contraste baixo ganham `marcado-<tela>.jpg`, com o texto circulado e a razão medida.

Os números não bastam. **Abra cada folha e olhe tela por tela**, comparando com `referencias.md`. A olho, confira:
- **fotos e capas**: centralizadas no assunto (rosto, logo, personagem), sem cortar cabeça nem letra; capa quadrada quando o jogo tem uma; nenhuma esticada ou borrada;
- **eixos**: as bordas esquerdas de abas, logo, textos, fileira e botões na mesma linha; o relógio e os ícones do topo no mesmo meio vertical; em painéis (menu rápido), título, abas, lista, números e rodapé com a mesma margem;
- **grupos**: blocos de um mesmo grupo com o mesmo tamanho, o mesmo vão e o mesmo canto; ícones no meio do círculo ou do quadrado;
- **leitura**: nenhum texto sobre parte clara da foto sem sombra ou fundo; o item em foco se destaca de longe; nomes não cortados;
- **cores**: a cor de destaque do tema (azul PS5, verde Xbox) igual em todo lugar; cinzas de fundo numa escala, sem tons quase iguais soltos;
- **cada tela da lista**: abertura, cada jogo da fileira, botões, "⋯" (PS5), conquistas (e rolada), versão, configurações, mais, QG, ajustes, retrospectiva, espaço, cada foto, menu rápido, contador, aviso, abrindo, modo PC e conquistas do PC.

Se achar algo que o script não pegou, **ensine o script** (`auditar.js` ou `analisar.py`) para a próxima vez, além de corrigir.

## Corrigir

- **Estilo dos temas:** `ui\tema-ps5.css` e `tema-xbox.css`, sempre sob `[data-tema=…]`. O tema padrão (`console.css`) não deve mudar quando você mexer num console.
- **Janelas por cima do jogo:** `pausa.css`, `contador.html`, `aviso.html`.
- **Comportamento** (navegação em duas fileiras, botões, cartões, abertura): `ui\console.js` (`botoes()`, `topo()`, `rostos()`, `cartoes()`, `comando()`).
- **Medidas novas de referência:** só depois de medir numa captura real do console. Anote a fonte em `referencias.md`.

Depois de corrigir, compile a cópia e rode de novo até não sobrar bloqueio, alto nem médio, ou até sobrar só o que for de propósito (registre em `de_proposito` e explique ao usuário o porquê). Detalhes: corrija quando for simples e seguro.

Fontes das regras: WCAG 2.2 (contraste 4,5:1 e 3:1), e as listas de revisão visual das skills públicas `design-review` (secondsky) e `frontend-visual-qa` (daymade) — prova por foto, grau de gravidade, alinhamento, espaçamento e cantos consistentes.

## Instalar

Sem fechar a Central do usuário:
```
cargo build --release
# <pasta do QG> = onde está o exe instalado (o script acha: veja QG_EXE)
mv "<pasta do QG>/<exe>" "<pasta do QG>/antes-<motivo>.exe"; cp target/release/central.exe "<pasta do QG>/<exe>"
```
Ela muda quando o usuário fechar e abrir o QG.

## Ao terminar

Diga ao usuário o que estava fora do lugar, o que foi corrigido, o que ficou diferente do console de propósito (e por quê) e se foi instalado. Mande a folha do tema que mudou (SendUserFile), **menos** a do menu rápido se aparecer a tela do usuário atrás (é uma foto da tela dele, pode ter conversas).
