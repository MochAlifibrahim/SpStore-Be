const db = require('../config/db');

const getAllPembayaran = async (req, res) => {
    try {
        const [rows] = await db.query(`SELECT p.*, ps.tanggal as tanggal_pesanan, ps.total_harga 
            FROM pembayaran p JOIN pesanan ps ON p.id_pesanan = ps.id_pesanan ORDER BY p.created_at DESC`);
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getPembayaranById = async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await db.query(`SELECT p.*, ps.tanggal as tanggal_pesanan, ps.total_harga 
            FROM pembayaran p JOIN pesanan ps ON p.id_pesanan = ps.id_pesanan WHERE p.id_bayar = ?`, [id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Pembayaran tidak ditemukan' });
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getPembayaranByPesananId = async (req, res) => {
    try {
        const { id_pesanan } = req.params;
        const [rows] = await db.query('SELECT * FROM pembayaran WHERE id_pesanan = ?', [id_pesanan]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Pembayaran tidak ditemukan' });
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const createPembayaran = async (req, res) => {
    try {
        const { id_pesanan, metode, jumlah_bayar, bukti_pembayaran } = req.body;
        if (!id_pesanan || !metode || !jumlah_bayar) {
            return res.status(400).json({ success: false, message: 'id_pesanan, metode, dan jumlah_bayar wajib diisi' });
        }
        const [pesanan] = await db.query('SELECT * FROM pesanan WHERE id_pesanan = ?', [id_pesanan]);
        if (pesanan.length === 0) return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
        const [existing] = await db.query('SELECT * FROM pembayaran WHERE id_pesanan = ?', [id_pesanan]);
        if (existing.length > 0) return res.status(409).json({ success: false, message: 'Pesanan sudah memiliki pembayaran' });
        const [result] = await db.query(`INSERT INTO pembayaran (id_pesanan, metode, jumlah_bayar, bukti_pembayaran, status_bayar) 
            VALUES (?, ?, ?, ?, 'menunggu')`, [id_pesanan, metode, jumlah_bayar, bukti_pembayaran || null]);
        await db.query('UPDATE pesanan SET status = "diproses" WHERE id_pesanan = ?', [id_pesanan]);
        const [created] = await db.query('SELECT * FROM pembayaran WHERE id_bayar = ?', [result.insertId]);
        res.status(201).json({ success: true, message: 'Pembayaran berhasil dibuat', data: created[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const updatePembayaran = async (req, res) => {
    try {
        const { id } = req.params;
        const { status_bayar, bukti_pembayaran } = req.body;
        const [existing] = await db.query('SELECT * FROM pembayaran WHERE id_bayar = ?', [id]);
        if (existing.length === 0) return res.status(404).json({ success: false, message: 'Pembayaran tidak ditemukan' });
        if (status_bayar) {
            await db.query('UPDATE pembayaran SET status_bayar = ?, tanggal_bayar = NOW() WHERE id_bayar = ?', [status_bayar, id]);
            if (status_bayar === 'dibayar') {
                await db.query('UPDATE pesanan SET status = "dikirim" WHERE id_pesanan = ?', [existing[0].id_pesanan]);
            } else if (status_bayar === 'gagal') {
                await db.query('UPDATE pesanan SET status = "dibatalkan" WHERE id_pesanan = ?', [existing[0].id_pesanan]);
            }
        }
        if (bukti_pembayaran) {
            await db.query('UPDATE pembayaran SET bukti_pembayaran = ? WHERE id_bayar = ?', [bukti_pembayaran, id]);
        }
        const [updated] = await db.query('SELECT * FROM pembayaran WHERE id_bayar = ?', [id]);
        res.json({ success: true, message: 'Pembayaran berhasil diperbarui', data: updated[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const deletePembayaran = async (req, res) => {
    try {
        const { id } = req.params;
        const [existing] = await db.query('SELECT * FROM pembayaran WHERE id_bayar = ?', [id]);
        if (existing.length === 0) return res.status(404).json({ success: false, message: 'Pembayaran tidak ditemukan' });
        await db.query('DELETE FROM pembayaran WHERE id_bayar = ?', [id]);
        res.json({ success: true, message: 'Pembayaran berhasil dihapus' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const verifikasiPembayaran = async (req, res) => {
    try {
        const { id } = req.params;
        const { status_bayar } = req.body;
        if (!status_bayar || !['dibayar', 'gagal'].includes(status_bayar)) {
            return res.status(400).json({ success: false, message: 'Status harus "dibayar" atau "gagal"' });
        }
        const [existing] = await db.query('SELECT * FROM pembayaran WHERE id_bayar = ?', [id]);
        if (existing.length === 0) return res.status(404).json({ success: false, message: 'Pembayaran tidak ditemukan' });
        await db.query('UPDATE pembayaran SET status_bayar = ?, tanggal_bayar = NOW() WHERE id_bayar = ?', [status_bayar, id]);
        if (status_bayar === 'dibayar') {
            await db.query('UPDATE pesanan SET status = "dikirim" WHERE id_pesanan = ?', [existing[0].id_pesanan]);
        } else if (status_bayar === 'gagal') {
            await db.query('UPDATE pesanan SET status = "dibatalkan" WHERE id_pesanan = ?', [existing[0].id_pesanan]);
        }
        const [updated] = await db.query('SELECT * FROM pembayaran WHERE id_bayar = ?', [id]);
        res.json({ success: true, message: 'Pembayaran berhasil diverifikasi', data: updated[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = { getAllPembayaran, getPembayaranById, getPembayaranByPesananId, createPembayaran, updatePembayaran, deletePembayaran, verifikasiPembayaran };