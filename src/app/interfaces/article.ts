export interface ArticleMeta {
  slug: string;
  title: string;
  summary: string;
  image?: string;
  tags: string[];
  accent: string;
  createdAt: string;
  updatedAt: string;
  readTime: number;
}

export interface Article extends ArticleMeta {
  content: string;
  rawMarkdown?: string;
  filePath?: string;
}

export interface SaveArticlePayload {
  title: string;
  slug: string;
  summary: string;
  image: string;
  tags: string[];
  accent: string;
  content: string;
  createdAt?: string;
}
