import React from 'react';
import styles from './ProvenanceBadge.module.css';

export type ProvenanceTier =
  | 'official-paper'
  | 'official-marking'
  | 'rise-explanation'
  | 'rise-worked'
  | 'rise-compilation';

const DEFAULT_LABELS: Record<ProvenanceTier, string> = {
  'official-paper': 'OFFICIAL AKU-EB',
  'official-marking': 'OFFICIAL AKU-EB MARKING SCHEME',
  'rise-explanation': 'RISE LEARNER EXPLANATION',
  'rise-worked': 'RISE LEARNER WORKED SOLUTION · OFFICIAL KEY NOT PUBLISHED',
  'rise-compilation': 'RISE LEARNER CHAPTER COMPILATION · AKU-EB ALIGNED',
};

const TIER_CLASS: Record<ProvenanceTier, string> = {
  'official-paper': styles.badgeOfficialPaper,
  'official-marking': styles.badgeOfficialMarking,
  'rise-explanation': styles.badgeRiseExplanation,
  'rise-worked': styles.badgeRiseWorked,
  'rise-compilation': styles.badgeRiseExplanation,
};

export interface ProvenanceBadgeProps {
  tier: ProvenanceTier;
  label?: string;
  board?: string;
  classLabel?: string;
  subject?: string;
  yearSession?: string | number;
  paper?: string;
  sourceNote?: string;
  officialHref?: string;
  officialLinkLabel?: string;
  className?: string;
}

export function ProvenanceBadge({
  tier,
  label,
  board,
  classLabel,
  subject,
  yearSession,
  paper,
  sourceNote,
  officialHref,
  officialLinkLabel = 'Original PDF',
  className,
}: ProvenanceBadgeProps) {
  const metaItems = [
    board,
    classLabel,
    subject,
    yearSession != null ? String(yearSession) : undefined,
    paper,
    sourceNote,
  ].filter((item): item is string => Boolean(item && item.trim()));

  return (
    <div className={`${styles.provenanceRow}${className ? ` ${className}` : ''}`}>
      <span className={`${styles.badge} ${TIER_CLASS[tier]}`}>
        {label ?? DEFAULT_LABELS[tier]}
      </span>
      {metaItems.length > 0 && (
        <span className={styles.metaStrip}>
          {metaItems.map((item, idx) => (
            <React.Fragment key={`${item}-${idx}`}>
              {idx > 0 && <span className={styles.metaDivider} aria-hidden="true">·</span>}
              <span>{item}</span>
            </React.Fragment>
          ))}
        </span>
      )}
      {officialHref && (
        <a
          href={officialHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.officialLink}
        >
          {officialLinkLabel}
        </a>
      )}
    </div>
  );
}

export interface ProvenanceCalloutProps {
  tier?: 'rise-explanation' | 'rise-worked';
  label?: string;
  summary?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function ProvenanceCallout({
  tier = 'rise-explanation',
  label,
  summary,
  children,
  className,
  style,
}: ProvenanceCalloutProps) {
  return (
    <div className={`${styles.risePanel}${className ? ` ${className}` : ''}`} style={style}>
      <div className={styles.risePanelHeader}>
        <ProvenanceBadge tier={tier} label={label} />
        {summary}
      </div>
      <div className={styles.risePanelBody}>{children}</div>
    </div>
  );
}

export default ProvenanceBadge;
