import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

export const FileUploadZone = ({ file, onFileSelect, error }) => {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  const handleFile = (nextFile) => {
    if (!nextFile) return;
    setInputKey((k) => k + 1);
    onFileSelect(nextFile);
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    const nextFile = event.dataTransfer.files?.[0];
    handleFile(nextFile);
  };

  return (
    <div className="space-y-3" data-testid="quote-upload-zone-wrapper">
      <button
        type="button"
        className={cn(
          "flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all",
          dragActive ? "border-orange-500 bg-orange-50" : "border-slate-300 bg-white hover:border-slate-400",
          error && "border-red-400 bg-red-50",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        data-testid="quote-file-dropzone"
      >
        <UploadCloud className="h-10 w-10 text-slate-500" />
        <div>
          <p className="text-lg font-extrabold tracking-wide text-slate-900" data-testid="quote-upload-title">
            Upload 3D File
          </p>
          <p className="mt-1 text-sm text-slate-500" data-testid="quote-upload-subtitle">
            .STL, .3MF, .OBJ, .STEP · click or drag & drop
          </p>
        </div>
      </button>
      <input
        key={inputKey}
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(event) => handleFile(event.target.files?.[0])}
        data-testid="quote-file-input"
      />
      <p className="text-sm font-medium text-slate-700" data-testid="quote-upload-file-name">
        {file ? `Selected file: ${file.name}` : "No file selected"}
      </p>
      {error ? (
        <p className="text-sm font-medium text-red-600" data-testid="quote-upload-error">
          {error}
        </p>
      ) : null}
    </div>
  );
};
