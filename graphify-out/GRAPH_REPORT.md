# Graph Report - Central  (2026-12-16)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 507 nodes · 1307 edges · 25 communities (19 shown, 6 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 25 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24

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
- `fechar_app()` --references--> `Res`  [EXTRACTED]
  src/extras.rs → src/main.rs
- `desligar_em()` --references--> `Res`  [EXTRACTED]
  src/pc.rs → src/main.rs
- `save()` --calls--> `write_whole()`  [INFERRED]
  src/sessoes.rs → src/main.rs
- `saved_choices_win_and_a_game_gone_from_its_store_is_left_out()` --calls--> `g()`  [INFERRED]
  src/lojas.rs → src/atualiza.rs

## Import Cycles
- None detected.

## Communities (25 total, 6 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (59): album(), cancelar_depois(), cloud(), copy_tree(), depois(), energia(), espaco(), fechar_jogo() (+51 more)

### Community 1 - "Community 1"
Cohesion: 0.03
Nodes (12): B, fechar_app(), GUIDE, HEAVY, LEVELS, MENU, NAME, RUN (+4 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (60): abertos, abrirOpcoes, aplicarTema(), arquivo(), arte, atual(), avisar(), barra() (+52 more)

### Community 3 - "Community 3"
Cohesion: 0.13
Nodes (32): a_change_that_does_not_fit_leaves_all_as_it_was(), a_program_that_does_not_compile_is_not_installed(), an_update_keeps_the_players_changes(), atualizar(), back(), BUSY, compile(), g() (+24 more)

### Community 4 - "Community 4"
Cohesion: 0.11
Nodes (25): browse(), epic(), find(), gog(), ids_cannot_leave_the_folder(), media(), merge(), picture() (+17 more)

### Community 5 - "Community 5"
Cohesion: 0.10
Nodes (30): abrePC(), antes, APP, bateria(), chamar(), DEPOIS, doPC, el() (+22 more)

### Community 6 - "Community 6"
Cohesion: 0.11
Nodes (20): apply(), darner_lines_are_set_added_and_taken_out(), INI, ini_is_read(), only_the_changed_line_changes(), pair(), parse_ini(), read() (+12 more)

### Community 7 - "Community 7"
Cohesion: 0.14
Nodes (29): area(), aviso(), aviso_com(), aviso_teste(), contador(), contador_teste(), game_ended(), game_started() (+21 more)

### Community 8 - "Community 8"
Cohesion: 0.18
Nodes (14): dates(), dates_file(), dir(), estado(), files(), games(), grau(), lines_keep_the_highest_and_skip_the_rest() (+6 more)

### Community 9 - "Community 9"
Cohesion: 0.15
Nodes (11): CREATE_NO_WINDOW, err(), ATE, desligar_em(), microfone(), oem(), plano(), saidas() (+3 more)

### Community 10 - "Community 10"
Cohesion: 0.20
Nodes (12): apertados, BOTOES, guardado(), linhaTempo(), mudarModo, naFila(), SEGURA, TECLAS (+4 more)

### Community 11 - "Community 11"
Cohesion: 0.13
Nodes (14): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+6 more)

### Community 12 - "Community 12"
Cohesion: 0.20
Nodes (9): abrir_app(), click(), collect(), Drive, drive_app(), fill_screen(), front_program(), keyboard() (+1 more)

### Community 13 - "Community 13"
Cohesion: 0.27
Nodes (10): capture(), gamedvr(), gravacao(), keys(), midia(), nvidia_replay(), record(), replay() (+2 more)

### Community 14 - "Community 14"
Cohesion: 0.22
Nodes (8): get_state_ex(), GetState, inicio(), pad_full(), pads(), start_mode(), start_value(), wait_for_pad()

### Community 15 - "Community 15"
Cohesion: 0.47
Nodes (5): c, gb(), linhas, tempo(), vez()

### Community 16 - "Community 16"
Cohesion: 0.50
Nodes (3): BACKDROP, OPENED_APP, UNDER

### Community 17 - "Community 17"
Cohesion: 0.50
Nodes (4): battery(), battery_windows(), battery_xinput(), controle()

### Community 18 - "Community 18"
Cohesion: 0.50
Nodes (3): q, t, [um, dois]

## Knowledge Gaps
- **2 isolated node(s):** `central`, `Map`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 141 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Res` connect `Community 0` to `Community 1`, `Community 3`, `Community 4`, `Community 6`, `Community 7`, `Community 9`, `Community 12`, `Community 13`, `Community 14`, `Community 23`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **What connects `central`, `Map` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07067901234567901 - nodes in this community are weakly interconnected._
- **Why does `App` connect `Community 0` to `Community 1`, `Community 3`, `Community 4`, `Community 6`, `Community 7`, `Community 8`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.031746031746031744 - nodes in this community are weakly interconnected._
- **Why does `Build` connect `Community 3` to `Community 0`, `Community 1`, `Community 6`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09941829719725014 - nodes in this community are weakly interconnected._