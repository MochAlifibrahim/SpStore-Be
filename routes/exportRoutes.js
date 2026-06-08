const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/authMiddleware');
const ExcelJS = require('exceljs');
const admin = require('../middleware/adminMiddleware');

// Export Products ke Excel
router.get('/products/excel', auth, admin, async (req, res) => {
    try {
        const [products] = await db.query(`
            SELECT p.id_produk, p.nama_produk, p.harga, p.stok, k.nama_kategori, p.created_at
            FROM product p
            LEFT JOIN kategori k ON p.id_kategori = k.id_kategori
            ORDER BY p.id_produk DESC
        `);

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Products');

        // Columns
        worksheet.columns = [
            { header: 'ID', key: 'id', width: 10 },
            { header: 'Product Name', key: 'name', width: 30 },
            { header: 'Price', key: 'price', width: 15 },
            { header: 'Stock', key: 'stock', width: 10 },
            { header: 'Category', key: 'category', width: 20 },
            { header: 'Created At', key: 'created', width: 20 },
        ];

        // Style header
        worksheet.getRow(1).font = { bold: true };
        worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF4CAF50' }
        };

        // Add rows
        products.forEach(product => {
            worksheet.addRow({
                id: product.id_produk,
                name: product.nama_produk,
                price: `Rp ${product.harga.toLocaleString()}`,
                stock: product.stok,
                category: product.nama_kategori || '-',
                created: new Date(product.created_at).toLocaleDateString('id-ID')
            });
        });

        // Set response header
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=products.xlsx');

        await workbook.xlsx.write(res);
        res.end();

    } catch (error) {
        console.error('Export error:', error);
        res.status(500).json({ success: false, message: 'Export failed' });
    }
});

// Export Products ke PDF 
router.get('/products/pdf', auth, admin, async (req, res) => {
    try {
        const [products] = await db.query(`
            SELECT p.id_produk, p.nama_produk, p.harga, p.stok, k.nama_kategori
            FROM product p
            LEFT JOIN kategori k ON p.id_kategori = k.id_kategori
            ORDER BY p.id_produk DESC
        `);

        let html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>Products Report</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 40px; }
                    h1 { color: #333; text-align: center; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background-color: #4CAF50; color: white; }
                    tr:nth-child(even) { background-color: #f2f2f2; }
                    .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #777; }
                </style>
            </head>
            <body>
                <h1>SP Store - Products Report</h1>
                <p>Generated: ${new Date().toLocaleDateString('id-ID')}</p>
                <table>
                    <thead>
                        <tr><th>ID</th><th>Product Name</th><th>Price</th><th>Stock</th><th>Category</th></tr>
                    </thead>
                    <tbody>
        `;

        products.forEach(p => {
            html += `<tr>
                        <td>${p.id_produk}</td>
                        <td>${p.nama_produk}</td>
                        <td>Rp ${p.harga.toLocaleString()}</td>
                        <td>${p.stok}</td>
                        <td>${p.nama_kategori || '-'}</td>
                     </tr>`;
        });

        html += `
                    </tbody>
                </table>
                <div class="footer">
                    <p>SP Store - All Rights Reserved</p>
                </div>
            </body>
            </html>
        `;

        res.setHeader('Content-Type', 'text/html');
        res.send(html);

    } catch (error) {
        console.error('Export PDF error:', error);
        res.status(500).json({ success: false, message: 'Export failed' });
    }
});

// Export Orders ke Excel
router.get('/orders/excel', auth, admin, async (req, res) => {
    try {
        const [orders] = await db.query(`
            SELECT p.id_pesanan, u.nama, p.tanggal, p.total_harga, p.status, pb.metode, pb.status_bayar
            FROM pesanan p
            JOIN members m ON p.id_member = m.id_member
            JOIN users u ON m.id_user = u.id_user
            LEFT JOIN pembayaran pb ON p.id_pesanan = pb.id_pesanan
            ORDER BY p.created_at DESC
        `);

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Orders');

        worksheet.columns = [
            { header: 'Order ID', key: 'id', width: 12 },
            { header: 'Customer', key: 'customer', width: 25 },
            { header: 'Date', key: 'date', width: 15 },
            { header: 'Total', key: 'total', width: 15 },
            { header: 'Status', key: 'status', width: 12 },
            { header: 'Payment Method', key: 'payment', width: 15 },
            { header: 'Payment Status', key: 'payment_status', width: 15 },
        ];

        worksheet.getRow(1).font = { bold: true };
        worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF2196F3' }
        };

        orders.forEach(order => {
            worksheet.addRow({
                id: order.id_pesanan,
                customer: order.nama,
                date: new Date(order.tanggal).toLocaleDateString('id-ID'),
                total: `Rp ${order.total_harga.toLocaleString()}`,
                status: order.status,
                payment: order.metode || '-',
                payment_status: order.status_bayar || '-'
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=orders.xlsx');

        await workbook.xlsx.write(res);
        res.end();

    } catch (error) {
        console.error('Export orders error:', error);
        res.status(500).json({ success: false, message: 'Export failed' });
    }
});

module.exports = router;