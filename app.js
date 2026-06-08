const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Import routes
const authRoutes = require("./routes/authRoutes");
const kategoriRoutes = require("./routes/kategoriRoutes");
const pembayaranRoutes = require("./routes/pembayaranRoutes");
const pesananRoutes = require("./routes/pesananRoutes");
const productRoutes = require("./routes/productRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const exportRoutes = require("./routes/exportRoutes");
const adminRoutes = require("./routes/adminRoutes");  // ← TAMBAHKAN INI

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "SP Store API Running"
    });
});

// Routes
app.use("/auth", authRoutes);
app.use("/kategori", kategoriRoutes);
app.use("/pembayaran", pembayaranRoutes);
app.use("/pesanan", pesananRoutes);
app.use("/product", productRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/export', exportRoutes);
app.use('/admin', adminRoutes); 

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});