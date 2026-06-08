const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/authMiddleware');
const admin = require('../middleware/adminMiddleware');

// GET semua produk
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM product ORDER BY id_produk DESC');
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// GET produk by ID
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await db.query('SELECT * FROM product WHERE id_produk = ?', [id]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        console.error('Error fetching product:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// POST produk baru
router.post('/', auth, admin, async (req, res) => {
    try {
        const { nama_produk, harga, stok, kategori, deskripsi, gambar } = req.body;
        
        console.log("Create product:", { nama_produk, harga, stok, kategori });
        
        if (!nama_produk || !harga || !stok) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        
        const [result] = await db.query(
            'INSERT INTO product (nama_produk, harga, stok, kategori, deskripsi, gambar) VALUES (?, ?, ?, ?, ?, ?)',
            [nama_produk, harga, stok, kategori || null, deskripsi || null, gambar || null]
        );
        
        const [newProduct] = await db.query('SELECT * FROM product WHERE id_produk = ?', [result.insertId]);
        
        res.status(201).json({ success: true, data: newProduct[0], message: 'Product created' });
    } catch (error) {
        console.error('Create error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// UPDATE produk
router.put('/:id', auth, admin, async (req, res) => {
    try {
        const { id } = req.params;
        const { nama_produk, harga, stok, kategori, deskripsi, gambar } = req.body;
        
        console.log("Update product ID:", id);
        console.log("Update data:", { nama_produk, harga, stok, kategori });
        
        const [existing] = await db.query('SELECT * FROM product WHERE id_produk = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        
        await db.query(
            `UPDATE product SET 
                nama_produk = ?, 
                harga = ?, 
                stok = ?, 
                kategori = ?, 
                deskripsi = ?, 
                gambar = ? 
            WHERE id_produk = ?`,
            [nama_produk, harga, stok, kategori || null, deskripsi || null, gambar || null, id]
        );
        
        const [updated] = await db.query('SELECT * FROM product WHERE id_produk = ?', [id]);
        
        res.json({ success: true, data: updated[0], message: 'Product updated' });
    } catch (error) {
        console.error('Update error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// DELETE produk
router.delete('/:id', auth, admin, async (req, res) => {
    try {
        const { id } = req.params;
        
        const [existing] = await db.query('SELECT * FROM product WHERE id_produk = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        
        await db.query('DELETE FROM product WHERE id_produk = ?', [id]);
        
        res.json({ success: true, message: 'Product deleted' });
    } catch (error) {
        console.error('Delete error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;