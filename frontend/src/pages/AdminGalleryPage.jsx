import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export const AdminGalleryPage = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadGallery = async () => {
    try {
      setLoading(true);
      const data = await api.getAdminGallery();
      setItems(data.items || []);
    } catch (err) {
      if (err?.response?.status === 401) {
        localStorage.removeItem("polyform_admin_token");
        navigate("/admin/login");
      }
      toast.error("Failed to load gallery");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadGallery(); }, []);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!title.trim()) { toast.error("Please enter a title"); return; }
    if (!imageFile) { toast.error("Please select an image"); return; }
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("image", imageFile);
      await api.uploadGalleryItem(formData);
      toast.success("Photo uploaded");
      setTitle("");
      setImageFile(null);
      setPreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await loadGallery();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (itemId) => {
    if (!window.confirm("Delete this gallery item?")) return;
    try {
      await api.deleteGalleryItem(itemId);
      toast.success("Item deleted");
      await loadGallery();
    } catch {
      toast.error("Failed to delete");
    }
  };

  const logout = () => {
    localStorage.removeItem("polyform_admin_token");
    localStorage.removeItem("polyform_admin_refresh");
    localStorage.removeItem("polyform_admin_email");
    navigate("/admin/login");
  };

  return (
    <div className="admin-grid-bg min-h-screen text-slate-100" data-testid="admin-gallery-page">
      <header className="border-b border-slate-800 bg-slate-950/90">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">POLYFORM ADMIN</p>
              <h1 className="text-xl font-extrabold sm:text-2xl" data-testid="admin-gallery-title">Gallery</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="h-9 rounded-full border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 sm:h-10 sm:px-4" onClick={() => navigate("/admin")} data-testid="gallery-back-button">
                <span className="hidden sm:inline">Back to Orders</span>
                <span className="sm:hidden">Orders</span>
              </Button>
              <Button variant="outline" className="h-9 rounded-full border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 sm:h-10 sm:px-4" onClick={logout} data-testid="gallery-logout-button">
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Upload Form */}
        <Card className="rounded-2xl border-slate-800 bg-slate-900/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-bold text-white" data-testid="gallery-upload-title">
              <ImagePlus className="mr-2 inline h-5 w-5" />
              Upload New Design
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">Title</label>
              <Input
                type="text"
                placeholder="e.g., Custom Bracket for Robotics Project"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 border-slate-700 bg-slate-950 text-slate-100"
                data-testid="gallery-title-input"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">Photo</label>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full border-slate-700 bg-slate-950 text-slate-100"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="gallery-select-image-button"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {imageFile ? "Change Image" : "Select Image"}
                </Button>
                {imageFile && <span className="text-sm text-slate-400">{imageFile.name}</span>}
              </div>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageSelect} data-testid="gallery-file-input" />
            </div>
            {preview && (
              <div className="overflow-hidden rounded-xl border border-slate-700" data-testid="gallery-preview">
                <img src={preview} alt="Preview" className="h-48 w-full object-cover" />
              </div>
            )}
            <Button
              onClick={handleUpload}
              disabled={uploading}
              className="h-10 rounded-full bg-orange-500 px-6 text-white hover:bg-orange-600"
              data-testid="gallery-upload-button"
            >
              {uploading ? "Uploading..." : "Upload"}
            </Button>
          </CardContent>
        </Card>

        {/* Gallery Grid */}
        {loading ? (
          <p className="text-center text-slate-400">Loading gallery...</p>
        ) : items.length === 0 ? (
          <p className="text-center text-slate-400" data-testid="gallery-empty">No designs uploaded yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="gallery-grid">
            {items.map((item) => (
              <Card key={item.id} className="overflow-hidden rounded-xl border-slate-800 bg-slate-900/60" data-testid={`gallery-item-${item.id}`}>
                <img
                  src={`${BACKEND_URL}${item.image_url}`}
                  alt={item.title}
                  className="h-48 w-full object-cover"
                  data-testid={`gallery-image-${item.id}`}
                />
                <CardContent className="flex items-center justify-between p-3">
                  <p className="text-sm font-semibold text-white" data-testid={`gallery-title-${item.id}`}>{item.title}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-red-400 hover:bg-red-500/20 hover:text-red-300"
                    onClick={() => handleDelete(item.id)}
                    data-testid={`gallery-delete-${item.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
