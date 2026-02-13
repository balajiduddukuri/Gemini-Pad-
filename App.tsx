
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  FileCode, Search, Settings, Cpu, Plus, X, Save, Zap, Terminal,
  ChevronDown, Layout as LayoutIcon, MessageSquare, Replace,
  ArrowRight, Command, FolderOpen, Hash, FileJson, FileText,
  FileType, Globe, Database, Braces, Clipboard, Check, Lightbulb,
  Code2, Play, BookOpen, ExternalLink, Info
} from 'lucide-react';
import { FileItem } from './types';
import { geminiService } from './services/gemini';

// --- Constants & Config ---
const SUPPORTED_LANGUAGES = [
  { id: 'javascript', name: 'JavaScript', icon: <FileCode size={14} className="text-yellow-400" /> },
  { id: 'python', name: 'Python', icon: <Braces size={14} className="text-blue-400" /> },
  { id: 'html', name: 'HTML', icon: <Globe size={14} className="text-orange-500" /> },
  { id: 'css', name: 'CSS', icon: <FileType size={14} className="text-blue-500" /> },
  { id: 'json', name: 'JSON', icon: <FileJson size={14} className="text-yellow-200" /> },
  { id: 'sql', name: 'SQL', icon: <Database size={14} className="text-pink-400" /> },
  { id: 'markdown', name: 'Markdown', icon: <FileText size={14} className="text-slate-400" /> },
  { id: 'text', name: 'Plain Text', icon: <FileText size={14} className="text-slate-500" /> },
];

const STORAGE_KEY = 'geminipad_workspace_v1';

// --- Types ---
interface EditorProps {
  file: FileItem;
  onChange: (content: string) => void;
}

// --- Components ---

const SyntaxHighlighterEditor: React.FC<EditorProps> = ({ file, onChange }) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Re-run Prism highlighting when content or language changes
    if (preRef.current) {
      (window as any).Prism?.highlightElement(preRef.current.querySelector('code'));
    }
  }, [file.content, file.language]);

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  const lines = file.content.split('\n');
  const lineCount = lines.length || 1;

  // Map app languages to Prism languages
  const prismLang = file.language === 'javascript' ? 'javascript' :
                    file.language === 'python' ? 'python' :
                    file.language === 'html' ? 'markup' :
                    file.language === 'css' ? 'css' :
                    file.language === 'json' ? 'json' : 'text';

  return (
    <div className="flex-1 flex overflow-hidden relative">
      {/* Gutter */}
      <div 
        ref={gutterRef}
        className="w-12 bg-slate-950 border-r border-slate-900 flex flex-col items-end px-3 py-4 text-[10px] text-slate-600 font-mono select-none overflow-hidden"
      >
        {Array.from({ length: lineCount }).map((_, i) => (
          <div key={i} className="h-6 leading-[1.5rem] flex items-center justify-end">
            {i + 1}
          </div>
        ))}
      </div>

      <div className="flex-1 relative overflow-hidden bg-slate-950">
        {/* The Display Layer (Syntax Highlighted) */}
        <pre 
          ref={preRef}
          aria-hidden="true"
          className="editor-display absolute inset-0 p-4 font-mono text-[13px] overflow-hidden whitespace-pre pointer-events-none"
        >
          <code className={`language-${prismLang}`}>{file.content + (file.content.endsWith('\n') ? ' ' : '')}</code>
        </pre>

        {/* The Input Layer (Invisible Textarea) */}
        <textarea
          ref={textareaRef}
          value={file.content}
          onScroll={handleScroll}
          onChange={(e) => onChange(e.target.value)}
          className="editor-input absolute inset-0 w-full h-full p-4 font-mono text-[13px] resize-none outline-none overflow-auto whitespace-pre border-none"
          spellCheck={false}
          placeholder="Code something brilliant..."
        />
      </div>
    </div>
  );
};

