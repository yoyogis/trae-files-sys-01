// 文件管理系统前端逻辑

// DOM元素
const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const fileList = document.getElementById('fileList');
const previewModal = document.getElementById('previewModal');
const editModal = document.getElementById('editModal');
const previewTitle = document.getElementById('previewTitle');
const previewContent = document.getElementById('previewContent');
const downloadBtn = document.getElementById('downloadBtn');
const deleteBtn = document.getElementById('deleteBtn');
const editBtn = document.getElementById('editBtn');
const editTitle = document.getElementById('editTitle');
const editTextarea = document.getElementById('editTextarea');
const saveEditBtn = document.getElementById('saveEditBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const closePreview = document.querySelector('.close');
const closeEdit = document.querySelector('.close-edit');

// 认证相关DOM元素
const authModal = document.getElementById('authModal');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const logoutBtn = document.getElementById('logoutBtn');
const usernameDisplay = document.getElementById('usernameDisplay');
const isPublicCheckbox = document.getElementById('isPublic');

// 表单元素
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');
const registerUsername = document.getElementById('registerUsername');
const registerPassword = document.getElementById('registerPassword');
const registerConfirmPassword = document.getElementById('registerConfirmPassword');

// 错误信息
const loginError = document.getElementById('loginError');
const registerError = document.getElementById('registerError');

// 标签按钮
const tabBtns = document.querySelectorAll('.tab-btn');

let currentFile = null;
let currentUser = null;
let token = null;
let socket = null;

// 页面加载时检查登录状态
window.addEventListener('load', () => {
    checkAuth();
    initSocket();
});

// 上传按钮点击事件
uploadBtn.addEventListener('click', () => {
    fileInput.click();
});

// 文件选择事件
fileInput.addEventListener('change', uploadFile);

// 关闭预览模态框
closePreview.addEventListener('click', () => {
    previewModal.style.display = 'none';
    clearPreviewContent();
});

// 关闭编辑模态框
closeEdit.addEventListener('click', () => {
    editModal.style.display = 'none';
});

// 点击模态框外部关闭
window.addEventListener('click', (event) => {
    if (event.target === previewModal) {
        previewModal.style.display = 'none';
        clearPreviewContent();
    }
    if (event.target === editModal) {
        editModal.style.display = 'none';
    }
});

// 检查认证状态
function checkAuth() {
    token = localStorage.getItem('token');
    currentUser = JSON.parse(localStorage.getItem('user'));
    
    if (token && currentUser) {
        // 已登录
        authModal.style.display = 'none';
        usernameDisplay.textContent = `欢迎, ${currentUser.username}`;
        loadFiles();
    } else {
        // 未登录
        authModal.style.display = 'block';
    }
}

// 登录
function login() {
    const username = loginUsername.value.trim();
    const password = loginPassword.value;
    
    if (!username || !password) {
        loginError.textContent = '请输入用户名和密码';
        return;
    }
    
    showLoading();
    
    fetch('/api/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            loginError.textContent = data.error;
        } else {
            token = data.token;
            currentUser = data.user;
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(currentUser));
            authModal.style.display = 'none';
            usernameDisplay.textContent = `欢迎, ${currentUser.username}`;
            loadFiles();
            // 通知Socket.io登录
            if (socket) {
                socket.emit('login', currentUser);
            }
        }
    })
    .catch(error => {
        console.error('Error logging in:', error);
        loginError.textContent = '登录失败，请重试';
    })
    .finally(() => {
        hideLoading();
    });
}

