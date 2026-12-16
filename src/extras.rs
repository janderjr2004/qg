//! What surrounds a game: its saves, the PC before it opens, its window while
//! it runs, the controller over it, the disc, and how Central starts.
use crate::{err, lojas, App, Build, Res, CREATE_NO_WINDOW};
use serde_json::{json, Value};
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::Ordering;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};
use tauri::{Emitter, Manager, State};
use windows_sys::Win32::Foundation::{HWND, LPARAM};
use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows_sys::Win32::System::Power::SetSuspendState;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{keybd_event, mouse_event, KEYEVENTF_KEYUP, MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MOVE, MOUSEEVENTF_WHEEL, VK_DOWN, VK_F, VK_F10, VK_F11, VK_LEFT, VK_RETURN, VK_RIGHT, VK_SHIFT, VK_SPACE, VK_TAB, VK_UP, VK_G, VK_LWIN, VK_MEDIA_NEXT_TRACK, VK_MEDIA_PLAY_PAUSE, VK_MEDIA_PREV_TRACK, VK_MENU, VK_P, VK_SNAPSHOT, VK_VOLUME_DOWN, VK_VOLUME_UP};
use windows_sys::Win32::UI::Input::XboxController::{XInputGetBatteryInformation, XInputGetState, BATTERY_DEVTYPE_GAMEPAD, BATTERY_TYPE_WIRED, XINPUT_BATTERY_INFORMATION, XINPUT_GAMEPAD, XINPUT_STATE};
use windows_sys::Win32::UI::WindowsAndMessaging::{EnumWindows, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible, PostMessageW, SetForegroundWindow, WM_CLOSE};

fn now() -> String {
    chrono::Local::now().format("%Y%m%d-%H%M%S").to_string()
}

fn secs(t: std::io::Result<SystemTime>) -> u64 {
    t.ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs())
}

/// Every file under a folder. Links are not followed.
pub fn files(dir: &Path) -> Vec<(PathBuf, fs::Metadata)> {
    let (mut out, mut left) = (Vec::new(), vec![dir.to_owned()]);
    while let Some(d) = left.pop() {
        for e in fs::read_dir(&d).into_iter().flatten().flatten() {
            match e.file_type() {
                Ok(t) if t.is_dir() => left.push(e.path()),
                Ok(t) if t.is_file() => out.extend(e.metadata().ok().map(|m| (e.path(), m))),
                _ => {}
            }
        }
    }
    out
}

pub fn copy_tree(from: &Path, to: &Path) -> Res<()> {
    fs::create_dir_all(to).map_err(err)?;
    for e in fs::read_dir(from).map_err(err)?.flatten() {
        let dest = to.join(e.file_name());
        if e.file_type().map_err(err)?.is_dir() {
            copy_tree(&e.path(), &dest)?;
        } else {
            fs::copy(e.path(), dest).map_err(err)?;
        }
    }
    Ok(())
}

// ---- Saves ----

/// The folder with a build's saves.
fn saves_of(b: &Build) -> Option<PathBuf> {
    let data = if b.format == "darner" { Path::new(&b.settings).parent()?.join("data") } else { PathBuf::from(b.env.get("LARP_DATA_DIR")?) };
    fs::read_dir(data).ok()?.flatten().map(|e| e.path().join("saves")).find(|p| p.is_dir())
}

/// What is in a folder, in a line that changes when any file of it does.
fn mark(dir: &Path) -> String {
    let mut l: Vec<String> = files(dir).iter().map(|(p, m)| format!("{}|{}|{}", p.strip_prefix(dir).unwrap_or(p).display(), m.len(), secs(m.modified()))).collect();
    l.sort();
    l.join("\n")
}

/// The whole copies kept of a build's saves, the newest first. One without its
/// mark was cut short, and does not count.
fn kept(dir: &Path) -> Vec<PathBuf> {
    let mut l: Vec<PathBuf> = fs::read_dir(dir).into_iter().flatten().flatten().map(|e| e.path()).filter(|p| p.join("marca.txt").is_file()).collect();
    l.sort();
    l.reverse();
    l
}

/// Copies the saves aside; false: they are as the last copy has them.
fn keep(dir: &Path, saves: &Path, why: &str) -> Res<bool> {
    let m = mark(saves);
    let have = kept(dir);
    if m.is_empty() || have.first().is_some_and(|l| fs::read_to_string(l.join("marca.txt")).is_ok_and(|t| t == m)) {
        return Ok(false);
    }
    let to = dir.join(format!("{}-{why}", now()));
    copy_tree(saves, &to.join("saves"))?;
    fs::write(to.join("marca.txt"), m).map_err(err)?;
    // Only those made by themselves are let go, past the last thirty.
    for old in have.iter().filter(|p| p.to_string_lossy().ends_with("-jogo")).skip(30) {
        let _ = fs::remove_dir_all(old);
    }
    Ok(true)
}

/// Puts a kept copy in the saves' place. The ones there are kept first, so
/// nothing is lost by it.
fn put_back(dir: &Path, saves: &Path, id: &str) -> Res<()> {
    let from = dir.join(id).join("saves");
    if !lojas::safe_id(id) || !from.is_dir() {
        return Err("Essa cópia não existe mais.".into());
    }
    keep(dir, saves, "antes")?;
    let beside = |n: &str| saves.with_file_name(n);
    let (new, old) = (beside("saves.central-novo"), beside(&format!("saves.central-velho-{}", now())));
    if new.exists() {
        fs::remove_dir_all(&new).map_err(err)?;
    }
    copy_tree(&from, &new)?;
    fs::rename(saves, &old).map_err(err)?;
    if let Err(e) = fs::rename(&new, saves) {
        let _ = fs::rename(&old, saves);
        return Err(err(e));
    }
    let _ = fs::remove_dir_all(old);
    Ok(())
}

fn keeping(app: &App, b: &Build) -> Res<(PathBuf, PathBuf)> {
    let saves = saves_of(b).ok_or("Não achei a pasta de saves desta versão.")?;
    Ok((app.dir.join("saves").join(&b.id), saves))
}

/// Before a game opens.
pub fn keep_before(app: &App, b: &Build) {
    if let Ok((dir, saves)) = keeping(app, b) {
        let _ = keep(&dir, &saves, "jogo");
        let _ = to_cloud(app, &b.id, &dir);
    }
}

// ---- A second copy of the saves, in OneDrive ----

fn settings(app: &App) -> Value {
    fs::read_to_string(app.dir.join("ajustes.json")).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(json!({}))
}

/// The monitor QG's windows go to: the primary one; with QG_MONITOR=<n> (the test copy, run by the
/// checks), the n-th from the left, so a test never covers what the player is doing.
pub fn monitor(h: &tauri::AppHandle) -> Option<tauri::Monitor> {
    let pedido = std::env::var("QG_MONITOR").ok().and_then(|n| n.parse::<usize>().ok());
    if let Some(k) = pedido {
        let mut ms = h.available_monitors().unwrap_or_default();
        ms.sort_by_key(|m| m.position().x);
        if let Some(m) = ms.into_iter().nth(k.saturating_sub(1)) {
            return Some(m);
        }
    }
    h.primary_monitor().ok().flatten()
}

/// That monitor's top left corner and size, in logical units.
pub fn area(h: &tauri::AppHandle) -> (f64, f64, f64, f64) {
    monitor(h).map_or((0.0, 0.0, 1920.0, 1080.0), |m| {
        let (p, s) = (m.position().to_logical::<f64>(m.scale_factor()), m.size().to_logical::<f64>(m.scale_factor()));
        (p.x, p.y, s.width, s.height)
    })
}

/// The look QG wears: "padrao" (its own), "ps5" or "xbox". The windows over the game ask for it in their address.
pub fn tema(app: &App) -> String {
    settings(app)["tema"].as_str().filter(|t| ["ps5", "xbox"].contains(t)).unwrap_or("padrao").to_owned()
}

/// Reads the look, or changes it when `novo` is given.
#[tauri::command]
pub async fn tema_qg(app: State<'_, App>, novo: Option<String>) -> Res<String> {
    if let Some(n) = novo {
        let mut s = settings(&app);
        s["tema"] = json!(if ["ps5", "xbox"].contains(&n.as_str()) { n } else { "padrao".into() });
        crate::write_whole(&app.dir.join("ajustes.json"), &s.to_string())?;
    }
    Ok(tema(&app))
}

/// OneDrive's folder for QG, when the player wants the copy there.
fn cloud(app: &App) -> Option<PathBuf> {
    let base = ["OneDrive", "OneDriveConsumer"].iter().filter_map(|v| std::env::var(v).ok()).map(PathBuf::from).find(|p| p.is_dir())?;
    settings(app)["nuvem"].as_bool().unwrap_or(false).then(|| base.join("QG").join("saves"))
}

