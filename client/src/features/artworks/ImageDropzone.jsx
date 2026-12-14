import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button } from '@/components/ui';
import { ACCEPTED_IMAGE_TYPES, ACCEPT_ATTR, MAX_IMAGES, MAX_UPLOAD_MB } from '@/lib/media';
import { cn } from '@/lib/cn';

export function ImageDropzone({ files, onChange, error }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const previews = useMemo(() => files.map((file) => ({ file, url: URL.createObjectURL(file) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  function addFiles(fileList) {
    const accepted = [];
    let problem = '';

    for (const file of Array.from(fileList)) {
      if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        problem = `"${file.name}" isn't a supported image (JPG, PNG, WebP, AVIF or GIF).`;
        continue;
      }
      if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
        problem = `"${file.name}" is larger than ${MAX_UPLOAD_MB} MB.`;
        continue;
      }
      accepted.push(file);
    }

    if (files.length + accepted.length > MAX_IMAGES) problem = `You can add up to ${MAX_IMAGES} images.`;
    setLocalError(problem);
    onChange([...files, ...accepted].slice(0, MAX_IMAGES));
  }

  const remove = (index) => onChange(files.filter((_, i) => i !== index));
  const makeCover = (index) => onChange([files[index], ...files.filter((_, i) => i !== index)]);
  const message = localError || error;

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
        className={cn(
          'rounded-xl border border-dashed p-8 text-center transition-colors duration-200',
          dragging
            ? 'border-accent bg-accent-soft'
            : message
              ? 'border-danger/60 bg-surface-sunken'
              : 'border-line-strong bg-surface-sunken'
        )}
      >
        <svg viewBox="0 0 24 24" className="mx-auto size-10 text-accent" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
        </svg>
        <p className="mt-3 font-display text-xl">Drop your images here</p>
        <p className="mt-1 text-sm text-fg-muted">
          JPG, PNG, WebP or AVIF · up to {MAX_UPLOAD_MB} MB each · {MAX_IMAGES} images max
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-5"
          disabled={files.length >= MAX_IMAGES}
          onClick={() => inputRef.current?.click()}
        >
          Choose images
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          hidden
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </div>

      {message && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {message}
        </p>
      )}

      {previews.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-3">
          {previews.map((preview, index) => (
            <li key={preview.url} className="group relative overflow-hidden rounded-md border border-line bg-surface-sunken">
              <img src={preview.url} alt="" className="aspect-square w-full object-cover" />
              {index === 0 && (
                <Badge tone="accent" className="absolute left-2 top-2 bg-canvas/80">
                  Cover
                </Badge>
              )}
              <div className="absolute inset-x-0 bottom-0 flex gap-1 bg-canvas/85 p-1.5 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                {index > 0 && (
                  <button type="button" onClick={() => makeCover(index)} aria-label={`Make image ${index + 1} the cover`} className="rounded px-2 py-1 text-xs text-fg-muted hover:bg-hover hover:text-fg">
                    Make cover
                  </button>
                )}
                <button type="button" onClick={() => remove(index)} aria-label={`Remove image ${index + 1}${index === 0 ? ' (cover)' : ''}`} className="ml-auto rounded px-2 py-1 text-xs text-danger hover:bg-danger/10">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
