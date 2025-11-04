const express = require('express');
const multer = require('multer');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// 创建uploads目录
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

// 配置multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// 配置SQLite数据库
const db = new sqlite3.Database(path.join(__dirname, 'files.db'), (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        // 创建文件表
        db.run(`CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            originalname TEXT NOT NULL,
            mimetype TEXT NOT NULL,
            size INTEGER NOT NULL,
            uploadTime DATETIME DEFAULT CURRENT_TIMESTAMP,
            filePath TEXT NOT NULL
        )`, (err) => {
            if (err) {
                console.error('Error creating table:', err.message);
            }
        });
    }
});

// 中间件
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use('/uploads', express.static(uploadDir));

// 获取文件列表
app.get('/api/files', (req, res) => {
    db.all(`SELECT * FROM files ORDER BY uploadTime DESC`, [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

// 上传文件
app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const file = req.file;
    db.run(`INSERT INTO files (filename, originalname, mimetype, size, filePath) VALUES (?, ?, ?, ?, ?)`,
        [file.filename, file.originalname, file.mimetype, file.size, file.path],
        function (err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json({ 
                id: this.lastID, 
                filename: file.filename, 
                originalname: file.originalname,
                mimetype: file.mimetype,
                size: file.size,
                uploadTime: new Date().toISOString(),
                filePath: file.path
            });
        });
});

// 获取文件详情
app.get('/api/files/:id', (req, res) => {
    const id = req.params.id;
    db.get(`SELECT * FROM files WHERE id = ?`, [id], (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (!row) {
            res.status(404).json({ error: 'File not found' });
            return;
        }
        res.json(row);
    });
});

// 更新文件内容（仅支持文本文件）
app.put('/api/files/:id', (req, res) => {
    const id = req.params.id;
    const { content } = req.body;

    if (!content) {
        return res.status(400).json({ error: 'Content is required' });
    }

    db.get(`SELECT * FROM files WHERE id = ?`, [id], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!row) {
            return res.status(404).json({ error: 'File not found' });
        }

        // 只允许更新文本文件
        const textMimeTypes = ['text/plain', 'text/html', 'text/markdown', 'text/css', 'application/javascript'];
        if (!textMimeTypes.includes(row.mimetype)) {
            return res.status(400).json({ error: 'Only text files can be edited' });
        }

        // 写入文件
        fs.writeFile(row.filePath, content, 'utf8', (err) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            // 更新文件大小
            const stats = fs.statSync(row.filePath);
            db.run(`UPDATE files SET size = ? WHERE id = ?`, [stats.size, id], (err) => {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json({ success: true, size: stats.size });
            });
        });
    });
});

// 删除文件
app.delete('/api/files/:id', (req, res) => {
    const id = req.params.id;

    db.get(`SELECT * FROM files WHERE id = ?`, [id], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!row) {
            return res.status(404).json({ error: 'File not found' });
        }

        // 删除文件
        fs.unlink(row.filePath, (err) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            // 从数据库删除记录
            db.run(`DELETE FROM files WHERE id = ?`, [id], (err) => {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json({ success: true });
            });
        });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
