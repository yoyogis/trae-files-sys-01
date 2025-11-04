# 文件管理系统

一个功能完善的文件管理系统，支持多种文件格式的上传、预览、编辑、下载和删除操作。

## 功能特性

### 📁 文件上传
- 支持批量上传文件
- 自动检测文件类型
- 大文件上传支持

### 👁️ 文件预览
- **文本文件**: TXT、HTML、Markdown（带语法高亮）
- **图片**: JPG、PNG、GIF、BMP等
- **音频**: MP3、WAV、OGG等
- **视频**: MP4、TS、WebM、MOV等
- **PDF**: 内置PDF阅读器
- **Office文档**: Word、Excel、PowerPoint（通过Google Docs Viewer）

### ✏️ 文件编辑
- 支持文本文件在线编辑（TXT、HTML、Markdown）
- 支持Word和Excel文件在线编辑
- 实时保存到服务器

### 📥 文件下载
- 一键下载原始文件
- 保留文件原始格式

### 🗑️ 文件删除
- 安全删除文件
- 同时从服务器和数据库移除

### 📊 文件管理
- 文件列表展示
- 缩略图预览（图片和视频）
- 文件大小和上传时间显示
- 响应式设计，支持移动端

## 技术栈

### 后端
- **Node.js**: JavaScript运行时
- **Express**: Web应用框架
- **SQLite**: 轻量级数据库
- **Multer**: 文件上传中间件

### 前端
- **HTML5**: 页面结构
- **CSS3**: 样式设计（响应式、渐变、动画）
- **JavaScript**: 交互逻辑
- **Font Awesome**: 图标库
- **Marked.js**: Markdown解析
- **PDF.js**: PDF文件预览

## 安装步骤

### 1. 环境要求
- Node.js >= 14.x
- npm >= 6.x

### 2. 克隆项目
```bash
git clone <repository-url>
cd file-management-system
```

### 3. 安装依赖
```bash
npm install
```

### 4. 启动服务器
```bash
# 生产模式
npm start

# 开发模式（带热重载）
npm run dev
```

### 5. 访问系统
打开浏览器访问: `http://localhost:3000`

## 使用方法

### 上传文件
1. 点击右上角的「上传文件」按钮
2. 选择一个或多个文件
3. 系统自动上传并显示在文件列表中

### 预览文件
1. 点击任意文件卡片
2. 在弹出的预览窗口中查看文件内容
3. 支持图片缩放、视频播放、音频播放等操作

### 编辑文件
1. 预览支持编辑的文件（文本、Word、Excel）
2. 点击右上角的「编辑」按钮
3. 在编辑窗口中修改内容
4. 点击「保存」按钮保存更改

### 下载文件
1. 预览文件
2. 点击右上角的「下载」按钮
3. 文件将自动下载到本地

### 删除文件
1. 预览文件
2. 点击右上角的「删除」按钮
3. 确认删除操作

## 支持的文件格式

### 文本文件
- .txt, .html, .htm, .md, .markdown, .css, .js

### 图片文件
- .jpg, .jpeg, .png, .gif, .bmp, .svg, .webp

### 音频文件
- .mp3, .wav, .ogg, .flac, .aac

### 视频文件
- .mp4, .ts, .webm, .mov, .avi, .mkv

### 文档文件
- .pdf
- .doc, .docx（Word）
- .xls, .xlsx（Excel）
- .ppt, .pptx（PowerPoint）

## 项目结构

```
file-management-system/
├── public/                 # 前端静态文件
│   ├── index.html         # 主页面
│   ├── styles.css         # 样式文件
│   └── app.js             # JavaScript逻辑
├── uploads/               # 上传文件存储目录
├── server.js              # 后端服务器
├── package.json           # 项目配置
├── files.db               # SQLite数据库文件
└── README.md              # 项目说明文档
```

## 注意事项

1. **Office文件预览**: 需要网络连接，因为使用了Google Docs Viewer
2. **文件大小限制**: 默认无大小限制，但建议不要上传超过100MB的文件
3. **数据库备份**: 定期备份`files.db`文件以防止数据丢失
4. **安全性**: 本项目仅用于学习和内部使用，生产环境需要添加身份验证和授权
5. **浏览器支持**: 建议使用Chrome、Firefox、Safari或Edge的最新版本

## 配置选项

### 修改端口号
编辑`server.js`文件中的`PORT`变量：
```javascript
const PORT = 3000; // 修改为其他端口
```

### 修改上传目录
编辑`server.js`文件中的`uploadDir`变量：
```javascript
const uploadDir = path.join(__dirname, 'uploads'); // 修改为其他目录
```

## 常见问题

### Q: 为什么Office文件无法预览？
A: 请确保您的网络连接正常，并且文件格式受支持。如果问题仍然存在，请尝试刷新页面。

### Q: 编辑文件后没有保存成功？
A: 请检查网络连接，并确保您有足够的权限写入文件。

### Q: 上传文件失败？
A: 请检查文件大小是否超过服务器限制，或者文件格式是否受支持。

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request！
