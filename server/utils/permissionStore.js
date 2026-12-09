const fs = require('fs');
const path = require('path');

const PERMISSIONS_FILE = path.resolve(__dirname, '../config/permissions.json');

const PERMISSION_DEFINITIONS = [
    {
        key: 'view_dashboard',
        label: 'Lihat Dashboard & Grafik',
        description: 'Mengakses halaman Dashboard, kartu statistik, grafik, dan ringkasan 10 data terbaru.'
    },
    {
        key: 'view_skl',
        label: 'Lihat Daftar Data SKL',
        description: 'Mengakses tabel daftar data SKL, pencarian, dan filter program studi.'
    },
    {
        key: 'create_skl',
        label: 'Tambah Data SKL',
        description: 'Menambahkan data SKL mahasiswa baru (termasuk bulk import Excel).'
    },
    {
        key: 'edit_skl',
        label: 'Edit Data SKL',
        description: 'Mengubah data SKL mahasiswa yang sudah tersimpan.'
    },
    {
        key: 'delete_skl',
        label: 'Hapus Data SKL',
        description: 'Menghapus data SKL mahasiswa dari database.'
    },
    {
        key: 'upload_transkrip',
        label: 'Upload Transkrip PDF',
        description: 'Mengunggah atau mengganti file PDF transkrip nilai mahasiswa.'
    },
    {
        key: 'print_berkas',
        label: 'Cetak Berkas / PDF',
        description: 'Mencetak dokumen SKL, Transkrip ber-kop surat, dan Berkas gabungan.'
    },
    {
        key: 'export_excel',
        label: 'Export Excel',
        description: 'Mengunduh rekap data SKL dalam format Excel (.xlsx).'
    }
];

const getDefaultPermissions = () => ({
    admin: {
        view_dashboard: true,
        view_skl: true,
        create_skl: true,
        edit_skl: true,
        delete_skl: true,
        upload_transkrip: true,
        print_berkas: true,
        export_excel: true
    },
    operator: {
        view_dashboard: true,
        view_skl: true,
        create_skl: true,
        edit_skl: true,
        delete_skl: false,
        upload_transkrip: true,
        print_berkas: true,
        export_excel: true
    }
});

const ensurePermissionsFile = () => {
    if (fs.existsSync(PERMISSIONS_FILE)) return;
    fs.mkdirSync(path.dirname(PERMISSIONS_FILE), { recursive: true });
    fs.writeFileSync(PERMISSIONS_FILE, JSON.stringify(getDefaultPermissions(), null, 2), 'utf8');
};

const readPermissions = () => {
    ensurePermissionsFile();
    try {
        const raw = fs.readFileSync(PERMISSIONS_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        const defaults = getDefaultPermissions();
        return {
            admin: defaults.admin,
            operator: {
                ...defaults.operator,
                ...(parsed && parsed.operator ? parsed.operator : {})
            }
        };
    } catch {
        return getDefaultPermissions();
    }
};

const writePermissions = (data) => {
    fs.mkdirSync(path.dirname(PERMISSIONS_FILE), { recursive: true });
    fs.writeFileSync(PERMISSIONS_FILE, JSON.stringify(data, null, 2), 'utf8');
};

const getRolePermissions = (role) => {
    const all = readPermissions();
    if (role === 'admin') return { ...all.admin };
    return { ...all.operator };
};

const hasPermission = (role, permissionKey) => {
    if (role === 'admin') return true;
    const perms = getRolePermissions(role);
    return Boolean(perms[permissionKey]);
};

const updateOperatorPermissions = (newOperatorPerms = {}) => {
    const current = readPermissions();
    const updatedOperator = { ...current.operator };

    for (const def of PERMISSION_DEFINITIONS) {
        if (Object.prototype.hasOwnProperty.call(newOperatorPerms, def.key)) {
            updatedOperator[def.key] = Boolean(newOperatorPerms[def.key]);
        }
    }

    const next = {
        admin: getDefaultPermissions().admin,
        operator: updatedOperator
    };

    writePermissions(next);
    return next;
};

const resetPermissions = () => {
    const defaults = getDefaultPermissions();
    writePermissions(defaults);
    return defaults;
};

module.exports = {
    PERMISSION_DEFINITIONS,
    ensurePermissionsFile,
    readPermissions,
    getRolePermissions,
    hasPermission,
    updateOperatorPermissions,
    resetPermissions
};
