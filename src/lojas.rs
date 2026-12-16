//! The games installed by the stores (Steam, Epic, GOG, Xbox), and the
//! pictures each game has.
use crate::{App, Game, Res, CREATE_NO_WINDOW};
use serde::Deserialize;
use serde_json::Value;
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
use winreg::RegKey;

/// Valve's text format: `"key" "value"` and `"key" { ... }`.
#[derive(Debug)]
pub enum Vdf {
    Text(String),
    Map(Vec<(String, Vdf)>),
}

impl Vdf {
    pub fn parse(text: &str) -> Vdf {
        let mut tokens = Vec::new();
        let mut it = text.chars();
        while let Some(c) = it.next() {
            match c {
                '{' | '}' => tokens.push((false, c.to_string())),
                '"' => {
                    let mut s = String::new();
                    while let Some(c) = it.next() {
                        match c {
                            '"' => break,
                            '\\' => s.extend(it.next()),
                            c => s.push(c),
                        }
                    }
                    tokens.push((true, s));
                }
                _ => {}
            }
        }
        fn map(t: &mut std::vec::IntoIter<(bool, String)>, depth: u32) -> Vdf {
            let mut out = Vec::new();
            while let Some((is_text, key)) = t.next() {
                if !is_text {
                    break;
                }
                match t.next() {
                    Some((true, v)) => out.push((key, Vdf::Text(v))),
                    Some((false, b)) if b == "{" && depth < 64 => out.push((key, map(t, depth + 1))),
                    _ => break,
                }
            }
            Vdf::Map(out)
        }
        map(&mut tokens.into_iter(), 0)
    }
    pub fn get(&self, path: &[&str]) -> Option<&Vdf> {
        let Some((first, rest)) = path.split_first() else { return Some(self) };
        match self {
            Vdf::Map(m) => m.iter().find(|(k, _)| k.eq_ignore_ascii_case(first))?.1.get(rest),
            Vdf::Text(_) => None,
        }
    }
    pub fn text(&self, path: &[&str]) -> Option<&str> {
        match self.get(path)? {
            Vdf::Text(s) => Some(s),
            Vdf::Map(_) => None,
        }
    }
    fn items(&self) -> &[(String, Vdf)] {
        match self {
            Vdf::Map(m) => m,
            Vdf::Text(_) => &[],
        }
    }
}

fn subfolders(p: &Path) -> impl Iterator<Item = PathBuf> {
    fs::read_dir(p).into_iter().flatten().flatten().map(|e| e.path())
}

fn read(p: &Path) -> Option<String> {
    Some(String::from_utf8_lossy(&fs::read(p).ok()?).into_owned())
}

fn text(p: PathBuf) -> String {
    p.to_string_lossy().replace('/', "\\")
}

