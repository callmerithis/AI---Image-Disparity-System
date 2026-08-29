# 🎯 Image Disparity System

> An advanced AI-powered computer vision web application that performs real-time image and video analysis — including disparity map generation, foreground/background segmentation, and positional metadata extraction.

---

## 📌 Project Overview

The **Image Disparity System** is a full-stack web application that leverages the power of the **U-2-Net-P (ONNX)** deep learning model to perform dense pixel-level segmentation on images and videos. It provides visual outputs including disparity heatmaps, foreground masks, and background masks — all accessible through a clean, secure web interface.

---

## 🗂️ Project Structure

```
Image Disparity System/
├── backend/                   # Python Flask API server
│   ├── app.py                 # Main Flask application & API endpoints
│   ├── download_models.py     # Auto-downloads U-2-Net-P ONNX model
│   └── models/
│       └── u2netp.onnx        # Lightweight AI segmentation model (~4.7 MB)
│
├── frontend/                  # React (Vite) web application
│   ├── src/
│   │   ├── components/        # UI Components
│   │   ├── App.jsx            # Root React component
│   │   ├── main.jsx           # React entry point
│   │   └── index.css          # Global styles
│   ├── index.html             # HTML entry point
│   ├── package.json           # Node.js dependencies
│   └── vite.config.js         # Vite build configuration
│
└── Img&Vid/                   # Sample images and videos for testing
```

---

## ⚙️ Core Features

### 🖼️ Image Analysis
- **Disparity Map Generation** — Sobel edge-gradient heatmap (JET colormap) to visualize depth and texture differences
- **Foreground Extraction** — Soft alpha-blended AI segmentation using U-2-Net-P for precise subject isolation
- **Background Extraction** — Clean background separation from subject
- **Position Metadata** — Bounding box coordinates, coverage %, normalized center, aspect ratio, and edge proximity

### 🎬 Video Analysis
- Frame-by-frame analysis with evenly spaced sampling
- Per-frame disparity map, foreground & background mask generation
- Video metadata: total frames, FPS, duration, resolution
- Configurable max frame limit

### 🔐 Secure Admin Login
- Token-based authentication system
- Protected dashboard with system reports and logs

---

## 🧠 AI Model

| Detail | Value |
|--------|-------|
| **Model** | U-2-Net-P (Micro Segmenter) |
| **Format** | ONNX |
| **Size** | ~4.7 MB |
| **Input Size** | 320 x 320 |
| **Source** | danielgatis/rembg |
| **Purpose** | Dense pixel-level foreground segmentation |

---

## 🛠️ Tech Stack

### Backend
| Technology | Purpose |
|------------|---------|
| Python | Core backend language |
| Flask | Web API framework |
| Flask-CORS | Cross-origin request handling |
| OpenCV (cv2) | Image & video processing |
| NumPy | Numerical operations |
| ONNX Runtime (via cv2.dnn) | AI model inference |

### Frontend
| Technology | Purpose |
|------------|---------|
| React 19 | UI framework |
| Vite 5 | Build tool & dev server |
| Framer Motion | Animations |
| Axios | HTTP requests to backend |
| Lucide React | Icon library |
| React Router DOM | Client-side routing |

---

## 🚀 Getting Started

### Prerequisites
- Python 3.8+
- Node.js 18+
- npm or yarn

### Backend Setup
```bash
cd backend
pip install flask flask-cors opencv-python numpy
python app.py
```
> The server starts at http://localhost:5001
> The U-2-Net-P ONNX model is auto-downloaded on first run.

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
> The app runs at http://localhost:5173

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/analyze_camouflage | Analyze a single image |
| POST | /api/analyze_video | Analyze a video file |
| POST | /api/login | Admin authentication |
| GET  | /api/data | Fetch dashboard reports & logs |

---

## 📊 Analysis Output (Image)

```json
{
  "success": true,
  "position": [x, y, width, height],
  "position_meta": {
    "coverage_pct": 45.2,
    "fg_coverage_pct": 38.7,
    "normalized_center": { "x": 0.512, "y": 0.487 },
    "aspect_ratio": 0.75,
    "edge_proximity": {
      "top": 12.3, "bottom": 10.1,
      "left": 8.5, "right": 9.0
    }
  },
  "views": {
    "disparityMap": "<base64_image>",
    "foregroundMask": "<base64_image>",
    "backgroundMask": "<base64_image>"
  }
}
```

---

## 🖼️ Sample Assets

The Img&Vid/ folder contains sample files for testing the system:
- portrait-man-ai-generated-image_1025900-98.jpg — Sample portrait image
- youtube-video.mp4 — Sample video for video analysis

---

## 📄 License

This project is developed for academic and research purposes.

---

*© 2026 Image Disparity System — Built with Flask & React*
