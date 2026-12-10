const fs = require('fs');
const path = require('path');
const supabase = require('../config/db');

const LEGACY_PERMISSIONS_FILE = path.resolve(__dirname, '../config/permissions.json');
const PERMISSIONS_TABLE = 'app_permissions';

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

const loadLegacyOperatorPermissions = () => {
    const defaults = getDefaultPermissions();
    if (!fs.existsSync(LEGACY_PERMISSIONS_FILE)) return defaults.operator;
    try {
        const raw = fs.readFileSync(LEGACY_PERMISSIONS_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.operator) {
            return { ...defaults.operator, ...parsed.operator };
        }
    } catch (err) {
        console.error('Gagal membaca legacy permissions.json:', err.message);
    }
    return defaults.operator;
};

const ensureInitialPermissions = async () => {
    const { data, error } = await supabase
        .from(PERMISSIONS_TABLE)
        .select('role')
        .eq('role', 'operator')
        .maybeSingle();

    if (error) {
        console.error(
            `[permissionStore] Gagal mengakses tabel '${PERMISSIONS_TABLE}' di Supabase:`,
            error.message,
            '\nPastikan Anda sudah menjalankan SQL dari file sql/schema.sql di Supabase SQL Editor.'
        );
        return false;
    }

    if (data) return true;

    const initialOperatorPerms = loadLegacyOperatorPermissions();
    const { error: upsertError } = await supabase
        .from(PERMISSIONS_TABLE)
        .upsert([
            {
                role: 'operator',
                permissions: initialOperatorPerms,
                updated_at: new Date().toISOString()
            }
        ], { onConflict: 'role' });

    if (upsertError) {
        console.error(`[permissionStore] Gagal seeding hak akses awal:`, upsertError.message);
        return false;
    }

    console.log(`[permissionStore] Berhasil menginisialisasi hak akses Operator ke Supabase (${PERMISSIONS_TABLE}).`);
    return true;
};

const readPermissions = async () => {
    const defaults = getDefaultPermissions();
    try {
        const { data, error } = await supabase
            .from(PERMISSIONS_TABLE)
            .select('permissions')
            .eq('role', 'operator')
            .maybeSingle();

        if (error) {
            console.error('[permissionStore] Error membaca hak akses:', error.message);
            return defaults;
        }

        return {
            admin: defaults.admin,
            operator: {
                ...defaults.operator,
                ...(data && data.permissions ? data.permissions : {})
            }
        };
    } catch (err) {
        console.error('[permissionStore] Exception membaca hak akses:', err.message);
        return defaults;
    }
};

const getRolePermissions = async (role) => {
    const all = await readPermissions();
    if (role === 'admin') return { ...all.admin };
    return { ...all.operator };
};

const hasPermission = async (role, permissionKey) => {
    if (role === 'admin') return true;
    const perms = await getRolePermissions(role);
    return Boolean(perms[permissionKey]);
};

const updateOperatorPermissions = async (newOperatorPerms = {}) => {
    const current = await readPermissions();
    const updatedOperator = { ...current.operator };

    for (const def of PERMISSION_DEFINITIONS) {
        if (Object.prototype.hasOwnProperty.call(newOperatorPerms, def.key)) {
            updatedOperator[def.key] = Boolean(newOperatorPerms[def.key]);
        }
    }

    const { error } = await supabase
        .from(PERMISSIONS_TABLE)
        .upsert([
            {
                role: 'operator',
                permissions: updatedOperator,
                updated_at: new Date().toISOString()
            }
        ], { onConflict: 'role' });

    if (error) throw new Error(error.message);

    return {
        admin: getDefaultPermissions().admin,
        operator: updatedOperator
    };
};

const resetPermissions = async () => {
    const defaults = getDefaultPermissions();
    const { error } = await supabase
        .from(PERMISSIONS_TABLE)
        .upsert([
            {
                role: 'operator',
                permissions: defaults.operator,
                updated_at: new Date().toISOString()
            }
        ], { onConflict: 'role' });

    if (error) throw new Error(error.message);
    return defaults;
};

module.exports = {
    PERMISSION_DEFINITIONS,
    ensureInitialPermissions,
    ensurePermissionsFile: ensureInitialPermissions,
    readPermissions,
    getRolePermissions,
    hasPermission,
    updateOperatorPermissions,
    resetPermissions
};
