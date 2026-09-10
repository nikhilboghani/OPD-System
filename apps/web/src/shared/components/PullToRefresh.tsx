import { type ReactNode } from 'react';

type PullToRefreshProps = {
  children: ReactNode;
  className?: string;
  onRefresh: () => Promise<void> | void;
};

export const PullToRefresh = ({ children, className = '', onRefresh }: PullToRefreshProps) => {
  void onRefresh;

  return <section className={`relative ${className}`}>{children}</section>;
};
