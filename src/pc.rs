//! The PC from the quick menu: where the sound goes, the microphone, the
//! power plan, and a time to turn it off.
use crate::{err, Res, CREATE_NO_WINDOW};
use serde_json::{json, Value};
use std::os::windows::process::CommandExt;
use std::process::Command;
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// The test copy reads the PC but changes nothing on it.
const TESTE: bool = option_env!("TAURI_CONFIG").is_some();

/// Windows' own sound devices, through PowerShell: it compiles the few COM
/// calls needed, and nothing has to be installed. ASCII only, for PowerShell 5.1.
const SOM: &str = r#"
param([string]$acao = 'listar', [string]$id = '')
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public struct PKey { public Guid f; public int p; }
[StructLayout(LayoutKind.Explicit)] public struct PVar { [FieldOffset(0)] public short vt; [FieldOffset(8)] public IntPtr p; [FieldOffset(16)] public IntPtr q; }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IEnum { [PreserveSig] int Endpoints(int flow, int mask, out ICol c); [PreserveSig] int Default(int flow, int role, out IDev d); }
[Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ICol { [PreserveSig] int Count(out int n); [PreserveSig] int Item(int i, out IDev d); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IDev { [PreserveSig] int Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); [PreserveSig] int Props(int access, out IProps s); [PreserveSig] int Id([MarshalAs(UnmanagedType.LPWStr)] out string id); }
[Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IProps { [PreserveSig] int Count(out int c); [PreserveSig] int At(int i, out PKey k); [PreserveSig] int Get(ref PKey k, out PVar v); }
[Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IPolicy { [PreserveSig] int a(); [PreserveSig] int b(); [PreserveSig] int c(); [PreserveSig] int d(); [PreserveSig] int e(); [PreserveSig] int f(); [PreserveSig] int g(); [PreserveSig] int h(); [PreserveSig] int i(); [PreserveSig] int j(); [PreserveSig] int SetDefault([MarshalAs(UnmanagedType.LPWStr)] string id, int role); }
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IVol { [PreserveSig] int a(); [PreserveSig] int b(); [PreserveSig] int c(); [PreserveSig] int d(); [PreserveSig] int e(); [PreserveSig] int f(); [PreserveSig] int g(); [PreserveSig] int h(); [PreserveSig] int i(); [PreserveSig] int j(); [PreserveSig] int k(); [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g); [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m); }
public static class Som {
  static IEnum E() { return (IEnum)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"))); }
  static string Nome(IDev d) {
    IProps s; d.Props(0, out s);
    PKey k = new PKey(); k.f = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"); k.p = 14;
    PVar v; s.Get(ref k, out v);
    return v.vt == 31 ? Marshal.PtrToStringUni(v.p) : "";
  }
  public static string Listar() {
    ICol c; E().Endpoints(0, 1, out c);
    IDev pd; string padrao = "";
    if (E().Default(0, 0, out pd) == 0) pd.Id(out padrao);
    int n; c.Count(out n);
    var sb = new System.Text.StringBuilder();
    for (int i = 0; i < n; i++) { IDev d; c.Item(i, out d); string id; d.Id(out id); sb.Append(id + "\t" + Nome(d) + "\t" + (id == padrao ? "1" : "0") + "\n"); }
    return sb.ToString();
  }
  public static void Usar(string id) {
    IPolicy p = (IPolicy)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")));
    for (int r = 0; r < 3; r++) p.SetDefault(id, r);
  }
  static IVol Mic() {
    IDev d; if (E().Default(1, 0, out d) != 0) return null;
    Guid g = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A"); object o; d.Activate(ref g, 23, IntPtr.Zero, out o);
    return (IVol)o;
  }
  public static string MicEstado() { IVol v = Mic(); if (v == null) return "nenhum"; bool m; v.GetMute(out m); return m ? "mudo" : "ligado"; }
  public static string MicTrocar() { IVol v = Mic(); if (v == null) return "nenhum"; bool m; v.GetMute(out m); Guid g = Guid.Empty; v.SetMute(!m, ref g); return m ? "ligado" : "mudo"; }
}
'@
switch ($acao) {
  'listar' { [Som]::Listar() }
  'usar' { [Som]::Usar($id) }
  'mic' { [Som]::MicEstado() }
  'mictrocar' { [Som]::MicTrocar() }
}
"#;

fn som(args: &[&str]) -> Res<String> {
    let f = std::env::temp_dir().join("qg-som.ps1");
    std::fs::write(&f, SOM).map_err(err)?;
    let out = Command::new("powershell")
        .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"])
        .arg(&f)
        .args(args)
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(err)?;
    if !out.status.success() {
        return Err("O Windows não respondeu sobre o som.".into());
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_owned())
}

/// The sound outputs, and the one in use. `usar` changes it.
#[tauri::command]
pub async fn saidas(usar: Option<String>) -> Res<Value> {
    if let Some(id) = usar.filter(|_| !TESTE) {
        som(&["usar", &id])?;
    }
    let list: Vec<Value> = som(&["listar"])?
        .lines()
        .filter_map(|l| {
            let mut p = l.split('\t');
            Some(json!({ "id": p.next()?, "nome": p.next()?, "atual": p.next()? == "1" }))
        })
        .collect();
    Ok(json!(list))
}

/// The microphone: "ligado", "mudo" or "nenhum". `trocar` mutes it or lets it speak.
#[tauri::command]
pub async fn microfone(trocar: bool) -> Res<String> {
    som(&[if trocar && !TESTE { "mictrocar" } else { "mic" }])
}

/// powercfg writes in the console's old code page: its accents, for Portuguese.
fn oem(b: &[u8]) -> String {
    b.iter()
        .map(|&c| match c {
            0x80 => 'Ç', 0x81 => 'ü', 0x82 => 'é', 0x83 => 'â', 0x85 => 'à', 0x87 => 'ç', 0x88 => 'ê', 0x90 => 'É', 0x93 => 'ô',
            0xA0 => 'á', 0xA1 => 'í', 0xA2 => 'ó', 0xA3 => 'ú', 0xB5 => 'Á', 0xC6 => 'ã', 0xC7 => 'Ã', 0xE4 => 'õ', 0xE0 => 'Ó',
            c if c < 0x80 => c as char,
            _ => '?',
        })
        .collect()
}

/// Windows' power plans, and the one in use. `usar` changes it.
#[tauri::command]
pub async fn plano(usar: Option<String>) -> Res<Value> {
    if let Some(g) = usar.filter(|_| !TESTE) {
        Command::new("powercfg").args(["/setactive", &g]).creation_flags(CREATE_NO_WINDOW).status().map_err(err)?;
    }
    let out = Command::new("powercfg").arg("/list").creation_flags(CREATE_NO_WINDOW).output().map_err(err)?;
    let list: Vec<Value> = oem(&out.stdout)
        .lines()
        .filter_map(|l| {
            let id = l.split_whitespace().find(|w| w.len() == 36 && w.matches('-').count() == 4)?;
            let nome = l.split_once('(')?.1.rsplit_once(')')?.0;
            Some(json!({ "id": id, "nome": nome, "atual": l.trim_end().ends_with('*') }))
        })
        .collect();
    Ok(json!(list))
}

/// When the PC turns off by itself, if it was asked to.
static ATE: Mutex<Option<Instant>> = Mutex::new(None);

/// Turns the PC off in so many minutes (0 lets it be), through Windows' own
/// shutdown, which warns before. Gives the minutes left.
#[tauri::command]
pub async fn desligar_em(minutos: Option<u64>) -> Res<u64> {
    if let Some(m) = minutos {
        let mut ate = ATE.lock().unwrap();
        if TESTE {
            let f = std::env::current_exe().map_err(err)?.with_file_name("energia-teste.txt");
            std::fs::write(f, format!("desligar em {m} min")).map_err(err)?;
        } else {
            if ate.is_some() {
                let _ = Command::new("shutdown").arg("/a").creation_flags(CREATE_NO_WINDOW).status();
            }
            if m > 0 {
                Command::new("shutdown").args(["/s", "/t", &(m * 60).to_string()]).creation_flags(CREATE_NO_WINDOW).status().map_err(err)?;
            }
        }
        *ate = (m > 0).then(|| Instant::now() + Duration::from_secs(m * 60));
    }
    let left = ATE.lock().unwrap().map_or(0, |t| t.saturating_duration_since(Instant::now()).as_secs().div_ceil(60));
    Ok(left)
}
