const userStore = require('../utils/userStore');
const permissionStore = require('../utils/permissionStore');

const getProfile = (req, res) => {
    return res.status(200).json({
        status: 'success',
        data: {
            ...req.user,
            permissions: permissionStore.getRolePermissions(req.user.role)
        }
    });
};

const changePassword = (req, res) => {
    try {
        const { current_password, new_password } = req.body || {};
        userStore.changeOwnPassword(req.user.id, current_password, new_password);
        return res.status(200).json({
            status: 'success',
            message: 'Password berhasil diperbarui.'
        });
    } catch (error) {
        return res.status(400).json({
            status: 'error',
            message: error.message
        });
    }
};

const getAllUsers = (req, res) => {
    try {
        const users = userStore.listUsers();
        return res.status(200).json({
            status: 'success',
            data: users
        });
    } catch (error) {
        return res.status(500).json({
            status: 'error',
            message: error.message
        });
    }
};

const createUser = (req, res) => {
    try {
        const created = userStore.createUser(req.body || {});
        return res.status(201).json({
            status: 'success',
            message: `Akun '${created.username}' berhasil dibuat.`,
            data: created
        });
    } catch (error) {
        return res.status(400).json({
            status: 'error',
            message: error.message
        });
    }
};

const updateUser = (req, res) => {
    try {
        const updated = userStore.updateUser(req.params.id, req.body || {}, req.user.id);
        if (!updated) {
            return res.status(404).json({
                status: 'error',
                message: 'Akun tidak ditemukan.'
            });
        }
        return res.status(200).json({
            status: 'success',
            message: `Akun '${updated.username}' berhasil diperbarui.`,
            data: updated
        });
    } catch (error) {
        return res.status(400).json({
            status: 'error',
            message: error.message
        });
    }
};

const deleteUser = (req, res) => {
    try {
        const deleted = userStore.deleteUser(req.params.id, req.user.id);
        if (!deleted) {
            return res.status(404).json({
                status: 'error',
                message: 'Akun tidak ditemukan.'
            });
        }
        return res.status(200).json({
            status: 'success',
            message: `Akun '${deleted.username}' berhasil dihapus.`,
            data: deleted
        });
    } catch (error) {
        return res.status(400).json({
            status: 'error',
            message: error.message
        });
    }
};

const getPermissions = (req, res) => {
    try {
        return res.status(200).json({
            status: 'success',
            data: {
                definitions: permissionStore.PERMISSION_DEFINITIONS,
                permissions: permissionStore.readPermissions()
            }
        });
    } catch (error) {
        return res.status(500).json({ status: 'error', message: error.message });
    }
};

const updatePermissions = (req, res) => {
    try {
        const operatorPerms = (req.body && req.body.operator) ? req.body.operator : req.body;
        const updated = permissionStore.updateOperatorPermissions(operatorPerms || {});
        return res.status(200).json({
            status: 'success',
            message: 'Pengaturan hak akses berhasil disimpan.',
            data: {
                definitions: permissionStore.PERMISSION_DEFINITIONS,
                permissions: updated
            }
        });
    } catch (error) {
        return res.status(400).json({ status: 'error', message: error.message });
    }
};

const resetPermissions = (req, res) => {
    try {
        const reset = permissionStore.resetPermissions();
        return res.status(200).json({
            status: 'success',
            message: 'Hak akses berhasil dikembalikan ke pengaturan default.',
            data: {
                definitions: permissionStore.PERMISSION_DEFINITIONS,
                permissions: reset
            }
        });
    } catch (error) {
        return res.status(500).json({ status: 'error', message: error.message });
    }
};

module.exports = {
    getProfile,
    changePassword,
    getAllUsers,
    createUser,
    updateUser,
    deleteUser,
    getPermissions,
    updatePermissions,
    resetPermissions
};
