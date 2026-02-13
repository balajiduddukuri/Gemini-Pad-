
export interface FileItem {
  id: string;
  name: string;
  content: string;
  language: string;
  isModified: boolean;
}

export interface AppState {
  files: FileItem[];
  activeFileId: string | null;
  sidebarOpen: boolean;
  isAIProcessing: boolean;
}

export interface AIRootResponse {
  suggestions?: string[];
  explanation?: string;
  code?: string;
  regex?: string;
}
