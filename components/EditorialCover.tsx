import React from 'react';
import styles from './EditorialCover.module.css';

export type EditorialCoverVariant =
  | 'official-paper'
  | 'official-marking'
  | 'rise-pack';

const VARIANT_META: Record<
  EditorialCoverVariant,
  { spineClass: string; tierClass: string; defaultLabel: string }
> = {
  'official-paper': {
    spineClass: styles.spineOfficialPaper,
    tierClass: styles.tierOfficialPaper,
    defaultLabel: 'OFFICIAL AKU-EB',
  },
  'official-marking': {
    spineClass: styles.spineOfficialMarking,
    tierClass: styles.tierOfficialMarking,
    defaultLabel: 'E-MARKING / KEY',
  },
  'rise-pack': {
    spineClass: styles.spineRisePack,
    tierClass: styles.tierRisePack,
    defaultLabel: 'RISE LEARNER PACK',
  },
};

export interface EditorialCoverProps {
  variant: EditorialCoverVariant;
  title: string;
  subtitle?: string;
  board?: string;
  classLabel?: string;
  subject?: string;
  year?: string | number;
  paperCode?: string;
  badgeLabel?: string;
  className?: string;
}

export function EditorialCover({
  variant,
  title,
  subtitle,
  board = 'AKU-EB',
  classLabel,
  subject,
  year,
  paperCode,
  badgeLabel,
  className,
}: EditorialCoverProps) {
  const cfg = VARIANT_META[variant];
  const footerMeta = [board, classLabel, subject].filter(Boolean).join(' · ');

  return (
    <div className={`${styles.coverFrame}${className ? ` ${className}` : ''}`}>
      <div className={`${styles.spine} ${cfg.spineClass}`} aria-hidden="true" />
      <div className={styles.surface}>
        <div className={styles.topRow}>
          <span className={`${styles.tierStamp} ${cfg.tierClass}`}>
            {badgeLabel ?? cfg.defaultLabel}
          </span>
          {paperCode && <span className={styles.codeStamp}>{paperCode}</span>}
        </div>

        <div className={styles.titleBlock}>
          <p className={styles.coverTitle}>{title}</p>
          {subtitle && <p className={styles.coverSubtitle}>{subtitle}</p>}
        </div>

        <div className={styles.metaFooter}>
          <span className={styles.metaCluster}>{footerMeta}</span>
          {year != null && <span className={styles.yearTag}>{year}</span>}
        </div>
      </div>
    </div>
  );
}

export default EditorialCover;