// 注册
function register() {
    const username = registerUsername.value.trim();
    const password = registerPassword.value;
    const confirmPassword = registerConfirmPassword.value;
    
    if (!username || !password || !confirmPassword) {
        registerError.textContent = '请填写所有字段';
        return;
    }
    
    if (password !== confirmPassword) {
        registerError.textContent = '两次输入的密码不一致';
        return;
    }
    
    showLoading();
    
    fetch('/api/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            registerError.textContent = data.error;
        } else {
            // 注册成功后自动登录
            token = data.token;
            currentUser = data.user;
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(currentUser));
            authModal.style.display = 'none';
            usernameDisplay.textContent = `欢迎, ${currentUser.username}`;
            loadFiles();
            // 通知Socket.io登录
            if (socket) {
                socket.emit('login', currentUser);
            }
        }
    })
    .catch(error => {
        console.error('Error registering:', error);
        registerError.textContent = '注册失败，请重试';
    })
    .finally(() => {
        hideLoading();
    });
}

// 退出登录
function logout() {
    token = null;
    currentUser = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    authModal.style.display = 'block';
    fileList.innerHTML = '';
    usernameDisplay.textContent = '';
    // 断开Socket.io连接
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}

// 切换标签
function switchTab(tabName) {
    // 移除所有活动类
    tabBtns.forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
    
    // 添加当前活动类
    event.target.classList.add('active');
    document.getElementById(`${tabName}Form`).classList.add('active');
    
    // 清空错误信息
    loginError.textContent = '';
    registerError.textContent = '';
}

// 初始化Socket.io
function initSocket() {
    socket = io();
    
    // 监听新的公开文件
    socket.on('newPublicFile', (file) => {
        console.log('New public file:', file);
        loadFiles();
        showSuccess('有新的公开文件上传');
    });
}

// 加载文件列表
function loadFiles() {
    showLoading();
    fetch('/api/files', {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
        .then(response => response.json())
        .then(files => {
            renderFileList(files);
        })
        .catch(error => {
            console.error('Error loading files:', error);
            showError('加载文件失败');
        })
        .finally(() => {
            hideLoading();
        });
}

// 渲染文件列表
function renderFileList(files) {
    if (files.length === 0) {
        fileList.innerHTML = '<p style="text-align: center; color: #666; grid-column: 1 / -1;">暂无文件，请上传文件</p>';
        return;
    }

    fileList.innerHTML = files.map(file => `
        <div class="file-item" onclick="previewFile(${JSON.stringify(file).replace(/"/g, '&quot;')})")>
            <div class="file-thumbnail">
                ${getThumbnailHTML(file)}
            </div>
            <div class="file-info">
                <h3>${file.originalname}</h3>
                <div class="file-meta">
                    <span><i class="fa fa-file"></i> ${formatFileSize(file.size)}</span>
                    <span><i class="fa fa-clock-o"></i> ${formatDateTime(file.uploadTime)}</span>
                </div>
            </div>
        </div>
    `).join('');
}

// 获取缩略图HTML
function getThumbnailHTML(file) {
    const mimeType = file.mimetype;
    const fileUrl = `/uploads/${file.filename}`;

    if (mimeType.startsWith('image/')) {
        return `<img src="${fileUrl}" alt="${file.originalname}">`;
    } else if (mimeType.startsWith('video/')) {
        return `<video src="${fileUrl}" muted loop playsinline style="width: 100%; height: 100%; object-fit: cover;"></video>`;
    } else if (mimeType.startsWith('audio/')) {
        return `<i class="fa fa-music"></i>`;
    } else if (mimeType === 'application/pdf') {
        return `<i class="fa fa-file-pdf-o"></i>`;
    } else if (mimeType.includes('word') || mimeType.includes('excel') || mimeType.includes('powerpoint')) {
        return `<i class="fa fa-file-excel-o"></i>`;
    } else if (mimeType.startsWith('text/')) {
        return `<i class="fa fa-file-text-o"></i>`;
    } else {
        return `<i class="fa fa-file-o"></i>`;
    }
}

// 上传文件
function uploadFile() {
    const files = fileInput.files;
    if (files.length === 0) return;

    showLoading();

    // 逐个上传文件
    const uploadPromises = Array.from(files).map(file => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('isPublic', isPublicCheckbox.checked);

        return fetch('/api/upload', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        }).then(response => response.json());
    });

    Promise.all(uploadPromises)
        .then(results => {
            showSuccess(`成功上传 ${results.length} 个文件`);
            loadFiles();
            fileInput.value = ''; // 清空文件选择
        })
        .catch(error => {
            console.error('Error uploading files:', error);
            showError('上传文件失败');
        })
        .finally(() => {
            hideLoading();
        });
}