fn steam() -> Vec<Game> {
    let Ok(root) = RegKey::predef(HKEY_CURRENT_USER).open_subkey("Software\\Valve\\Steam").and_then(|k| k.get_value::<String, _>("SteamPath")) else {
        return Vec::new();
    };
    let root = PathBuf::from(root);
    let folders = read(&root.join("steamapps/libraryfolders.vdf")).map(|t| Vdf::parse(&t));
    let users: Vec<(PathBuf, Vdf)> = subfolders(&root.join("userdata"))
        .filter_map(|u| Some((u.clone(), Vdf::parse(&read(&u.join("config/localconfig.vdf"))?))))
        .collect();
    let mut out: Vec<Game> = Vec::new();
    let libraries = folders.iter().flat_map(|f| f.get(&["libraryfolders"]).map_or(&[][..], Vdf::items)).filter_map(|(_, l)| l.text(&["path"]));
    for lib in libraries {
        for f in subfolders(&Path::new(lib).join("steamapps")).filter(|f| f.extension().is_some_and(|e| e == "acf")) {
            let Some(m) = read(&f).map(|t| Vdf::parse(&t)) else { continue };
            let get = |k: &str| m.text(&["AppState", k]).unwrap_or("").to_owned();
            let id = get("appid");
            let state: u32 = get("StateFlags").parse().unwrap_or(0);
            // 4: wholly installed (with an update waiting or not). 228980: Steam's own shared files.
            if id.is_empty() || !id.chars().all(|c| c.is_ascii_digit()) || state & 4 == 0 || id == "228980" || out.iter().any(|g| g.appid == id) {
                continue;
            }
            let mut g = Game { id: format!("steam-{id}"), name: get("name"), origem: "Steam".into(), abrir: format!("steam://rungameid/{id}"), ..Default::default() };
            g.pasta = text(Path::new(lib).join("steamapps/common").join(get("installdir")));
            // Not a game: Wallpaper Engine.
            g.oculto = id == "431960";
            for (u, conf) in &users {
                let of = |k: &str| conf.text(&["UserLocalConfigStore", "Software", "Valve", "Steam", "apps", &id, k]).and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
                g.minutos = g.minutos.max(of("Playtime"));
                g.ultima = g.ultima.max(of("LastPlayed"));
                g.arte.extend(subfolders(&u.join("760/remote").join(&id).join("screenshots")).filter(|p| picture(p)).map(text));
            }
            let cache = root.join("appcache/librarycache").join(&id);
            let files: Vec<PathBuf> = subfolders(&cache).flat_map(|p| if p.is_dir() { subfolders(&p).collect() } else { vec![p] }).collect();
            let named = |names: &[&str]| names.iter().find_map(|n| files.iter().find(|f| f.file_name().is_some_and(|x| x == *n)).cloned()).map(text);
            g.capa = named(&["library_600x900.jpg", "library_capsule.jpg", "library_header.jpg", "header.jpg"]).unwrap_or_default();
            g.logo = named(&["logo.png"]).unwrap_or_default();
            g.arte.splice(0..0, named(&["library_hero.jpg"]));
            g.appid = id;
            out.push(g);
        }
    }
    out
}

fn epic() -> Vec<Game> {
    let dir = PathBuf::from(std::env::var("ProgramData").unwrap_or_default()).join("Epic/EpicGamesLauncher/Data/Manifests");
    subfolders(&dir)
        .filter(|f| f.extension().is_some_and(|e| e == "item"))
        .filter_map(|f| serde_json::from_str::<Value>(&read(&f)?).ok())
        .filter_map(|v| {
            let get = |k: &str| v[k].as_str().unwrap_or("").to_owned();
            let app = get("AppName");
            let safe = !app.is_empty() && app.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c));
            (safe && v["bIsIncompleteInstall"] != true && Path::new(&get("InstallLocation")).is_dir()).then(|| Game {
                id: format!("epic-{app}"),
                name: get("DisplayName"),
                origem: "Epic".into(),
                abrir: format!("com.epicgames.launcher://apps/{app}?action=launch&silent=true"),
                pasta: get("InstallLocation").replace('/', "\\"),
                ..Default::default()
            })
        })
        .collect()
}

fn gog() -> Vec<Game> {
    let Ok(k) = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey("SOFTWARE\\WOW6432Node\\GOG.com\\Games") else { return Vec::new() };
    k.enum_keys()
        .flatten()
        .filter_map(|id| {
            let g = k.open_subkey(&id).ok()?;
            let get = |n: &str| g.get_value::<String, _>(n).unwrap_or_default();
            let exe = get("exe");
            Path::new(&exe).is_file().then(|| Game { id: format!("gog-{id}"), name: get("gameName"), origem: "GOG".into(), pasta: get("path"), exe, ..Default::default() })
        })
        .collect()
}

#[derive(Deserialize)]
struct XboxApp {
    familia: String,
    app: String,
    nome: String,
    pasta: String,
    capa: Option<String>,
    fundo: Option<String>,
}

