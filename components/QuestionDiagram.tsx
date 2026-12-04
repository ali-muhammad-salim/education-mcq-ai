'use client';

import { useRef, useState, type ComponentPropsWithoutRef, type CSSProperties } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { paperCropUrl } from '@/lib/paperCropUrl';
import styles from './QuestionDiagram.module.css';

type Props = Omit<ComponentPropsWithoutRef<'img'>, 'src' | 'alt'> & {
  src: string;
  alt: string;
};

export default function QuestionDiagram({ src, alt, className, loading = 'lazy', ...imageProps }: Props) {
  const imageUrl = paperCropUrl(src);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [ratio, setRatio] = useState<number>();

  return <>
    <button type="button" className={styles.thumbnail} aria-haspopup="dialog"
      aria-label={alt ? `Enlarge ${alt}` : 'Enlarge diagram'} onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        dialog.current?.showModal();
        setZoom(100);
        setOpen(true);
      }}>
      <img {...imageProps} src={imageUrl} alt={alt} loading={loading}
        onLoad={event => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (naturalHeight) setRatio(naturalWidth / naturalHeight);
          imageProps.onLoad?.(event);
        }}
        className={className ? `${styles.image} ${className}` : styles.image} />
      <span className={styles.zoom} aria-hidden="true"><ZoomIn size={16} /></span>
    </button>
    <dialog ref={dialog} className={styles.dialog} aria-label="Enlarged diagram"
      onClose={() => setOpen(false)}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          event.currentTarget.close();
        }
      }}
      onClick={event => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
      <div className={styles.toolbar}>
        <button type="button" className={styles.control} aria-label="Zoom out" disabled={zoom === 100}
          onClick={() => setZoom(Math.max(100, zoom - 50))}>
          <ZoomOut size={18} aria-hidden="true" />
        </button>
        <button type="button" className={styles.control} aria-label={`Reset zoom to fit. Current zoom ${zoom}%`}
          onClick={() => setZoom(100)}>{zoom}%</button>
        <button type="button" className={styles.control} aria-label="Zoom in" disabled={zoom === 300}
          onClick={() => setZoom(Math.min(300, zoom + 50))}>
          <ZoomIn size={18} aria-hidden="true" />
        </button>
        <button type="button" className={`${styles.control} ${styles.close}`} aria-label="Close diagram" autoFocus
          onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {open && <div className={styles.viewport} tabIndex={zoom > 100 ? 0 : undefined} aria-label="Diagram preview">
        <img src={imageUrl} alt={alt} className={styles.fullSize}
          style={{ '--diagram-scale': zoom / 100, '--diagram-ratio': ratio } as CSSProperties} />
      </div>}
    </dialog>
  </>;
}
