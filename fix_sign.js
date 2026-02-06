import { spawn } from 'child_process';
import fs from 'fs';

const originalKeyPath = 'c:/Users/puven/.tauri/venscribe.key';
const fileToSign = 'src-tauri/target/release/bundle/msi/Venscribe_10.5.1_x64_en-US.msi.zip';
const password = '112300';
const fixedKeyPath = 'fixed.key';

try {
    // Read the file which is base64 encoded
    const b64 = fs.readFileSync(originalKeyPath, 'utf8').trim();

    // Decode base64 to get the text content (Minisign format)
    const decoded = Buffer.from(b64, 'base64').toString('utf8');

    // Split into lines to extract the secret key part
    const lines = decoded.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    // Line 0: untrusted comment: ...
    // Line 1: <base64 secret key>
    const secretLine = lines[1];

    if (!secretLine || secretLine.length < 50) {
        console.error('Secret line invalid: ' + secretLine);
        process.exit(1);
    }

    console.log('Secret length: ' + secretLine.length);

    // Reconstruct valid key file for Tauri signer
    const fixedContent = 'untrusted comment: minisign secret key\n' + secretLine;
    fs.writeFileSync(fixedKeyPath, fixedContent);

    // Sign using the fixed key file
    const child = spawn('npx', ['tauri', 'signer', 'sign', '-k', fixedKeyPath, fileToSign], {
        env: {
            ...process.env,
            TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password
        },
        shell: true
    });

    child.stdout.on('data', (data) => {
        process.stdout.write(data);
        fs.appendFileSync('success_sig.txt', data);
    });

    child.stderr.on('data', d => process.stderr.write(d));

    child.on('close', code => console.log('Exit: ' + code));

} catch (e) {
    console.error(e);
}
