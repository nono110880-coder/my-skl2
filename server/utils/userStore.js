const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const USERS_FILE = path.resolve(__dirname, '../config/users.json');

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
    id: user.id,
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

const ensureUsersFile = () => {
    if (!fs.existsSync(USERS_FILE)) {
        const defaultAdminUser = process.env.ADMIN_USERNAME || 'admin';
        const defaultAdminPass = process.env.ADMIN_PASSWORD || 'admin123';

        const initialUsers = [
            {
                id: 1,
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
                id: 2,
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

        fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
        fs.writeFileSync(USERS_FILE, JSON.stringify(initialUsers, null, 2), 'utf8');
        return;
    }

    // Migrasi ringan jika file lama belum memiliki field nip/jabatan/unit_prodi
    try {
        const raw = fs.readFileSync(USERS_FILE, 'utf8');
        const users = JSON.parse(raw);
        if (Array.isArray(users)) {
            let changed = false;
            users.forEach(u => {
                if (u.nip === undefined) { u.nip = ''; changed = true; }
                if (u.jabatan === undefined) { u.jabatan = ''; changed = true; }
                const normalizedProdi = normalizeUnitProdi(u.unit_prodi).filter(p => VALID_PRODI_LIST.includes(p));
                if (!Array.isArray(u.unit_prodi)) {
                    u.unit_prodi = u.role === 'operator'
                        ? (normalizedProdi.length > 0 ? normalizedProdi : ['S1 Manajemen'])
                        : normalizedProdi;
                    changed = true;
                } else if (u.role === 'operator' && normalizedProdi.length === 0) {
                    u.unit_prodi = ['S1 Manajemen'];
                    changed = true;
                } else if (normalizedProdi.length !== u.unit_prodi.length) {
                    u.unit_prodi = normalizedProdi;
                    changed = true;
                }
            });
            if (changed) {
                fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
            }
        }
    } catch (err) {
        console.error('Gagal migrasi users.json:', err.message);
    }
};

const readUsers = () => {
    ensureUsersFile();
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
};

const writeUsers = (users) => {
    fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
};

const findByUsername = (username) => {
    const target = String(username || '').trim().toLowerCase();
    return readUsers().find(u => u.username.toLowerCase() === target) || null;
};

const findById = (id) => {
    const numId = Number(id);
    return readUsers().find(u => u.id === numId) || null;
};

const listUsers = () => readUsers().map(sanitizeUser);

const createUser = ({ username, nama, nip, jabatan, unit_prodi, password, role }) => {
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

    const users = readUsers();
    if (users.some(u => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
        throw new Error(`Username '${cleanUsername}' sudah digunakan.`);
    }

    const nextId = users.reduce((max, u) => Math.max(max, Number(u.id) || 0), 0) + 1;
    const newUser = {
        id: nextId,
        username: cleanUsername,
        nama: cleanNama,
        nip: cleanNip,
        jabatan: cleanJabatan,
        unit_prodi: validatedProdi,
        role: cleanRole,
        is_active: true,
        password_hash: hashPassword(password),
        created_at: new Date().toISOString()
    };

    users.push(newUser);
    writeUsers(users);
    return sanitizeUser(newUser);
};

const updateUser = (id, { nama, nip, jabatan, unit_prodi, role, is_active, password }, actorId) => {
    const users = readUsers();
    const idx = users.findIndex(u => u.id === Number(id));
    if (idx === -1) return null;

    const target = users[idx];
    const nextRole = role !== undefined ? (role === 'admin' ? 'admin' : 'operator') : target.role;
    const nextActive = is_active !== undefined ? Boolean(is_active) : target.is_active !== false;

    if (Number(actorId) === target.id) {
        if (nextRole !== 'admin') {
            throw new Error('Anda tidak dapat menurunkan role akun Anda sendiri.');
        }
        if (!nextActive) {
            throw new Error('Anda tidak dapat menonaktifkan akun Anda sendiri.');
        }
    }

    const otherActiveAdmins = users.filter(u => u.id !== target.id && u.role === 'admin' && u.is_active !== false);
    if (target.role === 'admin' && (nextRole !== 'admin' || !nextActive) && otherActiveAdmins.length === 0) {
        throw new Error('Minimal harus ada 1 akun Admin yang aktif.');
    }

    const nextProdiInput = unit_prodi !== undefined ? unit_prodi : target.unit_prodi;
    const validatedProdi = validateUnitProdi(nextRole, nextProdiInput);

    if (nama !== undefined && String(nama).trim()) {
        target.nama = String(nama).trim();
    }
    if (nip !== undefined) {
        target.nip = String(nip || '').trim();
    }
    if (jabatan !== undefined) {
        target.jabatan = String(jabatan || '').trim();
    }
    target.unit_prodi = validatedProdi;
    target.role = nextRole;
    target.is_active = nextActive;

    if (password && String(password).length > 0) {
        if (String(password).length < 6) {
            throw new Error('Password baru minimal 6 karakter.');
        }
        target.password_hash = hashPassword(password);
    }

    users[idx] = target;
    writeUsers(users);
    return sanitizeUser(target);
};

const deleteUser = (id, actorId) => {
    const users = readUsers();
    const idx = users.findIndex(u => u.id === Number(id));
    if (idx === -1) return null;

    const target = users[idx];
    if (Number(actorId) === target.id) {
        throw new Error('Anda tidak dapat menghapus akun Anda sendiri.');
    }

    const otherActiveAdmins = users.filter(u => u.id !== target.id && u.role === 'admin' && u.is_active !== false);
    if (target.role === 'admin' && otherActiveAdmins.length === 0) {
        throw new Error('Minimal harus ada 1 akun Admin yang aktif.');
    }

    users.splice(idx, 1);
    writeUsers(users);
    return sanitizeUser(target);
};

const changeOwnPassword = (userId, currentPassword, newPassword) => {
    if (!currentPassword || !newPassword) {
        throw new Error('Password lama dan password baru wajib diisi.');
    }
    if (String(newPassword).length < 6) {
        throw new Error('Password baru minimal 6 karakter.');
    }

    const users = readUsers();
    const idx = users.findIndex(u => u.id === Number(userId));
    if (idx === -1) {
        throw new Error('Akun tidak ditemukan.');
    }

    if (!verifyPassword(currentPassword, users[idx].password_hash)) {
        throw new Error('Password lama tidak sesuai.');
    }

    users[idx].password_hash = hashPassword(newPassword);
    writeUsers(users);
    return sanitizeUser(users[idx]);
};

module.exports = {
    VALID_PRODI_LIST,
    normalizeUnitProdi,
    ensureUsersFile,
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