/// Makes the cloud hold what is kept here: the copies it lacks are sent, and
/// those let go here, of the ones made by themselves, are let go there too.
fn mirror(local: &Path, far: &Path) -> Res<()> {
    let here = kept(local);
    for p in &here {
        let to = far.join(p.file_name().unwrap_or_default());
        if !to.join("marca.txt").is_file() {
            let _ = fs::remove_dir_all(&to);
            copy_tree(&p.join("saves"), &to.join("saves"))?;
            fs::copy(p.join("marca.txt"), to.join("marca.txt")).map_err(err)?;
        }
    }
    for p in kept(far).iter().filter(|p| p.to_string_lossy().ends_with("-jogo")) {
        if !here.iter().any(|h| h.file_name() == p.file_name()) {
            let _ = fs::remove_dir_all(p);
        }
    }
    Ok(())
}

fn to_cloud(app: &App, build: &str, dir: &Path) -> Res<()> {
    match cloud(app) {
        Some(c) => mirror(dir, &c.join(build)),
        None => Ok(()),
    }
}

/// Turns the copy in the cloud on or off; it says where it goes.
#[tauri::command]
pub async fn nuvem(app: State<'_, App>, ligar: Option<bool>) -> Res<Value> {
    if let Some(l) = ligar {
        let mut s = settings(&app);
        s["nuvem"] = json!(l);
        crate::write_whole(&app.dir.join("ajustes.json"), &s.to_string())?;
        if l {
            let builds = app.lib.lock().unwrap().builds.clone();
            for b in &builds {
                if let Ok((dir, _)) = keeping(&app, b) {
                    to_cloud(&app, &b.id, &dir)?;
                }
            }
        }
    }
    let on = cloud(&app);
    let onedrive = ["OneDrive", "OneDriveConsumer"].iter().any(|v| std::env::var(v).is_ok_and(|p| Path::new(&p).is_dir()));
    Ok(json!({ "ligada": on.is_some(), "pasta": on.map(|p| p.display().to_string()), "onedrive": onedrive }))
}

#[tauri::command]
pub async fn saves(app: State<'_, App>, build: String) -> Res<Vec<String>> {
    let (dir, _) = keeping(&app, &app.build(&build)?)?;
    Ok(kept(&dir).iter().filter_map(|p| Some(p.file_name()?.to_string_lossy().into_owned())).collect())
}

#[tauri::command]
pub async fn guardar_saves(app: State<'_, App>, build: String) -> Res<bool> {
    let (dir, saves) = keeping(&app, &app.build(&build)?)?;
    let new = keep(&dir, &saves, "voce")?;
    to_cloud(&app, &build, &dir)?;
    Ok(new)
}

#[tauri::command]
pub async fn restaurar_saves(app: State<'_, App>, build: String, id: String) -> Res<()> {
    if app.running().is_some() {
        return Err("Feche o jogo antes de restaurar um save.".into());
    }
    let (dir, saves) = keeping(&app, &app.build(&build)?)?;
    put_back(&dir, &saves, &id)?;
    to_cloud(&app, &build, &dir)
}

// ---- The PC before a game ----

/// Programs that weigh and can be closed: (program, name). Nothing else is ever closed.
const HEAVY: &[(&str, &str)] = &[
    ("firefox.exe", "Firefox"),
    ("chrome.exe", "Chrome"),
    ("msedge.exe", "Edge"),
    ("opera.exe", "Opera"),
    ("brave.exe", "Brave"),
    ("discord.exe", "Discord"),
    ("spotify.exe", "Spotify"),
    ("wallpaper32.exe", "Wallpaper Engine"),
    ("wallpaper64.exe", "Wallpaper Engine"),
    ("nvidia broadcast.exe", "NVIDIA Broadcast"),
    ("notion.exe", "Notion"),
    ("whatsapp.exe", "WhatsApp"),
    ("unigram.exe", "Unigram"),
];

#[tauri::command]
pub async fn preparo() -> Res<Value> {
    let mut sys = System::new();
    sys.refresh_memory();
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_memory());
    let apps: Vec<Value> = HEAVY
        .iter()
        .filter_map(|(exe, name)| {
            let mb = sys.processes().values().filter(|p| p.name().to_string_lossy().eq_ignore_ascii_case(exe)).map(|p| p.memory()).sum::<u64>() >> 20;
            (mb >= 200).then(|| json!({ "exe": exe, "nome": name, "mb": mb }))
        })
        .collect();
    let smi = Command::new("nvidia-smi").args(["--query-gpu=memory.used,memory.total", "--format=csv,noheader,nounits"]).creation_flags(CREATE_NO_WINDOW).output().ok();
    let vram: Vec<u64> = smi.map(|o| String::from_utf8_lossy(&o.stdout).lines().next().unwrap_or("").split(',').filter_map(|v| v.trim().parse().ok()).collect()).unwrap_or_default();
    Ok(json!({ "ram": sys.available_memory() >> 20, "vram": vram.first(), "vram_total": vram.get(1), "disco": crate::free_gb("C:"), "apps": apps }))
}

/// Asks a program to close, as its X would: it can still ask about unsaved work.
#[tauri::command]
pub async fn fechar_app(exe: String) -> Res<()> {
    if !HEAVY.iter().any(|h| h.0 == exe) {
        return Err("Esse programa não pode ser fechado por aqui.".into());
    }
    Command::new("taskkill").args(["/IM", &exe]).creation_flags(CREATE_NO_WINDOW).output().map(|_| ()).map_err(err)
}

// ---- The game's window ----

unsafe extern "system" fn collect(h: HWND, out: LPARAM) -> i32 {
    let mut pid = 0;
    if IsWindowVisible(h) != 0 {
        GetWindowThreadProcessId(h, &mut pid);
        (*(out as *mut Vec<(HWND, u32)>)).push((h, pid));
    }
    1
}

/// Closes the running game as its X would; `forcar` ends it at once.
#[tauri::command]
pub async fn fechar_jogo(app: State<'_, App>, forcar: bool) -> Res<()> {
    let pids = app.game_pids();
    if pids.is_empty() {
        return Err("Não achei o jogo aberto.".into());
    }
    if forcar {
        for p in &pids {
            let _ = Command::new("taskkill").args(["/F", "/PID", &p.to_string()]).creation_flags(CREATE_NO_WINDOW).output();
        }
        return Ok(());
    }
    let mut all: Vec<(HWND, u32)> = Vec::new();
    // SAFETY: the callback only pushes onto the list, which outlives the call.
    unsafe { EnumWindows(Some(collect), &mut all as *mut _ as LPARAM) };
    for (h, _) in all.iter().filter(|(_, p)| pids.contains(p)) {
        // SAFETY: a message to a window; one gone by now is an error we leave.
        unsafe { PostMessageW(*h, WM_CLOSE, 0, 0) };
    }
    Ok(())
}

#[tauri::command]
pub async fn voltar_jogo(window: tauri::WebviewWindow) -> Res<()> {
    window.hide().map_err(err)
}

// ---- The controller, over a running game ----

const VIEW: u16 = 0x0020;
const MENU: u16 = 0x0010;
const X: u16 = 0x4000;
const B: u16 = 0x2000;
/// The middle button (Xbox, Home, the star): only the hidden XInputGetStateEx tells it.
const GUIDE: u16 = 0x0400;

type GetState = unsafe extern "system" fn(u32, *mut XINPUT_STATE) -> u32;

/// XInputGetStateEx, ordinal 100 of xinput1_4.dll, the one that also tells the middle button.
fn get_state_ex() -> Option<GetState> {
    static F: std::sync::OnceLock<Option<usize>> = std::sync::OnceLock::new();
    let f = *F.get_or_init(|| {
        let name: Vec<u16> = "xinput1_4.dll\0".encode_utf16().collect();
        // SAFETY: a system library, kept loaded for the life of the program; the ordinal is passed as a name, as Windows allows.
        unsafe {
            let lib = LoadLibraryW(name.as_ptr());
            if lib.is_null() {
                return None;
            }
            GetProcAddress(lib, 100 as *const u8).map(|p| p as usize)
        }
    });
    // SAFETY: XInputGetStateEx has the same signature as XInputGetState.
    f.map(|p| unsafe { std::mem::transmute::<usize, GetState>(p) })
}

/// The buttons held on each controller connected.
fn pads() -> Vec<u16> {
    let ex = get_state_ex();
    (0..4)
        .filter_map(|i| {
            // SAFETY: a zeroed state for it to fill.
            let mut s: XINPUT_STATE = unsafe { std::mem::zeroed() };
            let r = match ex {
                Some(f) => unsafe { f(i, &mut s) },
                None => unsafe { XInputGetState(i, &mut s) },
            };
            (r == 0).then_some(s.Gamepad.wButtons)
        })
        .collect()
}

/// The first controller connected, and its battery when it tells it:
/// (wired, level from 0 empty to 3 full).
/// What Windows' own controller interface says of the battery: (on battery, percent), for the first
/// controller that has one. Some receivers (8BitDo's 2.4G, in X mode) tell XInput they are wired while
/// the controller runs on its battery; this one tells them apart: a wired pad has no battery here.
fn battery_windows() -> Option<(bool, u8)> {
    use windows::Gaming::Input::RawGameController;
    use windows::System::Power::BatteryStatus;
    for c in RawGameController::RawGameControllers().ok()? {
        let Ok(r) = c.TryGetBatteryReport() else { continue };
        let Ok(st) = r.Status() else { continue };
        if st == BatteryStatus::NotPresent {
            continue;
        }
        let v = |x: windows::core::Result<windows::Foundation::IReference<i32>>| x.ok().and_then(|x| x.Value().ok());
        let (resta, cheio) = (v(r.RemainingCapacityInMilliwattHours())?, v(r.FullChargeCapacityInMilliwattHours())?);
        return Some((st != BatteryStatus::Charging, (resta.max(0) * 100 / cheio.max(1)).min(100) as u8));
    }
    None
}

