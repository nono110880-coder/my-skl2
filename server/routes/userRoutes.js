const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = authMiddleware;
const {
    getProfile,
    changePassword,
    getAllUsers,
    createUser,
    updateUser,
    deleteUser,
    getPermissions,
    updatePermissions,
    resetPermissions
} = require('../controllers/userController');

// Rute profil & ganti password sendiri (Admin & Operator)
router.get('/me', authMiddleware, getProfile);
router.put('/me/password', authMiddleware, changePassword);

// Rute Manajemen Akses (Khusus Admin)
router.get('/permissions', authMiddleware, requireRole('admin'), getPermissions);
router.put('/permissions', authMiddleware, requireRole('admin'), updatePermissions);
router.post('/permissions/reset', authMiddleware, requireRole('admin'), resetPermissions);

// Rute Manajemen Akun (Khusus Admin)
router.get('/', authMiddleware, requireRole('admin'), getAllUsers);
router.post('/', authMiddleware, requireRole('admin'), createUser);
router.put('/:id', authMiddleware, requireRole('admin'), updateUser);
router.delete('/:id', authMiddleware, requireRole('admin'), deleteUser);

module.exports = router;
