// Picks the port start-local.bat uses. Prints "running <port>" when Fright Keys already answers on a port, else "free <port>":
// 3261 first, then the next free one, so another local game or test server sitting on 3261 never gets opened as Fright Keys.
// No dependencies (runs before npm install).
import net from 'node:net';

const BASE = 3261;
const LAST = 3267; // 3268 is the test suite's port

const isOurs = async (port) => {
    try {
        const r = await fetch(`http://localhost:${port}/health`, { signal: AbortSignal.timeout(1500) });
        return (await r.json()).game === 'fright-keys';
    } catch (e) {
        return false;
    }
};
const isFree = (port) => new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port);
});

for (let port = BASE; port <= LAST; port++) {
    if (await isOurs(port)) { console.log('running', port); process.exit(0); }
    if (await isFree(port)) { console.log('free', port); process.exit(0); }
}
console.log('none', BASE);
process.exit(1);