/// The controller's battery: XInput's word, unless it says "wired" and Windows sees a battery running down.
fn battery() -> Option<Option<(bool, u8)>> {
    match battery_xinput() {
        Some(Some((true, _))) => match battery_windows() {
            Some((true, pct)) => Some(Some((false, match pct { 70.. => 3, 40.. => 2, 15.. => 1, _ => 0 }))),
            _ => Some(Some((true, 0))),
        },
        other => other,
    }
}

fn battery_xinput() -> Option<Option<(bool, u8)>> {
    (0..4).find_map(|i| {
        // SAFETY: zeroed states for them to fill.
        let mut s: XINPUT_STATE = unsafe { std::mem::zeroed() };
        if unsafe { XInputGetState(i, &mut s) } != 0 {
            return None;
        }
        let mut b: XINPUT_BATTERY_INFORMATION = unsafe { std::mem::zeroed() };
        let told = unsafe { XInputGetBatteryInformation(i, BATTERY_DEVTYPE_GAMEPAD, &mut b) } == 0;
        Some(told.then_some((b.BatteryType == BATTERY_TYPE_WIRED, b.BatteryLevel)))
    })
}

const LEVELS: [&str; 4] = ["vazia", "baixa", "média", "cheia"];

/// Whether the controller was used in the last five minutes: its packet number moves with every touch.
fn in_use() -> bool {
    static LAST: std::sync::Mutex<Option<(u32, Instant)>> = std::sync::Mutex::new(None);
    let now = (0..4).find_map(|i| {
        // SAFETY: a zeroed state for it to fill.
        let mut s: XINPUT_STATE = unsafe { std::mem::zeroed() };
        (unsafe { XInputGetState(i, &mut s) } == 0).then_some(s.dwPacketNumber)
    });
    let mut last = LAST.lock().unwrap();
    let Some(p) = now else {
        *last = None;
        return false;
    };
    match *last {
        Some((was, _)) if was == p => {}
        // Seen for the first time: not yet a sign that someone holds it.
        None => *last = Some((p, Instant::now() - Duration::from_secs(3600))),
        Some(_) => *last = Some((p, Instant::now())),
    }
    last.is_some_and(|(_, at)| at.elapsed() < Duration::from_secs(300))
}

#[tauri::command]
pub fn controle() -> Value {
    match battery() {
        None => json!({ "conectado": false, "uso": false }),
        Some(None) => json!({ "conectado": true, "fio": false, "bateria": null, "uso": in_use() }),
        Some(Some((fio, n))) => json!({ "conectado": true, "fio": fio, "bateria": (!fio).then(|| LEVELS[n.min(3) as usize]), "uso": in_use() }),
    }
}

/// A short line in a corner, over the game, that takes no focus from it.
pub fn aviso(handle: &tauri::AppHandle, text: &str) {
    aviso_com(handle, text, "");
}

/// A notice with more for its page to go by (`&grau=ouro` for a trophy's colour).
pub fn aviso_com(handle: &tauri::AppHandle, text: &str, extra: &str) {
    let (h, t, extra) = (handle.clone(), text.to_owned(), extra.to_owned());
    let _ = handle.run_on_main_thread(move || {
        if let Some(w) = h.get_webview_window("aviso") {
            let _ = w.close();
        }
        let enc: String = t.bytes().map(|b| if b.is_ascii_alphanumeric() { (b as char).to_string() } else { format!("%{b:02X}") }).collect();
        let (x0, y0, width, height) = area(&h);
        let dir = h.state::<App>().dir.join("webview");
        let look = tema(&h.state::<App>());
        // The consoles' places: PlayStation's in the top right corner, Xbox's at the foot, in the middle.
        let (x, y) = if look == "xbox" { (x0 + (width - 620.0) / 2.0, y0 + height - 132.0 - 64.0) } else { (x0 + width - 660.0, y0 + 40.0) };
        let built = tauri::WebviewWindowBuilder::new(&h, "aviso", tauri::WebviewUrl::App(format!("aviso.html?tema={look}{extra}#{enc}").into()))
            .title("QG")
            .inner_size(620.0, if t.contains('\n') { 132.0 } else { 96.0 })
            .position(x, y)
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .data_directory(dir)
            .build();
        if let Ok(w) = built {
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(5200));
                let _ = w.close();
            });
        }
    });
}

// ---- The counter in the corner: FPS, temperature and the rest, over the game ----

/// Shows or takes away the counter. It takes no focus and lets clicks through.
pub fn contador(handle: &tauri::AppHandle, show: bool) {
    let h = handle.clone();
    let _ = handle.run_on_main_thread(move || {
        let had = h.get_webview_window("contador");
        if !show {
            if let Some(w) = had {
                let _ = w.close();
            }
            return;
        }
        if had.is_some() {
            return;
        }
        let dir = h.state::<App>().dir.join("webview");
        let built = tauri::WebviewWindowBuilder::new(&h, "contador", tauri::WebviewUrl::App(format!("contador.html?tema={}", tema(&h.state::<App>())).into()))
            .title("QG")
            .inner_size(300.0, 270.0)
            .position(area(&h).0 + 16.0, area(&h).1 + 16.0)
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .data_directory(dir)
            .build();
        if let Ok(w) = built {
            let _ = w.set_ignore_cursor_events(true);
        }
    });
}

// ---- The pause menu: the game stops, and QG's menu comes over it, the game blurred behind ----

/// The game's own windows, visible.
fn game_windows(app: &App) -> Vec<HWND> {
    let pids = app.game_pids();
    let mut all: Vec<(HWND, u32)> = Vec::new();
    // SAFETY: the callback only pushes onto the list, which outlives the call.
    unsafe { EnumWindows(Some(collect), &mut all as *mut _ as LPARAM) };
    all.into_iter().filter(|(_, p)| pids.contains(p)).map(|(h, _)| h).collect()
}

/// The game's pause (Start): larp gives it the P key. Only when the game is in front, so it is the one to get it.
fn press_pause(app: &App) -> bool {
    // SAFETY: reads which window is in front.
    let front = unsafe { GetForegroundWindow() };
    let ours = game_windows(app).contains(&front);
    if ours {
        keys(&[VK_P]);
    }
    ours
}

/// The screen as it is, small: a bitmap file of 640 by 360, for the menu to blur behind it.
/// Empty when what comes back is black, as with a game Windows cannot see into.
fn snapshot() -> Vec<u8> {
    use windows_sys::Win32::Graphics::Gdi::*;
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    const W: i32 = 640;
    const H: i32 = 360;
    // A test on another monitor would picture the player's own screen: it gets the dark ground instead.
    if std::env::var("QG_MONITOR").is_ok() {
        return Vec::new();
    }
    // SAFETY: GDI calls on the screen's own device context and ones made here, each let go below.
    unsafe {
        let (sw, sh) = (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN));
        let screen = GetDC(std::ptr::null_mut());
        let mem = CreateCompatibleDC(screen);
        let bmp = CreateCompatibleBitmap(screen, W, H);
        let old = SelectObject(mem, bmp);
        SetStretchBltMode(mem, HALFTONE);
        StretchBlt(mem, 0, 0, W, H, screen, 0, 0, sw, sh, SRCCOPY);
        let mut info: BITMAPINFO = std::mem::zeroed();
        info.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        info.bmiHeader.biWidth = W;
        info.bmiHeader.biHeight = -H;
        info.bmiHeader.biPlanes = 1;
        info.bmiHeader.biBitCount = 32;
        let mut px = vec![0u8; (W * H * 4) as usize];
        GetDIBits(mem, bmp, 0, H as u32, px.as_mut_ptr().cast(), &mut info, DIB_RGB_COLORS);
        SelectObject(mem, old);
        DeleteObject(bmp);
        DeleteDC(mem);
        ReleaseDC(std::ptr::null_mut(), screen);
        let bright: u64 = px.iter().step_by(37).map(|b| *b as u64).sum();
        if bright < (px.len() / 37) as u64 * 3 {
            return Vec::new();
        }
        let mut out = Vec::with_capacity(54 + px.len());
        out.extend_from_slice(b"BM");
        out.extend_from_slice(&((54 + px.len()) as u32).to_le_bytes());
        out.extend_from_slice(&[0; 4]);
        out.extend_from_slice(&54u32.to_le_bytes());
        out.extend_from_slice(&40u32.to_le_bytes());
        out.extend_from_slice(&W.to_le_bytes());
        out.extend_from_slice(&(-H).to_le_bytes());
        out.extend_from_slice(&1u16.to_le_bytes());
        out.extend_from_slice(&32u16.to_le_bytes());
        out.extend_from_slice(&[0; 24]);
        out.extend_from_slice(&px);
        out
    }
}

