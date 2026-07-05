import { useCallback, useRef, type DragEvent, type ReactNode } from 'react';
import { Upload, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast';

interface FileUploadZoneProps {
  label: string;
  accept?: string;
  multiple?: boolean;
  files: File | File[] | null;
  onFiles: (files: File | File[] | null) => void;
  preview?: ReactNode;
  className?: string;
  inputId: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileUploadZone({
  label,
  accept,
  multiple,
  files,
  onFiles,
  preview,
  className,
  inputId,
}: FileUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      if (list.length === 0) return;

      if (multiple) {
        const existing = Array.isArray(files) ? files : [];
        const merged = [...existing, ...list];
        onFiles(merged);
        toast.success(
          `${list.length} file${list.length > 1 ? 's' : ''} added`,
          `${merged.length} total · ${formatFileSize(merged.reduce((s, f) => s + f.size, 0))}`
        );
      } else {
        onFiles(list[0]);
        toast.success('File uploaded', `${list[0].name} · ${formatFileSize(list[0].size)}`);
      }
    },
    [files, multiple, onFiles]
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const fileCount = multiple
    ? Array.isArray(files) ? files.length : 0
    : files ? 1 : 0;

  return (
    <div
      className={cn(
        'border-2 border-dashed border-white/10 rounded-xl p-8 text-center',
        'hover:border-neon-500/30 transition-colors cursor-pointer',
        fileCount > 0 && 'border-emerald-500/20',
        className
      )}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
    >
      {preview || (
        <>
          {fileCount > 0 ? (
            <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
          ) : (
            <Upload className="w-8 h-8 text-slate-500 mx-auto mb-2" />
          )}
          <p className="text-sm text-slate-400">{label}</p>
        </>
      )}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />
    </div>
  );
}

export { formatFileSize };
