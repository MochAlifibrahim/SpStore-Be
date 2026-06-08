const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/authMiddleware');
const admin = require('../middleware/adminMiddleware');

// CHECKOUT 
router.post('/checkout', auth, async (req, res) => {
    const { items, paymentMethod, total } = req.body;
    const userId = req.user.id_user;

    console.log("Checkout - userId:", userId);
    console.log("Checkout - items:", items);
    console.log("Checkout - total:", total);

    if (!items || items.length === 0) {
        return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
        const [members] = await connection.query(
            'SELECT id_member FROM members WHERE id_user = ?',
            [userId]
        );

        if (members.length === 0) {
            throw new Error('Member not found. User is not registered as member.');
        }
        const id_member = members[0].id_member;

        const [orderResult] = await connection.query(
            `INSERT INTO pesanan (id_member, tanggal, total_harga, status) 
             VALUES (?, CURDATE(), ?, 'pending')`,
            [id_member, total]
        );
        const id_pesanan = orderResult.insertId;

        for (const item of items) {
            await connection.query(
                `INSERT INTO detail_pesanan (id_pesanan, id_produk, jumlah, subtotal) 
                 VALUES (?, ?, ?, ?)`,
                [id_pesanan, item.id, item.quantity, item.price * item.quantity]
            );

            await connection.query(
                `UPDATE product SET stok = stok - ? WHERE id_produk = ?`,
                [item.quantity, item.id]
            );
        }

        await connection.query(
            `INSERT INTO pembayaran (id_pesanan, metode, jumlah_bayar, status_bayar) 
             VALUES (?, ?, ?, 'menunggu')`,
            [id_pesanan, paymentMethod, total]
        );

        await connection.commit();

        res.json({
            success: true,
            message: 'Checkout successful!',
            orderId: id_pesanan
        });

    } catch (error) {
        await connection.rollback();
        console.error('Checkout error:', error);
        res.status(500).json({
            success: false,
            message: 'Checkout failed: ' + error.message
        });
    } finally {
        connection.release();
    }
});

// GET orders by user (untuk member)
router.get('/orders', auth, async (req, res) => {
    const userId = req.user.id_user;

    try {
        const [orders] = await db.query(
            `SELECT p.*, 
                    (SELECT COUNT(*) FROM detail_pesanan WHERE id_pesanan = p.id_pesanan) as total_items
             FROM pesanan p
             JOIN members m ON p.id_member = m.id_member
             WHERE m.id_user = ?
             ORDER BY p.created_at DESC`,
            [userId]
        );

        res.json({ success: true, data: orders });
    } catch (error) {
        console.error('Get orders error:', error);
        res.status(500).json({ success: false, message: 'Failed to get orders' });
    }
});

// GET all orders (ADMIN ONLY)
router.get('/admin/orders', auth, admin, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT p.*, u.nama as customer_name, u.email 
             FROM pesanan p
             JOIN members m ON p.id_member = m.id_member
             JOIN users u ON m.id_user = u.id_user
             ORDER BY p.created_at DESC`
        );

        res.json({ success: true, data: orders });
    } catch (error) {
        console.error('Get all orders error:', error);
        res.status(500).json({ success: false, message: 'Failed to get orders' });
    }
});

// UPDATE status pesanan (ADMIN ONLY)
router.put('/admin/orders/:id/status', auth, admin, async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const validStatus = ['pending', 'diproses', 'dikirim', 'selesai', 'dibatalkan'];
    if (!validStatus.includes(status)) {
        return res.status(400).json({ 
            success: false, 
            message: 'Status tidak valid. Status yang diperbolehkan: pending, diproses, dikirim, selesai, dibatalkan' 
        });
    }

    try {
        const [existing] = await db.query('SELECT * FROM pesanan WHERE id_pesanan = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Pesanan tidak ditemukan' 
            });
        }

        await db.query('UPDATE pesanan SET status = ? WHERE id_pesanan = ?', [status, id]);

        res.json({ 
            success: true, 
            message: 'Status pesanan berhasil diupdate',
            newStatus: status
        });

    } catch (error) {
        console.error('Update status error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Gagal mengupdate status: ' + error.message 
        });
    }
});

module.exports = router;