static BACKDROP: std::sync::Mutex<Vec<u8>> = std::sync::Mutex::new(Vec::new());

/// The picture taken when the menu opened.
#[tauri::command]
pub fn pausa_fundo() -> tauri::ipc::Response {
    tauri::ipc::Response::new(BACKDROP.lock().unwrap().clone())
}

pub fn pause(handle: &tauri::AppHandle) {
    let app = handle.state::<App>();
    // The counter would sit over the menu's title, and in its picture; it comes back with the game.
    if handle.get_webview_window("contador").is_some() {
        contador(handle, false);
        std::thread::sleep(Duration::from_millis(150));
    }
    // The game as it was, before its own pause menu comes over it.
    *BACKDROP.lock().unwrap() = snapshot();
    let paused = press_pause(&app);
    PAUSED.store(paused, Ordering::Relaxed);
    open_menu(handle, "pausa.html".into());
}

/// The quick menu's window, over everything, with the picture taken just before behind it.
fn open_menu(handle: &tauri::AppHandle, page: String) {
    let h = handle.clone();
    let _ = handle.run_on_main_thread(move || {
        if h.get_webview_window("pausa").is_some() {
            return;
        }
        let dir = h.state::<App>().dir.join("webview");
        let (x0, y0, w, ht) = area(&h);
        let page = format!("{page}{}tema={}", if page.contains('?') { '&' } else { '?' }, tema(&h.state::<App>()));
        let built = tauri::WebviewWindowBuilder::new(&h, "pausa", tauri::WebviewUrl::App(page.into()))
            .title("QG")
            .inner_size(w, ht)
            .position(x0, y0)
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(true)
            .data_directory(dir)
            .build();
        if let Ok(w) = built {
            let _ = w.set_focus();
        }
    });
}

/// Was the game paused by QG, so that it is QG's to let it go on.
static PAUSED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

// ---- The quick menu over a streaming app QG opened ----

/// The app QG opened last ("netflix"…), while it may still be open.
static OPENED_APP: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);
/// The app's window under the menu, to go back to or to close.
static UNDER: std::sync::Mutex<isize> = std::sync::Mutex::new(0);

/// The program of the window in front.
fn front_program() -> (HWND, String) {
    // SAFETY: reads which window is in front and whose it is.
    let (h, pid) = unsafe {
        let h = GetForegroundWindow();
        let mut pid = 0;
        GetWindowThreadProcessId(h, &mut pid);
        (h, pid)
    };
    let mut sys = System::new();
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[sysinfo::Pid::from_u32(pid)]), true, ProcessRefreshKind::nothing());
    (h, sys.process(sysinfo::Pid::from_u32(pid)).map(|p| p.name().to_string_lossy().to_lowercase()).unwrap_or_default())
}

/// Over the app in front, if it is one QG opened: Edge for the sites, Spotify for itself.
fn pause_app(handle: &tauri::AppHandle) -> bool {
    let Some(id) = OPENED_APP.lock().unwrap().clone() else { return false };
    let (h, name) = front_program();
    let ours = if id == "spotify" { name == "spotify.exe" } else { name == "msedge.exe" };
    if !ours {
        return false;
    }
    *UNDER.lock().unwrap() = h as isize;
    *BACKDROP.lock().unwrap() = snapshot();
    open_menu(handle, format!("pausa.html?app={id}"));
    true
}

/// With no game and no app: the menu over whatever is in front, which it gives back.
fn pause_here(handle: &tauri::AppHandle) {
    let (h, _) = front_program();
    *UNDER.lock().unwrap() = if h.is_null() { 1 } else { h as isize };
    *BACKDROP.lock().unwrap() = snapshot();
    open_menu(handle, "pausa.html?qg=1".into());
}

// ---- The controller inside a streaming app QG opened ----

/// What the controller did a moment ago, inside an app.
#[derive(Default)]
struct Drive {
    before: u16,
    /// The window in front, and whether it is the app's.
    front: (isize, bool),
    /// View was held with no other button: let go, it opens the keyboard.
    view_alone: bool,
    /// When an arrow held repeats.
    repeat: Option<Instant>,
    wheel: f32,
}

/// The whole state of the first controller connected.
fn pad_full() -> Option<XINPUT_GAMEPAD> {
    let ex = get_state_ex();
    (0..4).find_map(|i| {
        // SAFETY: a zeroed state for it to fill.
        let mut s: XINPUT_STATE = unsafe { std::mem::zeroed() };
        let r = match ex {
            Some(f) => unsafe { f(i, &mut s) },
            None => unsafe { XInputGetState(i, &mut s) },
        };
        (r == 0).then_some(s.Gamepad)
    })
}

/// A stick's push past its dead zone, from -1 to 1, gentle near the middle.
fn stick(v: i16) -> f32 {
    let (v, dz) = (v as f32 / 32767.0, 0.24);
    if v.abs() < dz {
        return 0.0;
    }
    let t = (v.abs() - dz) / (1.0 - dz);
    v.signum() * t * t
}

fn click(down: u32, up: u32) {
    // SAFETY: a mouse button pressed and let go.
    unsafe {
        mouse_event(down, 0, 0, 0, 0);
        mouse_event(up, 0, 0, 0, 0);
    }
}

/// Inside an app QG opened, with its window in front and no menu over it, the
/// controller works the page: the left stick moves the pointer, the right one
/// scrolls, A clicks, B goes back, X plays or pauses, Y fills the screen, the
/// pad and LB/RB move between things, Menu is Enter, and View alone opens the
/// on-screen keyboard. True while it does.
fn drive_app(handle: &tauri::AppHandle, d: &mut Drive) -> bool {
    let id = OPENED_APP.lock().unwrap().clone();
    let Some(id) = id.filter(|_| handle.get_webview_window("pausa").is_none()) else {
        d.before = 0;
        return false;
    };
    // SAFETY: reads which window is in front.
    let h = unsafe { GetForegroundWindow() } as isize;
    if h != d.front.0 {
        let (_, name) = front_program();
        // The on-screen keyboard keeps the app's turn while it is in front.
        let ours = name == "osk.exe" || if id == "spotify" { name == "spotify.exe" } else { name == "msedge.exe" };
        d.front = (h, ours);
    }
    let Some(g) = pad_full().filter(|_| d.front.1) else {
        d.before = 0;
        return false;
    };
    let (b, was) = (g.wButtons, d.before);
    let pressed = |m: u16| b & m != 0 && was & m == 0;
    // The pointer, faster the further the stick goes.
    let (x, y) = (stick(g.sThumbLX), stick(g.sThumbLY));
    if x != 0.0 || y != 0.0 {
        // SAFETY: moves the pointer by so many pixels.
        unsafe { mouse_event(MOUSEEVENTF_MOVE, (x * 26.0) as i32, (-y * 26.0) as i32, 0, 0) };
    }
    d.wheel += stick(g.sThumbRY) * 40.0;
    if d.wheel.abs() >= 1.0 {
        // SAFETY: turns the wheel by so much.
        unsafe { mouse_event(MOUSEEVENTF_WHEEL, 0, 0, d.wheel as i32, 0) };
        d.wheel = d.wheel.fract();
    }
    // View held goes with the other buttons for QG's own combinations.
    if b & VIEW == 0 {
        if pressed(0x1000) {
            click(MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP);
        }
        if pressed(B) {
            keys(&[VK_MENU, VK_LEFT]);
        }
        if pressed(X) {
            keys(&[VK_SPACE]);
        }
        if pressed(0x8000) {
            keys(&[VK_F]);
        }
        if pressed(MENU) {
            keys(&[VK_RETURN]);
        }
        if pressed(0x0100) {
            keys(&[VK_SHIFT, VK_TAB]);
        }
        if pressed(0x0200) {
            keys(&[VK_TAB]);
        }
        // The pad: arrows, which repeat while held.
        let arrows = [(0x0001u16, VK_UP), (0x0002, VK_DOWN), (0x0004, VK_LEFT), (0x0008, VK_RIGHT)];
        let held = arrows.iter().find(|(m, _)| b & m != 0);
        match held {
            Some((m, k)) if pressed(*m) => {
                keys(&[*k]);
                d.repeat = Some(Instant::now() + Duration::from_millis(400));
            }
            Some((_, k)) if d.repeat.is_some_and(|t| Instant::now() >= t) => {
                keys(&[*k]);
                d.repeat = Some(Instant::now() + Duration::from_millis(90));
            }
            Some(_) => {}
            None => d.repeat = None,
        }
    }
    if pressed(VIEW) {
        d.view_alone = true;
    } else if b & VIEW != 0 && b != VIEW {
        d.view_alone = false;
    }
    if was & VIEW != 0 && b & VIEW == 0 && std::mem::take(&mut d.view_alone) {
        keyboard();
    }
    d.before = b;
    true
}

/// Windows' on-screen keyboard, to type a search with the pointer; again closes it.
fn keyboard() {
    let mut sys = System::new();
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing());
    let open: Vec<_> = sys.processes().values().filter(|p| p.name().eq_ignore_ascii_case("osk.exe")).collect();
    if open.is_empty() {
        let _ = Command::new("osk.exe").spawn();
    } else {
        for p in open {
            p.kill();
        }
    }
}