// 预览文件
function previewFile(file) {
    currentFile = file;
    previewTitle.textContent = file.originalname;
    previewContent.innerHTML = '<div class="loading"></div>';
    previewModal.style.display = 'block';

    // 检查是否可以编辑
    const editableMimeTypes = [
        'text/plain', 'text/html', 'text/markdown',
        'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    editBtn.style.display = editableMimeTypes.includes(file.mimetype) ? 'inline-flex' : 'none';

    // 根据文件类型显示预览
    const fileUrl = `/uploads/${file.filename}`;

    if (file.mimetype.startsWith('text/plain')) {
        loadTextFile(fileUrl, 'preview-text');
    } else if (file.mimetype === 'text/markdown') {
        loadMarkdownFile(fileUrl);
    } else if (file.mimetype.startsWith('text/html')) {
        loadHtmlFile(fileUrl);
    } else if (file.mimetype.startsWith('image/')) {
        previewContent.innerHTML = `<div class="preview-image"><img src="${fileUrl}" alt="${file.originalname}"></div>`;
    } else if (file.mimetype.startsWith('video/')) {
        previewContent.innerHTML = `<video class="preview-video" controls><source src="${fileUrl}" type="${file.mimetype}"></video>`;
    } else if (file.mimetype.startsWith('audio/')) {
        previewContent.innerHTML = `<audio class="preview-audio" controls><source src="${fileUrl}" type="${file.mimetype}"></audio>`;
    } else if (file.mimetype === 'application/pdf') {
        loadPdfFile(fileUrl);
    } else if (file.mimetype.includes('word') || file.mimetype.includes('excel') || file.mimetype.includes('powerpoint')) {
        loadOfficeFile(fileUrl);
    } else {
        previewContent.innerHTML = `<div class="preview-text">无法预览此文件类型</div>`;
    }

    // 设置下载和删除按钮事件
    downloadBtn.onclick = () => downloadFile(file);
    deleteBtn.onclick = () => deleteFile(file.id);
    editBtn.onclick = () => editFile(file);
}

// 加载文本文件
function loadTextFile(url, className) {
    fetch(url)
        .then(response => response.text())
        .then(text => {
            previewContent.innerHTML = `<pre class="${className}">${escapeHtml(text)}</pre>`;
        })
        .catch(error => {
            console.error('Error loading text file:', error);
            previewContent.innerHTML = '<div class="preview-text">加载文件失败</div>';
        });
}

// 加载Markdown文件
function loadMarkdownFile(url) {
    fetch(url)
        .then(response => response.text())
        .then(text => {
            const html = marked.parse(text);
            previewContent.innerHTML = `<div class="preview-markdown">${html}</div>`;
        })
        .catch(error => {
            console.error('Error loading markdown file:', error);
            previewContent.innerHTML = '<div class="preview-text">加载文件失败</div>';
        });
}

// 加载HTML文件
function loadHtmlFile(url) {
    fetch(url)
        .then(response => response.text())
        .then(html => {
            previewContent.innerHTML = `<iframe srcdoc="${encodeURIComponent(html)}" style="width: 100%; height: 600px; border: none; border-radius: 8px;"></iframe>`;
        })
        .catch(error => {
            console.error('Error loading HTML file:', error);
            previewContent.innerHTML = '<div class="preview-text">加载文件失败</div>';
        });
}

// 加载PDF文件
function loadPdfFile(url) {
    previewContent.innerHTML = `
        <canvas id="pdfCanvas" style="width: 100%;"></canvas>
    `;

    const canvas = document.getElementById('pdfCanvas');
    const ctx = canvas.getContext('2d');

    pdfjsLib.getDocument(url).promise.then(pdf => {
        // 显示第一页
        pdf.getPage(1).then(page => {
            const viewport = page.getViewport({ scale: 1.5 });
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            page.render({
                canvasContext: ctx,
                viewport: viewport
            });
        });
    }).catch(error => {
        console.error('Error loading PDF:', error);
        previewContent.innerHTML = '<div class="preview-text">无法加载PDF文件</div>';
    });
}

// 加载Office文件
function loadOfficeFile(url) {
    // 使用Google Docs Viewer预览Office文件
    const googleViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(window.location.origin + url)}&embedded=true`;
    previewContent.innerHTML = `
        <iframe class="preview-office" src="${googleViewerUrl}"></iframe>
    `;
}

// 编辑文件
function editFile(file) {
    editTitle.textContent = `编辑 ${file.originalname}`;
    editModal.style.display = 'block';

    // 加载文件内容
    fetch(`/uploads/${file.filename}`)
        .then(response => response.text())
        .then(text => {
            editTextarea.value = text;
        })
        .catch(error => {
            console.error('Error loading file for edit:', error);
            showError('加载文件失败');
        });

    // 设置保存按钮事件
    saveEditBtn.onclick = () => {
        const content = editTextarea.value;
        saveFile(file.id, content);
    };

    // 设置取消按钮事件
    cancelEditBtn.onclick = () => {
        editModal.style.display = 'none';
    };
}

// 保存文件
function saveFile(fileId, content) {
    showLoading();

    fetch(`/api/files/${fileId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content })
    })
        .then(response => response.json())
        .then(result => {
            if (result.success) {
                showSuccess('文件保存成功');
                editModal.style.display = 'none';
                // 重新加载预览
                if (currentFile && currentFile.id === fileId) {
                    previewFile(currentFile);
                }
                loadFiles();
            } else {
                showError('保存失败');
            }
        })
        .catch(error => {
            console.error('Error saving file:', error);
            showError('保存文件失败');
        })
        .finally(() => {
            hideLoading();
        });
}

