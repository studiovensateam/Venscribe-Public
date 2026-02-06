import { spawn } from 'child_process';
import fs from 'fs';

const fileToSign = 'src-tauri/target/release/bundle/msi/Venscribe_10.5.1_x64_en-US.msi.zip';
const keyPath = 'c:/Users/puven/.tauri/venscribe.key';
const password = '112300';

function sign() {
    // Read the key file which is base64 encoded minisign format
    const b64 = fs.readFileSync(keyPath, 'utf8').trim();
    const decoded = Buffer.from(b64, 'base64').toString('utf8');
    const lines = decoded.split('\n');
    const secretKey = lines[1].trim(); // The raw secret part

    console.log('Signing with raw secret...');

    const child = spawn('npx', ['tauri', 'signer', 'sign', '-k', secretKey, fileToSign], {
        env: {
            ...process.env,
            TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password
        },
        shell: true
    });

    child.stdout.on('data', (data) => {
        process.stdout.write(data);
        fs.appendFileSync('v1051_sig_final_v2.txt', data);
    });

    child.stderr.on('data', (data) => {
        process.stderr.write(data);
    });

    child.on('close', (code) => {
        console.log('Finished with code: ' + code);
    });
}

sign();
