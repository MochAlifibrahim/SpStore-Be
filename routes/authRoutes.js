const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// REGISTER
router.post('/register', async (req, res) => {
    console.log("Register called:", req.body);
    
    const { nama, email, password, alamat } = req.body;
    
    if (!nama || !email || !password) {
        console.log("Missing fields:", { nama, email, password });
        return res.status(400).json({ 
            success: false, 
            message: "Nama, email, dan password wajib diisi" 
        });
    }
    
    try {
        const [existing] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        
        if (existing.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: "Email sudah terdaftar" 
            });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const [result] = await db.query(
            'INSERT INTO users (nama, email, password, alamat, role) VALUES (?, ?, ?, ?, ?)',
            [nama, email, hashedPassword, alamat || '', 'member']
        );
        
        console.log("User created:", result.insertId);
        
        res.json({ 
            success: true, 
            message: "Register berhasil" 
        });
    } catch (error) {
        console.error("Register error:", error);
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

// LOGIN
router.post('/login', async (req, res) => {
    console.log("Login called:", req.body);
    
    const { email, password } = req.body;
    
    if (!email || !password) {
        return res.status(400).json({ 
            success: false, 
            message: "Email dan password wajib diisi" 
        });
    }
    
    try {
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        
        if (users.length === 0) {
            console.log("User not found:", email);
            return res.status(400).json({ 
                success: false, 
                message: "Email atau password salah" 
            });
        }
        
        const user = users[0];
        const isValid = await bcrypt.compare(password, user.password);
        
        if (!isValid) {
            console.log("Invalid password for:", email);
            return res.status(400).json({ 
                success: false, 
                message: "Email atau password salah" 
            });
        }
        
        const token = jwt.sign(
            { id_user: user.id_user, email: user.email, role: user.role },
            process.env.JWT_SECRET || 'spstoresecret',
            { expiresIn: '7d' }
        );
        
        console.log("Login successful for:", email);
        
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
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ 
            success: false, 
            message: error.message 
        });
    }
});

//end point profil untuk login 
router.get('/profile', async (req, res) => {
    const authHeader = req.header('Authorization');
    
    if (!authHeader) {
        return res.status(401).json({ 
            success: false, 
            message: 'Token tidak ditemukan' 
        });
    }

    const token = authHeader.replace('Bearer ', '');

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'spstoresecret');
        
        const [users] = await db.query(
            'SELECT id_user, nama, email, alamat, role FROM users WHERE id_user = ?',
            [decoded.id_user]
        );

        if (users.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'User tidak ditemukan' 
            });
        }

        res.json({ 
            success: true, 
            user: users[0] 
        });

    } catch (error) {
        console.error("Profile error:", error);
        res.status(401).json({ 
            success: false, 
            message: 'Token tidak valid' 
        });
    }
});

module.exports = router;