const XBOX: &str = r#"
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$o=@(Get-AppxPackage | Where-Object { $_.InstallLocation } | ForEach-Object {
  $c=Join-Path $_.InstallLocation 'MicrosoftGame.config'
  if (Test-Path -LiteralPath $c) { try {
    [xml]$x=Get-Content -LiteralPath $c -Raw -Encoding UTF8; $v=$x.Game.ShellVisuals
    [xml]$m=Get-Content -LiteralPath (Join-Path $_.InstallLocation 'AppxManifest.xml') -Raw -Encoding UTF8
    [pscustomobject]@{familia=$_.PackageFamilyName;app=@($m.Package.Applications.Application)[0].Id;nome=[string]$v.DefaultDisplayName;pasta=$_.InstallLocation;capa=[string]$v.Square480x480Logo;fundo=[string]$v.SplashScreenImage}
  } catch {} }
})
ConvertTo-Json -InputObject $o -Compress
"#;

fn xbox() -> Vec<Game> {
    let out = Command::new("powershell.exe").args(["-NoProfile", "-NonInteractive", "-Command", XBOX]).creation_flags(CREATE_NO_WINDOW).output();
    let Ok(out) = out else { return Vec::new() };
    let apps: Vec<XboxApp> = serde_json::from_str(String::from_utf8_lossy(&out.stdout).trim().trim_start_matches('\u{feff}')).unwrap_or_default();
    apps.into_iter()
        .filter(|a| !a.nome.is_empty())
        .map(|a| {
            let file = |f: Option<String>| f.filter(|f| !f.is_empty()).map(|f| Path::new(&a.pasta).join(f)).filter(|p| p.is_file()).map(text);
            Game {
                id: format!("xbox-{}", a.familia),
                name: a.nome.clone(),
                origem: "Xbox".into(),
                abrir: format!("shell:AppsFolder\\{}!{}", a.familia, a.app),
                capa: file(a.capa).unwrap_or_default(),
                arte: file(a.fundo).into_iter().collect(),
                pasta: a.pasta,
                ..Default::default()
            }
        })
        .collect()
}

pub fn find() -> Vec<Game> {
    let x = std::thread::spawn(xbox);
    let mut all = steam();
    all.extend(epic());
    all.extend(gog());
    all.extend(x.join().unwrap_or_default());
    all
}

/// The library's games, then the stores' that the library has nothing of. What
/// the library keeps of a store's game (its name, hidden or not) wins.
pub fn merge(saved: &[Game], found: &[Game]) -> Vec<Game> {
    let mut out: Vec<Game> = saved.iter().filter(|g| g.origem.is_empty()).cloned().collect();
    out.extend(found.iter().map(|f| match saved.iter().find(|s| s.id == f.id) {
        Some(s) => Game { name: s.name.clone(), oculto: s.oculto, favorito: s.favorito, ..f.clone() },
        None => f.clone(),
    }));
    out
}

pub fn picture(p: &Path) -> bool {
    p.extension().is_some_and(|e| ["jpg", "jpeg", "png", "webp"].iter().any(|x| e.eq_ignore_ascii_case(x)))
}

/// "video" or "musica", for a file that is one.
pub fn media(p: &Path) -> Option<&'static str> {
    let e = p.extension()?.to_string_lossy().to_lowercase();
    match e.as_str() {
        "mp4" | "webm" => Some("video"),
        "mp3" | "ogg" | "m4a" | "flac" | "wav" | "opus" => Some("musica"),
        _ => None,
    }
}

pub fn safe_id(id: &str) -> bool {
    !id.is_empty() && !id.starts_with('.') && id.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
}

/// A game's pictures, the player's own first: (kind, file), kind one of "capa", "logo", "banner", "foto".
pub fn pictures(app: &App, g: &Game) -> Vec<(&'static str, PathBuf)> {
    let mut mine: Vec<PathBuf> = if safe_id(&g.id) { subfolders(&app.dir.join("arte").join(&g.id)).filter(|p| picture(p) || media(p).is_some()).collect() } else { Vec::new() };
    mine.sort();
    let kind = |p: &PathBuf| media(p).unwrap_or_else(|| match p.file_stem().map(|s| s.to_string_lossy().to_lowercase()).unwrap_or_default() {
        s if s.starts_with("capa") => "capa",
        s if s.starts_with("cartao") => "cartao",
        s if s.starts_with("logo") => "logo",
        s if s.starts_with("banner") => "banner",
        _ => "foto",
    });
    let mut out: Vec<(&str, PathBuf)> = mine.into_iter().map(|p| (kind(&p), p)).collect();
    for (k, f) in [("capa", &g.capa), ("logo", &g.logo)] {
        if !f.is_empty() && !out.iter().any(|o| o.0 == k) {
            out.push((k, f.into()));
        }
    }
    out.extend(g.arte.iter().map(|f| ("foto", f.into())));
    out
}

