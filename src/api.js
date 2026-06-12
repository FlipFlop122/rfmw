export class APIClient {
  constructor(baseUrl, token) {
    // Clean up trailing slash if present
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    this.token = token;
  }

  get headers() {
    return {
      'Authorization': `Bearer ${this.token}`,
    };
  }

  async request(endpoint, options = {}) {
    try {
      const url = `${this.baseUrl}${endpoint}`;
      const res = await fetch(url, {
        ...options,
        headers: {
          ...this.headers,
          ...options.headers
        }
      });
      
      // Attempt to parse JSON if possible
      const contentType = res.headers.get('content-type');
      let data = null;
      if (contentType && contentType.includes('application/json')) {
        data = await res.json();
      } else {
        data = await res.text();
      }

      if (!res.ok) {
        throw new Error(data?.error || `HTTP Error: ${res.status}`);
      }

      return data;
    } catch (e) {
      console.error(`API Error on ${endpoint}:`, e);
      throw e;
    }
  }

  async getDrives() {
    const res = await this.request('/api/drives');
    return res.drives || [];
  }

  async listDirectory(path) {
    const res = await this.request(`/api/list?path=${encodeURIComponent(path)}`);
    return res.files || [];
  }

  getDownloadUrl(path) {
    // For direct link downloading
    return `${this.baseUrl}/api/read?path=${encodeURIComponent(path)}`;
  }
  
  async downloadFile(path, fileName) {
    const url = this.getDownloadUrl(path);
    const res = await fetch(url, { headers: this.headers });
    if (!res.ok) throw new Error("Failed to download");
    
    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(blobUrl);
    a.remove();
  }

  async deleteItem(path) {
    return this.request(`/api/delete?path=${encodeURIComponent(path)}`, { method: 'DELETE' });
  }

  async createFolder(path) {
    return this.request('/api/mkdir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path })
    });
  }

  async renameItem(oldPath, newPath) {
    return this.request('/api/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPath, newPath })
    });
  }

  async uploadFile(path, file) {
    // using /api/write with multipart
    const formData = new FormData();
    formData.append('file', file);
    return this.request(`/api/write?path=${encodeURIComponent(path)}`, {
      method: 'POST',
      body: formData // Note: fetch automatically sets the boundary for multipart/form-data
    });
  }
}
