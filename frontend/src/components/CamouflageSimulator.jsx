import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  Eye,
  EyeOff,
  Sun,
  RotateCcw,
  Layers,
  SlidersHorizontal,
  ImageIcon,
  Crosshair,
  ShieldCheck,
  ChevronDown,
  Maximize2,
  Download,
  Scan,
  MapPin,
  Palette,
  Info,
  ZoomIn,
  Columns,
  RefreshCw,
  FileText,
  MousePointer2,
  Eraser,
  Trash2,
  Paintbrush,
  PaintBucket,
  Undo2,
  Video,
  Film,
  Clock,
} from 'lucide-react';
import axios from 'axios';

/* ═══════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════ */
const MODES = [
  { id: 'normal', label: 'Original View', icon: <Eye size={15} />, description: 'Original unprocessed image' },
  { id: 'disparity', label: 'Depth Map', icon: <FileText size={15} />, description: 'Texture variance visualized as Heatmap' },
  { id: 'foreground', label: 'Target Mask', icon: <Crosshair size={15} />, description: 'Perfect accurate foreground cutout' },
  { id: 'background', label: 'Background Split', icon: <ImageIcon size={15} />, description: 'Remaining isolated environment background' },
];

const DEFAULT_FILTERS = {
  contrast: 100,
  brightness: 100,
  saturation: 100,
  grayscale: 0,
  hueRotate: 0,
  blur: 0,
  sepia: 0,
};

const MODE_PRESETS = {
  normal: { ...DEFAULT_FILTERS },
  disparity: { ...DEFAULT_FILTERS },
  foreground: { ...DEFAULT_FILTERS },
  background: { ...DEFAULT_FILTERS },
};

const ENVIRONMENT_PRESETS = [
  { label: 'Desert', icon: '🏜️', filters: { contrast: 110, brightness: 120, saturation: 60, grayscale: 10, hueRotate: 30, blur: 0, sepia: 40 } },
  { label: 'Forest', icon: '🌲', filters: { contrast: 90, brightness: 80, saturation: 50, grayscale: 20, hueRotate: 90, blur: 0.3, sepia: 10 } },
  { label: 'Snow', icon: '❄️', filters: { contrast: 140, brightness: 140, saturation: 20, grayscale: 50, hueRotate: 200, blur: 0, sepia: 0 } },
  { label: 'Night', icon: '🌙', filters: { contrast: 150, brightness: 50, saturation: 30, grayscale: 40, hueRotate: 240, blur: 0, sepia: 0 } },
  { label: 'Urban', icon: '🏙️', filters: { contrast: 120, brightness: 90, saturation: 40, grayscale: 30, hueRotate: 0, blur: 0, sepia: 20 } },
  { label: 'Thermal', icon: '🔥', filters: { contrast: 200, brightness: 110, saturation: 250, grayscale: 0, hueRotate: 180, blur: 0, sepia: 0 } },
];

const SLIDER_CONFIG = [
  { key: 'contrast', label: 'Contrast', min: 0, max: 300, unit: '%', icon: <SlidersHorizontal size={13} /> },
  { key: 'brightness', label: 'Brightness', min: 0, max: 300, unit: '%', icon: <Sun size={13} /> },
  { key: 'saturation', label: 'Saturation', min: 0, max: 300, unit: '%', icon: <Layers size={13} /> },
  { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, unit: '%', icon: <ImageIcon size={13} /> },
];

/* ═══════════════════════════════════════════════════
   IMAGE PROCESSING HELPERS (Frontend Analytics Only)
   ═══════════════════════════════════════════════════ */
function extractColors(canvas, maxColors = 12) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const colorMap = new Map();

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue; // skip transparent
    const r = Math.round(data[i] / 10) * 10;
    const g = Math.round(data[i + 1] / 10) * 10;
    const b = Math.round(data[i + 2] / 10) * 10;
    const key = (r << 16) | (g << 8) | b;
    colorMap.set(key, (colorMap.get(key) || 0) + 1);
  }

  const sorted = Array.from(colorMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxColors);

  const total = sorted.reduce((s, c) => s + c[1], 0);
  return sorted.map(([key, count]) => {
    const r = (key >> 16) & 255;
    const g = (key >> 8) & 255;
    const b = key & 255;
    return {
      r, g, b,
      hex: `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).padStart(6, '0')}`,
      pct: ((count / total) * 100).toFixed(1),
    };
  });
}

function getRelativePosition(normX, normY) {
  // 5-tier horizontal: Far Left / Left / Center / Right / Far Right
  // 5-tier vertical  : Far Top / Top / Center / Bottom / Far Bottom
  const H_ZONES = [
    { label: 'Far Left', max: 0.15 },
    { label: 'Left', max: 0.35 },
    { label: 'Center', max: 0.65 },
    { label: 'Right', max: 0.85 },
    { label: 'Far Right', max: 1.01 },
  ];
  const V_ZONES = [
    { label: 'Far Top', max: 0.15 },
    { label: 'Top', max: 0.35 },
    { label: 'Center', max: 0.65 },
    { label: 'Bottom', max: 0.85 },
    { label: 'Far Bottom', max: 1.01 },
  ];

  const hZone = H_ZONES.find(z => normX < z.max)?.label || 'Center';
  const vZone = V_ZONES.find(z => normY < z.max)?.label || 'Center';

  if (vZone === 'Center' && hZone === 'Center') return 'Dead Center';
  if (vZone === 'Center') return `${hZone}`;
  if (hZone === 'Center') return `${vZone}`;
  return `${vZone} · ${hZone}`;
}

function getObjectSizeLabel(coveragePct) {
  if (coveragePct < 3) return { label: 'Tiny', color: '#64748b' };
  if (coveragePct < 10) return { label: 'Small', color: '#22d3ee' };
  if (coveragePct < 30) return { label: 'Medium', color: '#a3e635' };
  if (coveragePct < 55) return { label: 'Large', color: '#fb923c' };
  return { label: 'Dominant', color: '#f43f5e' };
}

