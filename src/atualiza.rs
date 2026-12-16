//! Updating a build from its source: fetch, carry the player's own changes
//! over, compile, and put the new program in the old one's place. Whatever
//! fails, the source and the program are left as they were.
use crate::{err, extras, App, Build, Res, CREATE_NO_WINDOW};
use serde_json::{json, Value};
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, State};

static BUSY: AtomicBool = AtomicBool::new(false);

fn git(repo: &Path, args: &[&str]) -> Res<String> {
    let o = Command::new("git").arg("-C").arg(repo).args(args).env("GIT_TERMINAL_PROMPT", "0").creation_flags(CREATE_NO_WINDOW).output().map_err(|e| format!("Não consegui usar o git: {e}"))?;
    if o.status.success() {
        Ok(String::from_utf8_lossy(&o.stdout).trim().to_owned())
    } else {
        Err(String::from_utf8_lossy(&o.stderr).trim().lines().last().unwrap_or("O git falhou.").to_owned())
    }
}

/// The upstream commit installed.
fn installed(b: &Build, repo: &Path) -> Res<String> {
    let v = fs::read_to_string(&b.version_file).unwrap_or_default();
    let v = v.trim();
    git(repo, &["rev-parse", "--verify", "--quiet", &format!("{}^{{commit}}", if v.is_empty() { "HEAD" } else { v })]).or_else(|_| git(repo, &["rev-parse", "HEAD"]))
}

fn repo_of(b: &Build) -> Res<PathBuf> {
    let p = PathBuf::from(&b.repo);
    if b.repo.is_empty() || !p.join(".git").exists() {
        return Err(format!("O {} não tem código-fonte configurado.", b.name));
    }
    Ok(p)
}

const REMOTE: &str = "origin/main";

#[tauri::command]
pub async fn novidades(app: State<'_, App>, build: String) -> Res<Value> {
    let b = app.build(&build)?;
    let repo = repo_of(&b)?;
    git(&repo, &["fetch", "--quiet", "origin"]).map_err(|e| format!("Não consegui procurar atualizações: {e}"))?;
    let at = installed(&b, &repo)?;
    let range = format!("{at}..{REMOTE}");
    let n: u32 = git(&repo, &["rev-list", "--count", &range])?.parse().unwrap_or(0);
    let list: Vec<String> = git(&repo, &["log", "--no-merges", "--format=%s", "-n", "40", &range])?.lines().map(str::to_owned).collect();
    let shaders = !git(&repo, &["diff", "--name-only", &range, "--", "crates/larp-shader", "crates/larp-gpu/src/shader_cache.rs", "crates/clancy-shader", "crates/clancy-gpu/src/shader_cache.rs", "shaders"])?.is_empty();
    let pipelines = !git(&repo, &["diff", "--name-only", &range, "--", "crates/larp-gpu/src/pipeline", "crates/clancy-gpu/src/pipeline"])?.is_empty();
    Ok(json!({ "novos": n, "lista": list, "recompila": if shaders { "tudo" } else if pipelines { "parte" } else { "nada" }, "atual": &at[..7.min(at.len())] }))
}

/// The programs of the build kept aside, the newest first.
pub fn older(b: &Build) -> Vec<PathBuf> {
    let exe = Path::new(&b.exe);
    let (Some(dir), Some(stem)) = (exe.parent(), exe.file_stem().map(|s| s.to_string_lossy().to_lowercase())) else { return Vec::new() };
    let mut l: Vec<(std::time::SystemTime, PathBuf)> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| {
            let n = e.file_name().to_string_lossy().to_lowercase();
            n.starts_with(&format!("{stem}-")) && n.ends_with(".exe")
        })
        .filter_map(|e| Some((e.metadata().ok()?.modified().ok()?, e.path())))
        .collect();
    l.sort();
    l.into_iter().rev().map(|x| x.1).collect()
}

/// Puts the source back on the commit it was on, with the player's changes as they were.
fn undo(repo: &Path, old: &str, stashed: bool) {
    let _ = git(repo, &["reset", "--hard", "--quiet"]);
    if stashed {
        // New files of theirs, brought back part-way, would stop the changes being put back whole.
        for f in git(repo, &["show", "--name-only", "--format=", "stash@{0}^3"]).unwrap_or_default().lines() {
            let _ = fs::remove_file(repo.join(f));
        }
    }
    let _ = git(repo, &["checkout", "--quiet", "--detach", old]);
    if stashed {
        let _ = git(repo, &["stash", "pop", "--quiet"]);
    }
}

