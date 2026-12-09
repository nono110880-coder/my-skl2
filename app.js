const { createApp } = Vue;

axios.defaults.headers.common['ngrok-skip-browser-warning'] = '69420';

// Inject JWT Token
axios.interceptors.request.use(config => {
    const token = localStorage.getItem('skl_jwt_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Helper SweetAlert2
const showSuccess = (title, text = '') => {
    if (typeof Swal === 'undefined') {
        alert(text || title);
        return Promise.resolve();
    }
    return Swal.fire({
        icon: 'success',
        title,
        text,
        confirmButtonColor: '#0d6efd',
        timer: 2200,
        timerProgressBar: true
    });
};

const showError = (title, text = '') => {
    if (typeof Swal === 'undefined') {
        alert(text || title);
        return Promise.resolve();
    }
    return Swal.fire({
        icon: 'error',
        title,
        text,
        confirmButtonColor: '#dc3545'
    });
};

const showWarning = (title, text = '') => {
    if (typeof Swal === 'undefined') {
        alert(text || title);
        return Promise.resolve();
    }
    return Swal.fire({
        icon: 'warning',
        title,
        text,
        confirmButtonColor: '#0d6efd'
    });
};

const showToast = (icon, title) => {
    if (typeof Swal === 'undefined') return Promise.resolve();
    return Swal.fire({
        toast: true,
        position: 'top-end',
        icon,
        title,
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true
    });
};

const showConfirm = async ({
    title = 'Konfirmasi',
    text = '',
    icon = 'question',
    confirmButtonText = 'Ya, Lanjutkan',
    cancelButtonText = 'Batal',
    confirmButtonColor = '#0d6efd'
}) => {
    if (typeof Swal === 'undefined') {
        return confirm(text || title);
    }
    const result = await Swal.fire({
        icon,
        title,
        text,
        showCancelButton: true,
        confirmButtonText,
        cancelButtonText,
        confirmButtonColor,
        cancelButtonColor: '#6c757d',
        reverseButtons: true
    });
    return result.isConfirmed;
};

let isSessionExpiredAlertOpen = false;

// Auto-redirect ke login jika token tidak valid / kedaluwarsa (401)
axios.interceptors.response.use(
    response => response,
    async error => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem('skl_jwt_token');
            localStorage.removeItem('skl_user');
            if (!isSessionExpiredAlertOpen) {
                isSessionExpiredAlertOpen = true;
                if (typeof Swal !== 'undefined') {
                    await Swal.fire({
                        icon: 'warning',
                        title: 'Sesi Berakhir',
                        text: 'Sesi login Anda telah berakhir. Silakan login kembali.',
                        confirmButtonText: 'Login',
                        confirmButtonColor: '#0d6efd',
                        allowOutsideClick: false
                    });
                } else {
                    alert('Sesi login Anda telah berakhir. Silakan login kembali.');
                }
                window.location.href = '/login.html';
            }
        }
        return Promise.reject(error);
    }
);

const getLocalDate = () => {
    const tzoffset = (new Date()).getTimezoneOffset() * 60000;
    return (new Date(Date.now() - tzoffset)).toISOString().slice(0, 10);
};

const createEmptyForm = () => ({
    id: null,
    jurusan: '',
    program_studi: '',
    nomor_surat: '',
    nama_mahasiswa: '',
    nim: '',
    tempat_lahir: '',
    tanggal_lahir: '',
    tanggal_lulus: '',
    judul_tugas_akhir: '',
    nin: '',
    nomor_transkrip: '',
    ipk: '',
    predikat: '',
    tanggal_pembuatan_surat: getLocalDate()
});

const getStoredUser = () => {
    try {
        const raw = localStorage.getItem('skl_user');
        return raw ? JSON.parse(raw) : { id: null, username: '', nama: 'Pengguna', role: 'operator' };
    } catch {
        return { id: null, username: '', nama: 'Pengguna', role: 'operator' };
    }
};

const JURUSAN_PRODI_GROUPS = [
    {
        jurusan: 'Ilmu Ekonomi dan Studi Pembangunan',
        prodiList: [
            'S1 Ekonomi Pembangunan',
            'S1 Ekonomi Syariah',
            'Magister Ilmu Ekonomi',
            'S3 Ilmu Ekonomi'
        ]
    },
    {
        jurusan: 'Manajemen',
        prodiList: [
            'S1 Manajemen',
            'Manajemen Perusahaan',
            'Administrasi Keuangan',
            'Kesekretariatan',
            'Magister Manajemen',
            'S3 Ilmu Manajemen'
        ]
    },
    {
        jurusan: 'Akuntansi',
        prodiList: [
            'S1 Akuntansi',
            'D3 Akuntansi',
            'Magister Akuntansi',
            'S3 Ilmu Akuntansi'
        ]
    }
];

const ALL_PRODI_LIST = JURUSAN_PRODI_GROUPS.flatMap(g => g.prodiList);

const PRODI_TO_JURUSAN = JURUSAN_PRODI_GROUPS.reduce((acc, group) => {
    group.prodiList.forEach(prodi => {
        acc[prodi] = group.jurusan;
    });
    return acc;
}, {});

const normalizeProdiList = (unitProdi) => {
    if (Array.isArray(unitProdi)) {
        return [...new Set(unitProdi.map(p => String(p || '').trim()).filter(Boolean))];
    }
    if (typeof unitProdi === 'string' && unitProdi.trim()) {
        return [...new Set(unitProdi.split(',').map(p => p.trim()).filter(Boolean))];
    }
    return [];
};

const createEmptyUserForm = () => ({
    id: null,
    username: '',
    nama: '',
    nip: '',
    jabatan: '',
    unit_prodi: [],
    role: 'operator',
    password: '',
    confirm_password: '',
    is_active: true,
    created_at: ''
});

let areaChartInstance = null;
let barChartInstance = null;
let userModalInstance = null;
let passwordModalInstance = null;

createApp({
    data() {
        return {
            apiURL: '/api/skl',
            usersAPI: '/api/users',
            activeView: 'dashboard',
            sidebarToggled: false,
            isLoadingData: false,
            isSaving: false,
            isLoadingUsers: false,
            isSavingUser: false,
            isChangingPassword: false,
            isLoadingPermissions: false,
            isSavingPermissions: false,
            showUserPassword: false,
            currentUser: getStoredUser(),
            jurusanProdiGroups: JURUSAN_PRODI_GROUPS,
            usersList: [],
            permissionDefinitions: [],
            operatorPermissions: {},
            userForm: createEmptyUserForm(),
            passwordForm: {
                current_password: '',
                new_password: '',
                confirm_password: ''
            },
            searchQuery: '',
            filterProdi: '',
            pageSize: 10,
            currentPage: 1,
            dataList: [],
            form: createEmptyForm()
        };
    },

    computed: {
        isAdmin() {
            return this.currentUser && this.currentUser.role === 'admin';
        },
        currentUserProdiList() {
            return normalizeProdiList(this.currentUser?.unit_prodi);
        },
        allowedJurusanList() {
            if (this.isAdmin || this.currentUserProdiList.length === 0) {
                return JURUSAN_PRODI_GROUPS.map(g => g.jurusan);
            }
            const allowedSet = new Set(
                this.currentUserProdiList.map(prodi => PRODI_TO_JURUSAN[prodi]).filter(Boolean)
            );
            return JURUSAN_PRODI_GROUPS.map(g => g.jurusan).filter(j => allowedSet.has(j));
        },
        allowedProdiForForm() {
            const group = JURUSAN_PRODI_GROUPS.find(g => g.jurusan === this.form.jurusan);
            if (!group) return [];
            if (this.isAdmin || this.currentUserProdiList.length === 0) {
                return group.prodiList;
            }
            return group.prodiList.filter(p => this.currentUserProdiList.includes(p));
        },
        isJurusanLockedForOperator() {
            return !this.isAdmin && this.allowedJurusanList.length <= 1;
        },
        isProdiLockedForOperator() {
            return !this.isAdmin && this.currentUserProdiList.length <= 1;
        },
        filteredData() {
            const query = (this.searchQuery || '').trim().toLowerCase();
            return this.dataList.filter(item => {
                const nim = String(item.nim || '').toLowerCase();
                const nama = String(item.nama_mahasiswa || '').toLowerCase();
                const cocokPencarian = query === '' || nim.includes(query) || nama.includes(query);
                const cocokProdi = this.filterProdi === '' || item.program_studi === this.filterProdi;
                return cocokPencarian && cocokProdi;
            });
        },

        totalPages() {
            if (this.pageSize === 0 || this.filteredData.length === 0) return 1;
            return Math.ceil(this.filteredData.length / this.pageSize);
        },

        paginatedData() {
            if (this.pageSize === 0) return this.filteredData;
            const start = (this.currentPage - 1) * this.pageSize;
            return this.filteredData.slice(start, start + this.pageSize);
        },

        startItem() {
            if (this.filteredData.length === 0) return 0;
            if (this.pageSize === 0) return 1;
            return (this.currentPage - 1) * this.pageSize + 1;
        },

        endItem() {
            if (this.filteredData.length === 0) return 0;
            if (this.pageSize === 0) return this.filteredData.length;
            return Math.min(this.currentPage * this.pageSize, this.filteredData.length);
        },

        visiblePages() {
            const total = this.totalPages;
            const current = this.currentPage;
            if (total <= 7) {
                return Array.from({ length: total }, (_, i) => i + 1);
            }
            const pages = [1];
            if (current > 3) pages.push('...');
            const start = Math.max(2, current - 1);
            const end = Math.min(total - 1, current + 1);
            for (let i = start; i <= end; i++) pages.push(i);
            if (current < total - 2) pages.push('...');
            pages.push(total);
            return pages;
        },

        recentData() {
            return this.dataList.slice(0, 10);
        },

        totalSkl() {
            return this.dataList.length;
        },

        sklBulanIni() {
            const now = new Date();
            const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            return this.dataList.filter(item => String(item.tanggal_pembuatan_surat || '').startsWith(ym)).length;
        },

        totalDenganPujian() {
            return this.dataList.filter(item =>
                String(item.predikat || '').toLowerCase().includes('pujian')
            ).length;
        },

        rataRataIpk() {
            const validIpks = this.dataList
                .map(item => parseFloat(item.ipk))
                .filter(v => Number.isFinite(v) && v > 0);
            if (validIpks.length === 0) return '0.00';
            const sum = validIpks.reduce((acc, v) => acc + v, 0);
            return (sum / validIpks.length).toFixed(2);
        }
    },

    watch: {
        searchQuery() {
            this.currentPage = 1;
        },
        filterProdi() {
            this.currentPage = 1;
        },
        pageSize() {
            this.currentPage = 1;
        },
        activeView(newView) {
            if (newView === 'dashboard') {
                this.$nextTick(() => this.renderCharts());
            } else {
                this.destroyCharts();
            }
        }
    },

    methods: {
        toggleSidebar() {
            this.sidebarToggled = !this.sidebarToggled;
        },

        closeSidebarOnMobile() {
            if (window.innerWidth < 992 && this.sidebarToggled) {
                this.sidebarToggled = false;
            }
        },

        switchView(view) {
            this.activeView = view;
            if (window.innerWidth < 992) {
                this.sidebarToggled = false;
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },

        openNewForm() {
            this.clearForm();
            this.switchView('form');
        },

        quickSearch() {
            this.switchView('table');
        },

        goToPage(page) {
            if (page >= 1 && page <= this.totalPages) {
                this.currentPage = page;
            }
        },

        formatIpk(ipk) {
            const num = parseFloat(ipk);
            return Number.isFinite(num) ? num.toFixed(2) : '-';
        },

        async logout() {
            const confirmed = await showConfirm({
                title: 'Keluar dari Aplikasi?',
                text: 'Anda akan keluar dari sesi saat ini dan kembali ke halaman login.',
                icon: 'question',
                confirmButtonText: 'Ya, Logout',
                confirmButtonColor: '#dc3545'
            });
            if (!confirmed) return;
            localStorage.removeItem('skl_jwt_token');
            localStorage.removeItem('skl_user');
            window.location.href = '/login.html';
        },

        can(permissionKey) {
            if (this.isAdmin) return true;
            if (!this.currentUser || !this.currentUser.permissions) return true;
            return Boolean(this.currentUser.permissions[permissionKey]);
        },

        ensureAllowedActiveView() {
            if (this.activeView === 'dashboard' && !this.can('view_dashboard')) {
                if (this.can('view_skl')) this.activeView = 'table';
                else if (this.can('create_skl')) this.activeView = 'form';
            } else if (this.activeView === 'table' && !this.can('view_skl')) {
                if (this.can('view_dashboard')) this.activeView = 'dashboard';
                else if (this.can('create_skl')) this.activeView = 'form';
            }
        },

        async loadProfile() {
            try {
                const response = await axios.get(`${this.usersAPI}/me`);
                if (response.data && response.data.data) {
                    this.currentUser = response.data.data;
                    localStorage.setItem('skl_user', JSON.stringify(this.currentUser));
                    this.ensureAllowedActiveView();
                    if (!this.isAdmin && !this.form.id && this.currentUserProdiList.length > 0) {
                        this.applyOperatorProdiToForm();
                    }
                }
            } catch (error) {
                console.error('Error loading profile:', error);
            }
        },

        formatProdiList(unitProdi) {
            return normalizeProdiList(unitProdi);
        },

        selectAllUserProdi() {
            this.userForm.unit_prodi = [...ALL_PRODI_LIST];
        },

        clearUserProdi() {
            this.userForm.unit_prodi = [];
        },

        toggleJurusanProdi(prodiList) {
            const current = new Set(normalizeProdiList(this.userForm.unit_prodi));
            const allSelected = prodiList.every(p => current.has(p));
            if (allSelected) {
                prodiList.forEach(p => current.delete(p));
            } else {
                prodiList.forEach(p => current.add(p));
            }
            this.userForm.unit_prodi = ALL_PRODI_LIST.filter(p => current.has(p));
        },

        isJurusanAllSelected(prodiList) {
            const current = new Set(normalizeProdiList(this.userForm.unit_prodi));
            return prodiList.every(p => current.has(p));
        },

        applyOperatorProdiToForm() {
            if (!this.isAdmin && this.currentUserProdiList.length > 0) {
                if (this.currentUserProdiList.length === 1) {
                    const prodi = this.currentUserProdiList[0];
                    this.form.program_studi = prodi;
                    this.form.jurusan = PRODI_TO_JURUSAN[prodi] || '';
                } else if (this.allowedJurusanList.length === 1) {
                    this.form.jurusan = this.allowedJurusanList[0];
                    if (!this.currentUserProdiList.includes(this.form.program_studi)) {
                        this.form.program_studi = '';
                    }
                }
            }
        },

        async openPermissionsView() {
            if (!this.isAdmin) return;
            this.switchView('permissions');
            await this.loadPermissions();
        },

        async loadPermissions() {
            if (!this.isAdmin) return;
            this.isLoadingPermissions = true;
            try {
                const response = await axios.get(`${this.usersAPI}/permissions`);
                const payload = response.data?.data;
                if (payload) {
                    this.permissionDefinitions = Array.isArray(payload.definitions) ? payload.definitions : [];
                    this.operatorPermissions = { ...(payload.permissions?.operator || {}) };
                }
            } catch (error) {
                console.error('Error loading permissions:', error);
                showError('Gagal Memuat', error.response?.data?.message || 'Gagal memuat pengaturan hak akses.');
            } finally {
                this.isLoadingPermissions = false;
            }
        },

        async saveAccessPermissions() {
            this.isSavingPermissions = true;
            try {
                const response = await axios.put(`${this.usersAPI}/permissions`, {
                    operator: this.operatorPermissions
                });
                const payload = response.data?.data;
                if (payload && payload.permissions?.operator) {
                    this.operatorPermissions = { ...payload.permissions.operator };
                }
                showSuccess('Berhasil', response.data?.message || 'Pengaturan hak akses berhasil disimpan.');
            } catch (error) {
                showError('Gagal Menyimpan', error.response?.data?.message || 'Gagal menyimpan pengaturan hak akses.');
            } finally {
                this.isSavingPermissions = false;
            }
        },

        async resetAccessPermissions() {
            const confirmed = await showConfirm({
                title: 'Reset Hak Akses?',
                text: 'Kembalikan seluruh hak akses Operator ke pengaturan default?',
                icon: 'warning',
                confirmButtonText: 'Ya, Reset',
                confirmButtonColor: '#dc3545'
            });
            if (!confirmed) return;
            this.isSavingPermissions = true;
            try {
                const response = await axios.post(`${this.usersAPI}/permissions/reset`);
                const payload = response.data?.data;
                if (payload && payload.permissions?.operator) {
                    this.operatorPermissions = { ...payload.permissions.operator };
                }
                showSuccess('Berhasil', response.data?.message || 'Hak akses berhasil direset ke default.');
            } catch (error) {
                showError('Gagal Mereset', error.response?.data?.message || 'Gagal mereset hak akses.');
            } finally {
                this.isSavingPermissions = false;
            }
        },

        async openUsersView() {
            if (!this.isAdmin) return;
            this.switchView('users');
            await this.loadUsers();
        },

        async loadUsers() {
            if (!this.isAdmin) return;
            this.isLoadingUsers = true;
            try {
                const response = await axios.get(this.usersAPI);
                this.usersList = Array.isArray(response.data.data) ? response.data.data : [];
            } catch (error) {
                console.error('Error loading users:', error);
                showError('Gagal Memuat', error.response?.data?.message || 'Gagal memuat daftar akun.');
            } finally {
                this.isLoadingUsers = false;
            }
        },

        getUserInitials(name) {
            const words = String(name || 'U').trim().split(/\s+/).filter(Boolean);
            if (words.length >= 2) {
                return (words[0][0] + words[1][0]).toUpperCase();
            }
            return String(words[0] || 'U').slice(0, 2).toUpperCase();
        },

        formatDateShort(isoStr) {
            if (!isoStr) return '-';
            const d = new Date(isoStr);
            if (Number.isNaN(d.getTime())) return '-';
            return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
        },

        generateRandomPassword() {
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
            let pwd = '';
            for (let i = 0; i < 10; i++) {
                pwd += chars.charAt(Math.floor(Math.random() * chars.length));
            }
            this.userForm.password = pwd;
            this.userForm.confirm_password = pwd;
            this.showUserPassword = true;
            showToast('info', 'Password acak dibuat');
        },

        async copyUserPassword() {
            if (!this.userForm.password) return;
            try {
                await navigator.clipboard.writeText(this.userForm.password);
                showToast('success', 'Password disalin ke clipboard');
            } catch {
                showWarning('Salin Manual', 'Password: ' + this.userForm.password);
            }
        },

        openAddUserModal() {
            this.userForm = createEmptyUserForm();
            this.showUserPassword = false;
            const el = document.getElementById('userModal');
            if (el) {
                userModalInstance = bootstrap.Modal.getOrCreateInstance(el);
                userModalInstance.show();
            }
        },

        openEditUserModal(user) {
            this.userForm = {
                id: user.id,
                username: user.username,
                nama: user.nama,
                nip: user.nip || '',
                jabatan: user.jabatan || '',
                unit_prodi: normalizeProdiList(user.unit_prodi),
                role: user.role,
                password: '',
                confirm_password: '',
                is_active: user.is_active !== false,
                created_at: user.created_at || ''
            };
            this.showUserPassword = false;
            const el = document.getElementById('userModal');
            if (el) {
                userModalInstance = bootstrap.Modal.getOrCreateInstance(el);
                userModalInstance.show();
            }
        },

        async saveUser() {
            const selectedProdi = normalizeProdiList(this.userForm.unit_prodi);
            if (this.userForm.role === 'operator' && selectedProdi.length === 0) {
                showWarning('Data Belum Lengkap', 'Akun Operator wajib memilih minimal 1 Program Studi.');
                return;
            }
            if (this.userForm.password && this.userForm.password !== this.userForm.confirm_password) {
                showWarning('Password Tidak Cocok', 'Konfirmasi password baru tidak sesuai.');
                return;
            }
            this.isSavingUser = true;
            try {
                if (this.userForm.id) {
                    const payload = {
                        nama: this.userForm.nama,
                        nip: this.userForm.nip,
                        jabatan: this.userForm.jabatan,
                        unit_prodi: selectedProdi,
                        role: this.userForm.role,
                        is_active: this.userForm.is_active
                    };
                    if (this.userForm.password) {
                        payload.password = this.userForm.password;
                    }
                    const res = await axios.put(`${this.usersAPI}/${this.userForm.id}`, payload);
                    showSuccess('Berhasil', res.data.message || 'Akun berhasil diperbarui.');
                } else {
                    const res = await axios.post(this.usersAPI, {
                        username: this.userForm.username,
                        nama: this.userForm.nama,
                        nip: this.userForm.nip,
                        jabatan: this.userForm.jabatan,
                        unit_prodi: selectedProdi,
                        role: this.userForm.role,
                        password: this.userForm.password
                    });
                    showSuccess('Berhasil', res.data.message || 'Akun berhasil dibuat.');
                }
                if (userModalInstance) userModalInstance.hide();
                await this.loadUsers();
                await this.loadProfile();
            } catch (error) {
                showError('Gagal Menyimpan', error.response?.data?.message || 'Gagal menyimpan akun.');
            } finally {
                this.isSavingUser = false;
            }
        },

        async deleteUserAccount(user) {
            const confirmed = await showConfirm({
                title: 'Hapus Akun?',
                text: `Yakin ingin menghapus akun '${user.username}'? Tindakan ini tidak dapat dibatalkan.`,
                icon: 'warning',
                confirmButtonText: 'Ya, Hapus',
                confirmButtonColor: '#dc3545'
            });
            if (!confirmed) return;
            try {
                const res = await axios.delete(`${this.usersAPI}/${user.id}`);
                showSuccess('Berhasil', res.data.message || 'Akun berhasil dihapus.');
                await this.loadUsers();
            } catch (error) {
                showError('Gagal Menghapus', error.response?.data?.message || 'Gagal menghapus akun.');
            }
        },

        openChangePasswordModal() {
            this.passwordForm = {
                current_password: '',
                new_password: '',
                confirm_password: ''
            };
            const el = document.getElementById('changePasswordModal');
            if (el) {
                passwordModalInstance = bootstrap.Modal.getOrCreateInstance(el);
                passwordModalInstance.show();
            }
        },

        async submitChangePassword() {
            if (this.passwordForm.new_password !== this.passwordForm.confirm_password) {
                showWarning('Password Tidak Cocok', 'Konfirmasi password baru tidak cocok.');
                return;
            }
            this.isChangingPassword = true;
            try {
                const res = await axios.put(`${this.usersAPI}/me/password`, {
                    current_password: this.passwordForm.current_password,
                    new_password: this.passwordForm.new_password
                });
                if (passwordModalInstance) passwordModalInstance.hide();
                showSuccess('Berhasil', res.data.message || 'Password berhasil diperbarui.');
            } catch (error) {
                showError('Gagal Mengganti Password', error.response?.data?.message || 'Gagal mengganti password.');
            } finally {
                this.isChangingPassword = false;
            }
        },

        destroyCharts() {
            if (areaChartInstance) {
                areaChartInstance.destroy();
                areaChartInstance = null;
            }
            if (barChartInstance) {
                barChartInstance.destroy();
                barChartInstance = null;
            }
        },

        renderCharts() {
            if (typeof Chart === 'undefined' || this.activeView !== 'dashboard') return;
            this.destroyCharts();

            const areaCanvas = document.getElementById('sklAreaChart');
            const barCanvas = document.getElementById('sklBarChart');
            if (!areaCanvas || !barCanvas) return;

            // 1. Area Chart: Tren Penerbitan SKL 6 Bulan Terakhir
            const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            const monthCounts = {};
            this.dataList.forEach(item => {
                const raw = String(item.tanggal_pembuatan_surat || '');
                const match = raw.match(/^(\d{4})-(\d{2})/);
                if (match) {
                    const key = `${match[1]}-${match[2]}`;
                    monthCounts[key] = (monthCounts[key] || 0) + 1;
                }
            });

            const sortedMonthKeys = Object.keys(monthCounts).sort().slice(-6);
            const areaLabels = sortedMonthKeys.map(key => {
                const [y, m] = key.split('-');
                return `${monthNames[parseInt(m, 10) - 1]} ${y}`;
            });
            const areaValues = sortedMonthKeys.map(key => monthCounts[key]);

            areaChartInstance = new Chart(areaCanvas, {
                type: 'line',
                data: {
                    labels: areaLabels.length ? areaLabels : ['Belum ada data'],
                    datasets: [{
                        label: 'Jumlah SKL',
                        data: areaValues.length ? areaValues : [0],
                        fill: true,
                        backgroundColor: 'rgba(13, 110, 253, 0.15)',
                        borderColor: 'rgba(13, 110, 253, 1)',
                        pointBackgroundColor: 'rgba(13, 110, 253, 1)',
                        pointBorderColor: '#fff',
                        pointRadius: 4,
                        tension: 0.3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: { precision: 0 }
                        }
                    }
                }
            });

            // 2. Bar Chart: Jumlah Lulusan per Program Studi
            const prodiCounts = {};
            this.dataList.forEach(item => {
                const prodi = item.program_studi || 'Lainnya';
                prodiCounts[prodi] = (prodiCounts[prodi] || 0) + 1;
            });

            const sortedProdi = Object.entries(prodiCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 8);

            barChartInstance = new Chart(barCanvas, {
                type: 'bar',
                data: {
                    labels: sortedProdi.length ? sortedProdi.map(([name]) => name) : ['Belum ada data'],
                    datasets: [{
                        label: 'Jumlah Lulusan',
                        data: sortedProdi.length ? sortedProdi.map(([, count]) => count) : [0],
                        backgroundColor: 'rgba(13, 110, 253, 0.85)',
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: {
                            ticks: {
                                maxRotation: 30,
                                minRotation: 0,
                                font: { size: 11 }
                            }
                        },
                        y: {
                            beginAtZero: true,
                            ticks: { precision: 0 }
                        }
                    }
                }
            });
        },

        async loadData() {
            this.isLoadingData = true;
            try {
                const response = await axios.get(this.apiURL);
                const dataDariBackend = response.data.data;
                this.dataList = Array.isArray(dataDariBackend) ? dataDariBackend : [];
                if (this.activeView === 'dashboard') {
                    this.$nextTick(() => this.renderCharts());
                }
            } catch (error) {
                console.error('Error loading data:', error);
                this.dataList = [];
                if (!error.response || error.response.status !== 401) {
                    showError('Gagal Memuat Data', 'Pastikan server backend sudah berjalan.');
                }
            } finally {
                this.isLoadingData = false;
            }
        },

        async saveData() {
            this.isSaving = true;
            try {
                const dataYangDikirim = { ...this.form };
                const idData = dataYangDikirim.id;

                delete dataYangDikirim.id;

                let savedId = null;

                if (idData) {
                    await axios.put(`${this.apiURL}/${idData}`, dataYangDikirim);
                    savedId = idData;
                } else {
                    const response = await axios.post(this.apiURL, dataYangDikirim);
                    if (response.data && response.data.data && response.data.data.length > 0) {
                        savedId = response.data.data[0].id;
                    }
                }

                const fileInput = this.$refs.transkripInput;
                if (fileInput && fileInput.files.length > 0 && savedId) {
                    const formData = new FormData();
                    formData.append('transkrip', fileInput.files[0]);

                    try {
                        await axios.post(`${this.apiURL}/upload-transkrip/${savedId}`, formData, {
                            headers: { 'Content-Type': 'multipart/form-data' }
                        });
                        showSuccess('Berhasil', idData ? 'Data dan Transkrip berhasil diperbarui!' : 'Data dan Transkrip berhasil disimpan!');
                    } catch (uploadError) {
                        console.error("Upload error:", uploadError);
                        showWarning('Sebagian Berhasil', 'Data tersimpan, tapi gagal mengunggah transkrip: ' + (uploadError.response?.data?.message || uploadError.message));
                    }
                } else {
                    showSuccess('Berhasil', idData ? 'Data berhasil diperbarui!' : 'Data berhasil disimpan!');
                }

                this.clearForm();
                await this.loadData();
                this.switchView('table');
            } catch (error) {
                const pesanError = error.response?.data?.message || 'Gagal menyimpan/memperbarui. Pastikan server backend sudah menyala.';
                showError('Gagal Menyimpan', pesanError);
                console.error("Detail Error:", error);
            } finally {
                this.isSaving = false;
            }
        },

        editData(item) {
            this.form = { ...createEmptyForm(), ...item };
            this.switchView('form');
        },

        async deleteData() {
            const confirmed = await showConfirm({
                title: 'Hapus Data SKL?',
                text: `Yakin ingin menghapus data milik ${this.form.nama_mahasiswa || 'mahasiswa ini'}? Tindakan ini tidak dapat dibatalkan.`,
                icon: 'warning',
                confirmButtonText: 'Ya, Hapus',
                confirmButtonColor: '#dc3545'
            });
            if (confirmed) {
                try {
                    await axios.delete(`${this.apiURL}/${this.form.id}`);
                    showSuccess('Berhasil', 'Data SKL berhasil dihapus.');
                    this.clearForm();
                    await this.loadData();
                    this.switchView('table');
                } catch (error) {
                    showError('Gagal Menghapus', error.response?.data?.message || 'Gagal menghapus data SKL.');
                }
            }
        },

        async cetakPDF(id) {
            const newWindow = window.open('', '_blank');
            if (newWindow) newWindow.document.write('Memuat dokumen PDF...');
            try {
                const response = await axios.get(`${this.apiURL}/cetak/${id}?t=${new Date().getTime()}`, { responseType: 'blob' });
                const fileURL = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
                if (newWindow) newWindow.location.href = fileURL;
                else window.open(fileURL, '_blank');
            } catch (error) {
                if (newWindow) newWindow.close();
                showError('Gagal Mencetak', 'Gagal mencetak dokumen PDF SKL.');
            }
        },

        async cetakTranskrip(id) {
            const newWindow = window.open('', '_blank');
            if (newWindow) newWindow.document.write('Memuat dokumen Transkrip...');
            try {
                const response = await axios.get(`${this.apiURL}/cetak-transkrip/${id}?t=${new Date().getTime()}`, { responseType: 'blob' });
                const fileURL = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
                if (newWindow) newWindow.location.href = fileURL;
                else window.open(fileURL, '_blank');
            } catch (error) {
                if (newWindow) newWindow.close();
                showError('Gagal Mencetak', 'Gagal mencetak dokumen Transkrip.');
            }
        },

        async cetakBerkas(id) {
            const newWindow = window.open('', '_blank');
            if (newWindow) newWindow.document.write('Memuat dokumen Berkas...');
            try {
                const response = await axios.get(`${this.apiURL}/cetak-berkas/${id}?t=${new Date().getTime()}`, { responseType: 'blob' });
                const fileURL = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
                if (newWindow) newWindow.location.href = fileURL;
                else window.open(fileURL, '_blank');
            } catch (error) {
                if (newWindow) newWindow.close();
                showError('Gagal Mencetak', 'Gagal mencetak dokumen Berkas.');
            }
        },

        clearForm() {
            this.form = createEmptyForm();
            this.applyOperatorProdiToForm();
            if (this.$refs.transkripInput) {
                this.$refs.transkripInput.value = '';
            }
        },

        resetProdi() {
            this.form.program_studi = '';
        },

        exportExcel() {
            if (this.filteredData.length === 0) {
                showWarning('Data Kosong', 'Tidak ada data untuk diekspor!');
                return;
            }

            const dataSiapExport = this.filteredData.map((item, index) => ({
                "No": index + 1,
                "NIM": item.nim,
                "Nama Mahasiswa": item.nama_mahasiswa,
                "Jurusan": item.jurusan,
                "Program Studi": item.program_studi,
                "Tempat Lahir": item.tempat_lahir,
                "Tanggal Lahir": item.tanggal_lahir,
                "Nomor Surat SKL": item.nomor_surat,
                "Tanggal Surat": item.tanggal_pembuatan_surat,
                "Judul Tugas Akhir": item.judul_tugas_akhir,
                "Tanggal Lulus": item.tanggal_lulus,
                "NIN (No Ijasah)": item.nin,
                "Nomor Transkrip": item.nomor_transkrip,
                "IPK": item.ipk,
                "Predikat": item.predikat
            }));

            const worksheet = XLSX.utils.json_to_sheet(dataSiapExport);
            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(workbook, worksheet, "Data Lulusan");
            XLSX.writeFile(workbook, "Rekap_Data_SKL_Mahasiswa.xlsx");
            showToast('success', 'File Excel berhasil diunduh');
        },

        triggerFileInput() {
            this.$refs.fileInput.click();
        },

        async processFile(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    const excelData = XLSX.utils.sheet_to_json(worksheet, { raw: false });

                    if (excelData.length === 0) {
                        showWarning('File Kosong', 'File Excel kosong atau format tidak sesuai!');
                        this.$refs.fileInput.value = '';
                        return;
                    }

                    const confirmed = await showConfirm({
                        title: 'Mulai Import Data?',
                        text: `Ditemukan ${excelData.length} baris data. Mulai proses import ke database?`,
                        icon: 'question',
                        confirmButtonText: 'Ya, Import',
                        confirmButtonColor: '#0d6efd'
                    });
                    if (!confirmed) {
                        this.$refs.fileInput.value = '';
                        return;
                    }

                    const payloadArray = excelData.map(row => ({
                        nim: String(row["NIM"] || ''),
                        nama_mahasiswa: String(row["Nama Mahasiswa"] || ''),
                        jurusan: String(row["Jurusan"] || ''),
                        program_studi: String(row["Program Studi"] || ''),
                        tempat_lahir: String(row["Tempat Lahir"] || ''),
                        tanggal_lahir: row["Tanggal Lahir"] || null,
                        nomor_surat: String(row["Nomor Surat SKL"] || ''),
                        tanggal_pembuatan_surat: row["Tanggal Surat"] || getLocalDate(),
                        judul_tugas_akhir: String(row["Judul Tugas Akhir"] || ''),
                        tanggal_lulus: row["Tanggal Lulus"] || null,
                        nin: String(row["NIN (No Ijasah)"] || ''),
                        nomor_transkrip: String(row["Nomor Transkrip"] || ''),
                        ipk: row["IPK"] ? parseFloat(row["IPK"]) : 0,
                        predikat: String(row["Predikat"] || '')
                    }));

                    try {
                        const response = await axios.post(this.apiURL, payloadArray);
                        showSuccess('Import Selesai', response.data.message || 'Proses Import Selesai!');
                        await this.loadData();
                    } catch (err) {
                        const pesanError = err.response?.data?.message || 'Gagal menyimpan data bulk.';
                        showError('Gagal Import', pesanError);
                        console.error("Detail Error Bulk Insert:", err);
                    }
                } catch (error) {
                    showError('File Tidak Valid', 'Gagal membaca file Excel. Pastikan formatnya benar.');
                    console.error(error);
                } finally {
                    this.$refs.fileInput.value = '';
                }
            };

            reader.readAsArrayBuffer(file);
        }
    },

    mounted() {
        const token = localStorage.getItem('skl_jwt_token');

        if (!token) {
            window.location.href = '/login.html';
        } else {
            this.loadProfile();
            this.loadData();
        }
    }
}).mount('#app');
