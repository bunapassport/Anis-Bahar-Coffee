const fs = require('fs');
const path = require('path');

const BUNDLED_DATA_FILE = path.join(__dirname, '..', 'data', 'site-data.json');
const TMP_DATA_FILE = '/tmp/anis-site-data.json';
const IS_VERCEL = Boolean(process.env.VERCEL);
const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KV_KEY = 'anis_bahar_site_data';

const SECTION_KEYS = new Set([
  'hero',
  'company',
  'journey',
  'farm',
  'processing',
  'quality',
  'cupping',
  'lotsSection',
  'trade',
  'journal',
  'cta'
]);

function readBundled() {
  const raw = fs.readFileSync(BUNDLED_DATA_FILE, 'utf-8');
  return JSON.parse(raw);
}

async function readData() {
  if (KV_URL && KV_TOKEN) {
    try {
      const res = await fetch(`${KV_URL}/get/${KV_KEY}`, {
        headers: { Authorization: `Bearer ${KV_TOKEN}` }
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload && payload.result) {
          return typeof payload.result === 'string' ? JSON.parse(payload.result) : payload.result;
        }
      }
    } catch (err) {
      console.error('KV read fallback to bundled:', err.message);
    }
  }

  try {
    if (IS_VERCEL) {
      if (fs.existsSync(TMP_DATA_FILE)) {
        return JSON.parse(fs.readFileSync(TMP_DATA_FILE, 'utf-8'));
      }
      return readBundled();
    }
    return readBundled();
  } catch (err) {
    console.error('Error reading site-data:', err);
    return null;
  }
}

