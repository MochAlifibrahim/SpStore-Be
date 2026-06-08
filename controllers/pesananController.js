const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');

// Diskon untuk member (10%)
const DISKON_MEMBER = 0.10;

// ======================
// CREATE PESANAN
// ======================
const createPesanan = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const user_id = req.user.id;
    const user_role = req.user.role;
    const { items, alamat_pengiriman, catatan } = req.body;

    // Validasi input
    if (!items || !Array.isArray(items) || items.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({
        success: false,
        message: 'Items pesanan wajib diisi dan tidak boleh kosong.',
      });
    }

    if (!alamat_pengiriman) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({
        success: false,
        message: 'Alamat pengiriman wajib diisi.',
      });
    }

    // Validasi setiap item
    for (const item of items) {
      if (!item.produk_id || !item.jumlah || item.jumlah < 1) {
        await connection.rollback();
        connection.release();
        return res.status(400).json({
          success: false,
          message: 'Setiap item harus memiliki produk_id dan jumlah minimal 1.',
        });
      }
    }

    // Cek stok dan hitung total
    let subtotal = 0;
    const detailItems = [];

    for (const item of items) {
      const [produkRows] = await connection.query(
        'SELECT id, nama_produk, harga, stok FROM produk WHERE id = ? FOR UPDATE',
        [item.produk_id]
      );

      if (produkRows.length === 0) {
        await connection.rollback();
        connection.release();
        return res.status(404).json({
          success: false,
          message: `Produk dengan ID ${item.produk_id} tidak ditemukan.`,
        });
      }

      const produk = produkRows[0];

      if (produk.stok < item.jumlah) {
        await connection.rollback();
        connection.release();
        return res.status(400).json({
          success: false,
          message: `Stok produk "${produk.nama_produk}" tidak mencukupi. Stok tersedia: ${produk.stok}.`,
        });
      }

      const harga_satuan = parseFloat(produk.harga);
      const subtotal_item = harga_satuan * parseInt(item.jumlah);
      subtotal += subtotal_item;

      detailItems.push({
        id: uuidv4(),
        produk_id: item.produk_id,
        nama_produk: produk.nama_produk,
        harga_satuan,
        jumlah: parseInt(item.jumlah),
        subtotal: subtotal_item,
        stok_baru: produk.stok - parseInt(item.jumlah),
      });
    }

    // Hitung diskon
    const diskon = user_role === 'member' ? subtotal * DISKON_MEMBER : 0;
    const total = subtotal - diskon;

    // Buat nomor pesanan unik
    const nomorPesanan = `SP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const pesanan_id = uuidv4();

    // Insert pesanan
    await connection.query(
      `INSERT INTO pesanan (id, nomor_pesanan, user_id, subtotal, diskon, total, alamat_pengiriman, catatan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [pesanan_id, nomorPesanan, user_id, subtotal, diskon, total, alamat_pengiriman, catatan || null]
    );

    // Insert detail pesanan & kurangi stok
    for (const detail of detailItems) {
      await connection.query(
        `INSERT INTO detail_pesanan (id, pesanan_id, produk_id, harga_satuan, jumlah, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [detail.id, pesanan_id, detail.produk_id, detail.harga_satuan, detail.jumlah, detail.subtotal]
      );

      // Kurangi stok produk
      await connection.query(
        'UPDATE produk SET stok = ?, updated_at = NOW() WHERE id = ?',
        [detail.stok_baru, detail.produk_id]
      );
    }

    await connection.commit();
    connection.release();

    // Ambil data pesanan lengkap
    const [pesananData] = await db.query(
      `SELECT p.*, u.nama as nama_pembeli, u.email as email_pembeli
       FROM pesanan p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [pesanan_id]
    );

    const [detailData] = await db.query(
      `SELECT dp.*, pr.nama_produk, pr.gambar
       FROM detail_pesanan dp
       LEFT JOIN produk pr ON dp.produk_id = pr.id
       WHERE dp.pesanan_id = ?`,
      [pesanan_id]
    );

    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat.',
      data: {
        pesanan: pesananData[0],
        detail: detailData,
        info_diskon: user_role === 'member'
          ? `Diskon member ${DISKON_MEMBER * 100}% diterapkan`
          : 'Tidak ada diskon',
      },
    });
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('Create pesanan error:', error);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// ======================
// GET ALL PESANAN (Admin)
// ======================
const getAllPesanan = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const status = req.query.status || '';

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (status) {
      whereClause += ' AND p.status = ?';
      params.push(status);
    }

    const [pesanan] = await db.query(
      `SELECT p.id, p.nomor_pesanan, p.subtotal, p.diskon, p.total, p.status,
              p.alamat_pengiriman, p.catatan, p.created_at,
              u.nama as nama_pembeli, u.email as email_pembeli
       FROM pesanan p
       LEFT JOIN users u ON p.user_id = u.id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM pesanan p ${whereClause}`,
      params
    );

    return res.status(200).json({
      success: true,
      message: 'Berhasil mengambil data pesanan.',
      data: {
        pesanan,
        pagination: {
          total,
          page,
          limit,
          total_pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('Get all pesanan error:', error);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// ======================
// GET PESANAN BY USER (Member)
// ======================
const getPesananByUser = async (req, res) => {
  try {
    const user_id = req.user.id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const [pesanan] = await db.query(
      `SELECT p.id, p.nomor_pesanan, p.subtotal, p.diskon, p.total, p.status,
              p.alamat_pengiriman, p.catatan, p.created_at
       FROM pesanan p
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [user_id, limit, offset]
    );

    const [[{ total }]] = await db.query(
      'SELECT COUNT(*) as total FROM pesanan WHERE user_id = ?',
      [user_id]
    );

    return res.status(200).json({
      success: true,
      message: 'Berhasil mengambil data pesanan.',
      data: {
        pesanan,
        pagination: {
          total,
          page,
          limit,
          total_pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('Get pesanan by user error:', error);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// ======================
// GET PESANAN BY ID
// ======================
const getPesananById = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;
    const user_role = req.user.role;

    const [pesananRows] = await db.query(
      `SELECT p.*, u.nama as nama_pembeli, u.email as email_pembeli, u.no_hp
       FROM pesanan p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [id]
    );

    if (pesananRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }

    // Member hanya bisa lihat pesanan sendiri
    if (user_role !== 'admin' && pesananRows[0].user_id !== user_id) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki akses ke pesanan ini.',
      });
    }

    const [detail] = await db.query(
      `SELECT dp.*, pr.nama_produk, pr.gambar
       FROM detail_pesanan dp
       LEFT JOIN produk pr ON dp.produk_id = pr.id
       WHERE dp.pesanan_id = ?`,
      [id]
    );

    const [pembayaran] = await db.query(
      'SELECT * FROM pembayaran WHERE pesanan_id = ?',
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Berhasil mengambil detail pesanan.',
      data: {
        pesanan: pesananRows[0],
        detail,
        pembayaran: pembayaran[0] || null,
      },
    });
  } catch (error) {
    console.error('Get pesanan by id error:', error);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// ======================
// UPDATE STATUS PESANAN (Admin)
// ======================
const updateStatusPesanan = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatus = ['pending', 'diproses', 'dikirim', 'selesai', 'dibatalkan'];
    if (!status || !validStatus.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status tidak valid. Status yang diizinkan: ${validStatus.join(', ')}`,
      });
    }

    const [existing] = await db.query('SELECT * FROM pesanan WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }

    // Jika dibatalkan, kembalikan stok
    if (status === 'dibatalkan' && existing[0].status !== 'dibatalkan') {
      const [detail] = await db.query(
        'SELECT produk_id, jumlah FROM detail_pesanan WHERE pesanan_id = ?',
        [id]
      );
      for (const item of detail) {
        await db.query(
          'UPDATE produk SET stok = stok + ?, updated_at = NOW() WHERE id = ?',
          [item.jumlah, item.produk_id]
        );
      }
    }

    await db.query(
      'UPDATE pesanan SET status = ?, updated_at = NOW() WHERE id = ?',
      [status, id]
    );

    const [updated] = await db.query('SELECT * FROM pesanan WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Status pesanan berhasil diperbarui.',
      data: updated[0],
    });
  } catch (error) {
    console.error('Update status pesanan error:', error);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

module.exports = {
  createPesanan,
  getAllPesanan,
  getPesananByUser,
  getPesananById,
  updateStatusPesanan,
};