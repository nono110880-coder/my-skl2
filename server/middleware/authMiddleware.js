const jwt = require('../utils/jwt');
const userStore = require('../utils/userStore');
const permissionStore = require('../utils/permissionStore');

const authMiddleware = (req, res, next) => {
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

        // Sinkronkan status aktif & role terbaru dari userStore jika tersedia
        if (decoded.id) {
            const currentUser = userStore.findById(decoded.id);
            if (!currentUser || currentUser.is_active === false) {
                return res.status(401).json({ status: 'error', message: 'Akun tidak aktif atau telah dihapus.' });
            }
            req.user = {
                id: currentUser.id,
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

const requirePermission = (...requiredPermissions) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ status: 'error', message: 'Akses ditolak.' });
    }
    if (req.user.role === 'admin') return next();

    const allowed = requiredPermissions.some(perm => permissionStore.hasPermission(req.user.role, perm));
    if (!allowed) {
        return res.status(403).json({
            status: 'error',
            message: 'Akses ditolak. Hak akses untuk fitur ini dinonaktifkan oleh Admin.'
        });
    }
    next();
};

authMiddleware.requireRole = requireRole;
authMiddleware.requirePermission = requirePermission;

module.exports = authMiddleware;
