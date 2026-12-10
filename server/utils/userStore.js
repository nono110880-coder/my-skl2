const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const supabase = require('../config/db');

const LEGACY_USERS_FILE = path.resolve(__dirname, '../config/users.json');
const USERS_TABLE = 'app_users';

const VALID_PRODI_LIST = [
    'S1 Ekonomi Pembangunan',
    'S1 Ekonomi Syariah',
    'Magister Ilmu Ekonomi',
    'S3 Ilmu Ekonomi',
    'S1 Manajemen',
    'Manajemen Perusahaan',
    'Administrasi Keuangan',
    'Kesekretariatan',
    'Magister Manajemen',
    'S3 Ilmu Manajemen',
    'S1 Akuntansi',
    'D3 Akuntansi',
    'Magister Akuntansi',
    'S3 Ilmu Akuntansi'
];

const hashPassword = (password) => {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
    return `${salt}:${derived}`;
};

const verifyPassword = (password, storedHash) => {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, keyHex] = storedHash.split(':');
    const derivedBuf = crypto.scryptSync(String(password), salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derivedBuf.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, keyBuf);
};

const normalizeUnitProdi = (unitProdi) => {
    let rawList = [];
    if (Array.isArray(unitProdi)) {
        rawList = unitProdi;
    } else if (typeof unitProdi === 'string') {
        const trimmed = unitProdi.trim();
        if (trimmed) {
            rawList = trimmed.split(',');
        }
    }
    const seen = new Set();
    const result = [];
    for (const item of rawList) {
        const clean = String(item || '').trim();
        if (clean && !seen.has(clean)) {
            seen.add(clean);
            result.push(clean);
        }
    }
    return result;
};

const sanitizeUser = (user) => ({
    id: Number(user.id),
    username: user.username,
    nama: user.nama,
    nip: user.nip || '',
    jabatan: user.jabatan || '',
    unit_prodi: normalizeUnitProdi(user.unit_prodi),
    role: user.role,
    is_active: user.is_active !== false,
    created_at: user.created_at
});

const validateUnitProdi = (role, unitProdi) => {
    const normalized = normalizeUnitProdi(unitProdi);
    const invalid = normalized.filter(p => !VALID_PRODI_LIST.includes(p));
    if (invalid.length > 0) {
        throw new Error(`Program Studi tidak valid: ${invalid.join(', ')}`);
    }
    if (role === 'operator') {
        if (normalized.length === 0) {
            throw new Error('Akun Operator wajib memilih minimal 1 Program Studi yang valid.');
        }
        return normalized;
    }
    // Admin boleh kosong (akses semua prodi) atau memilih unit/prodi sebagai info profil
    return normalized;
};

const buildSeedUsers = () => {
    // Jika ada file users.json lokal dari instalasi sebelumnya, migrasi otomatis ke Supabase
    if (fs.existsSync(LEGACY_USERS_FILE)) {
        try {
            const raw = fs.readFileSync(LEGACY_USERS_FILE, 'utf8');
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed.map(u => {
                    const role = u.role === 'admin' ? 'admin' : 'operator';
                    const validProdi = normalizeUnitProdi(u.unit_prodi).filter(p => VALID_PRODI_LIST.includes(p));
                    return {
                        username: String(u.username || '').trim(),
                        nama: String(u.nama || u.username || 'Pengguna').trim(),
                        nip: String(u.nip || '').trim(),
                        jabatan: String(u.jabatan || '').trim(),
                        unit_prodi: role === 'operator'
                            ? (validProdi.length > 0 ? validProdi : ['S1 Manajemen'])
                            : validProdi,
                        role,
                        is_active: u.is_active !== false,
                        password_hash: u.password_hash || hashPassword('admin123'),
                        created_at: u.created_at || new Date().toISOString()
                    };
                }).filter(u => u.username);
            }
        } catch (err) {
            console.error('Gagal membaca legacy users.json untuk migrasi:', err.message);
        }
    }

    const defaultAdminUser = String(process.env.ADMIN_USERNAME || 'admin').trim();
    const defaultAdminPass = String(process.env.ADMIN_PASSWORD || 'admin123');

    return [
        {
            username: defaultAdminUser,
            nama: 'Administrator',
            nip: '',
            jabatan: 'Administrator Sistem',
            unit_prodi: [],
            role: 'admin',
            is_active: true,
            password_hash: hashPassword(defaultAdminPass),
            created_at: new Date().toISOString()
        },
        {
            username: 'operator',
            nama: 'Operator SKL',
            nip: '',
            jabatan: 'Staf Akademik Prodi',
            unit_prodi: ['S1 Manajemen'],
            role: 'operator',
            is_active: true,
            password_hash: hashPassword('operator123'),
            created_at: new Date().toISOString()
        }
    ];
};