fn swap(new: &Path, exe: &Path) -> Res<()> {
    let tmp = exe.with_extension("exe.novo");
    fs::copy(new, &tmp).map_err(err)?;
    fs::rename(&tmp, exe).map_err(|e| format!("Não consegui trocar o programa: {e}"))
}

fn compile(repo: &Path, b: &Build, target: &Path) -> Res<PathBuf> {
    let cargo = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default()).join(".cargo/bin/cargo.exe");
    let o = Command::new(if cargo.is_file() { cargo } else { "cargo".into() })
        .current_dir(repo)
        .args(["build", "--release", "--locked", "-p", &b.pacote])
        .env("CARGO_TARGET_DIR", target)
        .envs(&b.obra)
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("Não consegui compilar: {e}"))?;
    if !o.status.success() {
        let t = String::from_utf8_lossy(&o.stderr).into_owned();
        let why = t.lines().find(|l| l.starts_with("error")).unwrap_or("erro desconhecido");
        return Err(format!("A compilação falhou: {why}"));
    }
    let made = target.join("release").join(Path::new(&b.exe).file_name().unwrap_or_default());
    if made.is_file() {
        Ok(made)
    } else {
        Err("A compilação terminou, mas não achei o programa novo.".into())
    }
}

/// `say` tells the step; `busy` says whether a game runs.
fn update(b: &Build, target: &Path, patches: &Path, say: &dyn Fn(&str), busy: &dyn Fn() -> bool) -> Res<String> {
    let repo = repo_of(b)?;
    let exe = Path::new(&b.exe);
    say("Baixando o código novo");
    git(&repo, &["fetch", "--quiet", "origin"])?;
    let old = git(&repo, &["rev-parse", "HEAD"])?;
    let was = installed(b, &repo)?;
    let new = git(&repo, &["rev-parse", REMOTE])?;
    let mine = !git(&repo, &["status", "--porcelain"])?.is_empty();
    if mine {
        say("Guardando as suas mudanças");
        fs::create_dir_all(patches).map_err(err)?;
        // A copy to read, beside the stash.
        let o = Command::new("git").arg("-C").arg(&repo).args(["diff", "--binary", "HEAD"]).creation_flags(CREATE_NO_WINDOW).output().map_err(err)?;
        fs::write(patches.join(format!("{}-{}-{}.patch", b.id, &old[..7], chrono::Local::now().format("%Y%m%d-%H%M%S"))), o.stdout).map_err(err)?;
        git(&repo, &["stash", "push", "--include-untracked", "--quiet", "-m", &format!("central {}", &old[..7])])?;
    }
    let made = (|| {
        git(&repo, &["checkout", "--quiet", "--detach", REMOTE])?;
        if mine {
            git(&repo, &["stash", "apply", "--quiet"]).map_err(|_| "As suas mudanças no código não encaixam na versão nova. Peça ao Claude para atualizar.".to_owned())?;
        }
        say("Compilando. Leva alguns minutos");
        compile(&repo, b, target)
    })();
    let made = made.and_then(|m| if busy() { Err("Um jogo foi aberto durante a atualização. Feche e tente de novo.".into()) } else { Ok(m) });
    let placed = made.and_then(|m| {
        say("Instalando");
        let keep = exe.with_file_name(format!("{}-{}-central.exe", exe.file_stem().unwrap_or_default().to_string_lossy(), &was[..7]));
        if exe.is_file() && !keep.exists() {
            fs::copy(exe, &keep).map_err(err)?;
        }
        swap(&m, exe)?;
        // The build's own replacement shaders, where it keeps a copy of them.
        let (from, to) = (repo.join("target/shader-replace"), exe.with_file_name("shader-replace"));
        if from.is_dir() && to.is_dir() {
            extras::copy_tree(&from, &to)?;
        }
        if !b.version_file.is_empty() {
            fs::write(&b.version_file, &new).map_err(err)?;
        }
        Ok(())
    });
    match placed {
        Ok(()) => {
            if mine {
                let _ = git(&repo, &["stash", "drop", "--quiet"]);
            }
            Ok(new)
        }
        Err(e) => {
            undo(&repo, &old, mine);
            Err(e)
        }
    }
}

