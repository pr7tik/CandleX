export type ListType = 'watchlist' | 'redlist';

export interface WatchlistEntry {
  instrument: string;
  listType: ListType;
  sortOrder: number;
}