/// Only in the test copy: the quick menu as it opens over an app.
#[tauri::command]
pub async fn pausa_app_teste(handle: tauri::AppHandle, id: String) -> Res<bool> {
    if !TESTE {
        return Err("Só na cópia de teste.".into());
    }
    if handle.get_webview_window("pausa").is_some() {
        resume(&handle);
    } else {
        *OPENED_APP.lock().unwrap() = Some(id.clone());
        *UNDER.lock().unwrap() = 1;
        *BACKDROP.lock().unwrap() = snapshot();
        // "qg" is the menu with no game and no app.
        open_menu(&handle, if id == "qg" { "pausa.html?qg=1".into() } else { format!("pausa.html?app={id}") });
    }
    std::thread::sleep(Duration::from_millis(900));
    Ok(handle.get_webview_window("pausa").is_some())
}

/// Closes the app under the menu and goes back to QG.
#[tauri::command]
pub async fn pausa_sair_app(handle: tauri::AppHandle) -> Res<()> {
    let h = std::mem::take(&mut *UNDER.lock().unwrap());
    OPENED_APP.lock().unwrap().take();
    if h != 0 && !TESTE {
        // SAFETY: a message to a window; one gone by now is an error we leave.
        unsafe { PostMessageW(h as HWND, WM_CLOSE, 0, 0) };
    }
    pausa_qg(handle).await
}

/// "Voltar ao PC": the app under the menu closes, if QG opened one, and QG closes.
#[tauri::command]
pub async fn pausa_sair_pc(handle: tauri::AppHandle) -> Res<()> {
    let h = std::mem::take(&mut *UNDER.lock().unwrap());
    if OPENED_APP.lock().unwrap().take().is_some() && h > 1 && !TESTE {
        // SAFETY: a message to a window; one gone by now is an error we leave.
        unsafe { PostMessageW(h as HWND, WM_CLOSE, 0, 0) };
    }
    handle.exit(0);
    Ok(())
}

/// The menu goes, the game comes back in front, and its pause is let go.
pub fn resume(handle: &tauri::AppHandle) {
    let under = std::mem::take(&mut *UNDER.lock().unwrap());
    if under != 0 {
        let h = handle.clone();
        let _ = handle.run_on_main_thread(move || {
            if let Some(w) = h.get_webview_window("pausa") {
                let _ = w.close();
            }
        });
        if !TESTE {
            // SAFETY: brings the app's window back to the front; QG was in front, so Windows allows it.
            unsafe { SetForegroundWindow(under as HWND) };
        }
        return;
    }
    let h = handle.clone();
    let _ = handle.run_on_main_thread(move || {
        if let Some(w) = h.get_webview_window("pausa") {
            let _ = w.close();
        }
    });
    let h = handle.clone();
    std::thread::spawn(move || {
        let app = h.state::<App>();
        // The test copy leaves the real game where it is.
        if let Some(g) = game_windows(&app).first().filter(|_| !TESTE) {
            // SAFETY: brings the game's window to the front; QG was in front, so Windows allows it.
            unsafe { SetForegroundWindow(*g) };
        }
        std::thread::sleep(Duration::from_millis(250));
        if PAUSED.swap(false, Ordering::Relaxed) {
            press_pause(&app);
        }
        if app.playing.load(Ordering::Relaxed) {
            contador(&h, true);
        }
    });
}

#[tauri::command]
pub async fn pausa_voltar(handle: tauri::AppHandle) -> Res<()> {
    resume(&handle);
    Ok(())
}

/// From the pause menu to QG itself, the game still paused behind.
#[tauri::command]
pub async fn pausa_qg(handle: tauri::AppHandle) -> Res<()> {
    let h = handle.clone();
    let _ = handle.run_on_main_thread(move || {
        if let Some(w) = h.get_webview_window("pausa") {
            let _ = w.close();
        }
        if let Some(w) = h.get_webview_window("main") {
            let _ = w.show();
            let _ = w.unminimize();
            let _ = w.set_fullscreen(true);
            let _ = w.set_focus();
        }
        let _ = h.emit("chamou", ());
    });
    Ok(())
}

/// Only in the test copy: opens the pause menu (or closes it) as the Guide button would.
#[tauri::command]
pub async fn pausa_teste(handle: tauri::AppHandle) -> Res<bool> {
    if !TESTE {
        return Err("Só na cópia de teste.".into());
    }
    if handle.get_webview_window("pausa").is_some() {
        resume(&handle);
    } else {
        pause(&handle);
    }
    std::thread::sleep(Duration::from_millis(900));
    Ok(handle.get_webview_window("pausa").is_some())
}

// ---- Music: the media keys, which Spotify and the rest obey, and what Spotify plays ----

#[tauri::command]
pub async fn midia(acao: String) -> Res<()> {
    let k = match acao.as_str() {
        "tocar" => VK_MEDIA_PLAY_PAUSE,
        "proxima" => VK_MEDIA_NEXT_TRACK,
        "anterior" => VK_MEDIA_PREV_TRACK,
        "mais" => VK_VOLUME_UP,
        "menos" => VK_VOLUME_DOWN,
        "spotify" => return Command::new("explorer.exe").arg("spotify:").spawn().map(|_| ()).map_err(err),
        _ => return Err("Comando desconhecido.".into()),
    };
    keys(&[k]);
    Ok(())
}

/// Spotify's window is titled "Artist - Song" while it plays, and with its own name when it stops.
#[tauri::command]
pub async fn tocando(app: State<'_, App>) -> Res<Value> {
    let pids: Vec<u32> = {
        let mut sys = app.sys.lock().unwrap();
        sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing());
        sys.processes().iter().filter(|(_, p)| p.name().eq_ignore_ascii_case("Spotify.exe")).map(|(id, _)| id.as_u32()).collect()
    };
    if pids.is_empty() {
        return Ok(json!({ "aberto": false }));
    }
    let mut all: Vec<(HWND, u32)> = Vec::new();
    // SAFETY: the callback only pushes onto the list, which outlives the call.
    unsafe { EnumWindows(Some(collect), &mut all as *mut _ as LPARAM) };
    let titles: Vec<String> = all
        .iter()
        .filter(|(_, p)| pids.contains(p))
        .map(|(h, _)| {
            let mut b = [0u16; 512];
            // SAFETY: the buffer's length is given.
            let n = unsafe { GetWindowTextW(*h, b.as_mut_ptr(), b.len() as i32) };
            String::from_utf16_lossy(&b[..n.max(0) as usize])
        })
        .filter(|t| !t.is_empty())
        .collect();
    let faixa = titles.iter().find(|t| t.contains(" - "));
    Ok(match faixa {
        Some(t) => {
            let (artista, musica) = t.split_once(" - ").unwrap_or(("", t));
            json!({ "aberto": true, "tocando": true, "artista": artista, "musica": musica })
        }
        None => json!({ "aberto": true, "tocando": false }),
    })
}

/// The middle button while playing, on a controller that sends it: the counter goes, or comes back.
fn toggle_contador(handle: &tauri::AppHandle) {
    contador(handle, handle.get_webview_window("contador").is_none());
}

/// Every game opens with the counter in its corner.
pub fn game_started(handle: &tauri::AppHandle) {
    contador(handle, true);
}

/// Only in the test copy: what the middle button does during a game.
#[tauri::command]
pub async fn contador_teste(handle: tauri::AppHandle) -> Res<bool> {
    if !TESTE {
        return Err("Só na cópia de teste.".into());
    }
    toggle_contador(&handle);
    std::thread::sleep(Duration::from_millis(600));
    Ok(handle.get_webview_window("contador").is_some())
}

/// Windows' own capture (Win+Alt+PrtScn), into Videos\Captures.
fn capture() {
    keys(&[VK_LWIN, VK_MENU, VK_SNAPSHOT]);
}

/// The last moments, kept by the Game Bar (Win+Alt+G), when it records in the background.
fn record() {
    keys(&[VK_LWIN, VK_MENU, VK_G]);
}

fn keys(keys: &[u16]) {
    for k in keys {
        // SAFETY: plain key presses, each let go below.
        unsafe { keybd_event(*k as u8, 0, 0, 0) };
    }
    for k in keys.iter().rev() {
        unsafe { keybd_event(*k as u8, 0, KEYEVENTF_KEYUP, 0) };
    }
}

fn gamedvr(name: &str) -> u32 {
    winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR").and_then(|k| k.get_value(name)).unwrap_or(0)
}

/// Whether the Game Bar keeps the last moments, which the lance needs.
#[tauri::command]
pub fn gravacao() -> bool {
    gamedvr("AppCaptureEnabled") == 1 && gamedvr("HistoricalCaptureEnabled") == 1
}

/// How many seconds the Game Bar keeps (its own setting; 30 when it was never changed).
fn segundos_guardados() -> u32 {
    match (gamedvr("HistoricalBufferLength"), gamedvr("HistoricalBufferLengthUnit")) {
        (0, _) => 30,
        (n, 2) => n * 60,
        (n, _) => n,
    }
}