/// Starts the update; the screen is told of each step ("obra").
#[tauri::command]
pub async fn atualizar(app: State<'_, App>, handle: tauri::AppHandle, build: String) -> Res<()> {
    let b = app.build(&build)?;
    if app.running().is_some() {
        return Err("Feche o jogo antes de atualizar.".into());
    }
    if BUSY.swap(true, Ordering::SeqCst) {
        return Err("Já tem uma atualização em andamento.".into());
    }
    let target = extras::works(&app).join(&b.id);
    let patches = app.dir.join("atualizacoes");
    std::thread::spawn(move || {
        let say = |t: &str| drop(handle.emit("obra", json!({ "build": b.id, "passo": t })));
        let busy = || handle.state::<App>().running().is_some();
        let r = update(&b, &target, &patches, &say, &busy);
        BUSY.store(false, Ordering::SeqCst);
        let _ = handle.emit(
            "obra",
            match r {
                Ok(v) => json!({ "build": b.id, "fim": true, "versao": &v[..7] }),
                Err(e) => json!({ "build": b.id, "fim": true, "erro": e }),
            },
        );
    });
    Ok(())
}

#[tauri::command]
pub async fn versoes_antigas(app: State<'_, App>, build: String) -> Res<Vec<String>> {
    Ok(older(&app.build(&build)?).iter().filter_map(|p| Some(p.file_name()?.to_string_lossy().into_owned())).collect())
}

/// Puts a program kept aside back, keeping the one in use in its turn.
#[tauri::command]
pub async fn usar_versao(app: State<'_, App>, build: String, nome: String) -> Res<()> {
    if app.running().is_some() || BUSY.load(Ordering::SeqCst) {
        return Err("Feche o jogo, e espere a atualização, antes de trocar.".into());
    }
    back(&app.build(&build)?, &nome)
}

