import { spawn } from 'child_process';
import fs from 'fs';

// Decodes the minisign private key file (Line 1: comment, Line 2: base64 secret)
const keyFileContent = fs.readFileSync('c:/Users/puven/.tauri/venscribe.key', 'utf8').trim();

// The file itself might be base64 encoded or might be direct text
// In step 7384, we saw it starts with dW50cnVzdGVk... which is base64 for "untrusted comment..."
const decoded = Buffer.from(keyFileContent, 'base64').toString('utf8');
const lines = decoded.split('\n');
const rawSecret = lines[1].trim();

const password = '112300';
const fileToSign = 'src-tauri/target/release/bundle/msi/Venscribe_10.5.1_x64_en-US.msi.zip';

console.log('Signing with raw secret key...');

const child = spawn('npx', ['tauri', 'signer', 'sign', '-k', rawSecret, fileToSign], {
    env: {
        ...process.env,
        TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password
    },
    shell: true
});

child.stdout.on('data', (data) => {
    process.stdout.write(data);
    fs.appendFileSync('final_sig_v1051.txt', data);
});

child.stderr.on('data', (data) => {
    process.stderr.write(data);
});

child.on('close', (code) => {
    console.log('Done with code ' + code);
});
