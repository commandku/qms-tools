// QMS Testnet checker. No dependencies, needs Node 18 or newer.
// Usage: node check.js 0xYourAddress
const RPC = 'https://rpc.testnet.qms.finance';
const ANIME = '0x245d8392b88EC3E495fb675549C6A37401c31e9f';
const POOL = '0x6B872907402B834D19dfA73AD91080932A4207d3';
const WQMS = '0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34';

async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return json.result;
}

function padAddress(addr) {
  return addr.toLowerCase().replace('0x', '').padStart(64, '0');
}

async function erc20Balance(token, owner) {
  const data = '0x70a08231' + padAddress(owner);
  const out = await rpc('eth_call', [{ to: token, data }, 'latest']);
  return BigInt(out);
}

async function poolReserves() {
  const out = await rpc('eth_call', [{ to: POOL, data: '0x0902f1ac' }, 'latest']);
  const hex = out.replace('0x', '');
  const r0 = BigInt('0x' + hex.slice(0, 64));
  const r1 = BigInt('0x' + hex.slice(64, 128));
  const t0out = await rpc('eth_call', [{ to: POOL, data: '0x0dfe1681' }, 'latest']);
  const token0 = '0x' + t0out.slice(-40);
  const qmsIs0 = token0.toLowerCase() === WQMS.toLowerCase();
  return { qms: qmsIs0 ? r0 : r1, anime: qmsIs0 ? r1 : r0 };
}

function fmt(wei) {
  return (Number(wei) / 1e18).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

async function main() {
  const addr = process.argv[2];
  const block = await rpc('eth_blockNumber', []);
  console.log('QMS Testnet block', parseInt(block, 16));
  const { qms, anime } = await poolReserves();
  console.log('ANIME pool:', fmt(qms), 'QMS and', fmt(anime), 'ANIME');
  console.log('Rate: 1 QMS =', Math.round(Number(anime) / Number(qms)).toLocaleString('en-US'), 'ANIME');
  if (addr) {
    const bal = await rpc('eth_getBalance', [addr, 'latest']);
    console.log(addr, 'holds', fmt(BigInt(bal)), 'QMS');
    console.log(addr, 'holds', fmt(await erc20Balance(ANIME, addr)), 'ANIME');
  } else {
    console.log('Tip: pass an address to check balances, node check.js 0x...');
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
