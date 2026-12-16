#![windows_subsystem = "windows"]
mod atualiza;
mod config;
mod conquistas;
mod visual;
mod extras;
mod lojas;
mod pc;
mod sessoes;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use sysinfo::{Disks, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

pub const CREATE_NO_WINDOW: u32 = 0x0800_0000;
type Res<T> = Result<T, String>;

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Preset {
    id: String,
    name: String,
    about: String,
    env: BTreeMap<String, String>,
    args: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Build {
    pub id: String,
    pub name: String,
    pub exe: String,
    pub cwd: String,
    /// `{jogo}` is replaced by the game's executable.
    pub args: Vec<String>,
    pub env: BTreeMap<String, String>,
    pub presets: Vec<Preset>,
    pub preset: String,
    pub settings: String,
    /// `ini` (documented settings.ini of larp and its forks) or `darner` (KEY=VALUE).
    pub format: String,
    pub logs: String,
    /// The build writes its own log there; otherwise we save its stderr.
    pub own_log: bool,
    pub version_file: String,
    /// Where its source is, to update it: the folder, the package to compile, and what to set while compiling.
    pub repo: String,
    pub pacote: String,
    pub obra: BTreeMap<String, String>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Game {
    pub id: String,
    pub name: String,
    pub exe: String,
    /// The chosen build; empty opens the game itself.
    pub build: String,
    /// The store it came from; empty: added by hand.
    pub origem: String,
    pub appid: String,
    /// The address that opens it through its store.
    pub abrir: String,
    /// Owned on a store but not installed: the address that installs it there (empty when installed).
    pub baixar: String,
    pub pasta: String,
    pub oculto: bool,
    pub favorito: bool,
    /// Minutes played and the last time, as Steam counts them.
    pub minutos: i64,
    pub ultima: i64,
    pub capa: String,
    pub logo: String,
    pub arte: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Library {
    pub games: Vec<Game>,
    pub builds: Vec<Build>,
}

pub struct App {
    pub dir: PathBuf,
    pub lib: Mutex<Library>,
    /// What was opened here last: (game, build, start).
    opened: Mutex<Option<(String, String, i64)>>,
    pub found: Mutex<Vec<Game>>,
    /// The pictures shown, by the address the screen asks for them at.
    pub pictures: Mutex<HashMap<String, PathBuf>>,
    /// Whether the screen is in console mode.
    pub console: AtomicBool,
    /// Whether a game runs, as last seen.
    pub playing: AtomicBool,
    sys: Mutex<System>,
    pub syncing: Mutex<()>,
    /// What to do with the PC when the game closes, and what is about to be done.
    pub after: Mutex<String>,
    pub pending: Mutex<Option<String>>,
}

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Written beside and renamed over, so a crash cannot leave half a file.
pub fn write_whole(path: &Path, text: &str) -> Res<()> {
    let mut tmp = path.as_os_str().to_owned();
    tmp.push(".novo");
    fs::write(&tmp, text).map_err(err)?;
    fs::rename(&tmp, path).map_err(err)
}

impl App {
    fn save(&self, lib: &Library) -> Res<()> {
        write_whole(&self.dir.join("biblioteca.json"), &serde_json::to_string_pretty(lib).map_err(err)?)
    }
    pub fn build(&self, id: &str) -> Res<Build> {
        let lib = self.lib.lock().unwrap();
        lib.builds.iter().find(|b| b.id == id).cloned().ok_or_else(|| "Essa build não está mais na biblioteca.".into())
    }
    pub fn games(&self) -> Vec<Game> {
        let found = self.found.lock().unwrap().clone();
        lojas::merge(&self.lib.lock().unwrap().games, &found)
    }
    /// (build id or "" for a game opened directly, game id, start) of what runs now:
    /// any of the builds, or the game opened here last.
    pub fn running(&self) -> Option<(String, String, i64)> {
        let opened = self.opened.lock().unwrap().clone();
        let games = self.games();
        let builds = self.lib.lock().unwrap().builds.clone();
        let mut sys = self.sys.lock().unwrap();
        sys.refresh_processes_specifics(
            ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet),
        );
        let low = |s: &str| s.replace('/', "\\").to_lowercase();
        let open = opened.as_ref().filter(|o| o.1.is_empty()).and_then(|o| Some((games.iter().find(|g| g.id == o.0)?, o.2)));
        let open = open.map(|(g, at)| (g, at, folder_of(g).map(|f| low(&f))));
        let mut direct: Option<i64> = None;
        for p in sys.processes().values() {
            let Some(exe) = p.exe() else { continue };
            let exe = low(&exe.to_string_lossy());
            let start = p.start_time() as i64;
            if let Some(b) = builds.iter().find(|b| !b.exe.is_empty() && exe == low(&b.exe)) {
                let game = opened
                    .as_ref()
                    .filter(|o| o.1 == b.id)
                    .map(|o| o.0.clone())
                    .or_else(|| games.iter().find(|g| !g.build.is_empty()).map(|g| g.id.clone()));
                return Some((b.id.clone(), game.unwrap_or_default(), start));
            }
            if let Some((g, at, folder)) = &open {
                // A program of that folder that ran before it was opened (a helper of its own) is not the game.
                let inside = folder.as_ref().is_some_and(|f| exe.starts_with(f.as_str()));
                if (inside || (!g.exe.is_empty() && exe == low(&g.exe))) && start >= at - 2 {
                    direct = Some(direct.map_or(start, |d| d.min(start)));
                }
            }
        }
        Some((String::new(), open?.0.id.clone(), direct?))
    }
}

impl App {
    /// The processes of the running game.
    pub fn game_pids(&self) -> Vec<u32> {
        let Some((build, game, start)) = self.running() else { return Vec::new() };
        let low = |s: &str| s.replace('/', "\\").to_lowercase();
        let exe = self.build(&build).map(|b| low(&b.exe)).unwrap_or_default();
        let game = self.games().into_iter().find(|g| g.id == game).filter(|_| build.is_empty());
        let own = game.as_ref().map(|g| low(&g.exe)).unwrap_or_default();
        let folder = game.as_ref().and_then(folder_of).map(|f| low(&f));
        let sys = self.sys.lock().unwrap();
        sys.processes()
            .values()
            .filter(|p| {
                let Some(e) = p.exe().map(|e| low(&e.to_string_lossy())) else { return false };
                let inside = folder.as_ref().is_some_and(|f| e.starts_with(f.as_str()));
                (!exe.is_empty() && e == exe) || (!own.is_empty() && e == own) || (inside && p.start_time() as i64 >= start - 2)
            })
            .map(|p| p.pid().as_u32())
            .collect()
    }
}

/// The folder whose programs are the game's; none where it would hold others too.
fn folder_of(g: &Game) -> Option<String> {
    let f = if g.pasta.is_empty() { Path::new(&g.exe).parent()?.to_string_lossy().into_owned() } else { g.pasta.clone() };
    let deep = Path::new(&f).components().count() > 3;
    let windows = f.to_lowercase().starts_with("c:\\windows");
    (deep && !windows).then(|| f.trim_end_matches('\\').to_owned() + "\\")
}

pub fn free_gb(path: &str) -> f64 {
    let drive = path.get(..2).unwrap_or("C:").to_uppercase();
    Disks::new_with_refreshed_list()
        .iter()
        .find(|d| d.mount_point().to_string_lossy().to_uppercase().starts_with(&drive))
        .map_or(999.0, |d| d.available_space() as f64 / 1_073_741_824.0)
}

/// The library window: roomy (1600 x 940 where it fits, less on small screens), with QG's own title bar.
fn abrir_principal(h: &tauri::AppHandle) -> tauri::Result<()> {
    if h.get_webview_window("main").is_some() {
        return Ok(());
    }
    let (x, y, mw, mh) = extras::area(h);
    let (w, hh) = (1600f64.min(mw * 0.9).max(1100f64.min(mw)), 940f64.min(mh * 0.88).max(700f64.min(mh)));
    WebviewWindowBuilder::new(h, "main", WebviewUrl::default())
        .title("QG")
        .inner_size(w, hh)
        .min_inner_size(1100.0, 700.0)
        .position(x + (mw - w) / 2.0, y + (mh - hh) / 2.0)
        // QG draws its own title bar (ui/barra.js); the shadow keeps Windows' resize edges.
        .decorations(false)
        .shadow(true)
        .data_directory(h.state::<App>().dir.join("webview"))
        .build()?;
    Ok(())
}

/// The sign-in window: small, in the middle, no frame (ui/entrar.html). Same web data as the library, so the session carries over.
fn abrir_entrada(h: &tauri::AppHandle) -> tauri::Result<()> {
    if let Some(w) = h.get_webview_window("entrar") {
        let _ = w.set_focus();
        return Ok(());
    }
    let (x, y, mw, mh) = extras::area(h);
    WebviewWindowBuilder::new(h, "entrar", WebviewUrl::App("entrar.html".into()))
        .title("QG")
        .inner_size(820.0, 500.0)
        .position(x + (mw - 820.0) / 2.0, y + (mh - 500.0) / 2.0)
        .resizable(false)
        .maximizable(false)
        .decorations(false)
        .shadow(true)
        .data_directory(h.state::<App>().dir.join("webview"))
        .build()?;
    Ok(())
}

/// Signed in: the library opens and the sign-in window goes. Async: windows made from a plain command lock up on Windows.
#[tauri::command]
async fn entrar_pronto(handle: tauri::AppHandle) -> Res<()> {
    let h = handle.clone();
    handle
        .run_on_main_thread(move || {
            let _ = abrir_principal(&h);
            if let Some(w) = h.get_webview_window("entrar") {
                let _ = w.close();
            }
        })
        .map_err(err)
}

/// Signed out (or the account deleted): back to the sign-in window; the library closes.
#[tauri::command]
async fn voltar_entrar(handle: tauri::AppHandle) -> Res<()> {
    // The test copy run without an account stays where it is.
    if option_env!("TAURI_CONFIG").is_some() && std::env::var("QG_SEM_CONTA").is_ok() {
        return Ok(());
    }
    let h = handle.clone();
    handle
        .run_on_main_thread(move || {
            let _ = abrir_entrada(&h);
            if let Some(w) = h.get_webview_window("main") {
                let _ = w.close();
            }
        })
        .map_err(err)
}

/// The achievements of each game, with its name, for the quick menu's trophy tab.
#[tauri::command]
fn conquistas_resumo(app: State<App>) -> Value {
    let games = app.games();
    let est = conquistas::estado(&app);
    let list: Vec<Value> = est
        .as_object()
        .map(|m| {
            m.iter()
                .map(|(id, c)| {
                    let nome = games.iter().find(|g| &g.id == id).map_or_else(|| id.clone(), |g| g.name.clone());
                    json!({ "id": id, "nome": nome, "feitas": c["feitas"], "total": c["total"], "pontos": c["pontos"], "pontos_total": c["pontos_total"], "lista": c["lista"] })
                })
                .collect()
        })
        .unwrap_or_default();
    json!(list)
}

#[tauri::command]
fn estado(app: State<App>) -> Value {
    let lib = app.lib.lock().unwrap().clone();
    let versions: BTreeMap<_, _> = lib
        .builds
        .iter()
        .filter_map(|b| Some((b.id.clone(), fs::read_to_string(&b.version_file).ok()?.trim().chars().take(7).collect::<String>())))
        .collect();
    let games = app.games();
    let (mut map, mut art) = (app.pictures.lock().unwrap(), BTreeMap::new());
    map.clear();
    // The streaming apps keep their pictures as games do, under "app-" and their name.
    let apps: Vec<Game> = ["netflix", "youtube", "prime", "disney", "hbo", "globoplay", "crunchyroll", "appletv", "paramount", "pluto", "twitch", "spotify"].iter().map(|a| Game { id: format!("app-{a}"), ..Default::default() }).collect();
    for g in games.iter().chain(&apps) {
        let mut of = json!({ "capa": null, "cartao": null, "logo": null, "banner": null, "cor": null, "video": null, "musica": null, "fotos": [] });
        // The game's colours, when chosen by hand: accent, text over it, dark ground.
        if lojas::safe_id(&g.id) {
            of["cor"] = json!(fs::read_to_string(app.dir.join("arte").join(&g.id).join("cor.txt")).ok().map(|t| t.trim().to_owned()));
        }
        for (i, (kind, file)) in lojas::pictures(&app, g).into_iter().enumerate() {
            let at = format!("{}/{i}", g.id);
            // The time of the file is in the address, so a changed picture is shown anew.
            let time = fs::metadata(&file).and_then(|m| m.modified()).ok().and_then(|m| m.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs());
            let url = format!("http://arte.localhost/{at}?{time}");
            map.insert(at, file);
            if kind == "foto" {
                of["fotos"].as_array_mut().unwrap().push(json!(url));
            } else {
                of[kind] = json!(url);
            }
        }
        art.insert(g.id.clone(), of);
    }
    json!({ "biblioteca": { "games": games, "builds": lib.builds }, "sessoes": sessoes::read(&app.dir), "versoes": versions, "arte": art, "conquistas": conquistas::estado(&app), "tema": extras::tema(&app) })
}

fn as_json(r: &Option<(String, String, i64)>) -> Value {
    r.as_ref().map_or(Value::Null, |(build, game, start)| json!({ "build": build, "jogo": game, "inicio": start }))
}

#[tauri::command]
async fn situacao(app: State<'_, App>) -> Res<Value> {
    Ok(as_json(&app.running()))
}

#[tauri::command]
async fn procurar(app: State<'_, App>) -> Res<()> {
    let found = lojas::find();
    *app.found.lock().unwrap() = found;
    Ok(())
}

#[tauri::command]
async fn pastas(caminho: String, tipo: String) -> Res<Vec<(String, String, bool)>> {
    lojas::browse(&caminho, &tipo)
}

/// Copies pictures into the game's folder of Central; `capa` makes the first one its cover.
#[tauri::command]
async fn adicionar_fotos(app: State<'_, App>, jogo: String, arquivos: Vec<String>, capa: bool, banner: Option<bool>) -> Res<()> {
    if !lojas::safe_id(&jogo) {
        return Err("Jogo inválido.".into());
    }
    let dir = app.dir.join("arte").join(&jogo);
    fs::create_dir_all(&dir).map_err(err)?;
    for (i, f) in arquivos.iter().map(Path::new).enumerate() {
        if !f.is_file() || !lojas::picture(f) {
            return Err(format!("Isso não é uma imagem: {}", f.display()));
        }
        let ext = f.extension().unwrap_or_default().to_string_lossy().to_lowercase();
        let now = chrono::Local::now().format("%Y%m%d%H%M%S");
        // The game has one of each of these, so the new one takes the old one's place.
        let only = if banner == Some(true) { Some("banner") } else if capa { Some("capa") } else { None };
        let to = dir.join(only.map_or(format!("foto-{now}-{i}.{ext}"), |n| format!("{n}.{ext}")));
        if let Some(n) = only {
            for e in ["jpg", "jpeg", "png", "webp"] {
                let _ = fs::remove_file(dir.join(format!("{n}.{e}")));
            }
        }
        fs::copy(f, to).map_err(err)?;
    }
    Ok(())
}

/// A game's video or music: one of each, the new in the old one's place.
#[tauri::command]
async fn adicionar_midia(app: State<'_, App>, jogo: String, arquivo: String, tipo: String) -> Res<()> {
    let f = Path::new(&arquivo);
    if !lojas::safe_id(&jogo) || !["video", "musica"].contains(&tipo.as_str()) || lojas::media(f) != Some(tipo.as_str()) {
        return Err("Esse arquivo não serve.".into());
    }
    let dir = app.dir.join("arte").join(&jogo);
    fs::create_dir_all(&dir).map_err(err)?;
    for e in fs::read_dir(&dir).map_err(err)?.flatten().map(|e| e.path()).filter(|p| p.file_stem().is_some_and(|s| s == tipo.as_str())) {
        fs::remove_file(e).map_err(err)?;
    }
    let ext = f.extension().unwrap_or_default().to_string_lossy().to_lowercase();
    fs::copy(f, dir.join(format!("{tipo}.{ext}"))).map(|_| ()).map_err(err)
}

#[tauri::command]
async fn modo(app: State<'_, App>, console: bool, window: tauri::WebviewWindow) -> Res<()> {
    app.console.store(console, Ordering::Relaxed);
    window.set_fullscreen(console).map_err(err)?;
    window.set_focus().map_err(err)
}

#[tauri::command]
fn sair(handle: tauri::AppHandle) {
    handle.exit(0);
}

/// Watches for the game opening and closing. In Rust, because the screen's own
/// timers all but stop while its window is minimized behind a game.
fn watch(handle: tauri::AppHandle) {
    let app = handle.state::<App>();
    let mut before: Option<(String, String, i64)> = None;
    loop {
        std::thread::sleep(std::time::Duration::from_secs(3));
        let now = app.running();
        app.playing.store(now.is_some(), Ordering::Relaxed);
        let same = |a: &Option<(String, String, i64)>, b: &Option<(String, String, i64)>| a.as_ref().map(|x| (&x.0, &x.1)) == b.as_ref().map(|x| (&x.0, &x.1));
        if !same(&before, &now) {
            let window = handle.get_webview_window("main");
            if let Some((build, game, start)) = before.as_ref() {
                // Builds with logs are counted from them, and Steam counts its own games.
                let logs = app.build(build).is_ok_and(|b| !b.logs.is_empty());
                let steam = app.games().iter().any(|g| &g.id == game && g.origem == "Steam");
                if !logs && !steam {
                    let _ = sessoes::add(&app, game, build, *start, chrono::Local::now().timestamp());
                }
                let _ = sessoes::sync(&app);
            }
            if now.is_none() {
                app.opened.lock().unwrap().take();
            }
            let _ = handle.emit("situacao", as_json(&now));
            if before.is_some() && now.is_none() {
                extras::game_ended(&handle);
            }
            if before.is_none() && now.is_some() {
                extras::game_started(&handle);
            }
            if let Some(w) = window.filter(|_| app.console.load(Ordering::Relaxed)) {
                // Out of the way of the game, and back when it ends.
                if now.is_some() {
                    let _ = w.hide();
                } else {
                    let _ = w.show();
                    let _ = w.unminimize();
                    let _ = w.set_fullscreen(true);
                    let _ = w.set_focus();
                }
            }
        }
        before = now;
    }
}

#[tauri::command]
async fn sincronizar(app: State<'_, App>) -> Res<()> {
    sessoes::sync(&app)
}

/// A game owned on a store but not installed: its store opens to install it (the address comes from the
/// store's own files, never from the screen).
#[tauri::command]
fn baixar_jogo(app: State<App>, jogo: String) -> Res<()> {
    let g = app.games().into_iter().find(|g| g.id == jogo).ok_or("Jogo não encontrado.")?;
    let ok = g.baixar.starts_with("steam://install/") || g.baixar.starts_with("com.epicgames.launcher://apps/");
    if !ok {
        return Err("Esse jogo não tem como baixar pela loja.".into());
    }
    Command::new("explorer.exe").arg(&g.baixar).spawn().map(|_| ()).map_err(err)
}

#[tauri::command]
async fn jogar(app: State<'_, App>, jogo: String, forcar: bool) -> Res<Value> {
    if app.running().is_some() {
        return Err("Já tem um jogo aberto. Feche antes de abrir outro.".into());
    }
    let game = app.games().into_iter().find(|g| g.id == jogo).ok_or("Jogo não encontrado.")?;
    if game.abrir.is_empty() && !Path::new(&game.exe).is_file() {
        return Err(format!("Não achei o arquivo do jogo: {}", game.exe));
    }
    let build = if game.build.is_empty() { None } else { Some(app.build(&game.build)?) };
    let free = free_gb("C:");
    if !forcar && free < 6.0 {
        return Ok(json!({ "pouco_espaco": (free * 10.0).round() / 10.0 }));
    }
    let start = chrono::Local::now();
    let mut cmd;
    match &build {
        None if !game.abrir.is_empty() => {
            cmd = Command::new("explorer.exe");
            cmd.arg(&game.abrir);
        }
        None => {
            cmd = Command::new(&game.exe);
            cmd.current_dir(Path::new(&game.exe).parent().unwrap_or(Path::new("C:\\")));
        }
        Some(b) => {
            if !Path::new(&b.exe).is_file() {
                return Err(format!("Não achei o programa da build {}: {}", b.name, b.exe));
            }
            extras::keep_before(&app, b);
            cmd = Command::new(&b.exe);
            let cwd = if b.cwd.is_empty() { Path::new(&b.exe).parent().unwrap_or(Path::new("C:\\")) } else { Path::new(&b.cwd) };
            cmd.current_dir(cwd).envs(&b.env);
            let preset = b.presets.iter().find(|p| p.id == b.preset);
            if let Some(p) = preset {
                cmd.envs(&p.env);
            }
            let folder = Path::new(&game.exe).parent().map(|p| p.to_string_lossy().into_owned()).unwrap_or_default();
            if b.format == "ini" {
                cmd.env("CLANCY_GAME_DIR", &folder);
                cmd.env("LARP_GAME_DIR", folder);
            }
            for a in b.args.iter().chain(preset.iter().flat_map(|p| p.args.iter())) {
                cmd.arg(a.replace("{jogo}", &game.exe));
            }
            cmd.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).creation_flags(CREATE_NO_WINDOW);
            if !b.own_log && !b.logs.is_empty() {
                fs::create_dir_all(&b.logs).map_err(err)?;
                let tail = if b.preset.is_empty() { String::new() } else { format!("-{}", b.preset) };
                let name = format!("play-{}{}.log", start.format("%Y%m%d-%H%M%S"), tail);
                cmd.stderr(fs::File::create(Path::new(&b.logs).join(name)).map_err(err)?);
            }
        }
    }
    cmd.spawn().map_err(|e| format!("Não consegui abrir: {e}"))?;
    let build_id = build.as_ref().map(|b| b.id.clone()).unwrap_or_default();
    *app.opened.lock().unwrap() = Some((game.id.clone(), build_id, start.timestamp()));
    Ok(json!({ "ok": true }))
}

fn change(app: &App, f: impl FnOnce(&mut Library) -> Res<()>) -> Res<()> {
    let mut lib = app.lib.lock().unwrap();
    let mut new = lib.clone();
    f(&mut new)?;
    app.save(&new)?;
    *lib = new;
    Ok(())
}

fn put<T>(list: &mut Vec<T>, item: T, id: impl Fn(&T) -> String) {
    match list.iter().position(|x| id(x) == id(&item)) {
        Some(i) => list[i] = item,
        None => list.push(item),
    }
}

#[tauri::command]
fn salvar_jogo(app: State<App>, jogo: Game) -> Res<()> {
    if jogo.name.trim().is_empty() || (jogo.abrir.is_empty() && !Path::new(&jogo.exe).is_file()) {
        return Err("Escolha um nome e um arquivo de jogo que exista.".into());
    }
    change(&app, |l| Ok(put(&mut l.games, jogo, |g| g.id.clone())))
}

#[tauri::command]
fn salvar_build(app: State<App>, build: Build) -> Res<()> {
    if build.name.trim().is_empty() || !Path::new(&build.exe).is_file() {
        return Err("Escolha um nome e um programa que exista.".into());
    }
    change(&app, |l| Ok(put(&mut l.builds, build, |b| b.id.clone())))
}

/// Takes it out of the library only: no file of a game or a build is deleted.
#[tauri::command]
fn remover(app: State<App>, tipo: String, id: String) -> Res<()> {
    change(&app, |l| {
        if tipo == "jogo" {
            l.games.retain(|g| g.id != id);
        } else {
            l.builds.retain(|b| b.id != id);
            let first = l.builds.first().map(|b| b.id.clone()).unwrap_or_default();
            l.games.iter_mut().filter(|g| g.build == id).for_each(|g| g.build = first.clone());
        }
        Ok(())
    })
}

#[tauri::command]
fn opcoes(app: State<App>, build: String) -> Res<Value> {
    config::read(&app.dir, &app.build(&build)?)
}

#[tauri::command]
fn salvar_opcoes(app: State<App>, build: String, mudancas: BTreeMap<String, Option<String>>) -> Res<()> {
    if app.running().is_some() {
        return Err("Feche o jogo antes de mudar as configurações.".into());
    }
    config::write(&app.build(&build)?, &mudancas)
}

#[tauri::command]
async fn escolher(tipo: String, window: tauri::WebviewWindow) -> Option<Vec<String>> {
    let mut d = rfd::AsyncFileDialog::new().set_parent(&window);
    if tipo == "exe" {
        d = d.add_filter("Programas", &["exe"]);
    }
    if tipo == "capturas" {
        d = d.add_filter("Prints e replays", &["jpg", "jpeg", "png", "webp", "mp4"]);
        if let Ok(home) = std::env::var("USERPROFILE") {
            d = d.set_directory(PathBuf::from(home).join("Videos").join("Captures"));
        }
    }
    if tipo == "fotos" {
        let d = d.add_filter("Imagens", &["jpg", "jpeg", "png", "webp"]);
        return Some(d.pick_files().await?.iter().map(|f| f.path().to_string_lossy().into_owned()).collect());
    }
    let got = if tipo == "pasta" { d.pick_folder().await } else { d.pick_file().await };
    got.map(|f| vec![f.path().to_string_lossy().into_owned()])
}

#[tauri::command]
fn abrir_pasta(app: State<App>, build: String, qual: String) -> Res<()> {
    let b = app.build(&build)?;
    let p = if qual == "logs" { PathBuf::from(&b.logs) } else { Path::new(&b.exe).parent().unwrap_or(Path::new("")).into() };
    if !p.is_dir() {
        return Err("Essa pasta ainda não existe.".into());
    }
    Command::new("explorer.exe").arg(p).spawn().map(|_| ()).map_err(err)
}

/// Guesses what a new build's program is from its name and the folders beside it.
#[tauri::command]
fn reconhecer(exe: String) -> Build {
    let path = Path::new(&exe);
    let stem = path.file_stem().map(|s| s.to_string_lossy().to_lowercase()).unwrap_or_default();
    let mut b = Build { name: stem.clone(), exe: exe.clone(), args: vec!["{jogo}".into()], ..Default::default() };
    let here = path.parent().unwrap_or(Path::new(""));
    let root = if here.file_name().is_some_and(|n| n.eq_ignore_ascii_case("bin")) { here.parent().unwrap_or(here) } else { here };
    let text = |p: PathBuf| p.to_string_lossy().into_owned();
    if stem.contains("darner") {
        let home = PathBuf::from(std::env::var("LOCALAPPDATA").unwrap_or_default()).join("darner");
        b.name = "Darner".into();
        b.args = ["play", "{jogo}", "--series-s"].map(String::from).to_vec();
        b.format = "darner".into();
        b.settings = text(home.join("darner-settings.txt"));
        b.logs = text(home.join("logs"));
        b.own_log = true;
    } else if stem.contains("larp") || stem.contains("vodka") {
        b.args = ["run", "{jogo}", "--execute", "--console", "series-s"].map(String::from).to_vec();
        b.cwd = text(root.into());
        b.format = "ini".into();
        b.logs = text(root.join("logs"));
        let data = root.join("data");
        b.env.insert("LARP_DATA_DIR".into(), text(data.clone()));
        b.env.insert("LARP_CACHE_DIR".into(), text(root.join("cache")));
        b.env.insert("LARP_PROMPTS".into(), "xbox".into());
        let found = fs::read_dir(&data).into_iter().flatten().flatten().map(|d| d.path().join("settings.ini")).find(|p| p.is_file());
        b.settings = found.map(text).unwrap_or_default();
    }
    b
}

fn main() {
    if std::env::args().any(|a| a == "--vigia") {
        return extras::wait_for_pad();
    }
    let dir = std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.join("dados"))).expect("pasta do programa");
    let _ = fs::create_dir_all(&dir);
    let file = dir.join("biblioteca.json");
    let lib = match fs::read_to_string(&file) {
        Ok(t) => serde_json::from_str(t.trim_start_matches('\u{feff}')).unwrap_or_else(|_| {
            // A damaged file is kept aside, never overwritten.
            let _ = fs::rename(&file, dir.join("biblioteca-danificada.json"));
            Library::default()
        }),
        Err(_) => Library::default(),
    };
    // The games, for the skill that adds one: written out, and no window.
    if std::env::args().any(|a| a == "--listar") {
        println!("{}", json!(lojas::merge(&lib.games, &lojas::find())));
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main").or_else(|| app.get_webview_window("entrar")) {
                let _ = w.show();
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .manage(App { dir, lib: Mutex::new(lib), opened: Mutex::new(None), found: Mutex::default(), pictures: Mutex::default(), console: AtomicBool::new(false), playing: AtomicBool::new(false), sys: Mutex::new(System::new()), syncing: Mutex::new(()), after: Mutex::default(), pending: Mutex::default() })
        .register_asynchronous_uri_scheme_protocol("arte", |ctx, request, responder| {
            let at = request.uri().path().trim_start_matches('/').to_owned();
            let file = ctx.app_handle().state::<App>().pictures.lock().unwrap().get(&at).cloned();
            std::thread::spawn(move || {
                use std::io::{Read, Seek, SeekFrom};
                let r = tauri::http::Response::builder().header("Access-Control-Allow-Origin", "*");
                let part = request.headers().get("range").and_then(|v| v.to_str().ok()).and_then(|v| {
                    let (a, b) = v.strip_prefix("bytes=")?.split_once('-')?;
                    Some((a.parse::<u64>().ok()?, b.parse::<u64>().ok()))
                });
                let got = file.and_then(|f| {
                    let kind = match f.extension()?.to_string_lossy().to_lowercase().as_str() {
                        "jpg" => "image/jpeg".to_owned(),
                        e @ ("mp4" | "webm") => format!("video/{e}"),
                        "mp3" => "audio/mpeg".into(),
                        "m4a" => "audio/mp4".into(),
                        e @ ("ogg" | "flac" | "wav" | "opus") => format!("audio/{e}"),
                        e => format!("image/{e}"),
                    };
                    let mut h = fs::File::open(&f).ok()?;
                    let len = h.metadata().ok()?.len();
                    // A video is asked for in parts: at most 4 MB at a time is read.
                    let (from, to) = part.map_or((0, len), |(a, b)| (a, b.map_or(len, |b| b + 1).min(len).min(a + (4 << 20))));
                    if from >= to {
                        return None;
                    }
                    h.seek(SeekFrom::Start(from)).ok()?;
                    let mut bytes = vec![0; (to - from) as usize];
                    h.read_exact(&mut bytes).ok()?;
                    Some((kind, bytes, from, to, len))
                });
                let _ = match got {
                    Some((kind, bytes, from, to, len)) => {
                        let r = r.header("Content-Type", kind).header("Accept-Ranges", "bytes");
                        if part.is_some() { r.status(206).header("Content-Range", format!("bytes {from}-{}/{len}", to - 1)) } else { r }.body(bytes)
                    }
                    None => r.status(404).body(Vec::new()),
                }
                .map(|r| responder.respond(r));
            });
        })
        .setup(move |app| {
            let handle = app.handle().clone();
            // An account is needed: the small sign-in window comes first, the library after it.
            // The test copy can skip it (QG_SEM_CONTA), so the screen checks run without an account.
            if option_env!("TAURI_CONFIG").is_some() && std::env::var("QG_SEM_CONTA").is_ok() {
                abrir_principal(&handle)?;
            } else {
                abrir_entrada(&handle)?;
            }
            let pad = handle.clone();
            std::thread::spawn(move || watch(handle));
            std::thread::spawn(move || extras::watch_pad(pad));
            let conq = app.handle().clone();
            std::thread::spawn(move || conquistas::watch(conq));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            estado, situacao, procurar, pastas, adicionar_fotos, modo, sair, sincronizar, jogar, salvar_jogo, salvar_build, remover, opcoes, salvar_opcoes, escolher, abrir_pasta, reconhecer, adicionar_midia,
            extras::saves, extras::guardar_saves, extras::restaurar_saves, extras::preparo, extras::fechar_app, extras::fechar_jogo, extras::voltar_jogo,
            extras::inicio, extras::abriu_console, extras::energia, extras::abrir_app, extras::album, extras::perfis, extras::espaco, extras::limpar,
            extras::controle, extras::gravacao, extras::depois, extras::cancelar_depois, extras::painel, extras::nuvem, extras::aviso_teste, extras::contador_teste, extras::pausa_voltar, extras::pausa_fundo, extras::pausa_sair_app, extras::pausa_sair_pc, pc::saidas, pc::microfone, pc::plano, pc::desligar_em, extras::pausa_app_teste, extras::pausa_qg, extras::pausa_teste, extras::midia, extras::tocando,
            extras::tema_qg, extras::replay, extras::replay_estado, extras::ler_imagem, extras::avisar, extras::amigos_guardar, extras::amigos_lidos, extras::ultimas_capturas, extras::ler_captura, extras::pedido_online, conquistas_resumo, entrar_pronto, voltar_entrar, baixar_jogo, visual::steam_busca, visual::visual_auto, visual::salvar_cor, atualiza::novidades, atualiza::atualizar, atualiza::versoes_antigas, atualiza::usar_versao
        ])
        .run(tauri::generate_context!())
        .expect("central");
}
