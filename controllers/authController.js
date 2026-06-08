const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

exports.register = async (req, res) => {
    try {
        const { nama, email, password, alamat } = req.body;

        if (!nama || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Nama, email, dan password wajib diisi"
            });
        }

        const [checkUser] = await db.query(
            "SELECT * FROM users WHERE email = ?",
            [email]
        );

        if(checkUser.length > 0){
            return res.status(400).json({
                success: false,
                message: "Email sudah terdaftar"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await db.query(
            `INSERT INTO users (nama, email, password, alamat, role) VALUES (?, ?, ?, ?, ?)`,
            [nama, email, hashedPassword, alamat || "", "member"]
        );

        await db.query(
            `INSERT INTO members (id_user, poin, level_member, diskon, tanggal_gabung) VALUES (?, ?, ?, ?, NOW())`,
            [result.insertId, 0, "Silver", 5]
        );

        res.json({
            success: true,
            message: "Register berhasil"
        });

    } catch(error){
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email dan password wajib diisi"
            });
        }

        const [users] = await db.query(
            "SELECT * FROM users WHERE email = ?",
            [email]
        );

        if(users.length === 0){
            return res.status(400).json({
                success: false,
                message: "Email tidak ditemukan"
            });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if(!isMatch){
            return res.status(400).json({
                success: false,
                message: "Password salah"
            });
        }

        const token = jwt.sign(
            { id_user: user.id_user, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.json({
            success: true,
            message: "Login berhasil",
            token,
            user: {
                id_user: user.id_user,
                nama: user.nama,
                email: user.email,
                role: user.role
            }
        });

    } catch(error){
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.profile = async (req, res) => {
    try {
        const [users] = await db.query(
            "SELECT id_user, nama, email, alamat, role FROM users WHERE id_user = ?",
            [req.user.id_user]
        );

        if(users.length === 0){
            return res.status(404).json({
                success: false,
                message: "User tidak ditemukan"
            });
        }

        res.json({
            success: true,
            user: users[0]
        });

    } catch(error){
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};