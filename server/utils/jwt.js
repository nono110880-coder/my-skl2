const crypto = require('crypto');

const base64url = (input) => {
    const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input);
    return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
};

const parseExpiresIn = (expiresIn) => {
    if (typeof expiresIn === 'number' && Number.isFinite(expiresIn)) {
        return Math.floor(expiresIn);
    }
    if (typeof expiresIn === 'string') {
        const match = expiresIn.trim().match(/^(\d+)([smhd])$/i);
        if (match) {
            const value = parseInt(match[1], 10);
            const unit = match[2].toLowerCase();
            const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
            return value * multipliers[unit];
        }
        const numeric = Number(expiresIn);
        if (Number.isFinite(numeric)) return Math.floor(numeric);
    }
    return null;
};

const sign = (payload, secret, options = {}) => {
    const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const now = Math.floor(Date.now() / 1000);
    const fullPayload = { ...payload, iat: now };

    if (options && options.expiresIn !== undefined) {
        const ttl = parseExpiresIn(options.expiresIn);
        if (ttl !== null) {
            fullPayload.exp = now + ttl;
        }
    }

    const payloadStr = base64url(JSON.stringify(fullPayload));
    const signature = crypto.createHmac('sha256', secret)
        .update(`${header}.${payloadStr}`)
        .digest('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
    return `${header}.${payloadStr}.${signature}`;
};

const verify = (token, secret) => {
    if (typeof token !== 'string') throw new Error('Invalid token');
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('Invalid token');

    const expectedSig = crypto.createHmac('sha256', secret)
        .update(`${parts[0]}.${parts[1]}`)
        .digest('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');

    const sigBuf = Buffer.from(parts[2]);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        throw new Error('Invalid signature');
    }

    const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));

    if (decoded.exp && Math.floor(Date.now() / 1000) >= decoded.exp) {
        throw new Error('Token expired');
    }

    return decoded;
};

module.exports = { sign, verify };
