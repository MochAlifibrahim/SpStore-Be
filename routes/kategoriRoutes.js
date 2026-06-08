const express = require('express');
const router = express.Router();
const kategoriController = require('../controllers/kategoriController');
const auth = require('../middleware/authMiddleware');
const admin = require('../middleware/adminMiddleware');

router.get('/', kategoriController.getAllKategori);
router.get('/:id', kategoriController.getKategoriById);
router.post('/', auth, admin, kategoriController.createKategori);
router.put('/:id', auth, admin, kategoriController.updateKategori);
router.delete('/:id', auth, admin, kategoriController.deleteKategori);

module.exports = router;