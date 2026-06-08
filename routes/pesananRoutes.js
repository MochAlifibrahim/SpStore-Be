const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');

router.get('/', auth, (req, res) => {
    res.json({ success: true, message: 'Pesanan routes coming soon' });
});

module.exports = router;