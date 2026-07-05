const ports = process.argv.slice(2).map(Number).filter(Boolean);
if (ports.length === 0) ports.push(3001, 5173);

const isWin = process.platform === 'win32';

function killPort(port) {
  const { execSync } = require('node:child_process');
  try {
    if (isWin) {
      const out = execSync(`netstat -ano | findstr :${port}`, { encoding: 'utf8' });
      const pids = new Set();
      for (const line of out.split('\n')) {
        if (!line.includes('LISTENING')) continue;
        const pid = line.trim().split(/\s+/).pop();
        if (pid && pid !== '0') pids.add(pid);
      }
      for (const pid of pids) {
        try {
          execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
          console.log(`  ✓ Freed port ${port} (PID ${pid})`);
        } catch {
          // already gone
        }
      }
    } else {
      execSync(`lsof -ti:${port} | xargs kill -9 2>/dev/null`, { stdio: 'ignore', shell: true });
      console.log(`  ✓ Freed port ${port}`);
    }
  } catch {
    // port not in use
  }
}

console.log('Checking dev ports...');
for (const port of ports) {
  killPort(port);
}
console.log('Ports ready.\n');
