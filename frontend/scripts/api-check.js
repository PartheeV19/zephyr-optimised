/* eslint-disable no-console */
const apiBase = process.env.API_URL || process.env.VITE_API_URL || 'http://localhost:3001';

async function pingHealth() {
  const url = new URL('/api/health', apiBase).toString();
  console.log(`Checking backend health: ${url}`);

  const res = await fetch(url, { method: 'GET' });

  if (!res.ok) {
    throw new Error(`Health check failed; status ${res.status}`);
  }

  const body = await res.json();
  if (body.status !== 'ok') {
    throw new Error(`Unexpected payload: ${JSON.stringify(body)}`);
  }

  console.log('✅ Backend health check passed');
}

async function run() {
  try {
    await pingHealth();
    console.log('✅ All tests passed. Backend is wired and responsive.');
    process.exit(0);
  } catch (err) {
    console.error('❌ API test failed:', err);
    process.exit(1);
  }
}

run();
