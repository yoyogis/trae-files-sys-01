import express from 'express';
import multer from 'multer';
import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// 确保uploads目录存在
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 配置multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// 配置SQLite数据库
const db = new sqlite3.Database(':memory:');

// 创建files表
db.serialize(() => {
  db.run(`CREATE TABLE files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    originalName TEXT NOT NULL,
    path TEXT NOT NULL,
    size INTEGER NOT NULL,
    mimetype TEXT NOT NULL,
    uploadTime DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static(uploadsDir));

// 获取所有文件
app.get('/api/files', (req, res) => {
  db.all('SELECT * FROM files ORDER BY uploadTime DESC', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// 上传文件
app.post('/api/files', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  const { filename, originalname, path: filePath, size, mimetype } = req.file;

  const stmt = db.prepare(`INSERT INTO files (filename, originalName, path, size, mimetype) VALUES (?, ?, ?, ?, ?)`);
  stmt.run(filename, originalname, filePath, size, mimetype, (err) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ id: stmt.lastID, filename, originalName: originalname, path: filePath, size, mimetype });
  });
  stmt.finalize();
});

// 下载文件
app.get('/api/files/:id/download', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM files WHERE id = ?', [id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.download(row.path, row.originalName);
  });
});

// 删除文件
app.delete('/api/files/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM files WHERE id = ?', [id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    // 删除文件
    fs.unlink(row.path, (err) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      // 删除数据库记录
      db.run('DELETE FROM files WHERE id = ?', [id], (err) => {
        if (err) {
          res.status(500).json({ error: err.message });
          return;
        }
        res.json({ message: 'File deleted successfully' });
      });
    });
  });
});

// 获取文件内容
app.get('/api/files/:id/content', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM files WHERE id = ?', [id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    // 读取文本文件内容
    fs.readFile(row.path, 'utf8', (err, data) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ content: data });
    });
  });
});

// 更新文件内容
app.put('/api/files/:id/content', (req, res) => {
  const { id } = req.params;
  const { content } = req.body;
  db.get('SELECT * FROM files WHERE id = ?', [id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    // 写入文件内容
    fs.writeFile(row.path, content, 'utf8', (err) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ message: 'File content updated successfully' });
    });
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