async function writeData(data) {
  if (KV_URL && KV_TOKEN) {
    try {
      const res = await fetch(`${KV_URL}/set/${KV_KEY}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${KV_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(JSON.stringify(data))
      });
      if (res.ok) return true;
    } catch (err) {
      console.error('KV write error:', err.message);
    }
  }

  try {
    if (IS_VERCEL) {
      fs.writeFileSync(TMP_DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    }
    const dir = path.dirname(BUNDLED_DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(BUNDLED_DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing site-data:', err);
    return false;
  }
}

function getStorageMode() {
  if (KV_URL && KV_TOKEN) return 'vercel-kv';
  if (IS_VERCEL) return 'vercel-tmp';
  return 'local-file';
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 4 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleApiRequest(req, res, pathname) {
  const method = req.method.toUpperCase();

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return true;
  }

  try {
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, {
        status: 'ok',
        storage: getStorageMode(),
        timestamp: new Date().toISOString()
      });
    }

    if (pathname === '/api/content' && method === 'GET') {
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read content data' });
      return sendJson(res, 200, data);
    }

    if (pathname === '/api/content' && method === 'PUT') {
      const body = await parseBody(req);
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read content data' });
      for (const key of SECTION_KEYS) {
        if (body[key] && typeof body[key] === 'object') {
          data[key] = { ...(data[key] || {}), ...body[key] };
        }
      }
      if (!(await writeData(data))) return sendJson(res, 500, { error: 'Failed to save content' });
      return sendJson(res, 200, { success: true, data });
    }

    if (pathname === '/api/content/hero/badges' && method === 'PUT') {
      const body = await parseBody(req);
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read content data' });
      if (!Array.isArray(body.badges)) return sendJson(res, 400, { error: 'Invalid badges array' });
      data.hero.badges = body.badges;
      if (!(await writeData(data))) return sendJson(res, 500, { error: 'Failed to save badges' });
      return sendJson(res, 200, { success: true, badges: data.hero.badges });
    }

    if (pathname.startsWith('/api/content/') && method === 'PUT') {
      const sectionKey = pathname.slice('/api/content/'.length);
      if (SECTION_KEYS.has(sectionKey)) {
        const body = await parseBody(req);
        const data = await readData();
        if (!data) return sendJson(res, 500, { error: 'Failed to read content data' });
        data[sectionKey] = { ...(data[sectionKey] || {}), ...body };
        if (!(await writeData(data))) {
          return sendJson(res, 500, { error: `Failed to save ${sectionKey} updates` });
        }
        return sendJson(res, 200, { success: true, [sectionKey]: data[sectionKey] });
      }
    }

    if (pathname === '/api/lots' && method === 'GET') {
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read lots' });
      return sendJson(res, 200, data.lots || []);
    }

    if (pathname === '/api/lots' && method === 'POST') {
      const body = await parseBody(req);
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read lots' });
      if (!Array.isArray(data.lots)) data.lots = [];

      let nextNum = data.lots.length + 1;
      const existingIds = new Set(data.lots.map((l) => l.id));
      while (existingIds.has('AB-' + String(nextNum).padStart(2, '0'))) nextNum++;
      const id = body.id || 'AB-' + String(nextNum).padStart(2, '0');

      const newLot = {
        id,
        ref: body.ref || `LOT REF: ${id}`,
        status: body.status || 'Sample Ready',
        name: body.name || 'New Specialty Lot',
        details: body.details || 'Ethiopian Origin',
        process: body.process || 'Fully Washed',
        crop: body.crop || '2026 / 2027 Crop',
        packaging: body.packaging || '60kg GrainPro + Jute',
        spec: body.spec || 'Moisture 11.0% | Screen 15+',
        image:
          body.image ||
          'https://lh3.googleusercontent.com/aida-public/AB6AXuCQx4RLz_0Ep8zQqOM4rgMwGraoaZzmdpOmAlTrswtupgFzMKYAo5Ebs3MwCeHiGnVKdLPFYVjZByjN-vNrxl_OqqhjJpaNq1XDJOERIh-8AROEVOdzJVYYuBiNs_EWHzT1kPurSdAQnwoMjjRbwK_p1fBSpk8yDQEflGgjsh-RjMjn1Y7DBY9IfzAVkQ6GPP6Th3IQq4Z1uWwAEB9G4zruHRbpgjPIlJc74SIixq-0'
      };

      data.lots.push(newLot);
      if (!(await writeData(data))) return sendJson(res, 500, { error: 'Failed to save new lot' });
      return sendJson(res, 201, newLot);
    }

    if (pathname.startsWith('/api/lots/')) {
      const lotId = decodeURIComponent(pathname.slice('/api/lots/'.length));
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read lots' });

      if (method === 'PUT') {
        const body = await parseBody(req);
        const index = (data.lots || []).findIndex((l) => l.id === lotId);
        if (index === -1) return sendJson(res, 404, { error: 'Lot not found' });
        data.lots[index] = { ...data.lots[index], ...body };
        if (!(await writeData(data))) return sendJson(res, 500, { error: 'Failed to update lot' });
        return sendJson(res, 200, data.lots[index]);
      }

      if (method === 'DELETE') {
        const prevLen = (data.lots || []).length;
        data.lots = (data.lots || []).filter((l) => l.id !== lotId);
        if (data.lots.length === prevLen) return sendJson(res, 404, { error: 'Lot not found' });
        if (!(await writeData(data))) return sendJson(res, 500, { error: 'Failed to delete lot' });
        return sendJson(res, 200, { success: true, id: lotId });
      }
    }

    if (pathname === '/api/inquiries' && method === 'GET') {
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read data' });
      return sendJson(res, 200, data.inquiries || []);
    }

    if (pathname === '/api/inquiries' && method === 'POST') {
      const body = await parseBody(req);
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read data' });

      if (!body.name || !body.email) {
        return sendJson(res, 400, { error: 'Name and email are required' });
      }

      const inquiry = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        name: String(body.name).trim(),
        email: String(body.email).trim(),
        company: String(body.company || '').trim(),
        type: body.type || 'quote',
        lotRef: body.lotRef || 'General',
        message: String(body.message || '').trim()
      };

      if (!Array.isArray(data.inquiries)) data.inquiries = [];
      data.inquiries.unshift(inquiry);
      if (!(await writeData(data)))
        return sendJson(res, 500, { error: 'Failed to record inquiry' });
      return sendJson(res, 201, { success: true, inquiry });
    }

    if (pathname.startsWith('/api/inquiries/') && method === 'DELETE') {
      const id = decodeURIComponent(pathname.slice('/api/inquiries/'.length));
      const data = await readData();
      if (!data) return sendJson(res, 500, { error: 'Failed to read data' });
      data.inquiries = (data.inquiries || []).filter((inq) => inq.id !== id);
      if (!(await writeData(data)))
        return sendJson(res, 500, { error: 'Failed to delete inquiry' });
      return sendJson(res, 200, { success: true, id });
    }

    return sendJson(res, 404, { error: 'API endpoint not found' });
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Bad request' });
  }
}

module.exports = { handleApiRequest };
