export type ProjectLink = {
  label: string;
  url: string;
};

export type Project = {
  id: string;
  name: string;
  role: string;
  year: string;
  description: string;
  techStack: string[];
  links?: ProjectLink[];
  logoUrl?: string;
  imagePreview?: string;
};

export type Review = {
  id: string;
  name: string;
  role: string;
  company: string;
  text: string;
  rating: number;
};