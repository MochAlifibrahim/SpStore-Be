const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/authMiddleware');
const admin = require('../middleware/adminMiddleware');

// GET all users (admin only)
router.get('/users', auth, admin, async (req, res) => {
    try {
        const [users] = await db.query('SELECT id_user, nama, email, role, created_at FROM users ORDER BY id_user DESC');
        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;