/* ═══════════════════════════════════════════════════
   COMPONENT
   ═══════════════════════════════════════════════════ */
const CamouflageSimulator = () => {
  // Core state
  const [image, setImage] = useState(null); // Base64 original preview
  const [currentFile, setCurrentFile] = useState(null); // Raw file
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [imgDimensions, setImgDimensions] = useState({ w: 0, h: 0 });
  const [activeMode, setActiveMode] = useState('normal');
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS });

  // Comparison state
  const [showComparison, setShowComparison] = useState(false);
  const [comparisonPos, setComparisonPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [showSideBySide, setShowSideBySide] = useState(false);

  const [disparityMapData, setDisparityMapData] = useState(null);
  const [foregroundMaskData, setForegroundMaskData] = useState(null);
  const [backgroundMaskData, setBackgroundMaskData] = useState(null);

  // Position Info
  const [objectPosition, setObjectPosition] = useState(null);
  const [positionMeta, setPositionMeta] = useState(null);

  // Video state
  const [isVideo, setIsVideo] = useState(false);
  const [videoUrl, setVideoUrl] = useState(null);
  const [videoFrames, setVideoFrames] = useState([]);   // array of frame result objects
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [videoMeta, setVideoMeta] = useState(null);     // { duration_s, fps, resolution, total_frames }

  // Pixel Inspector Tracker
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [pixelColor, setPixelColor] = useState({ r: 0, g: 0, b: 0, hex: '#000000' });
  const rawImageContextRef = useRef(null);

  // Analysis state
  const [dominantColors, setDominantColors] = useState([]);
  const [totalUniqueColors, setTotalUniqueColors] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);

  // Drag-over state
  const [isDragOver, setIsDragOver] = useState(false);

  // Refs
  const fileInputRef = useRef(null);
  const comparisonRef = useRef(null);
  const editCanvasRef = useRef(null);
  const originalImageCacheRef = useRef(null); // Cache the base image for fast drawing

  // Editor state
  const [isEditMode, setIsEditMode] = useState(false);
  const [brushType, setBrushType] = useState('erase'); // 'erase' or 'brush'
  const [brushSize, setBrushSize] = useState(20);
  const [isDrawing, setIsDrawing] = useState(false);
  const [historyStack, setHistoryStack] = useState([]);

  // Pre-load base image for restoration brush performance
  useEffect(() => {
    if (image) {
      const img = new Image();
      img.src = image;
      img.onload = () => { originalImageCacheRef.current = img; };
    }
  }, [image]);

  /* ─── Get current displayed image src ─── */
  const getProcessedSrc = useCallback(() => {
    if (activeMode === 'disparity' && disparityMapData) return disparityMapData;
    if (activeMode === 'foreground' && foregroundMaskData) return foregroundMaskData;
    if (activeMode === 'background' && backgroundMaskData) return backgroundMaskData;
    return image;
  }, [activeMode, disparityMapData, foregroundMaskData, backgroundMaskData, image]);

  const resetErasedMask = useCallback(() => {
    const src = getProcessedSrc();
    if (editCanvasRef.current && src) {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.src = src;
      img.onload = () => {
        const ctx = editCanvasRef.current.getContext('2d');
        const w = imgDimensions.w || img.width;
        const h = imgDimensions.h || img.height;
        editCanvasRef.current.width = w;
        editCanvasRef.current.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        setHistoryStack([]);
      };
    }
  }, [getProcessedSrc, imgDimensions]);

  useEffect(() => {
    if (isEditMode && (activeMode === 'foreground' || activeMode === 'background')) {
      resetErasedMask();
    }
  }, [isEditMode, activeMode, resetErasedMask]);

  /* ─── CSS filter string builder ─── */
  const buildFilterString = (f) =>
    `contrast(${f.contrast}%) brightness(${f.brightness}%) saturate(${f.saturation}%) grayscale(${f.grayscale}%) hue-rotate(${f.hueRotate}deg) blur(${f.blur}px) sepia(${f.sepia}%)`;

  /* ─── Fetch IMAGE from Local Backend ─── */
  const fetchOpenCVResults = async (file) => {
    setAnalyzing(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await axios.post('http://localhost:5001/api/analyze_camouflage', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (response.data.success) {
        setDisparityMapData(`data:image/png;base64,${response.data.views.disparityMap}`);
        setForegroundMaskData(`data:image/png;base64,${response.data.views.foregroundMask}`);
        setBackgroundMaskData(`data:image/png;base64,${response.data.views.backgroundMask}`);
        setObjectPosition(response.data.position);
        setPositionMeta(response.data.position_meta || null);
      }
    } catch {
      alert("Failed to analyze image. Please ensure the Python backend is running on port 5001.");
    } finally {
      setAnalyzing(false);
    }
  };

  /* ─── Fetch VIDEO from Local Backend ─── */
  const fetchVideoResults = async (file) => {
    setAnalyzing(true);
    setVideoFrames([]);
    setActiveFrameIdx(0);
    setVideoMeta(null);
    const formData = new FormData();
    formData.append('video', file);
    formData.append('max_frames', '6');

    try {
      const response = await axios.post('http://localhost:5001/api/analyze_video', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 300000, // 5 min for long videos
      });

      if (response.data.success) {
        setVideoFrames(response.data.frames);
        setVideoMeta({
          duration_s: response.data.duration_s,
          fps: response.data.fps,
          resolution: response.data.resolution,
          total_frames: response.data.total_frames,
        });
      }
    } catch {
      alert("Failed to analyze video. Please ensure the Python backend is running on port 5001.");
    } finally {
      setAnalyzing(false);
    }
  };

  /* ─── Local Analysis (Colors & Pixels) ─── */
  const runLocalAnalysis = useCallback((dataURL) => {
    const img = new Image();
    img.onload = () => {
      setImgDimensions({ w: img.width, h: img.height });

      const pw = img.width;
      const ph = img.height;

      const canvas = document.createElement('canvas');
      canvas.width = pw;
      canvas.height = ph;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, pw, ph);

      rawImageContextRef.current = { ctx, w: pw, h: ph };

      // 1. Color analysis
      const colors = extractColors(canvas, 12);
      setDominantColors(colors);

      // 2. Unique color count
      const fineMap = new Set();
      const data = ctx.getImageData(0, 0, pw, ph).data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = Math.round(data[i] / 10) * 10;
        const g = Math.round(data[i + 1] / 10) * 10;
        const b = Math.round(data[i + 2] / 10) * 10;
        fineMap.add((r << 16) | (g << 8) | b);
      }
      setTotalUniqueColors(fineMap.size);
    };
    img.src = dataURL;
  }, []);

  /* ─── File upload — unified image + video ─── */
  const processFile = useCallback((file) => {
    if (!file) return;
    const isImg = file.type.startsWith('image/');
    const isVid = file.type.startsWith('video/');
    if (!isImg && !isVid) return;

    // Reset ALL state
    setDisparityMapData(null);
    setForegroundMaskData(null);
    setBackgroundMaskData(null);
    setObjectPosition(null);
    setPositionMeta(null);
    setActiveMode('normal');
    setFilters({ ...DEFAULT_FILTERS });
    setShowComparison(false);
    setShowSideBySide(false);
    setCurrentFile(file);
    setFileName(file.name);
    setFileSize(file.size);
    setIsVideo(isVid);
    setVideoFrames([]);
    setVideoMeta(null);
    setActiveFrameIdx(0);

    if (isVid) {
      // Video: show native preview + send to backend for frame analysis
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      setImage(null);
      fetchVideoResults(file);
    } else {
      // Image: existing flow
      setVideoUrl(null);
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataURL = ev.target.result;
        setImage(dataURL);
        runLocalAnalysis(dataURL);
        fetchOpenCVResults(file);
      };
      reader.readAsDataURL(file);
    }
  }, [runLocalAnalysis]);

  const handleUpload = useCallback((e) => {
    processFile(e.target.files?.[0]);
  }, [processFile]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
    processFile(e.dataTransfer.files?.[0]);
  }, [processFile]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  /* ─── Mode switching ─── */
  const switchMode = (modeId) => {
    setActiveMode(modeId);
    setFilters({ ...MODE_PRESETS[modeId] });
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: parseFloat(value) }));
  };

  /* ─── Undo History Logic ─── */
  const handleDrawStart = useCallback(() => {
    setIsDrawing(true);
    if (isEditMode && editCanvasRef.current) {
      const ctx = editCanvasRef.current.getContext('2d');
      const imgData = ctx.getImageData(0, 0, editCanvasRef.current.width, editCanvasRef.current.height);
      setHistoryStack(prev => {
        const next = [...prev, imgData];
        if (next.length > 20) next.shift();
        return next;
      });
    }
  }, [isEditMode]);

  const handleUndo = useCallback(() => {
    if (historyStack.length === 0 || !editCanvasRef.current) return;
    const ctx = editCanvasRef.current.getContext('2d');
    const lastState = historyStack[historyStack.length - 1];
    ctx.putImageData(lastState, 0, 0);
    setHistoryStack(prev => prev.slice(0, -1));
  }, [historyStack]);

  /* ─── Pixel Inspector & Eraser ─── */
  const handleMouseMove = useCallback((e) => {
    if (!rawImageContextRef.current) return;
    const { ctx, w, h } = rawImageContextRef.current;

    const canvasOrImg = e.currentTarget.querySelector('canvas') || e.currentTarget.querySelector('img');
    if (!canvasOrImg) return;

    const rect = canvasOrImg.getBoundingClientRect();

    // Determine actual rendered size of the image inside its bounds (handling object-fit: contain)
    const nw = canvasOrImg.width || canvasOrImg.naturalWidth;
    const nh = canvasOrImg.height || canvasOrImg.naturalHeight;
    if (!nw || !nh) return;

    const rw = rect.width;
    const rh = rect.height;

    const displayScale = Math.min(rw / nw, rh / nh);
    const renderedWidth = nw * displayScale;
    const renderedHeight = nh * displayScale;

    const offsetX = (rw - renderedWidth) / 2;
    const offsetY = (rh - renderedHeight) / 2;

    const imgX = e.clientX - rect.left - offsetX;
    const imgY = e.clientY - rect.top - offsetY;

    // Reject if floating over empty letterbox margins
    if (imgX < 0 || imgX >= renderedWidth || imgY < 0 || imgY >= renderedHeight) return;

    // Editor execution
    if (isEditMode && isDrawing && editCanvasRef.current) {
      const eraseCtx = editCanvasRef.current.getContext('2d');
      const ex = (imgX / renderedWidth) * nw;
      const ey = (imgY / renderedHeight) * nh;

      eraseCtx.save();
      eraseCtx.beginPath();
      eraseCtx.arc(ex, ey, brushSize, 0, Math.PI * 2);

      if (brushType === 'erase') {
        eraseCtx.globalCompositeOperation = 'destination-out';
        eraseCtx.fill();
      } else if (brushType === 'restore' && originalImageCacheRef.current) {
        eraseCtx.clip();
        eraseCtx.globalCompositeOperation = 'source-over';
        eraseCtx.drawImage(originalImageCacheRef.current, 0, 0, nw, nh);
      } else if (brushType === 'brush') {
        eraseCtx.globalCompositeOperation = 'source-over';
        eraseCtx.fillStyle = 'rgba(0, 0, 0, 1)';
        eraseCtx.fill();
      }

      eraseCtx.restore();
    }

    // Confidently map directly to raw backing canvas arrays
    const x = Math.min(Math.max(Math.floor((imgX / renderedWidth) * w), 0), w - 1);
    const y = Math.min(Math.max(Math.floor((imgY / renderedHeight) * h), 0), h - 1);

    setMousePos({ x, y });
    const p = ctx.getImageData(x, y, 1, 1).data;
    setPixelColor({
      r: p[0], g: p[1], b: p[2],
      hex: `#${((1 << 24) + (p[0] << 16) + (p[1] << 8) + p[2]).toString(16).slice(1).toUpperCase()}`
    });
  }, [isEditMode, brushType, isDrawing, brushSize]);

  /* ─── Reset ─── */
  const handleReset = () => {
    setImage(null);
    setCurrentFile(null);
    setFileName('');
    setFileSize(0);
    setImgDimensions({ w: 0, h: 0 });
    setActiveMode('normal');
    setFilters({ ...DEFAULT_FILTERS });
    setShowComparison(false);
    setShowSideBySide(false);
    setComparisonPos(50);
    setDisparityMapData(null);
    setForegroundMaskData(null);
    setBackgroundMaskData(null);
    setObjectPosition(null);
    setPositionMeta(null);
    setIsVideo(false);
    setVideoUrl(null);
    setVideoFrames([]);
    setVideoMeta(null);
    setActiveFrameIdx(0);
    setDominantColors([]);
    setTotalUniqueColors(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /* ─── Comparison slider ─── */
  const handleComparisonMove = useCallback((e) => {
    if (!isDragging || !comparisonRef.current) return;
    const rect = comparisonRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const x = ((clientX - rect.left) / rect.width) * 100;
    setComparisonPos(Math.max(2, Math.min(98, x)));
  }, [isDragging]);

  /* ─── Download ─── */
  const handleDownload = () => {
    let src = getProcessedSrc();
    if (isEditMode && editCanvasRef.current && (activeMode === 'foreground' || activeMode === 'background')) {
      src = editCanvasRef.current.toDataURL('image/png');
    }

    if (!src) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.filter = buildFilterString(filters);
      ctx.drawImage(img, 0, 0);

      const link = document.createElement('a');
      link.download = `CamoCV_${activeMode}_${fileName || 'image.png'}`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = src;
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  /* ═══════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════ */
  return (
    <div className="cds-app">
      {/* ─── HEADER ─── */}
      <header className="cds-header">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="cds-header-inner"
        >
          <div className="cds-logo">
            <div className="cds-logo-icon">
              <img src="/image-processing.png" alt="Logo" style={{ width: '22px', height: '22px' }} />
            </div>
            <div className="cds-logo-text">
              <h1>Image Processing & Disparity System</h1>
              {/* <span>OpenCV Integrated Engine</span> */}
            </div>
          </div>

          <div className="cds-header-badges">
            <div className="cds-badge">
              <div className="cds-badge-dot" />
              API Connected
            </div>
            {/* <div className="cds-badge">No AI Models</div> */}
          </div>
        </motion.div>
      </header>

      <main className="cds-main">
        {/* ─── UPLOAD SCREEN ─── */}
        <AnimatePresence mode="wait">
          {!image && !videoUrl && (
            <motion.section
              key="upload"
              className="cds-upload-section"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.35 }}
            >
              <div
                className={`cds-dropzone ${isDragOver ? 'dragging' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="cds-dropzone-icon" style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                  <Upload size={32} /><Video size={32} style={{ opacity: 0.6 }} />
                </div>
                <h2>Upload Image or Video for OpenCV Analysis</h2>
                <p>Drag & drop or click — images and videos both supported</p>
                <span className="cds-dropzone-formats">JPG · PNG · WEBP · MP4 · AVI · MOV · MKV</span>
                <input
                  ref={fileInputRef}
                  id="media-upload"
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleUpload}
                  hidden
                />
              </div>

              <div className="cds-workflow">
                <h3>Project Process</h3>
                <div className="cds-workflow-steps" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px', background: 'transparent', padding: '10px 0' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    1. Image → Segmentation (U-2-Net) → Depth (OpenCV) → UI (React)
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    2. Video → Frames (OpenCV) → AI (U-2-Net) → Timeline (React)
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* ─── WORKSPACE ─── */}
        <AnimatePresence mode="wait">
          {image && (
            <motion.div
              key="workspace"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="cds-workspace"
            >
              {/* ─── MODE BAR ─── */}
              <div className="cds-mode-bar">
                {MODES.map((mode) => (
                  <button
                    key={mode.id}
                    id={`mode-btn-${mode.id}`}
                    className={`cds-mode-btn ${activeMode === mode.id ? 'active' : ''}`}
                    onClick={() => switchMode(mode.id)}
                    title={mode.description}
                  >
                    {mode.icon}<span>{mode.label}</span>
                  </button>
                ))}

                <div className="cds-mode-divider" />

                <button
                  className={`cds-action-btn ${showComparison ? 'compare-active' : ''}`}
                  onClick={() => { setShowComparison((p) => !p); setShowSideBySide(false); }}
                  title="Before/After comparison slider"
                >
                  <Maximize2 size={14} /><span>Compare</span>
                </button>

                <button
                  className={`cds-action-btn ${showSideBySide ? 'compare-active' : ''}`}
                  onClick={() => { setShowSideBySide((p) => !p); setShowComparison(false); }}
                  title="Side-by-side comparison"
                >
                  <Columns size={14} /><span>Side-by-Side</span>
                </button>

                <div className="cds-mode-spacer" />

                <button className="cds-action-btn" onClick={() => handleDownload('filtered')} title="Download current view">
                  <Download size={14} /><span>Save Output</span>
                </button>

                <button className="cds-action-btn reset-btn" onClick={handleReset} title="Reset everything">
                  <RotateCcw size={14} /><span>Clear</span>
                </button>
              </div>

              {/* ─── CONTENT GRID ─── */}
              <div className="cds-content-grid">
                {/* ─── LEFT: Preview & Analytics ─── */}
                <div className="cds-left-column" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div className="cds-card cds-preview-card">
                    <div className="cds-card-header">
                      <h3>
                        {MODES.find((m) => m.id === activeMode)?.icon}
                        {MODES.find((m) => m.id === activeMode)?.label}
                      </h3>
                      <span className="cds-card-label">{analyzing ? 'OpenCV Processing...' : 'Backend Status: OK'}</span>
                    </div>

                    {/* Standard / Processed view */}
                    {!showComparison && !showSideBySide && (
                      <div className="cds-image-frame" onMouseMove={handleMouseMove}>
                        <div className="cds-mode-indicator">{activeMode} Mode</div>

                        {analyzing ? (
                          <div className="cds-analyzing-overlay">
                            <div className="cds-spinner" />
                            <span>Generating matrices on Python server…</span>
                          </div>
                        ) : (
                          <>
                            {isEditMode && (activeMode === 'foreground' || activeMode === 'background') ? (
                              <canvas
                                ref={editCanvasRef}
                                className="cds-eraser-canvas"
                                style={{
                                  maxWidth: '100%',
                                  maxHeight: '100%',
                                  objectFit: 'contain',
                                  filter: buildFilterString(filters),
                                  cursor: 'crosshair',
                                  width: '100%',
                                  height: '100%'
                                }}
                                onMouseDown={handleDrawStart}
                                onMouseUp={() => setIsDrawing(false)}
                                onMouseLeave={() => setIsDrawing(false)}
                              />
                            ) : (
                              <img
                                src={getProcessedSrc()}
                                alt="Processed preview"
                                style={{ filter: buildFilterString(filters), objectFit: 'contain' }}
                              />
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {/* Editor Toolbar */}
                    {(activeMode === 'foreground' || activeMode === 'background') && !analyzing && !showComparison && !showSideBySide && (
                      <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border-default)', display: 'flex', alignItems: 'center', gap: '16px', background: 'var(--bg-surface)' }}>
                        <button
                          className={`cds-preset-btn ${isEditMode ? 'active' : ''}`}
                          onClick={() => setIsEditMode(!isEditMode)}
                          style={{ borderColor: isEditMode ? 'var(--accent)' : '', color: isEditMode ? 'var(--accent)' : '' }}
                        >
                          <Eraser size={14} /> Manual Mask Editor
                        </button>

                        {isEditMode && (
                          <>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button
                                className={`cds-preset-btn ${brushType === 'erase' ? 'active' : ''}`}
                                onClick={() => setBrushType('erase')}
                                style={{ padding: '8px', border: brushType === 'erase' ? '1px solid var(--accent)' : '' }}
                                title="Delete Pixels"
                              >
                                <Eraser size={14} />
                              </button>
                              <button
                                className={`cds-preset-btn ${brushType === 'restore' ? 'active' : ''}`}
                                onClick={() => setBrushType('restore')}
                                style={{ padding: '8px', border: brushType === 'restore' ? '1px solid var(--accent)' : '' }}
                                title="Restore Original Image Pixels"
                              >
                                <PaintBucket size={14} />
                              </button>
                              <button
                                className={`cds-preset-btn ${brushType === 'brush' ? 'active' : ''}`}
                                onClick={() => setBrushType('brush')}
                                style={{ padding: '8px', border: brushType === 'brush' ? '1px solid var(--accent)' : '' }}
                                title="Draw Thick Black Pixels"
                              >
                                <Paintbrush size={14} />
                              </button>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Brush Size: {brushSize}px</span>
                              <input
                                type="range"
                                className="cds-range"
                                min="5"
                                max="100"
                                value={brushSize}
                                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                                style={{ width: '100px' }}
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button
                                className={`cds-preset-btn ${historyStack.length === 0 ? 'disabled' : ''}`}
                                onClick={handleUndo}
                                disabled={historyStack.length === 0}
                                style={{ padding: '8px', opacity: historyStack.length === 0 ? 0.5 : 1 }}
                                title="Undo Last Stroke (Ctrl+Z)"
                              >
                                <Undo2 size={14} />
                              </button>
                              <button
                                className="cds-preset-btn"
                                onClick={resetErasedMask}
                                style={{ color: '#ff5252', borderColor: 'rgba(255, 82, 82, 0.3)', padding: '8px' }}
                              >
                                <Trash2 size={14} /> Reset Mask
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Comparison slider view */}
                    {showComparison && !analyzing && (
                      <div
                        ref={comparisonRef}
                        className="cds-comparison"
                        onMouseDown={() => setIsDragging(true)}
                        onMouseUp={() => setIsDragging(false)}
                        onMouseLeave={() => setIsDragging(false)}
                        onMouseMove={handleComparisonMove}
                        onTouchStart={() => setIsDragging(true)}
                        onTouchEnd={() => setIsDragging(false)}
                        onTouchMove={handleComparisonMove}
                      >
                        <img
                          className="cds-comp-img cds-comp-after"
                          src={getProcessedSrc()}
                          alt="After"
                          style={{ filter: buildFilterString(filters) }}
                        />
                        <div className="cds-comp-before-wrap" style={{ width: `${comparisonPos}%` }}>
                          <img className="cds-comp-img" src={image} alt="Before" />
                          <span className="cds-comp-label cds-comp-label-before">ORIGINAL</span>
                        </div>
                        <span className="cds-comp-label cds-comp-label-after">PROCESSED</span>
                        <div className="cds-comp-handle" style={{ left: `${comparisonPos}%` }}>
                          <div className="cds-comp-handle-line" />
                          <div className="cds-comp-handle-knob">
                            <ChevronDown size={14} style={{ transform: 'rotate(90deg)' }} />
                            <ChevronDown size={14} style={{ transform: 'rotate(-90deg)' }} />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Side-by-side view */}
                    {showSideBySide && !analyzing && (
                      <div className="cds-side-by-side-grid">
                        <div className="cds-sbs-panel">
                          <span className="cds-sbs-label cds-sbs-label-original">ORIGINAL</span>
                          <img src={image} alt="Original" />
                          <div className="cds-sbs-divider" />
                        </div>
                        <div className="cds-sbs-panel">
                          <span className="cds-sbs-label cds-sbs-label-processed">
                            {activeMode.toUpperCase()}
                          </span>
                          <img
                            src={getProcessedSrc()}
                            alt="Processed"
                            style={{ filter: buildFilterString(filters) }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="cds-file-bar">
                      <div className="cds-file-bar-left">
                        <ImageIcon size={13} />
                        <span>{fileName}</span>
                      </div>
                      <div className="cds-file-bar-right">
                        <span>{imgDimensions.w}×{imgDimensions.h}</span>
                        <span>{formatSize(fileSize)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Left Side Analysis */}
                  <div className="cds-card cds-analysis-card">
                    <div className="cds-card-header">
                      <h3><Palette size={15} /> Visual Forensics</h3>
                      <span className="cds-card-label">Pixel & Color Data</span>
                    </div>
                    {analyzing ? (
                      <div className="cds-analyzing-overlay">
                        <div className="cds-spinner" />
                        <span>Reading…</span>
                      </div>
                    ) : (
                      <>
                        {/* Pixel Inspector */}
                        <div className="cds-analysis-section">
                          <div className="cds-analysis-title"><MousePointer2 size={13} /> Pixel Inspector</div>
                          <div className="cds-info-grid">
                            <div className="cds-info-item">
                              <span className="cds-info-label">Original Location</span>
                              <span className="cds-info-value">X: {mousePos.x}, Y: {mousePos.y}</span>
                            </div>
                            <div className="cds-info-item">
                              <span className="cds-info-label">Raw Color Hex</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ width: '16px', height: '16px', borderRadius: '4px', background: pixelColor.hex, border: '1px solid #fff' }} />
                                <span className="cds-info-value" style={{ fontSize: '0.75rem' }}>{pixelColor.hex}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Color Analysis */}
                        <div className="cds-analysis-section">
                          <div className="cds-analysis-title"><Palette size={13} /> Color Frequency</div>
                          <p className="cds-color-count">
                            <span className="cds-color-count-num">{totalUniqueColors.toLocaleString()}</span> unique hues present
                          </p>
                          <div className="cds-color-bar">
                            {dominantColors.slice(0, 8).map((c, i) => (
                              <div
                                key={i}
                                className="cds-color-bar-segment"
                                style={{ backgroundColor: c.hex, flex: parseFloat(c.pct) }}
                                title={`${c.hex} (${c.pct}%)`}
                              />
                            ))}
                          </div>
                          <div className="cds-color-swatches">
                            {dominantColors.map((c, i) => (
                              <div key={i} className="cds-swatch">
                                <div className="cds-swatch-color" style={{ backgroundColor: c.hex }} />
                                <div className="cds-swatch-info">
                                  <span className="cds-swatch-hex">{c.hex}</span>
                                  <span className="cds-swatch-pct">{c.pct}%</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* ─── SIDE-BY-SIDE COMPARISON ─── */}
                  <div className="cds-card cds-side-by-side" style={{ marginTop: '0' }}>
                    <div className="cds-card-header">
                      <h3><Columns size={15} /> Interactive Validation</h3>
                      <span className="cds-card-label">
                        Activel: {MODES.find((m) => m.id === activeMode)?.label}
                      </span>
                    </div>
                    {!analyzing && showSideBySide ? (
                      <div className="cds-side-by-side-grid">
                        <div className="cds-sbs-panel">
                          <span className="cds-sbs-label cds-sbs-label-original">ORIGINAL</span>
                          <img src={image} alt="Original" />
                          <div className="cds-sbs-divider" />
                        </div>
                        <div className="cds-sbs-panel">
                          <span className="cds-sbs-label cds-sbs-label-processed">
                            {activeMode.toUpperCase()}
                          </span>
                          <img
                            src={getProcessedSrc()}
                            alt="Processed View"
                            style={{ filter: buildFilterString(filters) }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        Press the Side-by-Side button in the top menu to enable dual-view monitoring.
                      </div>
                    )}

                    <div className="cds-final-actions">
                      <button className="cds-download-main-btn" onClick={() => handleDownload()}>
                        <Download size={16} /> Export View
                      </button>
                    </div>
                  </div>
                </div>

                {/* ─── RIGHT: Controls & Analysis ─── */}
                <div className="cds-right-panel">
                  {/* Filter Controls */}
                  <div className="cds-card cds-controls-card">
                    <div className="cds-card-header">
                      <h3><SlidersHorizontal size={15} /> Visual Adjustments</h3>
                      <span className="cds-card-label">Applies to all modes</span>
                    </div>

                    <div className="cds-sliders">
                      {SLIDER_CONFIG.map((s) => (
                        <div key={s.key} className="cds-slider-group">
                          <label className="cds-slider-label">
                            {s.icon}
                            <span>{s.label}</span>
                            <span className="cds-slider-value">{Math.round(filters[s.key])}{s.unit}</span>
                          </label>
                          <input
                            type="range"
                            min={s.min}
                            max={s.max}
                            value={filters[s.key]}
                            onChange={(e) => updateFilter(s.key, e.target.value)}
                            className="cds-range"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="cds-presets">
                      <h4>Environment Overlays</h4>
                      <div className="cds-preset-grid">
                        {ENVIRONMENT_PRESETS.map((p) => (
                          <button
                            key={p.label}
                            className="cds-preset-btn"
                            onClick={() => setFilters({ ...p.filters })}
                          >
                            <span>{p.icon}</span> {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button className="cds-reset-filters-btn" onClick={() => switchMode(activeMode)}>
                      <RefreshCw size={13} /> Reset Adjustments
                    </button>
                  </div>

                  {/* ─── ANALYSIS PANEL ─── */}
                  <div className="cds-card cds-analysis-card">
                    <div className="cds-card-header">
                      <h3><Scan size={15} /> Deep Analysis Data</h3>
                      <span className="cds-card-label">{analyzing ? 'Reading…' : 'Captured'}</span>
                    </div>

                    {analyzing ? (
                      <div className="cds-analyzing-overlay">
                        <div className="cds-spinner" />
                        <span>Awaiting API response…</span>
                      </div>
                    ) : (
                      <>
                        {/* Image Info */}
                        <div className="cds-analysis-section">
                          <div className="cds-analysis-title"><Info size={13} /> File Metrics</div>
                          <div className="cds-info-grid">
                            <div className="cds-info-item">
                              <span className="cds-info-label">File Size</span>
                              <span className="cds-info-value">{formatSize(fileSize)}</span>
                            </div>
                            <div className="cds-info-item">
                              <span className="cds-info-label">Total Pixels</span>
                              <span className="cds-info-value">{(imgDimensions.w * imgDimensions.h).toLocaleString()}</span>
                            </div>
                          </div>
                        </div>

                        {/* Detection Info */}
                        {objectPosition && positionMeta && (() => {
                          const nc = positionMeta.normalized_center || { x: 0.5, y: 0.5 };
                          const relLabel = getRelativePosition(nc.x, nc.y);
                          const sizeInfo = getObjectSizeLabel(positionMeta.coverage_pct || 0);
                          const ep = positionMeta.edge_proximity || {};
                          // 3×3 grid cell where object sits (col 0-2, row 0-2)
                          const gridCol = nc.x < 0.33 ? 0 : nc.x < 0.67 ? 1 : 2;
                          const gridRow = nc.y < 0.33 ? 0 : nc.y < 0.67 ? 1 : 2;
                          const gridIdx = gridRow * 3 + gridCol;

                          return (
                            <div className="cds-analysis-section">
                              <div className="cds-analysis-title"><MapPin size={13} /> Object Position</div>

                              {/* Mini position grid */}
                              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', marginBottom: '12px' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '3px', flexShrink: 0 }}>
                                  {Array.from({ length: 9 }).map((_, i) => (
                                    <div
                                      key={i}
                                      style={{
                                        width: '22px', height: '22px',
                                        borderRadius: '4px',
                                        background: i === gridIdx
                                          ? 'var(--accent)'
                                          : 'rgba(255,255,255,0.06)',
                                        border: i === gridIdx
                                          ? '1.5px solid var(--accent)'
                                          : '1px solid rgba(255,255,255,0.08)',
                                        transition: 'background 0.3s',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                      }}
                                    >
                                      {i === gridIdx && (
                                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#fff' }} />
                                      )}
                                    </div>
                                  ))}
                                </div>
                                <div style={{ flex: 1 }}>
                                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent)', marginBottom: '4px' }}>
                                    {relLabel}
                                  </div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                    Center: {(nc.x * 100).toFixed(1)}% · {(nc.y * 100).toFixed(1)}%
                                  </div>
                                </div>
                              </div>

                              <div className="cds-info-grid">
                                <div className="cds-info-item">
                                  <span className="cds-info-label">Bounding Box</span>
                                  <span className="cds-info-value">{objectPosition[2]}px × {objectPosition[3]}px</span>
                                </div>
                                <div className="cds-info-item">
                                  <span className="cds-info-label">Aspect Ratio</span>
                                  <span className="cds-info-value">{positionMeta.aspect_ratio}</span>
                                </div>
                                <div className="cds-info-item">
                                  <span className="cds-info-label">BBox Coverage</span>
                                  <span className="cds-info-value">{positionMeta.coverage_pct}%</span>
                                </div>
                                <div className="cds-info-item">
                                  <span className="cds-info-label">Mask Coverage</span>
                                  <span className="cds-info-value">{positionMeta.fg_coverage_pct}%</span>
                                </div>
                                <div className="cds-info-item">
                                  <span className="cds-info-label">Object Size</span>
                                  <span className="cds-info-value" style={{ color: sizeInfo.color, fontWeight: 600 }}>{sizeInfo.label}</span>
                                </div>
                                <div className="cds-info-item" style={{ gridColumn: '1 / -1' }}>
                                  <span className="cds-info-label">Coordinates (X, Y)</span>
                                  <span className="cds-info-value">{objectPosition[0]}, {objectPosition[1]}</span>
                                </div>
                              </div>

                              {/* Edge proximity bars */}
                              <div style={{ marginTop: '10px' }}>
                                <div className="cds-analysis-title" style={{ marginBottom: '8px' }}>Edge Proximity</div>
                                {['top', 'bottom', 'left', 'right'].map(side => {
                                  const val = ep[side] ?? 0;
                                  const danger = val < 8;
                                  return (
                                    <div key={side} style={{ marginBottom: '6px' }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-secondary)', marginBottom: '3px', textTransform: 'capitalize' }}>
                                        <span>{side}</span>
                                        <span style={{ color: danger ? '#f43f5e' : 'var(--text-secondary)' }}>{val}%</span>
                                      </div>
                                      <div style={{ height: '4px', background: 'rgba(255,255,255,0.07)', borderRadius: '2px', overflow: 'hidden' }}>
                                        <div style={{
                                          width: `${Math.min(val, 100)}%`,
                                          height: '100%',
                                          borderRadius: '2px',
                                          background: danger
                                            ? 'linear-gradient(90deg, #f43f5e, #fb923c)'
                                            : 'linear-gradient(90deg, var(--accent), #22d3ee)',
                                          transition: 'width 0.6s ease',
                                        }} />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── VIDEO WORKSPACE ─── */}
        <AnimatePresence mode="wait">
          {videoUrl && (
            <motion.div
              key="video-workspace"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="cds-workspace"
              style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
            >
              <div className="cds-mode-bar" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', color: 'var(--text-secondary)' }}>
                  <Film size={18} />
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Video Analysis</span>
                  {videoMeta && (
                    <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>
                      — {videoMeta.resolution} · {videoMeta.fps} FPS · {videoMeta.duration_s}s
                    </span>
                  )}
                </div>
                <button className="cds-action-btn reset-btn" onClick={handleReset} title="Reset everything">
                  <RotateCcw size={14} /><span>Clear Video</span>
                </button>
              </div>

              <div className="cds-content-grid" style={{ gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 0.8fr)' }}>
                {/* Embedded Original Video */}
                <div className="cds-card cds-preview-card" style={{ display: 'flex', flexDirection: 'column' }}>
                  <div className="cds-card-header">
                    <h3><Video size={15} /> Source Video</h3>
                    <span className="cds-card-label">{fileName}</span>
                  </div>
                  <div style={{ padding: '16px', background: 'var(--bg-inset)', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <video
                      src={videoUrl}
                      controls
                      loop
                      style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.05)' }}
                    />
                  </div>
                </div>

                {/* Keyframes Timeline Manager */}
                <div className="cds-card cds-analysis-card">
                  <div className="cds-card-header">
                    <h3><Clock size={15} /> Frame Extraction Timeline</h3>
                    <span className="cds-card-label">{analyzing ? 'Processing...' : `${videoFrames.length} Frames`}</span>
                  </div>

                  {analyzing ? (
                    <div className="cds-analyzing-overlay" style={{ minHeight: '300px' }}>
                      <div className="cds-spinner" />
                      <span>Sampling video & running U-2-Net matrix...</span>
                    </div>
                  ) : (
                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                        The backend automatically captures keyframes across the video duration and performs deep foreground segmentation.
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                        {videoFrames.map((frame, idx) => (
                          <div
                            key={idx}
                            onClick={() => setActiveFrameIdx(idx)}
                            style={{
                              cursor: 'pointer',
                              border: activeFrameIdx === idx ? '2px solid var(--accent)' : '2px solid transparent',
                              borderRadius: '6px',
                              overflow: 'hidden',
                              position: 'relative',
                              background: '#000',
                              opacity: activeFrameIdx === idx ? 1 : 0.6,
                              transition: 'all 0.2s',
                            }}
                          >
                            <img src={`data:image/png;base64,${frame.views.original}`} alt={`Frame ${frame.frame_index}`} style={{ width: '100%', display: 'block' }} />
                            <div style={{
                              position: 'absolute', bottom: 0, left: 0, right: 0,
                              background: 'rgba(0,0,0,0.8)', color: '#fff', fontSize: '0.65rem',
                              padding: '4px', textAlign: 'center', fontWeight: 'bold'
                            }}>
                              {frame.timestamp_s}s
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Active Frame Analysis Panel */}
              {videoFrames.length > 0 && (
                <div className="cds-card">
                  <div className="cds-card-header">
                    <h3><Scan size={15} /> Frame Detailed Analysis — {videoFrames[activeFrameIdx].timestamp_s}s</h3>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '15px', padding: '20px' }}>

                    {/* Original */}
                    <div>
                      <div className="cds-analysis-title" style={{ marginBottom: '8px' }}>Original</div>
                      <img
                        src={`data:image/png;base64,${videoFrames[activeFrameIdx].views.original}`}
                        alt="Original"
                        style={{ width: '100%', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.1)' }}
                      />
                    </div>
                    {/* Background */}
                    <div>
                      <div className="cds-analysis-title" style={{ marginBottom: '8px' }}>Background Split</div>
                      <img
                        src={`data:image/png;base64,${videoFrames[activeFrameIdx].views.backgroundMask}`}
                        alt="Background"
                        style={{ width: '100%', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.1)' }}
                      />
                    </div>
                    {/* Foreground */}
                    <div>
                      <div className="cds-analysis-title" style={{ marginBottom: '8px', color: 'var(--accent)' }}>Target Target</div>
                      <img
                        src={`data:image/png;base64,${videoFrames[activeFrameIdx].views.foregroundMask}`}
                        alt="Foreground"
                        style={{ width: '100%', borderRadius: '4px', border: '1px solid var(--accent)' }}
                      />
                    </div>
                    {/* Disparity */}
                    <div>
                      <div className="cds-analysis-title" style={{ marginBottom: '8px' }}>Disparity Map</div>
                      <img
                        src={`data:image/png;base64,${videoFrames[activeFrameIdx].views.disparityMap}`}
                        alt="Disparity"
                        style={{ width: '100%', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.1)' }}
                      />
                    </div>

                  </div>

                  {/* Active frame position data */}
                  {videoFrames[activeFrameIdx].position_meta && (
                    <div style={{ padding: '0 20px 20px 20px', display: 'flex', gap: '20px' }}>
                      <div className="cds-info-item" style={{ flex: 1 }}>
                        <span className="cds-info-label">Frame Position</span>
                        <span className="cds-info-value" style={{ color: 'var(--accent)' }}>
                          {getRelativePosition(videoFrames[activeFrameIdx].position_meta.normalized_center.x, videoFrames[activeFrameIdx].position_meta.normalized_center.y)}
                        </span>
                      </div>
                      <div className="cds-info-item" style={{ flex: 1 }}>
                        <span className="cds-info-label">Detection Size</span>
                        <span className="cds-info-value">
                          {getObjectSizeLabel(videoFrames[activeFrameIdx].position_meta.coverage_pct).label} ({videoFrames[activeFrameIdx].position_meta.coverage_pct}%)
                        </span>
                      </div>
                      <div className="cds-info-item" style={{ flex: 1 }}>
                        <span className="cds-info-label">Coordinates Box</span>
                        <span className="cds-info-value">{videoFrames[activeFrameIdx].position[2]}×{videoFrames[activeFrameIdx].position[3]}px</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ─── FOOTER ─── */}
      <footer className="cds-footer">
        <p>Copyright © 2026 Image Processing & Disparity System created by D. Rithish</p>
      </footer>
    </div>
  );
};

export default CamouflageSimulator;
