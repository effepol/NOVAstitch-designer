//! NOVAstitch (module 0, Architect rev 2018–2019): the computer, for the technical report after
//! «Ottimizza disegno» (technical builds only). The web view cannot see the processor's model or the real
//! memory; the app's main process reads them here. Either may be missing: the report then keeps what the
//! browser gives (hardwareConcurrency, deviceMemory, userAgent).

use serde::Serialize;

#[derive(Serialize, Default, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MachineInfo {
    /// The processor's model, as the system names it.
    pub cpu: Option<String>,
    /// The installed memory, in GB with one decimal.
    #[serde(rename = "memoryGB")]
    pub memory_gb: Option<f64>,
}

/// Bytes → GB with one decimal.
pub fn gb(bytes: u64) -> f64 {
    (bytes as f64 / (1024.0 * 1024.0 * 1024.0) * 10.0).round() / 10.0
}

/// The model from /proc/cpuinfo (`model name`, or `Hardware`/`Processor` on ARM).
pub fn cpu_from_cpuinfo(text: &str) -> Option<String> {
    ["model name", "Hardware", "Processor"].iter().find_map(|key| {
        text.lines().find_map(|l| {
            let (k, v) = l.split_once(':')?;
            (k.trim() == *key && !v.trim().is_empty()).then(|| v.trim().to_string())
        })
    })
}

/// The memory from /proc/meminfo (`MemTotal: … kB`).
pub fn memory_from_meminfo(text: &str) -> Option<f64> {
    let line = text.lines().find(|l| l.starts_with("MemTotal:"))?;
    let kb: u64 = line.split_whitespace().nth(1)?.parse().ok()?;
    Some(gb(kb * 1024))
}

#[cfg(target_os = "linux")]
fn read() -> MachineInfo {
    let read = |p: &str| std::fs::read_to_string(p).ok();
    MachineInfo {
        cpu: read("/proc/cpuinfo").as_deref().and_then(cpu_from_cpuinfo),
        memory_gb: read("/proc/meminfo").as_deref().and_then(memory_from_meminfo),
    }
}

#[cfg(windows)]
fn read() -> MachineInfo {
    use windows_sys::Win32::System::Registry::{RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ};
    use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};

    let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let key = wide(r"HARDWARE\DESCRIPTION\System\CentralProcessor\0");
    let value = wide("ProcessorNameString");
    let mut buf = [0u16; 256];
    let mut size = (buf.len() * 2) as u32;
    // SAFETY: the key and value names end with a zero; buf and size describe a writable buffer.
    let status = unsafe {
        RegGetValueW(HKEY_LOCAL_MACHINE, key.as_ptr(), value.as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), buf.as_mut_ptr().cast(), &mut size)
    };
    let cpu = (status == 0).then(|| {
        let n = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        String::from_utf16_lossy(&buf[..n]).trim().to_string()
    });

    let mut mem: MEMORYSTATUSEX = unsafe { std::mem::zeroed() };
    mem.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
    // SAFETY: mem is a MEMORYSTATUSEX with its length set, as the call requires.
    let memory_gb = (unsafe { GlobalMemoryStatusEx(&mut mem) } != 0).then(|| gb(mem.ullTotalPhys));

    MachineInfo { cpu: cpu.filter(|c| !c.is_empty()), memory_gb }
}

#[cfg(not(any(target_os = "linux", windows)))]
fn read() -> MachineInfo {
    MachineInfo::default()
}

/// The processor's model and the installed memory, for the technical report.
#[tauri::command]
pub fn nova_machine_info() -> MachineInfo {
    read()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cpuinfo_model() {
        let t = "processor\t: 0\nvendor_id\t: GenuineIntel\nmodel name\t: Intel(R) Core(TM) i7-8565U CPU @ 1.80GHz\n";
        assert_eq!(cpu_from_cpuinfo(t).as_deref(), Some("Intel(R) Core(TM) i7-8565U CPU @ 1.80GHz"));
        assert_eq!(cpu_from_cpuinfo("Hardware\t: BCM2835\n").as_deref(), Some("BCM2835"));
        assert_eq!(cpu_from_cpuinfo("processor\t: 0\n"), None);
    }

    #[test]
    fn meminfo_total() {
        assert_eq!(memory_from_meminfo("MemTotal:       16303780 kB\nMemFree: 1 kB\n"), Some(15.5));
        assert_eq!(memory_from_meminfo("MemFree: 1 kB\n"), None);
        assert_eq!(gb(8 * 1024 * 1024 * 1024), 8.0);
    }

    #[test]
    fn json_names() {
        let j = serde_json::to_string(&MachineInfo { cpu: Some("X".into()), memory_gb: Some(8.0) }).unwrap();
        assert_eq!(j, r#"{"cpu":"X","memoryGB":8.0}"#);
    }
}
