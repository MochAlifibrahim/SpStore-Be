const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

const list = async (req, res, next) => {
  try {
    const q = req.query.q || '';
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const [rows] = await pool.query(
      `SELECT p.*, k.nama_kategori FROM product p LEFT JOIN kategori k ON p.id_kategori = k.id_kategori WHERE p.nama_product LIKE ? LIMIT ? OFFSET ?`,
      [`%${q}%`, limit, offset]
    );
    res.json({ success: true, message: 'Berhasil', data: rows });
  } catch (err) { next(err); }
};

const detail = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT p.*, k.nama_kategori FROM product p LEFT JOIN kategori k ON p.id_kategori = k.id_kategori WHERE id_product = ?', [id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Product tidak ditemukan' });
    res.json({ success: true, message: 'Berhasil', data: rows[0] });
  } catch (err) { next(err); }
};

const create = async (req, res, next) => {
  try {
    const { id_kategori, nama_product, harga, stok, deskripsi } = req.body;
    const gambar = req.file ? req.file.filename : null;
    const [result] = await pool.query('INSERT INTO product (id_kategori, nama_product, harga, stok, deskripsi, gambar, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())', [id_kategori || null, nama_product, harga, stok, deskripsi || '', gambar]);
    res.json({ success: true, message: 'Berhasil tambah product', data: { id_product: result.insertId } });
  } catch (err) { next(err); }
};

const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { id_kategori, nama_product, harga, stok, deskripsi } = req.body;
    const [rows] = await pool.query('SELECT gambar FROM product WHERE id_product = ?', [id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Product tidak ditemukan' });
    const old = rows[0];
    let gambar = old.gambar;
    if (req.file) {
      gambar = req.file.filename;
      if (old.gambar) {
        const p = path.join(__dirname, '..', 'uploads', old.gambar);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
    }
    await pool.query('UPDATE product SET id_kategori = ?, nama_product = ?, harga = ?, stok = ?, deskripsi = ?, gambar = ? WHERE id_product = ?', [id_kategori || null, nama_product, harga, stok, deskripsi || '', gambar, id]);
    res.json({ success: true, message: 'Berhasil update product' });
  } catch (err) { next(err); }
};

const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT gambar FROM product WHERE id_product = ?', [id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Product tidak ditemukan' });
    const old = rows[0];
    if (old.gambar) {
      const p = path.join(__dirname, '..', 'uploads', old.gambar);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    await pool.query('DELETE FROM product WHERE id_product = ?', [id]);
    res.json({ success: true, message: 'Berhasil hapus product' });
  } catch (err) { next(err); }
};

module.exports = { list, detail, create, update, remove };