/// NVIDIA's overlay runs: its Instant Replay may keep the last moments (Alt+F10 saves them).
fn nvidia_replay() -> bool {
    let mut sys = System::new();
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing());
    sys.processes().values().any(|p| p.name().to_string_lossy().eq_ignore_ascii_case("NVIDIA Overlay.exe"))
}

/// Which recorder keeps the last moments, and how many seconds: for the quick menu's line.
#[tauri::command]
pub async fn replay_estado() -> Res<Value> {
    Ok(if gravacao() {
        json!({ "por": "windows", "segundos": segundos_guardados() })
    } else if nvidia_replay() {
        json!({ "por": "nvidia", "segundos": null })
    } else {
        json!({ "por": null })
    })
}

/// Keeps the last moments of the game. The menu goes first and the game comes back in front, or the
/// recorder would see QG's window and keep nothing; then the Game Bar (or NVIDIA) is told to save.
#[tauri::command]
pub async fn replay(handle: tauri::AppHandle) -> Res<bool> {
    let windows = gravacao();
    if !windows && !nvidia_replay() {
        return Ok(false);
    }
    resume(&handle);
    std::thread::sleep(Duration::from_millis(900));
    if !TESTE {
        if windows {
            record();
        } else {
            keys(&[VK_MENU, VK_F10]);
        }
    }
    aviso(&handle, &if windows { format!("Replay salvo\nÚltimos {} segundos, em Vídeos › Capturas", segundos_guardados()) } else { "Replay salvo\nPelo Instant Replay da NVIDIA".to_owned() });
    Ok(true)
}

/// View + Menu held calls QG over the game, or over an app opened from it;
/// View + X held takes a picture, View + B keeps the last moments. A battery
/// running low is told over the game.
pub fn watch_pad(handle: tauri::AppHandle) {
    let app = handle.state::<App>();
    let (mut since, mut done) = (None::<(u16, Instant)>, false);
    let (mut looked, mut told) = (Instant::now() - Duration::from_secs(60), 9u8);
    let mut drive = Drive::default();
    loop {
        if looked.elapsed() >= Duration::from_secs(30) {
            looked = Instant::now();
            match battery().flatten() {
                Some((false, n)) if n <= 1 && n < told => {
                    told = n;
                    aviso(&handle, if n == 0 { "A bateria do controle acabou" } else { "Bateria do controle baixa" });
                    let _ = handle.emit("bateria", n);
                }
                Some((false, n)) if n >= 2 => told = 9,
                _ => {}
            }
        }
        // Often enough to catch a quick touch of the Guide button, and, in an app, to move the pointer smoothly.
        let driving = drive_app(&handle, &mut drive);
        std::thread::sleep(Duration::from_millis(if driving { 16 } else { 40 }));
        let held = pads().into_iter().find_map(|b| [VIEW | MENU, VIEW | X, VIEW | B, GUIDE].into_iter().find(|c| b == *c));
        match (held, since) {
            (None, _) => {
                // The Guide button let go during a game: the game pauses under QG's menu, or goes on.
                if let Some((c, _)) = since {
                    if c == GUIDE {
                        if handle.get_webview_window("pausa").is_some() {
                            resume(&handle);
                        } else if app.playing.load(Ordering::Relaxed) {
                            pause(&handle);
                        } else if !pause_app(&handle) {
                            pause_here(&handle);
                        }
                    }
                }
                (since, done) = (None, false)
            }
            (Some(c), Some((was, at))) if c == was => {
                let long = match c {
                    GUIDE => u64::MAX,
                    c if c == VIEW | MENU => 1200,
                    _ => 500,
                };
                if !done && at.elapsed() >= Duration::from_millis(long) {
                    done = true;
                    if c == VIEW | X {
                        capture();
                        aviso(&handle, "Foto tirada");
                    } else if c == VIEW | B {
                        record();
                        aviso(&handle, if gravacao() { "Lance gravado" } else { "Ligue a gravação em QG, Ajustes" });
                    } else if let Some(w) = handle.get_webview_window("main").filter(|_| app.console.load(Ordering::Relaxed)) {
                        let _ = w.show();
                        let _ = w.unminimize();
                        let _ = w.set_fullscreen(true);
                        let _ = w.set_focus();
                        let _ = handle.emit("chamou", ());
                    }
                }
            }
            (Some(c), _) => (since, done) = (Some((c, Instant::now())), false),
        }
    }
}

// ---- How Central starts ----

const RUN: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
/// The test copy is built with its own identifier, and starts under its own name,
/// so it never takes the place of the real one.
const NAME: &str = if option_env!("TAURI_CONFIG").is_some() { "Central-teste" } else { "Central" };

fn start_value() -> String {
    winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).open_subkey(RUN).and_then(|k| k.get_value(NAME)).unwrap_or_default()
}

fn start_mode() -> &'static str {
    let v = start_value();
    if v.is_empty() {
        "nao"
    } else if v.ends_with("--vigia") {
        "controle"
    } else {
        "pc"
    }
}

/// With Windows ("pc"), when a controller is turned on ("controle"), or not ("nao").
#[tauri::command]
pub fn inicio(modo: Option<String>) -> Res<String> {
    if let Some(m) = modo {
        let exe = std::env::current_exe().map_err(err)?;
        let (k, _) = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).create_subkey(RUN).map_err(err)?;
        match m.as_str() {
            "pc" => k.set_value(NAME, &format!("\"{}\" --console", exe.display())).map_err(err)?,
            "controle" => {
                k.set_value(NAME, &format!("\"{}\" --vigia", exe.display())).map_err(err)?;
                Command::new(exe).arg("--vigia").spawn().map_err(err)?;
            }
            _ => {
                let _ = k.delete_value(NAME);
            }
        }
    }
    Ok(start_mode().into())
}

/// Waits, with no window, for a quick touch of the controller's Guide button,
/// and opens QG if it is not open. Ends when it is no longer wanted.
pub fn wait_for_pad() {
    let Ok(me) = std::env::current_exe() else { return };
    // The other copies of this program: true for a watcher, false for QG itself.
    let me = me.as_path();
    let id = sysinfo::Pid::from_u32(std::process::id());
    let mine = |sys: &System| -> Vec<bool> {
        sys.processes().values().filter(|p| p.pid() != id && p.exe() == Some(me)).map(|p| p.cmd().iter().any(|a| a.to_str() == Some("--vigia"))).collect()
    };
    let look = || {
        let mut sys = System::new();
        sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_exe(sysinfo::UpdateKind::Always).with_cmd(sysinfo::UpdateKind::Always));
        sys
    };
    // One watcher is enough.
    if mine(&look()).iter().any(|v| *v) {
        return;
    }
    let mut down = None::<Instant>;
    let mut asked = Instant::now();
    let open = || {
        if !mine(&look()).iter().any(|v| !*v) {
            let _ = Command::new(std::env::current_exe().unwrap_or_default()).arg("--console").spawn();
            std::thread::sleep(Duration::from_secs(3));
        }
    };
    // Turning the controller on is itself the touch: the button was pressed before
    // Windows could see the controller.
    let mut had = !pads().is_empty();
    while asked.elapsed() < Duration::from_secs(5) || start_mode() == "controle" {
        if asked.elapsed() >= Duration::from_secs(5) {
            asked = Instant::now();
        }
        let now = pads();
        if !now.is_empty() && !had {
            open();
            down = None;
            had = true;
            continue;
        }
        had = !now.is_empty();
        let guide = now.iter().any(|b| b & GUIDE != 0);
        match (guide, down) {
            (true, None) => down = Some(Instant::now()),
            (false, Some(at)) => {
                down = None;
                // Held long, the button turns the controller off: that is not a touch.
                if at.elapsed() < Duration::from_millis(800) {
                    open();
                }
            }
            _ => {}
        }
        std::thread::sleep(Duration::from_millis(40));
    }
}

#[tauri::command]
pub fn abriu_console() -> bool {
    std::env::args().any(|a| a == "--console")
}

#[tauri::command]
pub async fn energia(app: State<'_, App>, acao: String) -> Res<()> {
    if app.running().is_some() {
        return Err("Feche o jogo primeiro.".into());
    }
    power(&acao)
}

/// The test copy never turns the PC off: it writes down what it would do.
const TESTE: bool = option_env!("TAURI_CONFIG").is_some();

fn power(acao: &str) -> Res<()> {
    if TESTE && ["desligar", "reiniciar", "suspender"].contains(&acao) {
        let f = std::env::current_exe().map_err(err)?.with_file_name("energia-teste.txt");
        return fs::write(f, acao).map_err(err);
    }
    let (p, a): (&str, &[&str]) = match acao {
        "desligar" => ("shutdown", &["/s", "/t", "0"]),
        "reiniciar" => ("shutdown", &["/r", "/t", "0"]),
        "suspender" => {
            // Called directly: through rundll32 its arguments are lost, and with
            // hibernation on the PC would hibernate instead of sleeping.
            std::thread::spawn(|| unsafe { SetSuspendState(0, 0, 0) });
            return Ok(());
        }
        _ => return Err("Ação desconhecida.".into()),
    };
    Command::new(p).args(a).creation_flags(CREATE_NO_WINDOW).spawn().map(|_| ()).map_err(err)
}

