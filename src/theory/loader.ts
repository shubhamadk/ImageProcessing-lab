import type { ComponentType } from 'react';

const pages = import.meta.glob<{ default: ComponentType<{ components?: Record<string, ComponentType<any>> }> }>('./**/*.mdx');

/** Load a theory page by id such as "unit2/negative". Each page is its own chunk. */
export function loadTheoryPage(id: string) {
  const loader = pages[`./${id}.mdx`];
  return loader ? loader() : Promise.reject(new Error(`No theory page: ${id}`));
}

export const theoryPagePaths = Object.keys(pages).map((p) => p.slice(2, -4));
