import 'server-only';

import { query, queryOne } from './db';
import type { Lang } from './i18n';

export interface Settings {
  event_name: string;
  nominations_open_at: Date | null;
  nominations_close_at: Date | null;
  voting_open_at: Date | null;
  voting_close_at: Date | null;
  ceremony_at: Date | null;
  ceremony_venue: string | null;
  vote_price_xaf: number;
  max_votes_per_payment: number;
  show_counts: boolean;
}

export type WindowState = 'upcoming' | 'open' | 'closed' | 'unset';

export function windowState(open: Date | null, close: Date | null, now = new Date()): WindowState {
  if (!open || !close) return 'unset';
  if (now < open) return 'upcoming';
  if (now > close) return 'closed';
  return 'open';
}

export async function getSettings(): Promise<Settings> {
  const s = await queryOne<Settings>('select * from settings where id');
  if (!s) throw new Error('settings row missing - run npm run db:migrate');
  return s;
}

export interface Category {
  id: number;
  slug: string;
  group_key: 'education' | 'social';
  label: string;
  award: string;
  is_grand: boolean;
}

export async function getCategories(lang: Lang): Promise<Category[]> {
  return query<Category>(
    `select id, slug, group_key, is_grand,
            case when $1 = 'fr' then label_fr else label_en end as label,
            case when $1 = 'fr' then award_fr else award_en end as award
       from categories where active order by sort_order`,
    [lang],
  );
}

export interface PublicNominee {
  id: string;
  slug: string;
  name: string;
  organisation: string | null;
  bio: string | null;
  image_id: string | null;
  category_id: number;
  vote_count: number;
}

const NOMINEE_COLS = `n.id, n.slug, n.name, n.organisation, n.image_id, n.category_id,
  n.vote_count::int as vote_count,
  case when $1 = 'fr' then coalesce(nullif(n.bio_fr, ''), n.bio_en) else coalesce(nullif(n.bio_en, ''), n.bio_fr) end as bio`;

/** Every active nominee, ranked within its category. */
export async function getBallot(lang: Lang): Promise<PublicNominee[]> {
  return query<PublicNominee>(
    `select ${NOMINEE_COLS} from nominees n
       join categories c on c.id = n.category_id
      where n.active and c.active
      order by c.sort_order, n.vote_count desc, n.name`,
    [lang],
  );
}

export interface NomineeDetail extends PublicNominee {
  category_label: string;
  category_award: string;
  category_slug: string;
  rank: number;
  category_total: number;
  rivals: number;
}

export async function getNominee(slug: string, lang: Lang): Promise<NomineeDetail | null> {
  return queryOne<NomineeDetail>(
    `with ranked as (
       select n.*, rank() over (partition by n.category_id order by n.vote_count desc)::int as rank,
              sum(n.vote_count) over (partition by n.category_id)::int as category_total,
              count(*) over (partition by n.category_id)::int as rivals
         from nominees n where n.active
     )
     select ${NOMINEE_COLS}, n.rank, n.category_total, n.rivals, c.slug as category_slug,
            case when $1 = 'fr' then c.label_fr else c.label_en end as category_label,
            case when $1 = 'fr' then c.award_fr else c.award_en end as category_award
       from ranked n join categories c on c.id = n.category_id
      where n.slug = $2 and c.active`,
    [lang, slug],
  );
}

export async function getTotals(): Promise<{ votes: number; nominees: number }> {
  const row = await queryOne<{ votes: number; nominees: number }>(
    `select coalesce(sum(vote_count), 0)::int as votes, count(*)::int as nominees from nominees where active`,
  );
  return row ?? { votes: 0, nominees: 0 };
}

/** URL-safe slug, unique-ified with a short suffix by the caller if needed. */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