/// What to do with the PC when the game closes: "", "suspender" or "desligar".
#[tauri::command]
pub fn depois(app: State<App>, acao: Option<String>) -> Res<String> {
    if let Some(a) = acao {
        if !["", "suspender", "desligar"].contains(&a.as_str()) {
            return Err("Ação desconhecida.".into());
        }
        *app.after.lock().unwrap() = a;
    }
    Ok(app.after.lock().unwrap().clone())
}

/// The game closed: the PC sleeps or turns off in a minute, unless the player says no.
pub fn game_ended(handle: &tauri::AppHandle) {
    contador(handle, false);
    let app = handle.state::<App>();
    let acao = std::mem::take(&mut *app.after.lock().unwrap());
    if acao.is_empty() {
        return;
    }
    *app.pending.lock().unwrap() = Some(acao.clone());
    let _ = handle.emit("depois", json!({ "acao": acao, "segundos": 60 }));
    let h = handle.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(60));
        let app = h.state::<App>();
        let go = app.pending.lock().unwrap().take();
        if let Some(a) = go.filter(|_| app.running().is_none()) {
            let _ = power(&a);
        }
    });
}

/// Only in the test copy: shows a notice over the screen, as the controller would.
#[tauri::command]
pub async fn aviso_teste(handle: tauri::AppHandle, texto: String) -> Res<()> {
    if !TESTE {
        return Err("Só na cópia de teste.".into());
    }
    aviso(&handle, &texto);
    Ok(())
}

#[tauri::command]
pub fn cancelar_depois(app: State<App>) {
    app.pending.lock().unwrap().take();
}

// ---- Over the game: how it goes ----

fn smi(q: &str) -> Vec<f64> {
    Command::new("nvidia-smi")
        .args([&format!("--query-gpu={q}"), "--format=csv,noheader,nounits"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).lines().next().unwrap_or("").split(',').map(|v| v.trim().parse().unwrap_or(-1.0)).collect())
        .unwrap_or_default()
}

/// The frames a second the running build wrote last, from its newest log.
fn live_fps(b: &Build) -> Option<f64> {
    use std::io::{Read, Seek, SeekFrom};
    let newest = fs::read_dir(&b.logs).ok()?.flatten().filter(|e| e.path().extension().is_some_and(|x| x == "log")).filter_map(|e| Some((e.metadata().ok()?.modified().ok()?, e.path()))).max()?;
    if newest.0.elapsed().ok()? > Duration::from_secs(30) {
        return None;
    }
    let mut f = fs::File::open(newest.1).ok()?;
    let len = f.metadata().ok()?.len();
    f.seek(SeekFrom::Start(len.saturating_sub(48 << 10))).ok()?;
    let mut t = Vec::new();
    f.read_to_end(&mut t).ok()?;
    String::from_utf8_lossy(&t).lines().rev().find_map(crate::sessoes::rate).map(|r| r.0)
}

#[tauri::command]
pub async fn painel(app: State<'_, App>) -> Res<Value> {
    let g = smi("temperature.gpu,utilization.gpu,memory.used,memory.total");
    let mut sys = System::new();
    sys.refresh_memory();
    sys.refresh_cpu_usage();
    std::thread::sleep(Duration::from_millis(250));
    sys.refresh_cpu_usage();
    let run = app.running();
    let fps = run.as_ref().and_then(|r| app.build(&r.0).ok()).and_then(|b| live_fps(&b));
    let at = |i: usize| g.get(i).copied().filter(|v| *v >= 0.0);
    Ok(json!({
        "fps": fps, "gpu_temp": at(0), "gpu_uso": at(1), "vram": at(2), "vram_total": at(3),
        "cpu": sys.global_cpu_usage().round(), "ram": sys.used_memory() >> 20, "ram_total": sys.total_memory() >> 20,
        "inicio": run.map(|r| r.2), "controle": controle(),
    }))
}

// ---- Apps, pictures taken, and small things kept ----

#[tauri::command]
pub async fn abrir_app(id: String) -> Res<()> {
    *OPENED_APP.lock().unwrap() = Some(id.clone()).filter(|i| i != "gravacao");
    let url = match id.as_str() {
        "netflix" => "https://www.netflix.com",
        "youtube" => "https://www.youtube.com",
        "prime" => "https://www.primevideo.com",
        "disney" => "https://www.disneyplus.com",
        "hbo" => "https://play.hbomax.com",
        "globoplay" => "https://globoplay.globo.com",
        "crunchyroll" => "https://www.crunchyroll.com",
        "appletv" => "https://tv.apple.com",
        "paramount" => "https://www.paramountplus.com",
        "pluto" => "https://pluto.tv",
        "twitch" => "https://www.twitch.tv",
        "spotify" => return Command::new("explorer.exe").arg("spotify:").spawn().map(|_| ()).map_err(err),
        "gravacao" => return Command::new("explorer.exe").arg("ms-settings:gaming-gamedvr").spawn().map(|_| ()).map_err(err),
        _ => return Err("Aplicativo desconhecido.".into()),
    };
    let edge = ["ProgramFiles(x86)", "ProgramFiles"].iter().filter_map(|v| std::env::var(v).ok()).map(|d| PathBuf::from(d).join("Microsoft/Edge/Application/msedge.exe")).find(|p| p.is_file());
    match edge {
        Some(e) => {
            let before = front_program().0 as isize;
            let r = Command::new(e).arg(format!("--app={url}")).arg("--start-fullscreen").spawn();
            std::thread::spawn(move || fill_screen(before));
            r
        }
        None => Command::new("explorer.exe").arg(url).spawn(),
    }
    .map(|_| ())
    .map_err(err)
}

/// Edge left running in the background (its startup boost) takes the new window
/// and drops --start-fullscreen: once the app's window comes in front, F11 fills
/// the screen with it, unless it already does.
fn fill_screen(before: isize) {
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetWindowRect, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    let end = Instant::now() + Duration::from_secs(15);
    while Instant::now() < end {
        std::thread::sleep(Duration::from_millis(250));
        let (h, name) = front_program();
        if h.is_null() || h as isize == before || name != "msedge.exe" {
            continue;
        }
        // Let the page settle before the key, or Edge may swallow it.
        std::thread::sleep(Duration::from_millis(1200));
        let mut r: RECT = unsafe { std::mem::zeroed() };
        // SAFETY: reads the window's place, and the screen's size.
        let full = unsafe { GetWindowRect(h, &mut r) != 0 && r.left <= 0 && r.top <= 0 && r.right >= GetSystemMetrics(SM_CXSCREEN) && r.bottom >= GetSystemMetrics(SM_CYSCREEN) };
        if !full && front_program().0 == h {
            keys(&[VK_F11]);
        }
        return;
    }
}

/// The pictures in Videos\Captures, the newest first: (address, time).
#[tauri::command]
pub async fn album(app: State<'_, App>) -> Res<Vec<(String, u64)>> {
    let dir = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default()).join("Videos").join("Captures");
    let mut l: Vec<(PathBuf, u64)> = files(&dir).into_iter().filter(|(p, _)| lojas::picture(p)).map(|(p, m)| (p, secs(m.modified()))).collect();
    l.sort_by_key(|x| std::cmp::Reverse(x.1));
    let mut map = app.pictures.lock().unwrap();
    Ok(l.into_iter()
        .take(300)
        .enumerate()
        .map(|(i, (p, t))| {
            let at = format!("album/{i}");
            let url = format!("http://arte.localhost/{at}?{t}");
            map.insert(at, p);
            (url, t)
        })
        .collect())
}

