const jwt = require('../utils/jwt');
const userStore = require('../utils/userStore');
const permissionStore = require('../utils/permissionStore');

const authMiddleware = async (req, res, next) => {
    const authHeader = req.header('Authorization');

    if (!authHeader) {
        return res.status(401).json({ status: 'error', message: 'Akses ditolak. Token tidak ditemukan.' });
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ status: 'error', message: 'Akses ditolak. Format token tidak valid.' });
    }

    try {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            return res.status(500).json({ status: 'error', message: 'Konfigurasi JWT_SECRET belum diatur di server.' });
        }

        const decoded = jwt.verify(token, secret);

        // Sinkronkan status aktif & role terbaru dari userStore (Supabase) jika tersedia
        if (decoded.id) {
            const currentUser = await userStore.findById(decoded.id);
            if (!currentUser || currentUser.is_active === false) {
                return res.status(401).json({ status: 'error', message: 'Akun tidak aktif atau telah dihapus.' });
            }
            req.user = {
                id: Number(currentUser.id),
                username: currentUser.username,
                nama: currentUser.nama,
                nip: currentUser.nip || '',
                jabatan: currentUser.jabatan || '',
                unit_prodi: userStore.normalizeUnitProdi(currentUser.unit_prodi),
                role: currentUser.role
            };
        } else {
            req.user = decoded;
        }

        next();
    } catch (error) {
        res.status(401).json({ status: 'error', message: 'Token tidak valid atau sudah kedaluwarsa.' });
    }
};

const requireRole = (...allowedRoles) => (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
        return res.status(403).json({
            status: 'error',
            message: 'Akses ditolak. Role akun Anda tidak memiliki izin untuk tindakan ini.'
        });
    }
    next();
};

const requirePermission = (...requiredPermissions) => async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({ status: 'error', message: 'Akses ditolak.' });
        }
        if (req.user.role === 'admin') return next();

        const perms = await permissionStore.getRolePermissions(req.user.role);
        const allowed = requiredPermissions.some(perm => Boolean(perms[perm]));
        if (!allowed) {
            return res.status(403).json({
                status: 'error',
                message: 'Akses ditolak. Hak akses untuk fitur ini dinonaktifkan oleh Admin.'
            });
        }
        next();
    } catch (error) {
        return res.status(500).json({ status: 'error', message: 'Gagal memeriksa hak akses.' });
    }
};

authMiddleware.requireRole = requireRole;
authMiddleware.requirePermission = requirePermission;

module.exports = authMiddleware;