// 下载文件
function downloadFile(file) {
    const fileUrl = `/uploads/${file.filename}`;
    const a = document.createElement('a');
    a.href = fileUrl;
    a.download = file.originalname;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// 删除文件
function deleteFile(fileId) {
    if (!confirm('确定要删除此文件吗？')) return;

    showLoading();

    fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
        .then(response => response.json())
        .then(result => {
            if (result.success) {
                showSuccess('文件删除成功');
                previewModal.style.display = 'none';
                loadFiles();
            } else {
                showError('删除失败');
            }
        })
        .catch(error => {
            console.error('Error deleting file:', error);
            showError('删除文件失败');
        })
        .finally(() => {
            hideLoading();
        });
}

// 清空预览内容
function clearPreviewContent() {
    previewContent.innerHTML = '';
    currentFile = null;
}

// 显示加载动画
function showLoading() {
    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'loadingOverlay';
    loadingDiv.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(255, 255, 255, 0.8);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 9999;
    `;
    loadingDiv.innerHTML = '<div class="loading"></div>';
    document.body.appendChild(loadingDiv);
}

// 隐藏加载动画
function hideLoading() {
    const loadingDiv = document.getElementById('loadingOverlay');
    if (loadingDiv) {
        loadingDiv.remove();
    }
}

// 显示成功消息
function showSuccess(message) {
    showNotification(message, 'success');
}

// 显示错误消息
function showError(message) {
    showNotification(message, 'error');
}

// 显示通知
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        z-index: 10000;
        animation: slideIn 0.3s ease;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    `;

    if (type === 'success') {
        notification.style.background = '#28a745';
    } else if (type === 'error') {
        notification.style.background = '#dc3545';
    } else {
        notification.style.background = '#17a2b8';
    }

    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 格式化日期时间
function formatDateTime(dateTimeString) {
    const date = new Date(dateTimeString);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

// 转义HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }

    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);
