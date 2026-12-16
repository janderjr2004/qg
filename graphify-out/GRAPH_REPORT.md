# Graph Report - Central  (2026-12-16)

## Corpus Check
- 32 files · ~62,128 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 3, .ttf 3, .ico 1)

## Summary
- 635 nodes · 1552 edges · 27 communities (22 shown, 5 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 28 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5ce395c5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- main.rs
- extras.rs
- app.js
- atualiza.rs
- central.py
- pausa.js
- sessoes.rs
- AppHandle
- conquistas.rs
- Res
- console.js
- tauri.conf.json
- front_program
- replay
- get_state_ex
- contador.js
- Mutex
- battery
- aviso.js
- pausa_fundo
- with
- PAUSED
- capturar.mjs
- central
- drive_app

## God Nodes (most connected - your core abstractions)
1. `Res` - 87 edges
2. `App` - 73 edges
3. `desenhar()` - 27 edges
4. `Build` - 25 edges
5. `formBuild()` - 17 edges
6. `formJogo()` - 15 edges
7. `h()` - 15 edges
8. `chamar()` - 14 edges
9. `Game` - 14 edges
10. `watch_pad()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `dir()` --references--> `App`  [EXTRACTED]
  src/conquistas.rs → src/main.rs
- `saved_choices_win_and_a_game_gone_from_its_store_is_left_out()` --calls--> `g()`  [INFERRED]
  src/lojas.rs → src/atualiza.rs
- `atualizar()` --references--> `App`  [EXTRACTED]
  src/atualiza.rs → src/main.rs
- `novidades()` --references--> `App`  [EXTRACTED]
  src/atualiza.rs → src/main.rs
- `usar_versao()` --references--> `App`  [EXTRACTED]
  src/atualiza.rs → src/main.rs

## Import Cycles
- None detected.

## Communities (27 total, 5 thin omitted)

### Community 0 - "main.rs"
Cohesion: 0.05
Nodes (47): browse(), epic(), find(), gog(), ids_cannot_leave_the_folder(), media(), merge(), picture() (+39 more)

### Community 1 - "extras.rs"
Cohesion: 0.03
Nodes (10): B, GUIDE, HEAVY, LEVELS, MENU, NAME, RUN, TESTE (+2 more)

### Community 2 - "app.js"
Cohesion: 0.10
Nodes (60): abertos, abrirOpcoes, aplicarTema(), arquivo(), arte, atual(), avisar(), barra() (+52 more)

### Community 3 - "atualiza.rs"
Cohesion: 0.12
Nodes (34): a_change_that_does_not_fit_leaves_all_as_it_was(), a_program_that_does_not_compile_is_not_installed(), an_update_keeps_the_players_changes(), atualizar(), back(), BUSY, compile(), g() (+26 more)

### Community 4 - "central.py"
Cohesion: 0.07
Nodes (40): abertos(), arte(), arte_de(), baixar(), contraste(), cores(), dura(), _exe() (+32 more)

### Community 5 - "pausa.js"
Cohesion: 0.10
Nodes (30): abrePC(), antes, APP, bateria(), chamar(), DEPOIS, doPC, el() (+22 more)

### Community 6 - "sessoes.rs"
Cohesion: 0.10
Nodes (27): apply(), darner_lines_are_set_added_and_taken_out(), INI, ini_is_read(), only_the_changed_line_changes(), pair(), parse_ini(), read() (+19 more)

### Community 7 - "AppHandle"
Cohesion: 0.20
Nodes (22): area(), aviso(), aviso_com(), aviso_teste(), contador(), contador_teste(), game_ended(), game_started() (+14 more)

### Community 8 - "conquistas.rs"
Cohesion: 0.18
Nodes (14): dates(), dates_file(), dir(), estado(), files(), games(), grau(), lines_keep_the_highest_and_skip_the_rest() (+6 more)

### Community 9 - "Res"
Cohesion: 0.08
Nodes (52): album(), cancelar_depois(), cloud(), copy_tree(), depois(), energia(), espaco(), fechar_app() (+44 more)

### Community 10 - "console.js"
Cohesion: 0.20
Nodes (12): apertados, BOTOES, guardado(), linhaTempo(), mudarModo, naFila(), SEGURA, TECLAS (+4 more)

### Community 11 - "tauri.conf.json"
Cohesion: 0.09
Nodes (22): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+14 more)

### Community 12 - "front_program"
Cohesion: 0.29
Nodes (6): abrir_app(), collect(), fill_screen(), front_program(), game_windows(), press_pause()

### Community 13 - "replay"
Cohesion: 0.38
Nodes (7): capture(), gamedvr(), gravacao(), keys(), record(), replay(), segundos_guardados()

### Community 14 - "get_state_ex"
Cohesion: 0.29
Nodes (7): get_state_ex(), GetState, inicio(), pads(), start_mode(), start_value(), wait_for_pad()

### Community 15 - "contador.js"
Cohesion: 0.47
Nodes (5): c, gb(), linhas, tempo(), vez()

### Community 16 - "Mutex"
Cohesion: 0.50
Nodes (3): BACKDROP, OPENED_APP, UNDER

### Community 17 - "battery"
Cohesion: 0.50
Nodes (4): battery(), battery_windows(), battery_xinput(), controle()

### Community 18 - "aviso.js"
Cohesion: 0.50
Nodes (3): q, t, [um, dois]

### Community 21 - "with"
Cohesion: 0.08
Nodes (24): GITHUB_TOKEN, jobs, windows, name, on, push, workflow_dispatch, permissions (+16 more)

### Community 23 - "capturar.mjs"
Cohesion: 0.16
Nodes (17): c(), foto(), [id, pasta], js(), p, w, AUDITA, espera() (+9 more)

### Community 25 - "drive_app"
Cohesion: 0.29
Nodes (6): click(), Drive, drive_app(), keyboard(), pad_full(), stick()

## Knowledge Gaps
- **2 isolated node(s):** `central`, `Map`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 189 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Res` connect `Res` to `main.rs`, `extras.rs`, `atualiza.rs`, `sessoes.rs`, `AppHandle`, `front_program`, `replay`, `get_state_ex`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **What connects `central`, `Map` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `main.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.053554040895813046 - nodes in this community are weakly interconnected._
- **Why does `App` connect `Res` to `main.rs`, `extras.rs`, `atualiza.rs`, `sessoes.rs`, `AppHandle`, `conquistas.rs`, `front_program`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `extras.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.03278688524590164 - nodes in this community are weakly interconnected._
- **Why does `Build` connect `atualiza.rs` to `main.rs`, `extras.rs`, `sessoes.rs`, `Res`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09941829719725014 - nodes in this community are weakly interconnected._