use minisign::{SecretKey, sign};
use std::env;
use std::fs;
use std::io::Cursor;

fn main() {
    let args: Vec<String> = env::args().collect();
    if args.len() < 3 {
        eprintln!("Usage: signer <key_file> <target_file> [password]");
        std::process::exit(1);
    }

    let key_path = &args[1];
    let target_path = &args[2];
    let password = if args.len() > 3 { Some(args[3].clone()) } else { None };

    // 1. Load Secret Key
    let secret_key = SecretKey::from_file(key_path, password)
        .expect("Failed to load secret key");

    // 2. Read Data
    let data = fs::read(target_path).expect("Failed to read target file");
    let reader = Cursor::new(&data);

    // 3. Sign
    let signature_box = sign(None, &secret_key, reader, None, None)
        .expect("Failed to sign data");

    // 4. Output
    let sig_string = signature_box.to_string();
    println!("{}", sig_string);
    
    // Write to file
    let sig_path = format!("{}.sig", target_path);
    fs::write(&sig_path, &sig_string).expect("Failed to write .sig file");
    eprintln!("Signature written to {}", sig_path);
}
