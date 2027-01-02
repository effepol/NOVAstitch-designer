//! Tauri shell (desktop only: Windows, macOS, Linux). It hosts the editor UI
//! and the WebAssembly engine; native code adds file dialogs and filesystem
//! access, the files the app is opened with, and one window at a time.

use std::sync::Mutex;

mod nova_files;
// NOVAstitch module p (05/12): the assistant bridge
mod nova_ponte;
// NOVAstitch module p, phase 4 (07/12): the program's chat (models, key in the keychain)
mod nova_chat;
// NOVAstitch (module 0, rev 2018): the computer for the technical report
mod nova_machine;


/// Files waiting to be opened by the editor: the ones Filum was started
/// with ("Open with Filum" or a double-click on Windows and Linux), and on
/// macOS the ones the system hands over, at launch or while it runs.
struct OpenQueue(Mutex<Vec<String>>);

/// Takes the files waiting to be opened (each one is returned once).
#[tauri::command]
fn startup_files(app: tauri::AppHandle, queue: tauri::State<OpenQueue>) -> Vec<String> {
    let files = std::mem::take(&mut *queue.0.lock().unwrap());
    // NOVAstitch: a project opened with the app is chosen by the user, as one
    // picked in a dialog: it can be saved in place (nova_files)
    use tauri_plugin_fs::FsExt;
    for f in &files {
        let _ = app.fs_scope().allow_file(f);
    }
    files
}

/// The files among command-line arguments (a file name that isn't valid
/// Unicode is passed on as well as it can be, rather than stopping the start).
fn files_in<I: IntoIterator<Item = std::ffi::OsString>>(args: I) -> Vec<String> {
    args.into_iter()
        .skip(1)
        .filter(|a| !a.to_string_lossy().starts_with('-') && std::path::Path::new(a).is_file())
        .map(|a| a.to_string_lossy().into_owned())
        .collect()
}

fn launch_files() -> Vec<String> {
    files_in(std::env::args_os())
}

pub fn run() {
    let app = tauri::Builder::default()
        // one Filum at a time: a file opened while it runs goes to the open
        // window (two windows would share, and overwrite, one autosave)
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            use tauri::{Emitter, Manager};
            let paths = files_in(argv.into_iter().map(std::ffi::OsString::from));
            if !paths.is_empty() {
                app.state::<OpenQueue>().0.lock().unwrap().extend(paths);
                let _ = app.emit("open-files", ());
            }
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .manage(OpenQueue(Mutex::new(launch_files())))
        // NOVAstitch (module 0, contract rev 2155/2208): the window opens maximized, the Windows
        // taskbar in sight. Without its frame (`decorations: false`) Windows does not keep
        // `maximized` from the configuration and shows it at 1440 × 900: so it starts hidden,
        // is maximized here and only then shown.
        // NOVAstitch (module 0, 17/12): the ONLY .setup() of the Builder. Tauri keeps just the last
        // .setup() given, so a second one would leave the window hidden (build 0.7.0-ottimizza.2):
        // the window is shown first, then module p's assistant bridge starts (05/12: it keeps its
        // state and closes with the window); the window is shown even when the bridge fails.
        .setup(|app| {
            use tauri::Manager;
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.maximize();
                let _ = w.show();
                let _ = w.set_focus();
            }
            nova_ponte::init(app)
        })
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        // NOVAstitch module p, phase 4 (07/12): the chat's HTTP client
        .manage(nova_chat::state())
        .invoke_handler(tauri::generate_handler![
            startup_files,
            nova_files::nova_project_write,
            nova_files::nova_project_read,
            nova_files::nova_project_rename,
            nova_files::nova_project_remove,
            nova_files::nova_project_list,
            nova_files::nova_project_write_new,
            nova_ponte::nova_ponte_start,
            nova_ponte::nova_ponte_stop,
            nova_ponte::nova_ponte_reply,
            nova_ponte::nova_ponte_cli_path,
            nova_chat::nova_chat_key_has,
            nova_chat::nova_chat_key_set,
            nova_chat::nova_chat_key_forget,
            nova_chat::nova_chat_models,
            nova_chat::nova_chat_try,
            nova_chat::nova_chat_turn,
            nova_machine::nova_machine_info
        ])
        .build(tauri::generate_context!())
        .expect("error while running Filum");
    app.run(|_app, _event| {
        // macOS passes opened files as an event, not as arguments
        #[cfg(any(target_os = "macos", target_os = "ios", target_os = "android"))]
        if let tauri::RunEvent::Opened { urls } = _event {
            use tauri::{Emitter, Manager};
            let paths: Vec<String> = urls
                .iter()
                .filter_map(|u| u.to_file_path().ok())
                .map(|p| p.to_string_lossy().into_owned())
                .collect();
            if !paths.is_empty() {
                _app.state::<OpenQueue>().0.lock().unwrap().extend(paths);
                let _ = _app.emit("open-files", ());
            }
        }
    });
}