const MarkdownViewer: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  return (
    <div className="space-y-3">
      {lines.map((line, idx) => {
        if (line.startsWith('### ')) return <h3 key={idx} className="text-sm font-bold text-white mt-4">{line.replace('### ', '')}</h3>;
        if (line.startsWith('## ')) return <h2 key={idx} className="text-base font-bold text-white mt-5">{line.replace('## ', '')}</h2>;
        if (line.startsWith('1. ') || line.startsWith('- ')) return <div key={idx} className="ml-4 text-slate-300">• {line.substring(2)}</div>;
        if (line.includes('`')) {
          const parts = line.split('`');
          return (
            <p key={idx}>
              {parts.map((p, i) => i % 2 === 1 ? <code key={i} className="bg-slate-800 px-1 rounded text-purple-400 font-mono text-xs">{p}</code> : p)}
            </p>
          );
        }
        return <p key={idx} className="text-slate-400">{line}</p>;
      })}
    </div>
  );
};

// --- Main Application ---

const App: React.FC = () => {
  // Persistence Initialization
  const initialFiles: FileItem[] = useMemo(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
    return [
      { id: '1', name: 'welcome.js', content: '// Welcome to GeminiPad++\nconst hello = "World";\nconsole.log(`Hello ${hello}`);', language: 'javascript', isModified: false },
      { id: '2', name: 'app.py', content: 'def main():\n    print("Gemini is ready.")\n\nif __name__ == "__main__":\n    main()', language: 'python', isModified: false }
    ];
  }, []);

  const [files, setFiles] = useState<FileItem[]>(initialFiles);
  const [activeFileId, setActiveFileId] = useState<string | null>(initialFiles[0]?.id || null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState<string>('');
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPanelTab, setAiPanelTab] = useState<'insights' | 'solver' | 'docs'>('insights');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [isRegex, setIsRegex] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandInput, setCommandInput] = useState('');
  
  // Solver State
  const [problemInput, setProblemInput] = useState('');
  const [solutionOutput, setSolutionOutput] = useState('');

  // Docs State
  const [docsInput, setDocsInput] = useState('');
  const [docsOutput, setDocsOutput] = useState<{text: string, sources: {uri: string, title: string}[]} | null>(null);

  const activeFile = files.find(f => f.id === activeFileId) || null;

  // Autosave
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
  }, [files]);

  // Command handlers
  const handleCreateFile = () => {
    const newId = Date.now().toString();
    const newFile: FileItem = {
      id: newId,
      name: `new-file-${files.length + 1}.txt`,
      content: '',
      language: 'text',
      isModified: false
    };
    setFiles(prev => [...prev, newFile]);
    setActiveFileId(newId);
  };

  const handleCloseFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = files.filter(f => f.id !== id);
    setFiles(remaining);
    if (activeFileId === id) setActiveFileId(remaining[0]?.id || null);
  };

  const handleUpdateContent = (content: string) => {
    setFiles(prev => prev.map(f => f.id === activeFileId ? { ...f, content, isModified: true } : f));
  };

  const handleSetLanguage = (langId: string) => {
    setFiles(prev => prev.map(f => f.id === activeFileId ? { ...f, language: langId } : f));
    setLangMenuOpen(false);
  };

  const handleAskAI = async () => {
    if (!activeFile) return;
    setAiLoading(true);
    setAiPanelTab('insights');
    setShowAiPanel(true);
    try {
      const result = await geminiService.analyzeCode(activeFile.content, activeFile.language);
      setAiOutput(result || 'No analysis available.');
    } catch (err) {
      setAiOutput('Error connecting to Gemini API.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSolveProblem = async () => {
    if (!problemInput) return;
    setAiLoading(true);
    try {
      const lang = activeFile?.language || 'javascript';
      const result = await geminiService.solveProblem(problemInput, lang);
      setSolutionOutput(result || '// No solution generated');
    } catch (err) {
      setSolutionOutput('// Error generating solution');
    } finally {
      setAiLoading(false);
    }
  };

  const handleFetchDocs = async () => {
    if (!docsInput) return;
    setAiLoading(true);
    try {
      const lang = activeFile?.language || 'javascript';
      const result = await geminiService.fetchDocumentation(docsInput, lang);
      setDocsOutput(result);
    } catch (err) {
      console.error(err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplySolution = () => {
    if (!solutionOutput) return;
    handleUpdateContent(solutionOutput);
    setShowAiPanel(false);
  };

  const handleExecuteCommand = async () => {
    if (!activeFile || !commandInput) return;
    setAiLoading(true);
    setCommandPaletteOpen(false);
    try {
      const result = await geminiService.transformText(activeFile.content, commandInput, activeFile.language);
      if (result) handleUpdateContent(result);
    } finally {
      setAiLoading(false);
      setCommandInput('');
    }
  };

  const handleGenerateRegex = async () => {
    if (!findText) return;
    setAiLoading(true);
    try {
      const result = await geminiService.generateRegex(findText);
      if (result.regex) {
        setFindText(result.regex);
        setIsRegex(true);
        setAiOutput(`### Generated Regex for: "${findText}"\n\n**Pattern:** \`${result.regex}\`\n\n**Explanation:** ${result.explanation}`);
        setAiPanelTab('insights');
        setShowAiPanel(true);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleReplace = () => {
    if (!activeFile || !findText) return;
    let newContent = activeFile.content;
    try {
      if (isRegex) {
        const re = new RegExp(findText, 'g');
        newContent = activeFile.content.replace(re, replaceText);
      } else {
        newContent = activeFile.content.split(findText).join(replaceText);
      }
      handleUpdateContent(newContent);
    } catch (e) {
      alert("Invalid search expression.");
    }
  };

  const getLanguageInfo = (langId: string) => SUPPORTED_LANGUAGES.find(l => l.id === langId) || SUPPORTED_LANGUAGES[7];

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-300 font-sans select-none">
      
      {/* --- Overlays --- */}
      {commandPaletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/70 backdrop-blur-md px-4">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 p-4 bg-slate-800/50">
              <Command className="text-purple-400" size={20} />
              <input 
                autoFocus
                type="text"
                placeholder="Ask Gemini to transform text... (e.g. 'Sort lines', 'Fix bugs')"
                className="flex-1 bg-transparent border-none outline-none text-white text-base placeholder:text-slate-500"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleExecuteCommand()}
              />
            </div>
            <div className="p-3 border-t border-slate-800 bg-slate-900/50 space-y-1">
              {["Format as JSON", "Add comments", "Refactor for speed", "Translate to Python"].map(s => (
                <div key={s} className="px-3 py-2 text-xs text-slate-400 hover:text-white hover:bg-slate-800 rounded cursor-pointer" onClick={() => setCommandInput(s)}>{s}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* --- Top Bar --- */}
      <div className="flex items-center h-10 px-4 bg-slate-900 border-b border-slate-800 text-[11px] font-medium justify-between z-40">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-emerald-500 text-sm font-bold tracking-tight">
            <Zap size={16} fill="currentColor" />
            <span className="hidden sm:block">GeminiPad++</span>
          </div>
          <div className="flex gap-4 text-slate-400">
            {['File', 'Edit', 'Search', 'View'].map(m => (
              <span key={m} className="hover:text-white cursor-pointer transition-colors" onClick={() => m === 'Search' && setSearchOpen(!searchOpen)}>{m}</span>
            ))}
            <span className="text-purple-400 font-bold cursor-pointer flex items-center gap-1" onClick={() => setCommandPaletteOpen(true)}>
              <Zap size={12} /> AI ACTIONS
            </span>
            <span className="text-orange-400 font-bold cursor-pointer flex items-center gap-1" onClick={() => { setAiPanelTab('solver'); setShowAiPanel(true); }}>
              <Lightbulb size={12} /> AI SOLVER
            </span>
            <span className="text-blue-400 font-bold cursor-pointer flex items-center gap-1" onClick={() => { setAiPanelTab('docs'); setShowAiPanel(true); }}>
              <BookOpen size={12} /> DOCS
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {aiLoading && (
             <div className="flex items-center gap-2 text-purple-400 animate-pulse">
               <Cpu size={14} className="animate-spin" />
               <span className="font-bold tracking-widest text-[9px]">ENGINE ACTIVE</span>
             </div>
          )}
          <button className="p-1.5 hover:bg-slate-800 rounded transition-colors" onClick={() => setSidebarOpen(!sidebarOpen)}><LayoutIcon size={16} /></button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        {/* --- Sidebar (Explorer) --- */}
        <div className={`transition-all duration-300 flex bg-slate-900 border-r border-slate-800 ${sidebarOpen ? 'w-64 opacity-100' : 'w-0 opacity-0 overflow-hidden'}`}>
          <div className="w-full flex flex-col min-w-[256px]">
            <div className="p-4 flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">
              <span>Explorer</span>
              <Plus size={16} className="cursor-pointer hover:text-emerald-400 transition-colors" onClick={handleCreateFile} />
            </div>
            <div className="flex-1 overflow-y-auto px-2 space-y-1">
              {files.map(file => (
                <div 
                  key={file.id}
                  onClick={() => setActiveFileId(file.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-md cursor-pointer group transition-all ${activeFileId === file.id ? 'bg-emerald-600/10 text-emerald-400 border border-emerald-600/20' : 'hover:bg-slate-800 text-slate-500'}`}
                >
                  <div className="flex items-center gap-3 truncate">
                    {getLanguageInfo(file.language).icon}
                    <span className="truncate text-sm font-medium">{file.name}</span>
                  </div>
                  {file.isModified && <div className="w-1.5 h-1.5 rounded-full bg-orange-500/80 shadow-[0_0_8px_rgba(249,115,22,0.5)]" />}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* --- Main Content Area --- */}
        <div className="flex-1 flex flex-col min-w-0 bg-slate-950">
          
          {/* Find/Replace Panel */}
          {searchOpen && (
            <div className="bg-slate-900 border-b border-slate-800 p-3 flex gap-3 animate-in slide-in-from-top duration-200">
              <div className="flex-1 flex gap-2">
                <div className="flex-1 relative">
                  <input 
                    type="text" placeholder="Find..." 
                    className="w-full bg-slate-950 border border-slate-700 rounded-md px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                    value={findText} onChange={(e) => setFindText(e.target.value)}
                  />
                  <button 
                    onClick={handleGenerateRegex} 
                    className="absolute right-2 top-1.5 text-purple-400 hover:text-purple-300" title="Regex via AI"
                  ><Zap size={14} /></button>
                </div>
                <input 
                  type="text" placeholder="Replace..." 
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-md px-3 py-1.5 text-xs outline-none focus:border-orange-500"
                  value={replaceText} onChange={(e) => setReplaceText(e.target.value)}
                />
              </div>
              <button onClick={handleReplace} className="bg-emerald-600 hover:bg-emerald-500 px-4 py-1.5 rounded-md text-xs font-bold text-white transition-colors">Replace All</button>
              <button onClick={() => setSearchOpen(false)} className="p-1.5 hover:bg-slate-800 rounded transition-colors"><X size={16} /></button>
            </div>
          )}

          {/* Tab Strip */}
          <div className="flex bg-slate-900 border-b border-slate-800 overflow-x-auto scrollbar-hide">
            {files.map(file => (
              <div 
                key={file.id}
                onClick={() => setActiveFileId(file.id)}
                className={`group flex items-center gap-3 px-4 py-2.5 border-r border-slate-800 cursor-pointer min-w-[140px] max-w-[200px] transition-all relative ${activeFileId === file.id ? 'bg-slate-950 text-white border-t-2 border-t-emerald-500' : 'hover:bg-slate-800/50 text-slate-500'}`}
              >
                {getLanguageInfo(file.language).icon}
                <span className="text-[11px] truncate flex-1 font-semibold">{file.name}</span>
                <X 
                  size={12} 
                  className="hover:bg-slate-700 rounded p-0.5 opacity-0 group-hover:opacity-100 transition-all" 
                  onClick={(e) => handleCloseFile(file.id, e)}
                />
              </div>
            ))}
            <button className="px-4 text-slate-600 hover:text-white" onClick={handleCreateFile}><Plus size={18} /></button>
          </div>

          {/* Editor Core */}
          <div className="flex-1 flex overflow-hidden">
            {activeFile ? (
              <SyntaxHighlighterEditor file={activeFile} onChange={handleUpdateContent} />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-700 space-y-6">
                <LayoutIcon size={80} strokeWidth={0.5} className="opacity-10" />
                <div className="text-center">
                  <h2 className="text-xl font-bold text-slate-500">Workspace Empty</h2>
                  <p className="text-sm text-slate-600 mt-2">Open a file or create a new one to begin.</p>
                </div>
                <button onClick={handleCreateFile} className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition-all transform active:scale-95 shadow-xl shadow-emerald-900/10">Start Coding</button>
              </div>
            )}

            {/* AI Panel (Insights, Solver, Docs) */}
            {showAiPanel && (
              <div className="w-[450px] border-l border-slate-800 bg-slate-900 flex flex-col animate-in slide-in-from-right duration-300 z-30">
                {/* Panel Header & Tabs */}
                <div className="flex flex-col border-b border-slate-800 bg-slate-950/40">
                  <div className="p-3 flex justify-between items-center px-4">
                    <div className="flex items-center gap-2 text-slate-400 font-black text-[10px] uppercase tracking-widest">
                      <Cpu size={14} />
                      <span>Gemini AI Core</span>
                    </div>
                    <button onClick={() => setShowAiPanel(false)} className="p-1 hover:bg-slate-800 rounded transition-colors"><X size={18} /></button>
                  </div>
                  <div className="flex px-4 gap-6">
                    <button 
                      onClick={() => setAiPanelTab('insights')}
                      className={`pb-2 text-[10px] font-bold uppercase tracking-widest transition-all ${aiPanelTab === 'insights' ? 'text-purple-400 border-b-2 border-purple-400' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                      Insights
                    </button>
                    <button 
                      onClick={() => setAiPanelTab('solver')}
                      className={`pb-2 text-[10px] font-bold uppercase tracking-widest transition-all ${aiPanelTab === 'solver' ? 'text-orange-400 border-b-2 border-orange-400' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                      Problem Solver
                    </button>
                    <button 
                      onClick={() => setAiPanelTab('docs')}
                      className={`pb-2 text-[10px] font-bold uppercase tracking-widest transition-all ${aiPanelTab === 'docs' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                      Documentation
                    </button>
                  </div>
                </div>

                {/* Panel Content */}
                <div className="flex-1 overflow-y-auto flex flex-col">
                  {aiPanelTab === 'insights' ? (
                    <div className="p-6 text-[13px] leading-relaxed">
                      {aiLoading ? (
                        <div className="flex flex-col items-center justify-center h-64 gap-4 text-slate-500 opacity-50">
                          <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                          <span className="text-[10px] font-bold tracking-[0.3em]">REASONING</span>
                        </div>
                      ) : (
                        <MarkdownViewer content={aiOutput || "Select code and click 'Explain' in the status bar to see analysis."} />
                      )}
                    </div>
                  ) : aiPanelTab === 'solver' ? (
                    <div className="flex-1 flex flex-col p-4 gap-4">
                      <div className="flex flex-col gap-2">
                        <label className="text-[10px] font-bold text-orange-500 uppercase tracking-widest flex items-center gap-2">
                          <Lightbulb size={12} /> Problem Description
                        </label>
                        <textarea 
                          placeholder="Describe your programming problem here... (e.g. 'Write a function to find the shortest path in a weighted graph')"
                          className="w-full h-32 bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-slate-300 outline-none focus:border-orange-500 resize-none font-sans leading-relaxed"
                          value={problemInput}
                          onChange={(e) => setProblemInput(e.target.value)}
                        />
                      </div>
                      <button 
                        onClick={handleSolveProblem}
                        disabled={aiLoading || !problemInput}
                        className="w-full py-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-950/20"
                      >
                        {aiLoading ? <Cpu size={14} className="animate-spin" /> : <Play size={14} fill="currentColor" />}
                        GENERATE SOLUTION
                      </button>

                      {solutionOutput && (
                        <div className="flex-1 flex flex-col gap-2 min-h-0">
                          <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest flex items-center gap-2">
                              <Code2 size={12} /> Solution Code
                            </label>
                            <button 
                              onClick={handleApplySolution}
                              className="text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 px-2 py-1 rounded flex items-center gap-1 transition-all"
                            >
                              <Check size={10} /> APPLY TO EDITOR
                            </button>
                          </div>
                          <div className="flex-1 bg-slate-950 border border-slate-800 rounded-lg overflow-hidden font-mono text-[11px] p-3 text-emerald-300 whitespace-pre overflow-y-auto">
                            {solutionOutput}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col p-4 gap-4">
                      <div className="flex flex-col gap-2">
                        <label className="text-[10px] font-bold text-blue-500 uppercase tracking-widest flex items-center gap-2">
                          <BookOpen size={12} /> Search Documentation
                        </label>
                        <div className="flex gap-2">
                          <input 
                            type="text"
                            placeholder="Topic (e.g. 'Python asyncio', 'React Hooks')"
                            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 outline-none focus:border-blue-500"
                            value={docsInput}
                            onChange={(e) => setDocsInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleFetchDocs()}
                          />
                          <button 
                            onClick={handleFetchDocs}
                            disabled={aiLoading || !docsInput}
                            className="p-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-white disabled:opacity-50 transition-colors"
                          >
                            <Search size={16} />
                          </button>
                        </div>
                      </div>

                      {aiLoading ? (
                        <div className="flex flex-col items-center justify-center h-48 gap-4 text-slate-500 opacity-50">
                          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                          <span className="text-[10px] font-bold tracking-[0.3em]">SEARCHING SOURCES</span>
                        </div>
                      ) : docsOutput ? (
                        <div className="flex-1 flex flex-col gap-6 min-h-0 overflow-y-auto pr-2">
                          <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800">
                             <MarkdownViewer content={docsOutput.text} />
                          </div>
                          
                          {docsOutput.sources.length > 0 && (
                            <div className="space-y-3">
                              <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                <Info size={12} /> Verified Sources
                              </h4>
                              <div className="grid gap-2">
                                {docsOutput.sources.map((source, i) => (
                                  <a 
                                    key={i} 
                                    href={source.uri} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-between p-2.5 bg-slate-800/40 hover:bg-slate-800 rounded-md border border-slate-800 group transition-all"
                                  >
                                    <span className="text-xs text-blue-400 truncate flex-1 pr-4">{source.title || source.uri}</span>
                                    <ExternalLink size={12} className="text-slate-600 group-hover:text-blue-400" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-600 text-center gap-4 opacity-40 py-12">
                          <BookOpen size={48} strokeWidth={1} />
                          <p className="text-xs max-w-[200px]">Search for any programming concept or library to get instant documentation powered by Gemini.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Status Bar */}
          <div className="h-7 bg-emerald-700 text-white flex items-center px-4 text-[10px] justify-between uppercase font-bold tracking-tight relative z-20">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2 bg-white/10 px-2 py-0.5 rounded cursor-pointer group hover:bg-white/20 transition-all" onClick={handleAskAI}>
                <Cpu size={12} className="group-hover:rotate-12 transition-transform" />
                <span>AI EXPLAIN</span>
              </div>
              <div className="flex items-center gap-2 bg-white/10 px-2 py-0.5 rounded cursor-pointer group hover:bg-white/20 transition-all" onClick={() => { setAiPanelTab('solver'); setShowAiPanel(true); }}>
                <Lightbulb size={12} className="group-hover:scale-110 transition-transform text-yellow-300" />
                <span>SOLVE PROBLEM</span>
              </div>
              <div className="flex items-center gap-2 bg-white/10 px-2 py-0.5 rounded cursor-pointer group hover:bg-white/20 transition-all" onClick={() => { setAiPanelTab('docs'); setShowAiPanel(true); }}>
                <BookOpen size={12} className="group-hover:translate-x-0.5 transition-transform text-blue-300" />
                <span>DOCS</span>
              </div>
              <div className="opacity-80">Lines: {activeFile?.content.split('\n').length || 0}</div>
            </div>
            
            <div className="flex items-center gap-5 relative">
              <div className="relative">
                <button 
                  onClick={() => setLangMenuOpen(!langMenuOpen)}
                  className="hover:bg-white/20 px-2 py-1 rounded transition-colors flex items-center gap-2"
                >
                  {getLanguageInfo(activeFile?.language || 'text').icon}
                  <span>{getLanguageInfo(activeFile?.language || 'text').name}</span>
                  <ChevronDown size={12} className={`transition-transform ${langMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {langMenuOpen && (
                  <div className="absolute bottom-full right-0 mb-2 w-48 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
                    <div className="p-3 border-b border-slate-800 text-[9px] text-slate-500 tracking-widest">LANG MODES</div>
                    <div className="max-h-60 overflow-y-auto">
                      {SUPPORTED_LANGUAGES.map(lang => (
                        <div 
                          key={lang.id} 
                          onClick={() => handleSetLanguage(lang.id)}
                          className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${activeFile?.language === lang.id ? 'bg-emerald-600/20 text-emerald-400' : 'hover:bg-slate-800 text-slate-400'}`}
                        >
                          {lang.icon}
                          <span className="text-xs">{lang.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="opacity-80 hidden sm:block">UTF-8 / CRLF</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
