//! Text protocol for the WebAssembly trace viewer.
use super::{Meter, Program, Result};
#[cfg(target_arch = "wasm32")]
use std::ffi::{CStr, CString, c_char};

pub fn dispatch(s: &str) -> Result<String> {
    let body = s.strip_prefix("explore ").ok_or("expected explore")?;
    explore(body)
}
#[cfg(target_arch = "wasm32")]
/// # Safety
/// The caller passes a valid zero-terminated string and frees the result once via rv_free.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rv_request(ptr: *const c_char) -> *mut c_char {
    let response = std::panic::catch_unwind(|| {
        let s = unsafe { CStr::from_ptr(ptr) }
            .to_str()
            .map_err(|e| e.to_string())?;
        dispatch(s)
    })
    .unwrap_or_else(|_| Err("runtime failure".into()))
    .unwrap_or_else(|e| format!("!{e}"));
    CString::new(response).unwrap_or_default().into_raw()
}
#[cfg(target_arch = "wasm32")]
/// # Safety
/// Accepts only a live pointer returned by rv_request.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rv_free(ptr: *mut c_char) {
    drop(unsafe { CString::from_raw(ptr) })
}

fn explore(body: &str) -> Result<String> {
    let (entry, source) = body.split_once('\n').ok_or("missing input")?;
    let mut words = entry.split_whitespace();
    let name = words.next().ok_or("choose a function")?;
    let args = words
        .map(|s| {
            if let Some(h) = s.strip_prefix("0x") {
                u32::from_str_radix(h, 16)
            } else {
                s.parse::<u32>()
            }
            .map_err(|_| format!("invalid u32 argument: {s}"))
        })
        .collect::<Result<Vec<_>>>()?;
    let p = Program::compile(source)?;
    let mut meter = Meter {
        trace: Some(String::new()),
        ..Meter::default()
    };
    let value = p.run(name, &args, &mut meter)?;
    Ok(format!(
        "{} {} {}\n{}\n---\n{}",
        value,
        meter.instructions,
        meter.calls,
        p.dump(),
        meter.trace.unwrap_or_default()
    ))
}

#[cfg(target_arch = "wasm32")]
#[unsafe(no_mangle)]
pub extern "C" fn rv_buf(size: usize) -> *mut c_char {
    if size > 1_048_576 {
        return std::ptr::null_mut();
    }
    CString::new(vec![1; size]).unwrap_or_default().into_raw()
}
