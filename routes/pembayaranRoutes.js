const express = require('express');
const router = express.Router();
const pembayaranController = require('../controllers/pembayaranController');
const auth = require('../middleware/authMiddleware');
const admin = require('../middleware/adminMiddleware');

router.get('/', auth, pembayaranController.getAllPembayaran);
router.get('/:id', auth, pembayaranController.getPembayaranById);
router.get('/pesanan/:id_pesanan', auth, pembayaranController.getPembayaranByPesananId);
router.post('/', auth, pembayaranController.createPembayaran);
router.put('/:id', auth, pembayaranController.updatePembayaran);
router.put('/:id/verifikasi', auth, admin, pembayaranController.verifikasiPembayaran);
router.delete('/:id', auth, admin, pembayaranController.deletePembayaran);

module.exports = router;