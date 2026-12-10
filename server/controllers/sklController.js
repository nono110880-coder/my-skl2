const supabase = require('../config/db');
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const jwt = require('../utils/jwt');
const userStore = require('../utils/userStore');
const permissionStore = require('../utils/permissionStore');
const { PDFDocument } = require('pdf-lib');

let logoBase64 = '';
let fibaaBase64 = '';
let bluBase64 = '';

try {
    const logoPath = path.resolve(__dirname, '../assets/logo-unej.png');
    if (fs.existsSync(logoPath)) {
        const logoData = fs.readFileSync(logoPath);
        logoBase64 = `data:image/png;base64,${logoData.toString('base64')}`;
    }

    const fibaaPath = path.resolve(__dirname, '../assets/Fibaa.png');
    if (fs.existsSync(fibaaPath)) {
        const fibaaData = fs.readFileSync(fibaaPath);
        fibaaBase64 = `data:image/png;base64,${fibaaData.toString('base64')}`;
    }

    const bluPath = path.resolve(__dirname, '../assets/BLU.png');
    if (fs.existsSync(bluPath)) {
        const bluData = fs.readFileSync(bluPath);
        bluBase64 = `data:image/png;base64,${bluData.toString('base64')}`;
    }
} catch (err) {
    console.error("Gagal memuat logo:", err);
}