fn back(b: &Build, name: &str) -> Res<()> {
    let from = older(b).into_iter().find(|p| p.file_name().is_some_and(|n| n.to_string_lossy() == name)).ok_or("Essa versão não existe mais.")?;
    let exe = Path::new(&b.exe);
    let now = fs::read_to_string(&b.version_file).unwrap_or_default();
    let tag = now.trim().get(..7).map_or_else(|| "anterior".to_owned(), str::to_owned);
    let keep = exe.with_file_name(format!("{}-{tag}-central.exe", exe.file_stem().unwrap_or_default().to_string_lossy()));
    if keep != from {
        fs::copy(exe, keep).map_err(err)?;
    }
    swap(&from, exe)?;
    // Its commit is in its name.
    if let Some(h) = name.split(['-', '.', '+']).find(|p| p.len() == 7 && p.chars().all(|c| c.is_ascii_hexdigit())) {
        fs::write(&b.version_file, h).map_err(err)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn g(d: &Path, a: &[&str]) -> String {
        git(d, a).unwrap_or_else(|e| panic!("git {a:?}: {e}"))
    }

    /// A small program upstream, a clone of it with a change of the player's, and its installed program.
    fn scene(name: &str) -> (PathBuf, Build) {
        let d = std::env::temp_dir().join(format!("central-obra-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        let up = d.join("origem");
        fs::create_dir_all(up.join("src")).unwrap();
        fs::write(up.join("Cargo.toml"), "[package]\nname = \"prog\"\nversion = \"0.1.0\"\nedition = \"2021\"\n").unwrap();
        fs::write(up.join("src/main.rs"), "fn main() {\n    println!(\"um\");\n}\n\n// fim\n").unwrap();
        fs::write(up.join(".gitignore"), "target\n").unwrap();
        fs::write(up.join("Cargo.lock"), "version = 4\n\n[[package]]\nname = \"prog\"\nversion = \"0.1.0\"\n").unwrap();
        g(&up, &["init", "-q", "-b", "main"]);
        for (k, v) in [("user.name", "t"), ("user.email", "t@t"), ("core.autocrlf", "false")] {
            g(&up, &["config", k, v]);
        }
        g(&up, &["add", "."]);
        g(&up, &["commit", "-q", "-m", "um"]);
        let repo = d.join("copia");
        g(&d, &["clone", "-q", "-c", "core.autocrlf=false", &up.to_string_lossy(), &repo.to_string_lossy()]);
        for (k, v) in [("user.name", "t"), ("user.email", "t@t")] {
            g(&repo, &["config", k, v]);
        }
        g(&repo, &["checkout", "-q", "--detach"]);
        fs::create_dir_all(d.join("bin")).unwrap();
        fs::write(d.join("bin/prog.exe"), "velho").unwrap();
        fs::write(d.join("bin/v.txt"), g(&repo, &["rev-parse", "HEAD"])).unwrap();
        let text = |p: PathBuf| p.to_string_lossy().into_owned();
        let b = Build { id: "prog".into(), name: "Prog".into(), exe: text(d.join("bin/prog.exe")), repo: text(repo), pacote: "prog".into(), version_file: text(d.join("bin/v.txt")), ..Default::default() };
        (d, b)
    }

    fn upstream(d: &Path, main: &str) {
        fs::write(d.join("origem/src/main.rs"), main).unwrap();
        g(&d.join("origem"), &["commit", "-qam", "dois"]);
    }

    fn run(d: &Path, b: &Build) -> Res<String> {
        update(b, &d.join("obra"), &d.join("patches"), &|_| {}, &|| false)
    }

    #[test]
    fn an_update_keeps_the_players_changes() {
        let (d, b) = scene("boa");
        let repo = d.join("copia");
        fs::write(repo.join("src/main.rs"), "fn main() {\n    println!(\"um\");\n}\n\n// fim meu\n").unwrap();
        fs::write(repo.join("src/meu.rs"), "// meu\n").unwrap();
        upstream(&d, "fn main() {\n    println!(\"dois\");\n}\n\n// fim\n");
        let v = run(&d, &b).unwrap();
        assert_eq!(v, g(&d.join("origem"), &["rev-parse", "HEAD"]));
        let out = Command::new(&b.exe).output().unwrap();
        assert_eq!(String::from_utf8_lossy(&out.stdout).trim(), "dois");
        let main = fs::read_to_string(repo.join("src/main.rs")).unwrap();
        assert!(main.contains("dois") && main.contains("fim meu"), "{main}");
        assert!(repo.join("src/meu.rs").exists());
        assert_eq!(g(&repo, &["stash", "list"]), "");
        assert_eq!(fs::read_dir(d.join("patches")).unwrap().count(), 1);
        // And back again.
        let l = older(&b);
        assert_eq!(l.len(), 1);
        back(&b, &l[0].file_name().unwrap().to_string_lossy()).unwrap();
        assert_eq!(fs::read_to_string(&b.exe).unwrap(), "velho");
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn a_change_that_does_not_fit_leaves_all_as_it_was() {
        let (d, b) = scene("conflito");
        let repo = d.join("copia");
        let mine = "fn main() {\n    println!(\"meu\");\n}\n\n// fim\n";
        fs::write(repo.join("src/main.rs"), mine).unwrap();
        fs::write(repo.join("src/meu.rs"), "// meu\n").unwrap();
        let before = g(&repo, &["rev-parse", "HEAD"]);
        upstream(&d, "fn main() {\n    println!(\"dois\");\n}\n\n// fim\n");
        assert!(run(&d, &b).unwrap_err().contains("não encaixam"));
        assert_eq!(g(&repo, &["rev-parse", "HEAD"]), before);
        assert_eq!(fs::read_to_string(repo.join("src/main.rs")).unwrap(), mine);
        assert_eq!(fs::read_to_string(repo.join("src/meu.rs")).unwrap(), "// meu\n");
        assert_eq!(g(&repo, &["stash", "list"]), "");
        assert_eq!(fs::read_to_string(&b.exe).unwrap(), "velho");
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn a_program_that_does_not_compile_is_not_installed() {
        let (d, b) = scene("quebrada");
        let repo = d.join("copia");
        fs::write(repo.join("src/meu.rs"), "// meu\n").unwrap();
        let before = g(&repo, &["rev-parse", "HEAD"]);
        upstream(&d, "fn main() { isto nao compila }\n");
        assert!(run(&d, &b).unwrap_err().contains("compilação falhou"));
        assert_eq!(g(&repo, &["rev-parse", "HEAD"]), before);
        assert!(repo.join("src/meu.rs").exists());
        assert_eq!(fs::read_to_string(&b.exe).unwrap(), "velho");
        fs::remove_dir_all(d).unwrap();
    }
}
