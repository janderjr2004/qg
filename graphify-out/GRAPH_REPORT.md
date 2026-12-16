# Graph Report - Central  (2026-12-16)

## Corpus Check
- 40 files · ~77,735 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .ttf 3, .ico 1)

## Summary
- 1270 nodes · 3208 edges · 61 communities (49 shown, 12 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 69 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a9552769`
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
- pc.rs
- Res
- console.js
- tauri.conf.json
- chat.js
- config.rs
- amigos.js
- contador.js
- Vdf
- conquistas.rs
- aviso.js
- _initializeOptions
- with
- Mt
- capturar.mjs
- central
- supabase.js
- F
- _hydrateSessionUser
- lojas.rs
- _handleProviderSignIn
- constructor
- send
- log
- add
- t
- conta.js
- n
- decode
- cloneRequestState
- cleanable
- subscribe
- getPromise
- keep
- kt
- _getRequestUrl
- ce
- Ze
- Dn
- Dt
- parseJSON
- m
- detectEnvironment
- serialize
- Bn
- build
- createNamespace
- encodeMetadata
- exists
- _getAccessToken
- throwOnError

## God Nodes (most connected - your core abstractions)
1. `Res` - 90 edges
2. `F()` - 83 edges
3. `App` - 73 edges
4. `Y()` - 65 edges
5. `_returnResult()` - 53 edges
6. `t()` - 43 edges
7. `constructor()` - 35 edges
8. `_useSession()` - 33 edges
9. `desenhar()` - 27 edges
10. `Build` - 25 edges

## Surprising Connections (you probably didn't know these)
- `fechar_app()` --references--> `Res`  [EXTRACTED]
  src/extras.rs → src/main.rs
- `desligar_em()` --references--> `Res`  [EXTRACTED]
  src/pc.rs → src/main.rs
- `dir()` --references--> `App`  [EXTRACTED]
  src/conquistas.rs → src/main.rs
- `write()` --calls--> `write_whole()`  [INFERRED]
  src/config.rs → src/main.rs
- `save()` --calls--> `write_whole()`  [INFERRED]
  src/sessoes.rs → src/main.rs

## Import Cycles
- None detected.

## Communities (61 total, 12 thin omitted)

### Community 0 - "main.rs"
Cohesion: 0.10
Nodes (35): depois(), fechar_jogo(), guardar_saves(), keep_before(), keeping(), restaurar_saves(), saves(), to_cloud() (+27 more)

### Community 1 - "extras.rs"
Cohesion: 0.03
Nodes (41): abrir_app(), AMIGOS, B, BACKDROP, battery(), battery_windows(), battery_xinput(), click() (+33 more)

### Community 2 - "app.js"
Cohesion: 0.10
Nodes (60): abertos, abrirOpcoes, aplicarTema(), arquivo(), arte, atual(), avisar(), barra() (+52 more)

### Community 3 - "atualiza.rs"
Cohesion: 0.16
Nodes (27): a_change_that_does_not_fit_leaves_all_as_it_was(), a_program_that_does_not_compile_is_not_installed(), an_update_keeps_the_players_changes(), atualizar(), back(), BUSY, compile(), g() (+19 more)

### Community 4 - "central.py"
Cohesion: 0.07
Nodes (40): abertos(), arte(), arte_de(), baixar(), contraste(), cores(), dura(), _exe() (+32 more)

### Community 5 - "pausa.js"
Cohesion: 0.08
Nodes (39): abreAmigo(), abreAmigos(), abrePC(), abreSub(), AMIGOS, antes, APP, bateria() (+31 more)

### Community 6 - "sessoes.rs"
Cohesion: 0.19
Nodes (14): a_menu_is_not_play_and_a_gap_is_capped(), add(), after(), All, preset_of(), rate(), read(), READING (+6 more)

### Community 7 - "AppHandle"
Cohesion: 0.11
Nodes (38): area(), avisar(), aviso(), aviso_com(), aviso_teste(), capture(), contador(), contador_teste() (+30 more)

### Community 8 - "pc.rs"
Cohesion: 0.15
Nodes (11): CREATE_NO_WINDOW, err(), ATE, desligar_em(), microfone(), oem(), plano(), saidas() (+3 more)

### Community 9 - "Res"
Cohesion: 0.16
Nodes (16): amigos_guardar(), amigos_lidos(), cancelar_depois(), cloud(), energia(), espaco(), nuvem(), painel() (+8 more)

### Community 10 - "console.js"
Cohesion: 0.20
Nodes (12): apertados, BOTOES, guardado(), linhaTempo(), mudarModo, naFila(), SEGURA, TECLAS (+4 more)

### Community 11 - "tauri.conf.json"
Cohesion: 0.09
Nodes (22): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+14 more)

### Community 12 - "chat.js"
Cohesion: 0.19
Nodes (22): anexoUrl(), bolha(), chat, chatCarregar(), chatJanela(), chatMudou(), chatOuvir(), chegou() (+14 more)

### Community 13 - "config.rs"
Cohesion: 0.22
Nodes (10): apply(), darner_lines_are_set_added_and_taken_out(), INI, ini_is_read(), only_the_changed_line_changes(), pair(), parse_ini(), read() (+2 more)

### Community 14 - "amigos.js"
Cohesion: 0.21
Nodes (24): acao(), aceitar(), amigoPerfilJanela(), amigos, amigosCarregar(), amigosJanela(), amigosMudou(), amigosVolta() (+16 more)

### Community 15 - "contador.js"
Cohesion: 0.47
Nodes (5): c, gb(), linhas, tempo(), vez()

### Community 16 - "Vdf"
Cohesion: 0.33
Nodes (4): Vdf, vdf_is_read(), Map, Text

### Community 17 - "conquistas.rs"
Cohesion: 0.19
Nodes (14): dates(), dates_file(), dir(), estado(), files(), games(), grau(), lines_keep_the_highest_and_skip_the_rest() (+6 more)

### Community 18 - "aviso.js"
Cohesion: 0.40
Nodes (4): DESENHO, q, t, [um, dois]

### Community 20 - "_initializeOptions"
Cohesion: 0.40
Nodes (5): bt(), _initializeOptions(), onHeartbeat(), _wrapHeartbeatCallback(), xt()

### Community 21 - "with"
Cohesion: 0.08
Nodes (24): GITHUB_TOKEN, jobs, windows, name, on, push, workflow_dispatch, permissions (+16 more)

### Community 22 - "Mt"
Cohesion: 0.67
Nodes (4): Ft(), Mt(), Nt(), Pt()

### Community 23 - "capturar.mjs"
Cohesion: 0.16
Nodes (17): c(), foto(), [id, pasta], js(), p, w, AUDITA, espera() (+9 more)

### Community 27 - "supabase.js"
Cohesion: 0.02
Nodes (8): Bi(), Dr(), _isImplicitGrantCallback(), mi(), pi(), si(), xr(), zr()

### Community 28 - "F"
Cohesion: 0.05
Nodes (132): _acquireLock(), _adminDeletePasskey(), _adminListPasskeys(), _approveAuthorization(), _authenticate(), _autoRefreshTokenTick(), Br(), _callRefreshToken() (+124 more)

### Community 29 - "_hydrateSessionUser"
Cohesion: 0.67
Nodes (3): _hydrateSessionUser(), _i(), vi()

### Community 30 - "lojas.rs"
Cohesion: 0.16
Nodes (19): browse(), epic(), find(), gog(), ids_cannot_leave_the_folder(), media(), merge(), picture() (+11 more)

### Community 32 - "constructor"
Cohesion: 0.06
Nodes (40): ar(), asStream(), canPush(), constructor(), decorateFetch(), $e(), filterBindings(), from() (+32 more)

### Community 33 - "send"
Cohesion: 0.11
Nodes (22): ajax(), batchSend(), cancelRefEvent(), cancelTimeout(), close(), closeAndRetry(), destroy(), endpointURL() (+14 more)

### Community 34 - "log"
Cohesion: 0.09
Nodes (46): _cancelPendingDisconnect(), clearHeartbeats(), connect(), connectionState(), connectWithFallback(), disconnect(), flushSendBuffer(), _handleNodeJsRaceCondition() (+38 more)

### Community 35 - "add"
Cohesion: 0.12
Nodes (17): add(), channel(), eq(), getChannels(), gt(), gte(), ilike(), imatch() (+9 more)

### Community 36 - "t"
Cohesion: 0.07
Nodes (39): createBucket(), createIndex(), createSignedUploadUrl(), createSignedUrl(), createSignedUrls(), deleteBucket(), deleteIndex(), deleteVectors() (+31 more)

### Community 37 - "conta.js"
Cohesion: 0.31
Nodes (15): avatar(), contaCriar(), contaEntrar(), contaIniciar(), contaJanela(), contaMudou(), contaPerfil(), contaPerfilJanela() (+7 more)

### Community 38 - "n"
Cohesion: 0.07
Nodes (35): aa(), ai(), B(), ci(), clone(), fi(), Fr(), ia() (+27 more)

### Community 39 - "decode"
Cohesion: 0.13
Nodes (16): assertFieldSize(), _binaryDecode(), binaryDecode(), binaryEncode(), _binaryEncodeUserBroadcastPush(), decode(), decodeBroadcast(), decodePush() (+8 more)

### Community 45 - "cloneRequestState"
Cohesion: 0.40
Nodes (5): cloneRequestState(), delete(), insert(), select(), upsert()

### Community 46 - "cleanable"
Cohesion: 0.22
Nodes (13): album(), captures_dir(), cleanable(), d3d(), files(), limpar(), mark(), old_programs() (+5 more)

### Community 47 - "subscribe"
Cohesion: 0.18
Nodes (11): copyBindings(), _notThisChannelEvent(), _on(), _onClose(), _onError(), rt(), subscribe(), unsubscribe() (+3 more)

### Community 48 - "getPromise"
Cohesion: 0.20
Nodes (10): catch(), execute(), fe(), finally(), getOpenApiSpec(), getPromise(), ie(), pe() (+2 more)

### Community 49 - "keep"
Cohesion: 0.50
Nodes (8): copy_tree(), folder(), keep(), kept(), mirror(), put_back(), saves_are_kept_once_and_come_back(), the_cloud_holds_what_is_kept_here()

### Community 52 - "kt"
Cohesion: 0.29
Nodes (8): createTable(), createTableIfNotExists(), dropTable(), kt(), listTables(), loadTable(), tableExists(), updateTable()

### Community 53 - "_getRequestUrl"
Cohesion: 0.40
Nodes (6): applyTransformOptsToQuery(), download(), _getFinalPath(), getPublicUrl(), _getRequestUrl(), ln()

### Community 54 - "ce"
Cohesion: 0.33
Nodes (6): ce(), maxAffected(), oe(), rollback(), rpc(), se()

### Community 55 - "Ze"
Cohesion: 0.47
Nodes (6): et(), onJoinPayload(), onLeavePayload(), Qe(), transformState(), Ze()

### Community 56 - "Dn"
Cohesion: 0.50
Nodes (5): Dn(), En(), j(), Tn(), wn()

### Community 57 - "Dt"
Cohesion: 0.40
Nodes (5): dropNamespace(), Dt(), listNamespaces(), loadNamespaceMetadata(), namespaceExists()

### Community 58 - "parseJSON"
Cohesion: 0.60
Nodes (5): fetchRequest(), parseJSON(), request(), xdomainRequest(), xhrRequest()

### Community 60 - "m"
Cohesion: 0.67
Nodes (4): ee(), g(), h(), m()

### Community 63 - "detectEnvironment"
Cohesion: 0.67
Nodes (3): detectEnvironment(), getWebSocketConstructor(), isWebSocketSupported()

## Knowledge Gaps
- **2 isolated node(s):** `central`, `Map`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 292 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `at()` connect `pausa.js` to `constructor`, `supabase.js`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **What connects `central`, `Map` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `main.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.10194805194805195 - nodes in this community are weakly interconnected._
- **Why does `Res` connect `main.rs` to `extras.rs`, `atualiza.rs`, `sessoes.rs`, `AppHandle`, `pc.rs`, `Res`, `config.rs`, `cleanable`, `keep`, `lojas.rs`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Should `extras.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.025974025974025976 - nodes in this community are weakly interconnected._
- **Why does `App` connect `main.rs` to `extras.rs`, `atualiza.rs`, `sessoes.rs`, `AppHandle`, `Res`, `cleanable`, `conquistas.rs`, `lojas.rs`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09941829719725014 - nodes in this community are weakly interconnected._