const escapeHtml = (value) => {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

const parseDateSafe = (dateString) => {
    if (!dateString) return null;
    const str = String(dateString).trim();
    const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
        return new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatDateNormal = (dateString) => {
    const date = parseDateSafe(dateString);
    if (!date) return '-';
    const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${date.getDate()} ${bulan[date.getMonth()]} ${date.getFullYear()}`;
};

const formatBesarKecil = (teks) => {
    if (!teks) return '-';
    return String(teks).toLowerCase().split(' ').map(kata =>
        kata.charAt(0).toUpperCase() + kata.substring(1)
    ).join(' ');
};

const formatIpk = (ipk) => {
    const parsed = parseFloat(ipk);
    return Number.isFinite(parsed) ? parsed.toFixed(2) : '-';
};

const buildSklHtml = (data) => {
    const tanggalSurat = parseDateSafe(data.tanggal_pembuatan_surat);
    const tahunSurat = tanggalSurat ? tanggalSurat.getFullYear() : new Date().getFullYear();

    return `
        <!DOCTYPE html>
        <html lang="id">
        <head>
            <meta charset="UTF-8">
            <style>
            body { font-family: 'Times New Roman', Times, serif; font-size: 11.5pt; line-height: 1.5; color: #000; padding: 0; margin: 0; position: relative; min-height: 100vh; }
            p { margin-top: 5px; margin-bottom: 5px; }

            /* KOP SURAT */
            .kop-surat { width: 100%; border-bottom: 3px solid black; margin-bottom: 20px; padding-bottom: 10px; }
            .kop-surat td { vertical-align: middle; text-align: center; }
            .kop-logo { width: 15%; }
            .kop-logo img { width: 100px; }
            .kop-text { line-height: 1.1; }
            .kementerian { font-size: 15pt; }
            .sains { font-size: 16pt; }
            .univ { font-size: 14pt; font-weight: bold; }
            .fakultas { font-size: 14pt; font-weight: bold; }
            .alamat { font-size: 11pt; }

            /* HEADER SURAT */
            .header { text-align: center; margin-bottom: 20px; line-height: 1.2; }
            .header h3 { margin: 0; text-decoration: underline; font-size: 14pt; font-weight: bold; }
            .header p { margin: 0; }

            /* TABEL DATA */
            table.content {
                width: 100%;
                border-collapse: collapse;
                margin: 10px 0;
                table-layout: fixed;
            }
            table.content td { padding: 1px 0; vertical-align: top; line-height: 1.25; }
            .col-1 { width: 30%; }
            .col-2 { width: 3%; text-align: left; }
            .col-3 { width: 66%; text-align: justify; }

            /* AREA TANDA TANGAN */
            .signature-section { margin-top: calc(15px + 1cm); width: 100%; }
            .photo-box { border: 1px solid #000; width: 3cm; height: 4cm; float: left; margin-left: calc(110px + 1.5cm); display: table; margin-top: 10px; }
            .photo-text { display: table-cell; vertical-align: middle; text-align: center; font-size: 10pt; line-height: 1.2; }
            .signature { float: right; width: 40%; padding-left: 20px; }
            .clearfix::after { content: ""; clear: both; display: table; }

            /* FOOTER LOGO FIBAA & BLU */
            .footer-surat {
                width: 100%;
                position: absolute;
                bottom: 10px;
                left: 0;
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 0px 8px;
                box-sizing: border-box;
            }
            .logo-kiri {
                height: 70px;
                object-fit: contain;
            }
            .logo-kanan {
                height: 70px;
                object-fit: contain;
            }
            </style>
        </head>
        <body>
            <table class="kop-surat">
                <tr>
                    <td class="kop-logo">
                        <img src="${logoBase64}" alt="Logo Universitas Jember" style="width: 120px;">
                    </td>
                    <td class="kop-text">
                        <span class="kementerian">KEMENTERIAN PENDIDIKAN TINGGI,</span><br>
                        <span class="sains">SAINS, DAN TEKNOLOGI</span><br>
                        <span class="univ">UNIVERSITAS JEMBER</span><br>
                        <span class="fakultas">FAKULTAS EKONOMI DAN BISNIS</span><br>
                        <span class="alamat">Jl. Kalimantan 37 - Kampus Bumi Tegal Boto Kotak Pos 159 Jember 68121<br>
                        Telepon 0331-337990 Faximile 0331-332150<br>
                        Email: feb@unej.ac.id Laman: www.feb.unej.ac.id</span>
                    </td>
                </tr>
            </table>

            <div class="header">
                <h3>SURAT KETERANGAN LULUS</h3>
                <p>Nomor: ${escapeHtml(data.nomor_surat || '......')}/DST/UN25.B4/LL/${tahunSurat}</p>
            </div>

            <p>Dekan Fakultas Ekonomi dan Bisnis menerangkan dengan sebenarnya, bahwa :</p>

            <table class="content">
                <tr><td class="col-1">Nama</td><td class="col-2">:</td><td class="col-3">${escapeHtml(formatBesarKecil(data.nama_mahasiswa))}</td></tr>
                <tr><td>NIM</td><td>:</td><td>${escapeHtml(data.nim || '-')}</td></tr>
                <tr><td>Jurusan</td><td>:</td><td>${escapeHtml(formatBesarKecil(data.jurusan))}</td></tr>
                <tr><td>Program Studi</td><td>:</td><td>${escapeHtml(formatBesarKecil(data.program_studi))}</td></tr>
                <tr><td>Tempat/ Tgl. Lahir</td><td>:</td><td>${escapeHtml(formatBesarKecil(data.tempat_lahir))}, ${escapeHtml(formatBesarKecil(formatDateNormal(data.tanggal_lahir)))}</td></tr>
                <tr><td>Judul Tugas Akhir</td><td>:</td><td>${escapeHtml(data.judul_tugas_akhir || '-')}</td></tr>
                <tr><td>No. Ijasah Nasional</td><td>:</td><td>${escapeHtml(data.nin || '-')}</td></tr>
                <tr><td>No. Transkrip Nilai</td><td>:</td><td>${escapeHtml(data.nomor_transkrip || '-')}</td></tr>
                <tr><td>IPK</td><td>:</td><td>${escapeHtml(formatIpk(data.ipk))}</td></tr>
                <tr><td>Predikat Kelulusan</td><td>:</td><td>${escapeHtml(formatBesarKecil(data.predikat))}</td></tr>
            </table>

            <p style="text-align: justify; margin-top: 15px;">Berdasarkan Berita Acara Ujian tanggal ${escapeHtml(formatDateNormal(data.tanggal_lulus))}, yang bersangkutan telah dinyatakan "LULUS" pada Jurusan ${escapeHtml(data.jurusan || '-')} Program Studi ${escapeHtml(data.program_studi || '-')} dan berhak mengikuti pelaksanaan wisuda. Ijasah dan Transkrip nilai masih dalam proses penyelesaian oleh Fakultas Ekonomi dan Bisnis Universitas Jember. Surat ini berlaku selama 3 (tiga) bulan sejak diterbitkan.</p>
            <p style="text-align: justify;">Demikian Surat Keterangan ini dibuat agar dapat dipergunakan sebagaimana mestinya.</p>

            <div class="signature-section clearfix">
                <div class="photo-box">
                    <div class="photo-text">Pas Photo<br>hitam putih<br>3x4</div>
                </div>

                <div class="signature">
                    <p>Jember, ${escapeHtml(formatDateNormal(data.tanggal_pembuatan_surat))}<br>Dekan,</p>
                    <br><br><br>
                    <p style="margin: 0;"><b>Prof. Dr. Isti Fadah, M.Si.</b></p>
                    <p style="margin: 0;">NIP. 196610201990022001</p>
                </div>
            </div>

            <div class="footer-surat">
                <img src="${fibaaBase64}" alt="Logo FIBAA" class="logo-kiri">
                <img src="${bluBase64}" alt="Logo BLU" class="logo-kanan">
            </div>
        </body>
        </html>
    `;
};

const generateSklPdfBuffer = async (data) => {
    const htmlContent = buildSklHtml(data);
    let browser;
    try {
        const launchOptions = {
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-gpu'
            ]
        };
        if (process.env.PUPPETEER_EXECUTABLE_PATH) {
            launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
        }
        browser = await puppeteer.launch(launchOptions);
        const page = await browser.newPage();
        await page.setContent(htmlContent, { waitUntil: 'networkidle0' });
        return await page.pdf({
            format: 'A4',
            printBackground: true,
            margin: { top: '1cm', right: '2cm', bottom: '0cm', left: '2cm' }
        });
    } finally {
        if (browser) {
            await browser.close();
        }
    }
};

const generateTranskripWithKopBuffer = async (id) => {
    const fileName = `transkrip_${id}.pdf`;
    const { data: fileData, error: errFile } = await supabase.storage.from('transkrip').download(fileName);
    if (errFile || !fileData) {
        throw new Error("File transkrip tidak ditemukan. Pastikan transkrip sudah diunggah untuk mahasiswa ini.");
    }

    const transkripBuffer = await fileData.arrayBuffer();

    const kopSuratPath = path.resolve(__dirname, '../assets/kop surat SKL.pdf');
    if (!fs.existsSync(kopSuratPath)) {
        throw new Error("File template Kop Surat tidak ditemukan di server.");
    }
    const kopSuratBuffer = fs.readFileSync(kopSuratPath);

    const transkripPdf = await PDFDocument.load(transkripBuffer);
    const kopSuratPdf = await PDFDocument.load(kopSuratBuffer);

    const mergedPdf = await PDFDocument.create();
    const embeddedKopSurat = await mergedPdf.embedPage(kopSuratPdf.getPages()[0]);

    const transkripPageIndices = transkripPdf.getPageIndices();
    for (const idx of transkripPageIndices) {
        const transkripPage = transkripPdf.getPages()[idx];
        const embeddedTranskrip = await mergedPdf.embedPage(transkripPage);

        const newPage = mergedPdf.addPage([embeddedKopSurat.width, embeddedKopSurat.height]);

        newPage.drawPage(embeddedKopSurat, {
            x: 0,
            y: 0,
            width: embeddedKopSurat.width,
            height: embeddedKopSurat.height,
        });

        const scale = (embeddedKopSurat.width / embeddedTranskrip.width) * 1.0;
        const scaledWidth = embeddedTranskrip.width * scale;
        const scaledHeight = embeddedTranskrip.height * scale;
        const xPos = (embeddedKopSurat.width - scaledWidth) / 2;
        const offsetTop = 40;
        const yPos = embeddedKopSurat.height - scaledHeight - offsetTop;

        newPage.drawPage(embeddedTranskrip, {
            x: xPos,
            y: yPos,
            width: scaledWidth,
            height: scaledHeight,
        });
    }

    return await mergedPdf.save();
};

const loginAdmin = async (req, res) => {
    const { username, password } = req.body || {};
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        return res.status(500).json({
            status: 'error',
            message: 'Konfigurasi JWT_SECRET server belum lengkap.'
        });
    }

    if (!username || !password) {
        return res.status(400).json({
            status: 'error',
            message: 'Username dan password wajib diisi.'
        });
    }

    try {
        const user = await userStore.findByUsername(username);
        if (!user || !userStore.verifyPassword(password, user.password_hash)) {
            return res.status(401).json({
                status: 'error',
                message: 'Username atau password salah'
            });
        }

        if (user.is_active === false) {
            return res.status(403).json({
                status: 'error',
                message: 'Akun Anda sedang dinonaktifkan. Hubungi Admin.'
            });
        }

        const userPayload = {
            id: Number(user.id),
            username: user.username,
            nama: user.nama,
            nip: user.nip || '',
            jabatan: user.jabatan || '',
            unit_prodi: userStore.normalizeUnitProdi(user.unit_prodi),
            role: user.role
        };

        const token = jwt.sign(userPayload, secret, { expiresIn: '1d' });
        const permissions = await permissionStore.getRolePermissions(user.role);

        return res.status(200).json({
            status: 'success',
            message: 'Login berhasil',
            token: token,
            user: {
                ...userPayload,
                permissions
            }
        });
    } catch (error) {
        console.error('Error loginAdmin:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Gagal memverifikasi akun ke database: ' + error.message
        });
    }
};

const getOperatorProdiList = (req) => {
    if (req.user && req.user.role === 'operator') {
        return userStore.normalizeUnitProdi(req.user.unit_prodi);
    }
    return null;
};

const verifyRecordProdiAccess = async (req, id) => {
    const operatorProdiList = getOperatorProdiList(req);
    if (operatorProdiList === null) return { allowed: true };
    if (operatorProdiList.length === 0) {
        return { allowed: false, status: 403, message: 'Akun Operator belum memiliki Program Studi yang ditugaskan.' };
    }

    const { data, error } = await supabase
        .from('skl_mahasiswa')
        .select('id, program_studi')
        .eq('id', id)
        .single();

    if (error || !data) {
        return { allowed: false, status: 404, message: 'Data tidak ditemukan' };
    }
    if (!operatorProdiList.includes(data.program_studi)) {
        return { allowed: false, status: 403, message: `Akses ditolak. Akun Anda hanya diizinkan mengelola Program Studi: ${operatorProdiList.join(', ')}.` };
    }
    return { allowed: true };
};

const getAllSkl = async (req, res) => {
    try {
        const operatorProdiList = getOperatorProdiList(req);
        if (operatorProdiList !== null && operatorProdiList.length === 0) {
            return res.status(403).json({ status: 'error', message: 'Akun Operator belum memiliki Program Studi yang ditugaskan.' });
        }

        let query = supabase
            .from('skl_mahasiswa')
            .select('*')
            .order('id', { ascending: false });

        if (operatorProdiList && operatorProdiList.length > 0) {
            query = query.in('program_studi', operatorProdiList);
        }

        const { data, error } = await query;

        if (error) throw error;
        res.status(200).json({ status: 'success', data: data });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

const createSkl = async (req, res) => {
    try {
        const payload = req.body;
        const isBulk = Array.isArray(payload);
        const operatorProdiList = getOperatorProdiList(req);

        if (operatorProdiList !== null && operatorProdiList.length === 0) {
            return res.status(403).json({ status: 'error', message: 'Akun Operator belum memiliki Program Studi yang ditugaskan.' });
        }

        if (isBulk) {
            if (operatorProdiList && payload.some(item => !operatorProdiList.includes(item.program_studi))) {
                return res.status(403).json({
                    status: 'error',
                    message: `Akses ditolak. Akun Anda hanya dapat mengimpor data untuk Program Studi: ${operatorProdiList.join(', ')}.`
                });
            }

            const nims = payload.map(item => item.nim).filter(n => n);
            const { data: existingData, error: errCheck } = await supabase
                .from('skl_mahasiswa')
                .select('nim')
                .in('nim', nims);

            if (errCheck) throw errCheck;

            const existingNims = existingData.map(d => d.nim);
            const newData = payload.filter(item => !existingNims.includes(item.nim));

            if (newData.length === 0) {
                return res.status(400).json({ status: 'error', message: 'Semua data dalam Excel sudah terdaftar di sistem.' });
            }

            const { data, error } = await supabase
                .from('skl_mahasiswa')
                .insert(newData)
                .select();

            if (error) throw error;

            return res.status(201).json({
                status: 'success',
                message: `${newData.length} data berhasil disimpan, ${payload.length - newData.length} dilewati (duplikat).`,
                data: data
            });
        } else {
            if (operatorProdiList && !operatorProdiList.includes(payload.program_studi)) {
                return res.status(403).json({
                    status: 'error',
                    message: `Akses ditolak. Akun Anda hanya dapat menambahkan data untuk Program Studi: ${operatorProdiList.join(', ')}.`
                });
            }

            const { data: cekData, error: errorCek } = await supabase
                .from('skl_mahasiswa')
                .select('nim')
                .eq('nim', payload.nim);

            if (errorCek) throw errorCek;

            if (cekData && cekData.length > 0) {
                return res.status(400).json({
                    status: 'error',
                    message: `Peringatan: Data dengan NIM ${payload.nim} sudah terdaftar di sistem!`
                });
            }

            const { data, error } = await supabase
                .from('skl_mahasiswa')
                .insert([payload])
                .select();

            if (error) throw error;

            return res.status(201).json({
                status: 'success',
                message: 'Data berhasil disimpan',
                data: data
            });
        }
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

const cetakSkl = async (req, res) => {
    try {
        const { id } = req.params;
        const access = await verifyRecordProdiAccess(req, id);
        if (!access.allowed) {
            return res.status(access.status).json({ status: 'error', message: access.message });
        }

        const { data, error } = await supabase.from('skl_mahasiswa').select('*').eq('id', id).single();
        if (error || !data) throw error || new Error("Data tidak ditemukan");

        const pdfBuffer = await generateSklPdfBuffer(data);

        res.setHeader('Content-Disposition', `inline; filename="SKL_${data.nim}.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        res.send(pdfBuffer);

    } catch (error) {
        console.error("Error cetak PDF:", error);
        res.status(500).json({ status: 'error', message: "Gagal mencetak PDF" });
    }
};

const deleteSkl = async (req, res) => {
    try {
        const { id } = req.params;
        const access = await verifyRecordProdiAccess(req, id);
        if (!access.allowed) {
            return res.status(access.status).json({ status: 'error', message: access.message });
        }

        const { data, error } = await supabase
            .from('skl_mahasiswa')
            .delete()
            .eq('id', id)
            .select();

        if (error) throw error;

        if (data.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Data tidak ditemukan' });
        }

        res.status(200).json({
            status: 'success',
            message: 'Data berhasil dihapus',
            data: data
        });
    } catch (error) {
        console.error("Error menghapus data:", error);
        res.status(500).json({ status: 'error', message: error.message });
    }
};

const updateSkl = async (req, res) => {
    try {
        const { id } = req.params;
        const access = await verifyRecordProdiAccess(req, id);
        if (!access.allowed) {
            return res.status(access.status).json({ status: 'error', message: access.message });
        }

        const operatorProdiList = getOperatorProdiList(req);
        if (operatorProdiList && req.body && req.body.program_studi && !operatorProdiList.includes(req.body.program_studi)) {
            return res.status(403).json({
                status: 'error',
                message: `Akses ditolak. Akun Anda hanya diizinkan mengelola Program Studi: ${operatorProdiList.join(', ')}.`
            });
        }

        const { data, error } = await supabase
            .from('skl_mahasiswa')
            .update(req.body)
            .eq('id', id)
            .select();

        if (error) throw error;

        if (data.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Data tidak ditemukan' });
        }

        res.status(200).json({
            status: 'success',
            message: 'Data berhasil diperbarui',
            data: data
        });
    } catch (error) {
        console.error("Error update data:", error);
        res.status(500).json({ status: 'error', message: error.message });
    }
};

const uploadTranskrip = async (req, res) => {
    try {
        const { id } = req.params;
        const access = await verifyRecordProdiAccess(req, id);
        if (!access.allowed) {
            return res.status(access.status).json({ status: 'error', message: access.message });
        }
        if (!req.file) {
            return res.status(400).json({ status: 'error', message: 'Tidak ada file transkrip yang diunggah' });
        }

        const fileName = `transkrip_${id}.pdf`;

        const { error } = await supabase.storage
            .from('transkrip')
            .upload(fileName, req.file.buffer, {
                contentType: 'application/pdf',
                upsert: true
            });

        if (error) {
            console.error("Supabase Storage Error:", error);
            if (error.message.includes('bucket not found')) {
                throw new Error("Bucket 'transkrip' tidak ditemukan di Supabase Storage. Harap buat bucket tersebut terlebih dahulu.");
            }
            throw error;
        }

        res.status(200).json({ status: 'success', message: 'Transkrip berhasil diunggah' });
    } catch (error) {
        console.error("Error upload transkrip:", error);
        res.status(500).json({ status: 'error', message: error.message });
    }
};

const cetakTranskrip = async (req, res) => {
    try {
        const { id } = req.params;
        const access = await verifyRecordProdiAccess(req, id);
        if (!access.allowed) {
            return res.status(access.status).json({ status: 'error', message: access.message });
        }

        const { data: mhs, error: errMhs } = await supabase.from('skl_mahasiswa').select('nim').eq('id', id).single();
        if (errMhs || !mhs) throw new Error("Data mahasiswa tidak ditemukan");

        const mergedPdfBytes = await generateTranskripWithKopBuffer(id);

        res.setHeader('Content-Disposition', `inline; filename="Transkrip_Kop_${mhs.nim}.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        res.send(Buffer.from(mergedPdfBytes));

    } catch (error) {
        console.error("Error cetak transkrip:", error);
        res.status(500).json({ status: 'error', message: error.message });
    }
};

const cetakBerkas = async (req, res) => {
    try {
        const { id } = req.params;
        const access = await verifyRecordProdiAccess(req, id);
        if (!access.allowed) {
            return res.status(access.status).json({ status: 'error', message: access.message });
        }

        const { data, error } = await supabase.from('skl_mahasiswa').select('*').eq('id', id).single();
        if (error || !data) throw error || new Error("Data tidak ditemukan");

        const sklPdfBuffer = await generateSklPdfBuffer(data);

        let transkripPdfBuffer = null;
        try {
            transkripPdfBuffer = await generateTranskripWithKopBuffer(id);
        } catch (err) {
            console.log("Transkrip tidak ditemukan/gagal di-load untuk digabung.", err.message);
        }

        const finalPdf = await PDFDocument.create();
        const sklDoc = await PDFDocument.load(sklPdfBuffer);
        const sklPages = await finalPdf.copyPages(sklDoc, sklDoc.getPageIndices());
        sklPages.forEach(p => finalPdf.addPage(p));

        if (transkripPdfBuffer) {
            const transkripDoc = await PDFDocument.load(transkripPdfBuffer);
            const transkripPages = await finalPdf.copyPages(transkripDoc, transkripDoc.getPageIndices());
            transkripPages.forEach(p => finalPdf.addPage(p));
        }

        const mergedPdfBytes = await finalPdf.save();

        res.setHeader('Content-Disposition', `inline; filename="Berkas_SKL_Transkrip_${data.nim}.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        res.send(Buffer.from(mergedPdfBytes));

    } catch (error) {
        console.error("Error cetak berkas:", error);
        res.status(500).json({ status: 'error', message: "Gagal mencetak berkas gabungan" });
    }
};

module.exports = { getAllSkl, createSkl, cetakSkl, deleteSkl, updateSkl, loginAdmin, uploadTranskrip, cetakTranskrip, cetakBerkas };