const ensureInitialUsers = async () => {
    const { data, error } = await supabase
        .from(USERS_TABLE)
        .select('id')
        .limit(1);

    if (error) {
        console.error(
            `[userStore] Gagal mengakses tabel '${USERS_TABLE}' di Supabase:`,
            error.message,
            '\nPastikan Anda sudah menjalankan SQL dari file sql/schema.sql di Supabase SQL Editor.'
        );
        return false;
    }

    if (Array.isArray(data) && data.length > 0) {
        return true;
    }

    const seedUsers = buildSeedUsers();
    const { error: insertError } = await supabase
        .from(USERS_TABLE)
        .insert(seedUsers);

    if (insertError) {
        console.error(`[userStore] Gagal melakukan seeding awal ke '${USERS_TABLE}':`, insertError.message);
        return false;
    }

    console.log(`[userStore] Berhasil menginisialisasi ${seedUsers.length} akun awal ke Supabase (${USERS_TABLE}).`);
    return true;
};

const findByUsername = async (username) => {
    const target = String(username || '').trim();
    if (!target) return null;

    const { data, error } = await supabase
        .from(USERS_TABLE)
        .select('*')
        .ilike('username', target);

    if (error) throw new Error(error.message);
    if (!Array.isArray(data) || data.length === 0) return null;

    const exact = data.find(u => u.username.toLowerCase() === target.toLowerCase());
    return exact || null;
};

const findById = async (id) => {
    const numId = Number(id);
    if (!Number.isFinite(numId)) return null;

    const { data, error } = await supabase
        .from(USERS_TABLE)
        .select('*')
        .eq('id', numId)
        .maybeSingle();

    if (error) throw new Error(error.message);
    return data || null;
};

const listUsers = async () => {
    const { data, error } = await supabase
        .from(USERS_TABLE)
        .select('*')
        .order('id', { ascending: true });

    if (error) throw new Error(error.message);
    return (Array.isArray(data) ? data : []).map(sanitizeUser);
};

const createUser = async ({ username, nama, nip, jabatan, unit_prodi, password, role }) => {
    const cleanUsername = String(username || '').trim();
    const cleanNama = String(nama || '').trim();
    const cleanNip = String(nip || '').trim();
    const cleanJabatan = String(jabatan || '').trim();
    const cleanRole = role === 'admin' ? 'admin' : 'operator';

    if (!cleanUsername || !cleanNama || !password) {
        throw new Error('Username, nama, dan password wajib diisi.');
    }
    if (cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
        throw new Error('Username minimal 3 karakter dan tidak boleh mengandung spasi.');
    }
    if (String(password).length < 6) {
        throw new Error('Password minimal 6 karakter.');
    }

    const validatedProdi = validateUnitProdi(cleanRole, unit_prodi);

    const existing = await findByUsername(cleanUsername);
    if (existing) {
        throw new Error(`Username '${cleanUsername}' sudah digunakan.`);
    }

    const newUserPayload = {
        username: cleanUsername,
        nama: cleanNama,
        nip: cleanNip,
        jabatan: cleanJabatan,
        unit_prodi: validatedProdi,
        role: cleanRole,
        is_active: true,
        password_hash: hashPassword(password)
    };

    const { data, error } = await supabase
        .from(USERS_TABLE)
        .insert([newUserPayload])
        .select()
        .single();

    if (error) throw new Error(error.message);
    return sanitizeUser(data);
};

