import React, { useState, useEffect, useRef } from 'react';
import { Folder, File, Server, Upload, Download, Trash2, Edit2, Plus, Monitor, ChevronRight, X, LogOut, ArrowLeft, MoreVertical } from 'lucide-react';
import { APIClient } from './api';

function App() {
  const [api, setApi] = useState(null);
  const [url, setUrl] = useState(localStorage.getItem('rfm_url') || '');
  const [token, setToken] = useState(localStorage.getItem('rfm_token') || 'antigravity-secret-token');
  
  const [drives, setDrives] = useState([]);
  const [currentPath, setCurrentPath] = useState('');
  const [files, setFiles] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  // Modals
  const [activeModal, setActiveModal] = useState(null); // 'mkdir', 'rename', 'delete'
  const [modalTarget, setModalTarget] = useState(null);
  const [modalInput, setModalInput] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  const handleConnect = async (e) => {
    e.preventDefault();
    if (!url || !token) return;
    
    setLoading(true);
    setError(null);
    try {
      const formattedUrl = url.startsWith('http') ? url : `http://${url}`;
      const client = new APIClient(formattedUrl, token);
      const fetchedDrives = await client.getDrives();
      
      localStorage.setItem('rfm_url', formattedUrl);
      localStorage.setItem('rfm_token', token);
      setApi(client);
      setDrives(fetchedDrives);
      if (fetchedDrives.length > 0) {
        await loadDirectory(client, fetchedDrives[0]);
      }
    } catch (err) {
      setError(err.message || 'Failed to connect');
    } finally {
      setLoading(false);
    }
  };

  const loadDirectory = async (client, path) => {
    setLoading(true);
    setError(null);
    try {
      const dirFiles = await client.listDirectory(path);
      // Sort: folders first, then alphabetically
      dirFiles.sort((a, b) => {
        if (a.isDirectory === b.isDirectory) {
          return a.name.localeCompare(b.name);
        }
        return a.isDirectory ? -1 : 1;
      });
      setFiles(dirFiles);
      setCurrentPath(path);
    } catch (err) {
      setError(`Error loading directory: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    setApi(null);
    setDrives([]);
    setFiles([]);
    setCurrentPath('');
  };

  const navigateUp = () => {
    // Basic path splitting for Windows paths
    const parts = currentPath.split('\\').filter(Boolean);
    if (parts.length > 1) {
      parts.pop();
      let newPath = parts.join('\\');
      if (parts.length === 1 && parts[0].endsWith(':')) {
        newPath += '\\'; // Add root slash for drive root
      }
      loadDirectory(api, newPath);
    }
  };

  const openFolder = (folderName) => {
    const newPath = currentPath.endsWith('\\') 
      ? `${currentPath}${folderName}` 
      : `${currentPath}\\${folderName}`;
    loadDirectory(api, newPath);
  };

  const handleDownload = async (file) => {
    const filePath = currentPath.endsWith('\\') 
      ? `${currentPath}${file.name}` 
      : `${currentPath}\\${file.name}`;
    try {
      setLoading(true);
      await api.downloadFile(filePath, file.name);
    } catch (err) {
      setError(`Download failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const filePath = currentPath.endsWith('\\') 
      ? `${currentPath}${file.name}` 
      : `${currentPath}\\${file.name}`;

    try {
      setLoading(true);
      await api.uploadFile(filePath, file);
      setSuccess("File uploaded successfully");
      await loadDirectory(api, currentPath);
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setLoading(false);
      e.target.value = null; // reset
    }
  };

  const submitModal = async () => {
    if (!api) return;
    setLoading(true);
    try {
      if (activeModal === 'mkdir') {
        const newPath = currentPath.endsWith('\\') 
          ? `${currentPath}${modalInput}` 
          : `${currentPath}\\${modalInput}`;
        await api.createFolder(newPath);
        setSuccess("Folder created");
      } else if (activeModal === 'delete') {
        const itemPath = currentPath.endsWith('\\') 
          ? `${currentPath}${modalTarget.name}` 
          : `${currentPath}\\${modalTarget.name}`;
        await api.deleteItem(itemPath);
        setSuccess("Item deleted");
      } else if (activeModal === 'rename') {
        const oldPath = currentPath.endsWith('\\') 
          ? `${currentPath}${modalTarget.name}` 
          : `${currentPath}\\${modalTarget.name}`;
        const newPath = currentPath.endsWith('\\') 
          ? `${currentPath}${modalInput}` 
          : `${currentPath}\\${modalInput}`;
        await api.renameItem(oldPath, newPath);
        setSuccess("Item renamed");
      }
      await loadDirectory(api, currentPath);
      setActiveModal(null);
    } catch (err) {
      setError(`Action failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDate = (ms) => {
    return new Date(ms).toLocaleString();
  };

  // --- Rendering Functions ---
  
  if (!api) {
    return (
      <div className="app-container">
        <div className="connection-screen">
          <div className="glass-panel connection-card">
            <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
              <Monitor size={48} color="var(--accent-color)" style={{ marginBottom: '1rem' }} />
              <h1>Remote File Manager</h1>
              <p>Connect to a target PC to manage files</p>
            </div>
            
            {error && <div className="error-message">{error}</div>}
            
            <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div className="form-group">
                <label>Target IP or Tunnel URL</label>
                <input 
                  type="text" 
                  placeholder="e.g. 192.168.1.5:47521 or https://xxxx.serveousercontent.com" 
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Access Token</label>
                <input 
                  type="password" 
                  placeholder="Enter the secure token" 
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-primary" disabled={loading} style={{ padding: '0.75rem' }}>
                {loading ? <Server className="loader" /> : <Monitor />}
                {loading ? 'Connecting...' : 'Connect to PC'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="header glass-panel" style={{ padding: '1rem', borderRadius: '12px' }}>
        <div className="header-title">
          <Server color="var(--accent-color)" />
          <span>Remote File Manager</span>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--success-color)' }}></div>
            Connected
          </div>
          <button className="btn-ghost" onClick={handleDisconnect} title="Disconnect">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {error && <div className="error-message">{error}</div>}
      {success && <div style={{ color: 'var(--success-color)', padding: '0.75rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', borderRadius: '8px', marginBottom: '1rem', border: '1px solid rgba(16, 185, 129, 0.2)' }}>{success}</div>}

      <div className="file-explorer">
        {/* Drives List */}
        <div className="drives-list">
          {drives.map(drive => (
            <button 
              key={drive} 
              className={`btn-ghost drive-btn ${currentPath.startsWith(drive) ? 'active' : ''}`}
              onClick={() => loadDirectory(api, drive)}
            >
              <Server size={16} /> {drive}
            </button>
          ))}
        </div>

        {/* Toolbar & Breadcrumb */}
        <div className="glass-panel" style={{ padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div className="breadcrumb">
            <button className="btn-ghost" onClick={navigateUp} disabled={currentPath.split('\\').filter(Boolean).length <= 1} style={{ padding: '0.25rem 0.5rem' }}>
              <ArrowLeft size={18} />
            </button>
            <span style={{ color: 'rgba(255,255,255,0.2)' }}>|</span>
            {currentPath}
          </div>
          <div className="toolbar" style={{ padding: '0 0.5rem 0.5rem 0.5rem', justifyContent: 'flex-end' }}>
            <input 
              type="file" 
              ref={fileInputRef} 
              style={{ display: 'none' }} 
              onChange={handleUpload} 
            />
            <button className="btn-ghost" onClick={() => { setModalTarget(null); setModalInput('New Folder'); setActiveModal('mkdir'); }}>
              <Plus size={16} /> New Folder
            </button>
            <button className="btn-primary" onClick={() => fileInputRef.current.click()} disabled={loading}>
              <Upload size={16} /> Upload
            </button>
          </div>
        </div>

        {/* File List */}
        <div className="file-list-container">
          {loading && files.length === 0 ? (
            <div className="empty-state">
              <Server className="loader" size={32} color="var(--accent-color)" />
              <p>Loading files...</p>
            </div>
          ) : files.length === 0 ? (
            <div className="empty-state">
              <Folder size={48} color="rgba(255,255,255,0.1)" />
              <p>This folder is empty</p>
            </div>
          ) : (
            files.map((file, idx) => (
              <div key={idx} className="file-item">
                <div className={`file-icon ${file.isDirectory ? 'folder' : ''}`} onClick={() => file.isDirectory && openFolder(file.name)} style={{ cursor: file.isDirectory ? 'pointer' : 'default' }}>
                  {file.isDirectory ? <Folder size={24} /> : <File size={24} />}
                </div>
                <div className="file-info" onClick={() => file.isDirectory && openFolder(file.name)} style={{ cursor: file.isDirectory ? 'pointer' : 'default' }}>
                  <div className="file-name">{file.name}</div>
                  <div className="file-meta">
                    {file.isDirectory ? 'Folder' : formatSize(file.size)} • {formatDate(file.modifiedTime)}
                  </div>
                </div>
                <div className="file-actions">
                  {!file.isDirectory && (
                    <button className="btn-ghost" onClick={() => handleDownload(file)} title="Download">
                      <Download size={18} />
                    </button>
                  )}
                  <button className="btn-ghost" onClick={() => { setModalTarget(file); setModalInput(file.name); setActiveModal('rename'); }} title="Rename">
                    <Edit2 size={18} />
                  </button>
                  <button className="btn-danger" onClick={() => { setModalTarget(file); setActiveModal('delete'); }} title="Delete">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Action Modals */}
      {activeModal && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setActiveModal(null); }}>
          <div className="glass-panel modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2>
                {activeModal === 'mkdir' && 'Create Folder'}
                {activeModal === 'rename' && 'Rename Item'}
                {activeModal === 'delete' && 'Delete Item'}
              </h2>
              <button className="btn-ghost" onClick={() => setActiveModal(null)} style={{ padding: '0.25rem' }}><X size={20} /></button>
            </div>
            
            {activeModal === 'delete' ? (
              <p>Are you sure you want to delete <strong>{modalTarget?.name}</strong>? This action cannot be undone.</p>
            ) : (
              <div className="form-group">
                <label>Name</label>
                <input 
                  type="text" 
                  value={modalInput} 
                  onChange={(e) => setModalInput(e.target.value)}
                  autoFocus
                />
              </div>
            )}
            
            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setActiveModal(null)}>Cancel</button>
              <button 
                className={activeModal === 'delete' ? 'btn-danger' : 'btn-primary'}
                onClick={submitModal}
                disabled={loading || (activeModal !== 'delete' && !modalInput)}
              >
                {loading ? 'Processing...' : activeModal === 'delete' ? 'Confirm Delete' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
