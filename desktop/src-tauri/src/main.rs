#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::io::Write;
use std::net::{IpAddr, SocketAddr, TcpStream};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

/// Security guard: thermal printing is ONLY allowed on loopback or private RFC-1918 LAN IPs.
fn is_private_lan_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => v4.is_loopback() || v4.is_private(),
        IpAddr::V6(v6) => v6.is_loopback(),
    }
}

/// Returns basic desktop host metadata for diagnostics in the owner dashboard.
#[tauri::command]
fn get_app_info() -> serde_json::Value {
    serde_json::json!({
        "name": "Jhatpat Bites HQ",
        "version": env!("CARGO_PKG_VERSION"),
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH
    })
}

/// Sends raw ESC/POS bytes to a restaurant LAN thermal printer on port 9100 (or custom port).
#[tauri::command]
fn print_escpos_tcp(host: String, port: u16, payload: Vec<u8>) -> Result<String, String> {
    let ip: IpAddr = host
        .parse()
        .map_err(|_| "Printer IP must be a valid local IPv4 address (e.g. 192.168.1.50).".to_string())?;
    if !is_private_lan_ip(ip) {
        return Err("Refused: printers must be on the restaurant private LAN.".to_string());
    }
    if payload.is_empty() || payload.len() > 256_000 {
        return Err("Invalid print payload size.".to_string());
    }
    let addr = SocketAddr::new(ip, if port == 0 { 9100 } else { port });
    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(3))
        .map_err(|e| format!("Could not reach printer {addr}: {e}"))?;
    stream.set_write_timeout(Some(Duration::from_secs(5))).ok();
    stream
        .write_all(&payload)
        .map_err(|e| format!("Print write failed: {e}"))?;
    stream.flush().ok();
    Ok(format!("Sent {} bytes to {addr}", payload.len()))
}

/// Standard ESC/POS RJ11 cash-drawer pulse command (pin 2).
#[tauri::command]
fn kick_cash_drawer(host: String, port: u16) -> Result<String, String> {
    let pulse: Vec<u8> = vec![0x1B, 0x70, 0x00, 0x19, 0xFA];
    print_escpos_tcp(host, port, pulse)
}

fn focus_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let open_item = MenuItem::with_id(app, "open", "Open Dashboard", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Jhatpat Bites HQ")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => focus_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        focus_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            tray_builder.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            print_escpos_tcp,
            kick_cash_drawer
        ])
        .run(tauri::generate_context!())
        .expect("error while running Jhatpat Bites HQ");
}
