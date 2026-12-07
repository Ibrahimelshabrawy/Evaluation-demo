import { useEffect, useState } from 'react';
import type { MaterialSubmission, ProjectMaterialItem } from '../../types';
import { loadMaterialFile } from '../../utils/materialFiles';
import { Modal } from '../common/Modal';

export function MaterialFiles({ submission }: { submission: MaterialSubmission }) {
  return (
    <ul className="material-file-list">
      {submission.items.map((item) => (
        <li key={item.id}>
          <strong>{item.file?.name ?? item.label}</strong>
          {item.file ? <MaterialFileActions materialId={submission.id} item={item} />
            : <span className="tiny-hint">{item.summary || 'No file available.'}</span>}
        </li>
      ))}
    </ul>
  );
}

function MaterialFileActions({ materialId, item }: { materialId: string; item: ProjectMaterialItem }) {
  const [preview, setPreview] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isOpening, setIsOpening] = useState(false);
  const [isViewing, setIsViewing] = useState(false);
  const [error, setError] = useState('');
  const file = item.file;

  useEffect(() => {
    if (!preview) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(preview);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [preview]);

  if (!file) return null;

  const view = async () => {
    setError('');
    const type = file.type.toLowerCase() || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf'
      : file.name.toLowerCase().endsWith('.txt') ? 'text/plain' : '');
    if (!/^(application\/pdf|text\/plain|image\/(png|jpeg|gif|webp|bmp|avif))$/.test(type)) {
      setIsViewing(true);
      return;
    }

    setIsOpening(true);
    try {
      const contents = await loadMaterialFile(materialId, item);
      if (type === 'application/pdf' && await contents.slice(0, 5).text() !== '%PDF-') {
        throw new Error('The uploaded file could not be opened as a PDF.');
      }
      setPreview(new Blob([contents], { type }));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'This file is unavailable in this browser.');
    } finally {
      setIsOpening(false);
      setIsViewing(true);
    }
  };

  const download = async () => {
    setError('');
    try {
      const contents = await loadMaterialFile(materialId, item);
      const url = URL.createObjectURL(new Blob([contents], { type: 'application/octet-stream' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('This file is unavailable in this browser.');
    }
  };

  return (
    <>
      <div className="link-action-buttons">
        <button type="button" className="btn btn-secondary btn-sm" disabled={isOpening} onClick={view}>{isOpening ? 'Opening…' : 'View'}</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={download}>Download</button>
      </div>
      {error && !isViewing && <span role="alert" className="tiny-hint">{error}</span>}
      {isViewing && (
        <Modal isOpen title={file.name} subtitle={item.label} maxWidth="860px" onClose={() => {
          setIsViewing(false);
          setPreview(null);
        }}>
          {error ? <p role="alert">{error}</p> : previewUrl && preview?.type.startsWith('image/') ? (
            <img className="material-preview-image" src={previewUrl} alt={item.label} />
          ) : previewUrl && preview ? (
            <iframe className="material-preview-frame" title={file.name} src={previewUrl}
              sandbox={preview.type === 'text/plain' ? '' : undefined} />
          ) : <p>Download this file to open it in its original format.</p>}
          <div className="modal-actions">
            <button className="btn btn-secondary" type="button" onClick={download}>Download</button>
          </div>
        </Modal>
      )}
    </>
  );
}
