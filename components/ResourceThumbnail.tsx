'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  EditorialCover,
  type EditorialCoverProps,
} from '@/components/EditorialCover';
import styles from './EditorialCover.module.css';

export interface ResourceThumbnailProps extends EditorialCoverProps {
  src?: string | null;
  alt: string;
  preload?: boolean;
  sizes?: string;
  quality?: 75 | 80;
}

const DEFAULT_SIZES =
  '(max-width: 640px) 160px, (max-width: 1024px) 240px, 320px';

export function ResourceThumbnail({
  src,
  alt,
  preload = false,
  sizes = DEFAULT_SIZES,
  quality = 75,
  className,
  ...coverProps
}: ResourceThumbnailProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <EditorialCover {...coverProps} className={className} />;
  }

  return (
    <div className={`${styles.thumbWrap}${className ? ` ${className}` : ''}`}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        quality={quality}
        preload={preload}
        loading={preload ? undefined : 'lazy'}
        className={styles.thumbImg}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

export default ResourceThumbnail;
