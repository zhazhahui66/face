class FaceDetector {
    constructor() {
        this.video = document.getElementById('video');
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.statusDiv = document.getElementById('status');
        this.faceCountDiv = document.getElementById('faceCount');
        
        this.model = null;
        this.isRunning = false;
        this.detectionHistory = [];
        this.stats = {
            maxFaces: 0,
            totalFaces: 0,
            detectionCount: 0
        };

        this.setupEventListeners();
        this.initModel();
    }

    setupEventListeners() {
        this.startBtn.addEventListener('click', () => this.startCamera());
        this.stopBtn.addEventListener('click', () => this.stopCamera());
    }

    async initModel() {
        try {
            this.statusDiv.innerHTML = '<span class="loading-spinner"></span> 加载人脸识别模型...';
            
            // 加载BlazeFace模型用于人脸检测
            this.model = await blazeface.load();
            
            this.statusDiv.className = 'status ready';
            this.statusDiv.textContent = '✓ 模型加载完成，点击启动摄像头';
            this.startBtn.disabled = false;
        } catch (error) {
            console.error('模型加载失败:', error);
            this.statusDiv.className = 'status error';
            this.statusDiv.textContent = '✗ 模型加载失败: ' + error.message;
        }
    }

    async startCamera() {
        try {
            this.statusDiv.className = 'status loading';
            this.statusDiv.textContent = '<span class="loading-spinner"></span> 请求摄像头权限...';
            
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 640, height: 480 },
                audio: false
            });

            this.video.srcObject = stream;
            this.video.onloadedmetadata = () => {
                this.canvas.width = this.video.videoWidth;
                this.canvas.height = this.video.videoHeight;
                this.isRunning = true;
                this.startBtn.disabled = true;
                this.stopBtn.disabled = false;
                this.statusDiv.className = 'status running';
                this.statusDiv.textContent = '✓ 摄像头已启动，正在检测...';
                this.detectFaces();
            };
        } catch (error) {
            console.error('摄像头启动失败:', error);
            this.statusDiv.className = 'status error';
            this.statusDiv.textContent = '✗ 无法访问摄像头: ' + error.message;
        }
    }

    stopCamera() {
        this.isRunning = false;
        const stream = this.video.srcObject;
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
        this.video.srcObject = null;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        this.statusDiv.className = 'status ready';
        this.statusDiv.textContent = '✓ 摄像头已停止';
    }

    async detectFaces() {
        if (!this.isRunning) return;

        try {
            // 检测人脸
            const predictions = await this.model.estimateFaces(this.video, false);
            
            // 更新人脸数量
            const faceCount = predictions.length;
            this.faceCountDiv.textContent = faceCount;
            
            // 更新统计
            this.updateStats(faceCount);
            
            // 绘制人脸框
            this.drawFaces(predictions);
            
            // 记录历史
            if (document.getElementById('recordHistory').checked) {
                this.recordHistory(faceCount);
            }
        } catch (error) {
            console.error('检测失败:', error);
        }

        requestAnimationFrame(() => this.detectFaces());
    }

    drawFaces(predictions) {
        // 清空画布
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (!document.getElementById('drawBox').checked) return;

        predictions.forEach((prediction, index) => {
            const start = prediction.start;
            const end = prediction.end;
            const width = end[0] - start[0];
            const height = end[1] - start[1];

            // 绘制人脸框
            this.ctx.strokeStyle = '#00ff00';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(start[0], start[1], width, height);

            // 绘制标签
            if (document.getElementById('drawLabel').checked) {
                this.ctx.fillStyle = '#00ff00';
                this.ctx.font = 'bold 16px Arial';
                this.ctx.fillText(`人脸 ${index + 1}`, start[0], start[1] - 10);

                // 绘制置信度
                const confidence = (prediction.probability[0] * 100).toFixed(1);
                this.ctx.font = '12px Arial';
                this.ctx.fillText(`置信度: ${confidence}%`, start[0], start[1] + height + 20);
            }
        });
    }

    updateStats(faceCount) {
        this.stats.detectionCount++;
        this.stats.totalFaces += faceCount;
        
        if (faceCount > this.stats.maxFaces) {
            this.stats.maxFaces = faceCount;
        }

        const avgFaces = (this.stats.totalFaces / this.stats.detectionCount).toFixed(1);

        document.getElementById('maxFaces').textContent = this.stats.maxFaces;
        document.getElementById('avgFaces').textContent = avgFaces;
        document.getElementById('detectionCount').textContent = this.stats.detectionCount;
    }

    recordHistory(faceCount) {
        const now = new Date();
        const timeStr = now.toLocaleTimeString('zh-CN');
        
        this.detectionHistory.unshift({
            time: timeStr,
            count: faceCount
        });

        // 只保留最近10条记录
        if (this.detectionHistory.length > 10) {
            this.detectionHistory.pop();
        }

        this.updateHistoryDisplay();
    }

    updateHistoryDisplay() {
        const historyList = document.getElementById('historyList');
        
        if (this.detectionHistory.length === 0) {
            historyList.innerHTML = '<div style="color: #999; text-align: center; padding: 20px;">暂无记录</div>';
            return;
        }

        historyList.innerHTML = this.detectionHistory.map(item => `
            <div class="history-item">
                <span class="history-time">${item.time}</span>
                <span class="history-count">${item.count} 个人脸</span>
            </div>
        `).join('');
    }
}

// 等待页面加载完成后初始化
window.addEventListener('load', () => {
    new FaceDetector();
});
