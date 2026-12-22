import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} — AR STUDIO` : 'AR STUDIO — Give your images a second life.';
    return () => {
      document.title = previous;
    };
  }, [title]);
}
