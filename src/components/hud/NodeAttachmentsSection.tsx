import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
} from 'lucide-react';
import type { NodeAttachment } from '../../types/universe';
import { validateReferenceUrl } from '../../services/nebulaRepository';

interface NodeAttachmentsSectionProps {
  nodeId: string;
  attachments: NodeAttachment[];
  onUploadFile: (nodeId: string, file: File) => Promise<void>;
  onAddLink: (nodeId: string, name: string, url: string) => Promise<void>;
  onDeleteAttachment: (nodeId: string, attachment: NodeAttachment) => Promise<void>;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function NodeAttachmentsSection({
  nodeId,
  attachments,
  onUploadFile,
  onAddLink,
  onDeleteAttachment,
}: NodeAttachmentsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [linkComposerOpen, setLinkComposerOpen] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setError(null);
    try {
      await onUploadFile(nodeId, file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddLink = async (e: FormEvent) => {
    e.preventDefault();
    const urlError = validateReferenceUrl(linkUrl);
    if (urlError) {
      setError(urlError);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAddLink(nodeId, linkTitle.trim(), linkUrl.trim());
      setLinkTitle('');
      setLinkUrl('');
      setLinkComposerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save link.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (att: NodeAttachment) => {
    setBusy(true);
    setError(null);
    try {
      await onDeleteAttachment(nodeId, att);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete attachment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-slate-400/10 pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-slate-400 uppercase">
          <Paperclip className="h-3 w-3 text-sky-300" />
          <span>Attachments ({attachments.length})</span>
        </div>

        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.txt,.md,.markdown,.csv,.json,.doc,.docx,.rtf,.odt,.xls,.xlsx,.ppt,.pptx"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload image, PDF, or document"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-400/20 bg-slate-900/75 px-2 py-0.5 text-[10px] text-slate-200 hover:border-sky-400/40 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-3 w-3 animate-spin text-sky-300" />
            ) : (
              <Upload className="h-3 w-3 text-sky-300" />
            )}
            <span>File</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setLinkComposerOpen((prev) => !prev);
              setError(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-400/20 bg-slate-900/75 px-2 py-0.5 text-[10px] text-slate-200 hover:border-sky-400/40 disabled:opacity-45"
          >
            <LinkIcon className="h-3 w-3 text-sky-300" />
            <span>Link</span>
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-2 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-200">
          {error}
        </p>
      )}

      {linkComposerOpen && (
        <form
          onSubmit={handleAddLink}
          className="mb-2.5 space-y-1.5 rounded-xl border border-sky-400/25 bg-slate-950/80 p-2.5"
        >
          <input
            type="url"
            required
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://arxiv.org/abs/..."
            aria-label="Reference URL"
            className="w-full rounded-lg border border-slate-400/20 bg-slate-900/90 px-2 py-1 text-[11px] text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/45"
          />
          <input
            type="text"
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            placeholder="Optional label (e.g., Paper PDF, Docs)"
            aria-label="Reference link label"
            className="w-full rounded-lg border border-slate-400/20 bg-slate-900/90 px-2 py-1 text-[11px] text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/45"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setLinkComposerOpen(false)}
              className="rounded-lg px-2 py-1 text-[10px] text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-[10px] font-medium text-sky-100 hover:bg-sky-500/30"
            >
              Attach Link
            </button>
          </div>
        </form>
      )}

      {attachments.length === 0 ? (
        <p className="text-[11px] text-slate-500">
          Attach images, PDFs, documents, or external reference links.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {attachments.map((att) => (
            <li
              key={att.id}
              className="rounded-xl border border-slate-400/14 bg-slate-900/55 p-2"
            >
              {att.kind === 'image' && (
                <a
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-1.5 block overflow-hidden rounded-lg border border-slate-400/15 bg-slate-950/70"
                >
                  <img
                    src={att.url}
                    alt={att.name}
                    className="max-h-28 w-full object-cover"
                  />
                </a>
              )}

              <div className="flex items-center justify-between gap-2">
                <a
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-sky-200"
                >
                  {att.kind === 'image' ? (
                    <ImageIcon className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  ) : att.kind === 'link' ? (
                    <LinkIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-slate-100">
                      {att.name}
                    </p>
                    <p className="font-mono text-[9px] text-slate-400 uppercase">
                      {att.kind}
                      {att.sizeBytes ? ` · ${formatBytes(att.sizeBytes)}` : ''}
                    </p>
                  </div>
                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                </a>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRemove(att)}
                  aria-label={`Delete attachment ${att.name}`}
                  className="rounded p-1 text-slate-500 hover:text-rose-300 disabled:opacity-40"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
