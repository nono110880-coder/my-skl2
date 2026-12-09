const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { requirePermission } = authMiddleware;
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });

const { getAllSkl, createSkl, cetakSkl, deleteSkl, updateSkl, loginAdmin, uploadTranskrip, cetakTranskrip, cetakBerkas } = require('../controllers/sklController');

// Rute Publik
router.post('/login', loginAdmin);

// Rute Terlindungi (Token + Hak Akses Dinamis)
router.get('/', authMiddleware, requirePermission('view_skl', 'view_dashboard'), getAllSkl);
router.get('/cetak/:id', authMiddleware, requirePermission('print_berkas'), cetakSkl);
router.get('/cetak-transkrip/:id', authMiddleware, requirePermission('print_berkas'), cetakTranskrip);
router.get('/cetak-berkas/:id', authMiddleware, requirePermission('print_berkas'), cetakBerkas);
router.post('/', authMiddleware, requirePermission('create_skl'), createSkl);
router.delete('/:id', authMiddleware, requirePermission('delete_skl'), deleteSkl);
router.put('/:id', authMiddleware, requirePermission('edit_skl'), updateSkl);
router.post('/upload-transkrip/:id', authMiddleware, requirePermission('upload_transkrip'), upload.single('transkrip'), uploadTranskrip);

module.exports = router;
