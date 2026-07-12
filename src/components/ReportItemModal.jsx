import React, { useState, useRef } from 'react';
import { X, Upload, Camera, FileText, Check } from 'lucide-react';

const CATEGORIES = [
  { value: 'electronics', label: '📱 Electronics' },
  { value: 'books', label: '📚 Books' },
  { value: 'clothing', label: '👕 Clothing' },
  { value: 'keys', label: '🔑 Keys' },
  { value: 'wallets', label: '💳 Wallets & Cards' },
  { value: 'bags', label: '🎒 Bags & Backpacks' },
  { value: 'other', label: '✨ Other Items' }
];

const LOCATIONS = [
  'Library',
  'Student Center',
  'Science Lab',
  'Gym',
  'Cafeteria',
  'Dorm A',
  'Dorm B',
  'Athletic Fields',
  'Other Campus Location'
];

export default function ReportItemModal({ isOpen, onClose, token, onReportSuccess }) {
  const [type, setType] = useState('lost');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('electronics');
  const [location, setLocation] = useState('Library');
  const [customLocation, setCustomLocation] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      setError('File size too large. Please select an image under 8MB.');
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Create canvas to resize image (keeps db JSON size tiny and fast!)
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 360;
        const MAX_HEIGHT = 360;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const resizedBase64 = canvas.toDataURL('image/jpeg', 0.7);
          setImagePreview(resizedBase64);
        }
        setUploading(false);
      };
      img.src = event.target?.result;
    };
    reader.readAsDataURL(file);
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !description.trim()) {
      setError('Please provide a title and detailed description.');
      return;
    }

    const finalLocation = location === 'Other Campus Location' ? customLocation || 'Other' : location;

    try {
      const response = await fetch('/api/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          type,
          category,
          location: finalLocation,
          imageUrl: imagePreview
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit report.');
      }

      setSuccess(true);
      setTimeout(() => {
        onReportSuccess();
        onClose();
        // Reset state
        setTitle('');
        setDescription('');
        setType('lost');
        setCategory('electronics');
        setLocation('Library');
        setCustomLocation('');
        setImagePreview('');
        setSuccess(false);
      }, 1000);
    } catch (err) {
      setError(err.message || 'An error occurred during filing.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden border border-gray-100 my-8">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between">
          <div>
            <span className="font-semibold tracking-tight text-lg block">
              Report an Item
            </span>
            <span className="text-slate-400 text-xs">
              Provide accurate details to help coordinate matching
            </span>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors cursor-pointer rounded-full p-1 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border-l-4 border-rose-500 rounded text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}

           {success && (
            <div className="p-4 bg-indigo-50 border-l-4 border-indigo-500 rounded text-indigo-800 text-sm font-medium flex items-center gap-2">
              <Check className="h-5 w-5" />
              Report successfully logged and synced!
            </div>
          )}

          {/* Type Selector (Lost / Found Toggle) */}
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
              Report Type
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
              <button
                type="button"
                onClick={() => setType('lost')}
                className={`py-2 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  type === 'lost'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                🔍 Lost Item
              </button>
              <button
                type="button"
                onClick={() => setType('found')}
                className={`py-2 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  type === 'found'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                🤝 Found Item
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
              Item Title / Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Silver iPhone 13, Organic Chemistry binder"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
            />
          </div>

          {/* Category & Location */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                Last Seen / Found Location
              </label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm bg-white"
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    📍 {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {location === 'Other Campus Location' && (
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                Specific Location Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Chemistry Hallway Room 304"
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
              />
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
              Description / Distinctive Marks
            </label>
            <textarea
              required
              rows={3}
              placeholder="Provide color, brand, decals, contents, case color, or unique properties so people can verify it."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm resize-none"
            />
          </div>

          {/* Image Uploader */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
              Item Photograph (Optional)
            </label>
            <div 
              onClick={triggerFileInput}
              className="border-2 border-dashed border-gray-200 hover:border-indigo-500 bg-gray-50/50 hover:bg-indigo-50/10 rounded-xl p-4 transition-all cursor-pointer flex flex-col items-center justify-center gap-2 group relative overflow-hidden min-h-[110px]"
            >
              {imagePreview ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/5 hover:bg-black/40 transition-all text-white group">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-contain" />
                  <div className="absolute opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-black/60 px-3 py-1.5 rounded-lg text-xs font-medium transition-all">
                    <Camera className="h-4 w-4" />
                    Change Photo
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="h-6 w-6 text-gray-400 group-hover:text-indigo-500 group-hover:scale-110 transition-all" />
                  <div className="text-center">
                    <span className="text-xs font-semibold text-gray-700 block">
                      Drag & Drop or Click to Upload
                    </span>
                    <span className="text-[10px] text-gray-400">
                      JPEG, PNG up to 8MB. Optimized on-device.
                    </span>
                  </div>
                </>
              )}
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageChange}
              accept="image/*"
              className="hidden"
            />
          </div>

          {/* Footer controls */}
          <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-800 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || success}
              className={`px-5 py-2.5 text-sm font-semibold text-white rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer ${
                type === 'lost'
                  ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10'
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/10'
              }`}
            >
              {uploading ? (
                <>
                  <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  File Report
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
