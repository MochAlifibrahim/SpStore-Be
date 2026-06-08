const db = require('../config/db');

const getAllKategori = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM kategori ORDER BY id_kategori ASC');
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getKategoriById = async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await db.query('SELECT * FROM kategori WHERE id_kategori = ?', [id]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
        }
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const createKategori = async (req, res) => {
    try {
        const { nama_kategori } = req.body;
        if (!nama_kategori) {
            return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
        }
        const [result] = await db.query('INSERT INTO kategori (nama_kategori) VALUES (?)', [nama_kategori]);
        const [created] = await db.query('SELECT * FROM kategori WHERE id_kategori = ?', [result.insertId]);
        res.status(201).json({ success: true, message: 'Kategori berhasil dibuat', data: created[0] });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, message: 'Nama kategori sudah ada' });
        }
        res.status(500).json({ success: false, message: error.message });
    }
};

const updateKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const { nama_kategori } = req.body;
        if (!nama_kategori) {
            return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
        }
        const [existing] = await db.query('SELECT * FROM kategori WHERE id_kategori = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
        }
        await db.query('UPDATE kategori SET nama_kategori = ? WHERE id_kategori = ?', [nama_kategori, id]);
        const [updated] = await db.query('SELECT * FROM kategori WHERE id_kategori = ?', [id]);
        res.json({ success: true, message: 'Kategori berhasil diupdate', data: updated[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const deleteKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const [existing] = await db.query('SELECT * FROM kategori WHERE id_kategori = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
        }
        const [produkTerkait] = await db.query('SELECT * FROM product WHERE id_kategori = ?', [id]);
        if (produkTerkait.length > 0) {
            return res.status(400).json({ success: false, message: 'Kategori masih digunakan oleh produk' });
        }
        await db.query('DELETE FROM kategori WHERE id_kategori = ?', [id]);
        res.json({ success: true, message: 'Kategori berhasil dihapus' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = { getAllKategori, getKategoriById, createKategori, updateKategori, deleteKategori };