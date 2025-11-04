const express = require('express');
const multer = require('multer');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const http = require('http');

// JWT密钥
const JWT_SECRET = 'your-secret-key-change-this';

const app = express();
const PORT = 3000;

// 创建HTTP服务器
const server = http.createServer(app);

// 创建Socket.io实例
const io = new Server(server);

// 跟踪在线用户
const onlineUsers = new Map();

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
        // 创建用户表
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) {
                console.error('Error creating users table:', err.message);
            }
        });
        // 创建文件表
        db.run(`CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            originalname TEXT NOT NULL,
            mimetype TEXT NOT NULL,
            size INTEGER NOT NULL,
            uploadTime DATETIME DEFAULT CURRENT_TIMESTAMP,
            filePath TEXT NOT NULL,
            userId INTEGER NOT NULL,
            isPublic INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (userId) REFERENCES users(id)
        )`, (err) => {
            if (err) {
                console.error('Error creating files table:', err.message);
            }
        });
    }
});

// 中间件
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use('/uploads', express.static(uploadDir));

// 验证JWT中间件
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (token == null) return res.sendStatus(401);
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// 用户注册
app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    // 简单的密码哈希（实际应用中应使用bcrypt等安全哈希算法）
    const hashedPassword = password;
    
    db.run(`INSERT INTO users (username, password) VALUES (?, ?)`, [username, hashedPassword], function(err) {
        if (err) {
            if (err.code === 'SQLITE_CONSTRAINT') {
                return res.status(400).json({ error: 'Username already exists' });
            }
            return res.status(500).json({ error: err.message });
        }
        
        // 生成JWT令牌
        const token = jwt.sign({ id: this.lastID, username }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, user: { id: this.lastID, username } });
    });
});

// 用户登录
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    db.get(`SELECT * FROM users WHERE username = ?`, [username], (err, user) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        
        if (!user || user.password !== password) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        // 生成JWT令牌
        const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, user: { id: user.id, username: user.username } });
    });
});

// 获取文件列表
app.get('/api/files', authenticateToken, (req, res) => {
    // 用户可以查看自己的文件和公开文件
    db.all(`SELECT * FROM files WHERE userId = ? OR isPublic = 1 ORDER BY uploadTime DESC`, [req.user.id], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

// 上传文件
app.post('/api/upload', authenticateToken, upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const file = req.file;
    const isPublic = req.body.isPublic === 'true' || req.body.isPublic === true;
    
    db.run(`INSERT INTO files (filename, originalname, mimetype, size, filePath, userId, isPublic) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [file.filename, file.originalname, file.mimetype, file.size, file.path, req.user.id, isPublic ? 1 : 0],
        function (err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            
            const newFile = {
                id: this.lastID, 
                filename: file.filename, 
                originalname: file.originalname,
                mimetype: file.mimetype,
                size: file.size,
                uploadTime: new Date().toISOString(),
                filePath: file.path,
                userId: req.user.id,
                isPublic: isPublic ? 1 : 0
            };
            
            // 如果是公开文件，通知所有在线用户
            if (isPublic) {
                io.emit('newPublicFile', newFile);
            }
            
            res.json(newFile);
        });
});

// 获取文件详情
app.get('/api/files/:id', authenticateToken, (req, res) => {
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
        // 检查权限：文件所有者或公开文件
        if (row.userId !== req.user.id && row.isPublic !== 1) {
            return res.status(403).json({ error: 'Access denied' });
        }
        res.json(row);
    });
});

// 更新文件内容（仅支持文本文件）
app.put('/api/files/:id', authenticateToken, (req, res) => {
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
        // 检查权限：必须是文件所有者
        if (row.userId !== req.user.id) {
            return res.status(403).json({ error: 'Access denied' });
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
app.delete('/api/files/:id', authenticateToken, (req, res) => {
    const id = req.params.id;

    db.get(`SELECT * FROM files WHERE id = ?`, [id], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!row) {
            return res.status(404).json({ error: 'File not found' });
        }
        // 检查权限：必须是文件所有者
        if (row.userId !== req.user.id) {
            return res.status(403).json({ error: 'Access denied' });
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

// Socket.io事件处理
io.on('connection', (socket) => {
    console.log('A user connected');
    
    // 监听用户登录
    socket.on('login', (user) => {
        onlineUsers.set(socket.id, user);
        console.log(`${user.username} connected`);
    });
    
    // 监听用户断开连接
    socket.on('disconnect', () => {
        const user = onlineUsers.get(socket.id);
        if (user) {
            console.log(`${user.username} disconnected`);
            onlineUsers.delete(socket.id);
        }
    });
});

// 启动服务器
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

// 导出app对象用于测试
module.exports = app;
