import { spawn } from 'node:child_process';
import { startPostsApiServer } from './posts-api.mjs';

const apiServer = startPostsApiServer(3001);

const ngArgs = [
  'ng',
  'serve',
  '--host',
  '0.0.0.0',
  '--port',
  '3000',
  '--disable-host-check',
  '--live-reload=false',
  '--proxy-config',
  'proxy.conf.json',
];

const ngProcess = spawn('npx', ngArgs, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

function shutdown(signal) {
  apiServer.close();
  if (!ngProcess.killed) {
    ngProcess.kill(signal);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

ngProcess.on('exit', (code) => {
  apiServer.close();
  process.exit(code ?? 0);
});
