const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

const options = {};

// Fallback untuk Node.js <= 20 yang belum memiliki native global WebSocket
if (typeof globalThis.WebSocket === 'undefined') {
    try {
        const WebSocketImpl = require('ws');
        options.realtime = { transport: WebSocketImpl };
    } catch (err) {
        console.warn('[db] Paket ws tidak ditemukan untuk fallback WebSocket:', err.message);
    }
}

const supabase = createClient(supabaseUrl, supabaseKey, options);
module.exports = supabase;
