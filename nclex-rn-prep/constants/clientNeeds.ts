import type { NursingSystem, TopicCategory } from '@/types';

/** NCSBN RN Test Plan client-needs areas (practice scaffolding labels). */
export type ClientNeed =
  | 'physiological_integrity'
  | 'safe_effective_care'
  | 'health_promotion'
  | 'psychosocial_integrity';

export const CLIENT_NEEDS: ClientNeed[] = [
  'physiological_integrity',
  'safe_effective_care',
  'health_promotion',
  'psychosocial_integrity',
];

export const CLIENT_NEED_LABELS: Record<ClientNeed, string> = {
  physiological_integrity: 'Physiological Integrity',
  safe_effective_care: 'Safe & Effective Care Environment',
  health_promotion: 'Health Promotion & Maintenance',
  psychosocial_integrity: 'Psychosocial Integrity',
};

/**
 * Map clinical topic / nursing system tags onto the four client-needs buckets.
 * Topics win when present; system is the fallback.
 */
export function resolveClientNeed(input: {
  category?: TopicCategory | string | null;
  system?: NursingSystem | string | null;
}): ClientNeed {
  const category = (input.category ?? '').toString().toLowerCase();
  const system = (input.system ?? '').toString().toLowerCase().replace(/_/g, '-');

  if (
    category === 'psychiatric' ||
    system === 'psychiatric'
  ) {
    return 'psychosocial_integrity';
  }

  if (category === 'ethics') {
    return 'safe_effective_care';
  }

  if (category === 'maternity' || category === 'peds' || system === 'maternity') {
    return 'health_promotion';
  }

  if (category === 'fundamentals' || system === 'fundamentals') {
    return 'safe_effective_care';
  }

  if (
    category === 'cardiac' ||
    category === 'respiratory' ||
    category === 'neuro' ||
    category === 'endocrine' ||
    category === 'renal' ||
    category === 'eye' ||
    category === 'pharmacology' ||
    system === 'med-surg' ||
    system === 'pharmacology'
  ) {
    return 'physiological_integrity';
  }

  // Default clinical content → physiological (largest RN Test Plan share).
  return 'physiological_integrity';
}