const updateUser = async (id, { nama, nip, jabatan, unit_prodi, role, is_active, password }, actorId) => {
    const target = await findById(id);
    if (!target) return null;

    const nextRole = role !== undefined ? (role === 'admin' ? 'admin' : 'operator') : target.role;
    const nextActive = is_active !== undefined ? Boolean(is_active) : target.is_active !== false;

    if (Number(actorId) === Number(target.id)) {
        if (nextRole !== 'admin') {
            throw new Error('Anda tidak dapat menurunkan role akun Anda sendiri.');
        }
        if (!nextActive) {
            throw new Error('Anda tidak dapat menonaktifkan akun Anda sendiri.');
        }
    }

    if (target.role === 'admin' && (nextRole !== 'admin' || !nextActive)) {
        const { data: otherAdmins, error: adminErr } = await supabase
            .from(USERS_TABLE)
            .select('id')
            .eq('role', 'admin')
            .eq('is_active', true)
            .neq('id', target.id);

        if (adminErr) throw new Error(adminErr.message);
        if (!otherAdmins || otherAdmins.length === 0) {
            throw new Error('Minimal harus ada 1 akun Admin yang aktif.');
        }
    }

    const nextProdiInput = unit_prodi !== undefined ? unit_prodi : target.unit_prodi;
    const validatedProdi = validateUnitProdi(nextRole, nextProdiInput);

    const updatePayload = {
        unit_prodi: validatedProdi,
        role: nextRole,
        is_active: nextActive
    };

    if (nama !== undefined && String(nama).trim()) {
        updatePayload.nama = String(nama).trim();
    }
    if (nip !== undefined) {
        updatePayload.nip = String(nip || '').trim();
    }
    if (jabatan !== undefined) {
        updatePayload.jabatan = String(jabatan || '').trim();
    }

    if (password && String(password).length > 0) {
        if (String(password).length < 6) {
            throw new Error('Password baru minimal 6 karakter.');
        }
        updatePayload.password_hash = hashPassword(password);
    }

    const { data, error } = await supabase
        .from(USERS_TABLE)
        .update(updatePayload)
        .eq('id', Number(target.id))
        .select()
        .single();

    if (error) throw new Error(error.message);
    return sanitizeUser(data);
};

const deleteUser = async (id, actorId) => {
    const target = await findById(id);
    if (!target) return null;

    if (Number(actorId) === Number(target.id)) {
        throw new Error('Anda tidak dapat menghapus akun Anda sendiri.');
    }

    if (target.role === 'admin') {
        const { data: otherAdmins, error: adminErr } = await supabase
            .from(USERS_TABLE)
            .select('id')
            .eq('role', 'admin')
            .eq('is_active', true)
            .neq('id', target.id);

        if (adminErr) throw new Error(adminErr.message);
        if (!otherAdmins || otherAdmins.length === 0) {
            throw new Error('Minimal harus ada 1 akun Admin yang aktif.');
        }
    }

    const { error } = await supabase
        .from(USERS_TABLE)
        .delete()
        .eq('id', Number(target.id));

    if (error) throw new Error(error.message);
    return sanitizeUser(target);
};

const changeOwnPassword = async (userId, currentPassword, newPassword) => {
    if (!currentPassword || !newPassword) {
        throw new Error('Password lama dan password baru wajib diisi.');
    }
    if (String(newPassword).length < 6) {
        throw new Error('Password baru minimal 6 karakter.');
    }

    const target = await findById(userId);
    if (!target) {
        throw new Error('Akun tidak ditemukan.');
    }

    if (!verifyPassword(currentPassword, target.password_hash)) {
        throw new Error('Password lama tidak sesuai.');
    }

    const { data, error } = await supabase
        .from(USERS_TABLE)
        .update({ password_hash: hashPassword(newPassword) })
        .eq('id', Number(target.id))
        .select()
        .single();

    if (error) throw new Error(error.message);
    return sanitizeUser(data);
};

module.exports = {
    VALID_PRODI_LIST,
    normalizeUnitProdi,
    ensureInitialUsers,
    ensureUsersFile: ensureInitialUsers,
    verifyPassword,
    sanitizeUser,
    findByUsername,
    findById,
    listUsers,
    createUser,
    updateUser,
    deleteUser,
    changeOwnPassword
};
