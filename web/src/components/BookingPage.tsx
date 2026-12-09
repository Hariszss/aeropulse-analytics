import { useEffect, useRef, type ReactNode } from 'react';
import { usePageView } from '../analytics/runtime';
import { ProgressSteps, type ProgressStep } from './ProgressSteps';

interface Props {
  step: ProgressStep;
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}

/** Shared frame for booking steps: progress indicator, page heading, content and optional sidebar. */
export function BookingPage({ step, title, intro, aside, children }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  usePageView(title);

  // Move focus to the new heading on step change so screen-reader and keyboard users keep context.
  useEffect(() => {
    headingRef.current?.focus();
  }, [title]);

  return (
    <div className="container booking">
      <ProgressSteps current={step} />
      <div className={aside ? 'booking__grid' : undefined}>
        <div className="booking__main">
          <h1 ref={headingRef} tabIndex={-1} className="page-title">
            {title}
          </h1>
          {intro && <div className="page-intro">{intro}</div>}
          {children}
        </div>
        {aside && <aside className="booking__aside">{aside}</aside>}
      </div>
    </div>
  );
}