/// Folders and files of one kind ("exe" or "foto"), for choosing with the controller.
pub fn browse(path: &str, kind: &str) -> Res<Vec<(String, String, bool)>> {
    if path.is_empty() {
        let home = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default());
        let mut out: Vec<_> = ('A'..='Z').map(|d| format!("{d}:\\")).filter(|d| Path::new(d).is_dir()).map(|d| (d.clone(), d, true)).collect();
        out.extend(["Downloads", "Pictures", "Videos", "Desktop"].iter().map(|n| home.join(n)).filter(|p| p.is_dir()).map(|p| (p.file_name().unwrap_or_default().to_string_lossy().into_owned(), text(p), true)));
        return Ok(out);
    }
    use std::os::windows::fs::MetadataExt;
    let mut out: Vec<(String, String, bool)> = fs::read_dir(path)
        .map_err(|_| "Não consegui abrir essa pasta.".to_owned())?
        .flatten()
        .filter(|e| e.metadata().is_ok_and(|m| m.file_attributes() & 0x6 == 0))
        .filter_map(|e| {
            let p = e.path();
            let dir = p.is_dir();
            let fits = dir || match kind {
                "exe" => p.extension().is_some_and(|x| x.eq_ignore_ascii_case("exe")),
                "video" | "musica" => media(&p) == Some(kind),
                _ => picture(&p),
            };
            fits.then(|| (e.file_name().to_string_lossy().into_owned(), text(p), dir))
        })
        .collect();
    out.sort_by_key(|(n, _, dir)| (!dir, n.to_lowercase()));
    out.truncate(800);
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vdf_is_read() {
        let v = Vdf::parse("\"AppState\"\n{\n\t\"appid\"\t\t\"12\"\n\t\"UserConfig\"\n\t{\n\t\t\"path\" \"C:\\\\x\"\n\t}\n\t\"name\" \"A \\\"b\\\"\"\n}");
        assert_eq!(v.text(&["appstate", "appid"]), Some("12"));
        assert_eq!(v.text(&["AppState", "UserConfig", "path"]), Some("C:\\x"));
        assert_eq!(v.text(&["AppState", "name"]), Some("A \"b\""));
        assert_eq!(v.text(&["AppState", "nada"]), None);
    }

    #[test]
    fn saved_choices_win_and_a_game_gone_from_its_store_is_left_out() {
        let g = |id: &str, origem: &str, name: &str, minutos| Game { id: id.into(), origem: origem.into(), name: name.into(), minutos, ..Default::default() };
        let mut hidden = g("steam-1", "Steam", "Meu nome", 0);
        hidden.oculto = true;
        let m = merge(&[g("a", "", "A", 0), hidden, g("steam-9", "Steam", "Saiu", 0)], &[g("steam-1", "Steam", "Nome", 7), g("steam-2", "Steam", "Dois", 0)]);
        let got: Vec<_> = m.iter().map(|g| (g.id.as_str(), g.name.as_str(), g.oculto, g.minutos)).collect();
        assert_eq!(got, [("a", "A", false, 0), ("steam-1", "Meu nome", true, 7), ("steam-2", "Dois", false, 0)]);
    }

    #[test]
    fn ids_cannot_leave_the_folder() {
        assert!(safe_id("gta-vi") && safe_id("xbox-A.B_8wekyb"));
        assert!(!safe_id("..") && !safe_id("a/b") && !safe_id("a\\b") && !safe_id(""));
    }
}
