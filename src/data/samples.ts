import data from './samples.json';

export interface Sample {
  id: string;
  file: string;
  title: string;
  description: string;
  tags: string;
  width: number;
  height: number;
  source: string;
  licence: string;
}

export const samples: Sample[] = data;
export const sampleUrl = (s: Sample): string => `${import.meta.env.BASE_URL}samples/${s.file}`;