#[tauri::command]
pub fn perfis(app: State<App>, novo: Option<Value>) -> Res<Value> {
    let file = app.dir.join("perfis.json");
    if let Some(v) = novo {
        crate::write_whole(&file, &serde_json::to_string_pretty(&v).map_err(err)?)?;
    }
    Ok(fs::read_to_string(file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(json!({})))
}

// ---- The disc ----

fn size(l: &[(PathBuf, fs::Metadata)]) -> f64 {
    l.iter().map(|f| f.1.len()).sum::<u64>() as f64 / 1_073_741_824.0
}

pub fn works(app: &App) -> PathBuf {
    app.dir.join("obras")
}

/// Translations an older program of the build made: no program in use reads them.
fn old_shaders(b: &Build) -> Vec<(PathBuf, fs::Metadata)> {
    let (Some(cache), Ok(since)) = (b.env.get("LARP_CACHE_DIR"), fs::metadata(&b.version_file).and_then(|m| m.modified())) else { return Vec::new() };
    files(&Path::new(cache).join("shaders")).into_iter().filter(|(_, m)| m.modified().is_ok_and(|t| t < since)).collect()
}

/// Older programs of the build, but for the newest, to go back to.
fn old_programs(b: &Build) -> Vec<(PathBuf, fs::Metadata)> {
    crate::atualiza::older(b).into_iter().skip(1).filter_map(|p| fs::metadata(&p).ok().map(|m| (p, m))).collect()
}

fn d3d() -> PathBuf {
    PathBuf::from(std::env::var("LOCALAPPDATA").unwrap_or_default()).join("D3DSCache")
}

/// What a name from the screen stands for. Only these files are ever cleaned.
fn cleanable(app: &App, id: &str) -> Vec<(PathBuf, fs::Metadata)> {
    let (what, b) = id.split_once(':').unwrap_or((id, ""));
    match (what, app.build(b).ok()) {
        ("d3d", _) => files(&d3d()),
        ("obras", _) => files(&works(app)),
        ("shaders", Some(b)) => old_shaders(&b),
        ("programas", Some(b)) => old_programs(&b),
        _ => Vec::new(),
    }
}

#[tauri::command]
pub async fn espaco(app: State<'_, App>) -> Res<Vec<Value>> {
    let builds = app.lib.lock().unwrap().builds.clone();
    let mut ids = vec![("d3d".to_owned(), "Cache de shaders do Windows".to_owned(), "O Windows refaz sozinho. Alguns jogos podem engasgar na primeira vez.")];
    for b in builds.iter().filter(|b| !b.version_file.is_empty()) {
        ids.push((format!("shaders:{}", b.id), format!("Shaders antigos do {}", b.name), "De versões anteriores. A versão em uso não lê esses arquivos."));
        ids.push((format!("programas:{}", b.id), format!("Versões antigas do {}", b.name), "A mais recente fica, caso você queira voltar."));
    }
    ids.push(("obras".into(), "Sobras de compilação".into(), "A próxima atualização demora mais, e refaz."));
    let mut out: Vec<Value> = ids.into_iter().map(|(id, name, about)| json!({ "gb": size(&cleanable(&app, &id)), "id": id, "nome": name, "sobre": about })).collect();
    for b in &builds {
        let cache = b.env.get("LARP_CACHE_DIR").map(PathBuf::from).or_else(|| (b.format == "darner").then(|| Path::new(&b.settings).parent().map(|p| p.join("cache")))?);
        if let Some(c) = cache.filter(|c| c.is_dir()) {
            out.push(json!({ "gb": size(&files(&c)), "nome": format!("Cache do {}", b.name), "sobre": "Em uso. Apagar faria o jogo recompilar tudo, então fica." }));
        }
    }
    out.push(json!({ "gb": size(&files(&app.dir.join("saves"))), "nome": "Cópias dos saves", "sobre": "Guardadas pelo QG." }));
    Ok(out)
}

/// How much was freed, in GB. A file in use stays.
#[tauri::command]
pub async fn limpar(app: State<'_, App>, id: String) -> Res<f64> {
    if app.running().is_some() {
        return Err("Feche o jogo antes de limpar.".into());
    }
    let gone: Vec<_> = cleanable(&app, &id).into_iter().filter(|(p, _)| fs::remove_file(p).is_ok()).collect();
    Ok(size(&gone))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("central-teste-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn saves_are_kept_once_and_come_back() {
        let d = folder("saves");
        let (dir, saves) = (d.join("copias"), d.join("data").join("saves"));
        fs::create_dir_all(saves.join("a")).unwrap();
        fs::write(saves.join("a/1"), "um").unwrap();
        assert!(keep(&dir, &saves, "jogo").unwrap());
        assert!(!keep(&dir, &saves, "jogo").unwrap(), "nothing changed");
        let first = kept(&dir)[0].file_name().unwrap().to_string_lossy().into_owned();
        fs::write(saves.join("a/1"), "outro").unwrap();
        fs::write(saves.join("a/2"), "novo").unwrap();
        std::thread::sleep(Duration::from_millis(1100));
        put_back(&dir, &saves, &first).unwrap();
        assert_eq!(fs::read_to_string(saves.join("a/1")).unwrap(), "um");
        assert!(!saves.join("a/2").exists());
        // What was there before is among the copies.
        let l = kept(&dir);
        assert_eq!(l.len(), 2);
        assert_eq!(fs::read_to_string(l[0].join("saves/a/1")).unwrap(), "outro");
        assert_eq!(fs::read_dir(d.join("data")).unwrap().count(), 1, "nothing is left beside");
        assert!(put_back(&dir, &saves, "../x").is_err());
        fs::create_dir_all(dir.join("99999999-cortada-jogo/saves")).unwrap();
        assert_eq!(kept(&dir).len(), 2, "one cut short does not count");
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn the_cloud_holds_what_is_kept_here() {
        let d = folder("nuvem");
        let (dir, saves, far) = (d.join("copias"), d.join("data").join("saves"), d.join("nuvem"));
        fs::create_dir_all(&saves).unwrap();
        fs::write(saves.join("1"), "um").unwrap();
        keep(&dir, &saves, "jogo").unwrap();
        mirror(&dir, &far).unwrap();
        let name = kept(&dir)[0].file_name().unwrap().to_owned();
        assert_eq!(fs::read_to_string(far.join(&name).join("saves/1")).unwrap(), "um");
        // A copy let go here is let go there; one of the player's own stays.
        fs::create_dir_all(far.join("20200101-000000-voce/saves")).unwrap();
        fs::write(far.join("20200101-000000-voce/marca.txt"), "x").unwrap();
        fs::remove_dir_all(dir.join(&name)).unwrap();
        mirror(&dir, &far).unwrap();
        assert!(!far.join(&name).exists());
        assert!(far.join("20200101-000000-voce").exists());
        fs::remove_dir_all(d).unwrap();
    }
}

/// A picture the person chose for their profile, as bytes for the upload: only small images.
#[tauri::command]
pub fn ler_imagem(caminho: String) -> Res<tauri::ipc::Response> {
    let p = Path::new(&caminho);
    let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    if !["png", "jpg", "jpeg", "webp"].contains(&ext.as_str()) {
        return Err("Escolha uma imagem PNG, JPG ou WebP.".into());
    }
    if fs::metadata(p).map_err(err)?.len() > 2 * 1024 * 1024 {
        return Err("A foto passa de 2 MB. Escolha uma menor.".into());
    }
    Ok(tauri::ipc::Response::new(fs::read(p).map_err(err)?))
}

/// A notice from the online part (friends, messages), over the game. `ic` picks its little drawing.
/// Async: a window made from a plain (main-thread) command locks up on Windows.
#[tauri::command]
pub async fn avisar(handle: tauri::AppHandle, texto: String, ic: Option<String>) {
    let ic = match ic.as_deref() {
        Some(i @ ("amigo" | "mensagem")) => format!("&ic={i}"),
        _ => String::new(),
    };
    let t: String = texto.chars().take(140).collect();
    aviso_com(&handle, &t, &ic);
}

/// The friends as the main window last saw them, for the quick menu (which has no account of its own).
static AMIGOS: std::sync::Mutex<Value> = std::sync::Mutex::new(Value::Null);

#[tauri::command]
pub fn amigos_guardar(lista: Value) {
    *AMIGOS.lock().unwrap() = lista;
}

#[tauri::command]
pub fn amigos_lidos() -> Value {
    AMIGOS.lock().unwrap().clone()
}

/// Where Windows keeps captures and replays (Game Bar): Videos\Captures.
fn captures_dir() -> PathBuf {
    PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default()).join("Videos").join("Captures")
}

/// The newest captures (pictures and clips), to send to a friend: path, time, and "print" or "replay".
#[tauri::command]
pub fn ultimas_capturas(n: Option<usize>) -> Vec<Value> {
    let mut l: Vec<(PathBuf, u64)> = files(&captures_dir())
        .into_iter()
        .filter(|(p, _)| lojas::picture(p) || p.extension().is_some_and(|e| e.eq_ignore_ascii_case("mp4")))
        .map(|(p, m)| (p, secs(m.modified())))
        .collect();
    l.sort_by_key(|x| std::cmp::Reverse(x.1));
    l.into_iter()
        .take(n.unwrap_or(12).min(50))
        .map(|(p, t)| {
            let video = p.extension().is_some_and(|e| e.eq_ignore_ascii_case("mp4"));
            json!({ "caminho": p.to_string_lossy(), "quando": t, "tipo": if video { "replay" } else { "print" }, "nome": p.file_name().map(|f| f.to_string_lossy().into_owned()) })
        })
        .collect()
}

/// A print or replay, as bytes, for sending to a friend: pictures and MP4 clips up to 50 MB.
#[tauri::command]
pub async fn ler_captura(caminho: String) -> Res<tauri::ipc::Response> {
    let p = Path::new(&caminho);
    let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    if !["png", "jpg", "jpeg", "webp", "mp4"].contains(&ext.as_str()) {
        return Err("Só dá para mandar imagens (PNG, JPG, WebP) e vídeos MP4.".into());
    }
    if fs::metadata(p).map_err(err)?.len() > 50 * 1024 * 1024 {
        return Err("O arquivo passa de 50 MB. Mande um replay mais curto.".into());
    }
    Ok(tauri::ipc::Response::new(fs::read(p).map_err(err)?))
}

/// From the quick menu (which has no account) to the main window: "send this capture to", "send this line to".
#[tauri::command]
pub fn pedido_online(handle: tauri::AppHandle, pedido: Value) -> Res<()> {
    handle.emit_to("main", "pedido-online", pedido).map_err(err)
}
