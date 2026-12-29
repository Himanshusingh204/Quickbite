/** Makes the certificate that lets phones on the same Wi-Fi use https. Run again if this computer's address changes. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

const openssl = ['openssl', 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe'].find(cmd => {
  try { execFileSync(cmd, ['version'], { stdio: 'ignore' }); return true; } catch { return false; }
});
if (!openssl) throw new Error('OpenSSL was not found. It comes with Git for Windows.');
const addresses = Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).map(a => `IP:${a.address}`);
fs.mkdirSync('data/tls', { recursive: true });
execFileSync(openssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-keyout', 'data/tls/key.pem', '-out', 'data/tls/cert.pem',
  '-subj', '/CN=Restaurant menu (this computer)', '-addext', `subjectAltName=DNS:localhost,IP:127.0.0.1,${addresses.join(',')}`,
  '-addext', 'extendedKeyUsage=serverAuth'], { stdio: 'ignore' });
console.log('Certificate made for', addresses.join(', '), '- restart the server.');
