/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Copy, 
  Trash2, 
  Download, 
  Settings2, 
  ArrowRightLeft, 
  Quote, 
  SortAsc, 
  SortDesc, 
  FileText,
  Check,
  Type,
  ListRestart,
  Users,
  User as UserIcon,
  Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { io, Socket } from 'socket.io-client';

type Delimiter = 'comma' | 'semicolon' | 'pipe' | 'space' | 'tab' | 'newline';
type ActiveUser = { name: string; joinedAt: number };

let socket: Socket;

const DELIMITER_MAP: Record<Delimiter, string> = {
  comma: ',',
  semicolon: ';',
  pipe: '|',
  space: ' ',
  tab: '\t',
  newline: '\n',
};

const useKeyboardShortcut = () => {
  const [os, setOs] = useState<'mac' | 'other'>('other');
  
  useEffect(() => {
    if (navigator.userAgent.indexOf('Mac') !== -1) {
      setOs('mac');
    }
  }, []);

  return os === 'mac' ? '⌘' : 'Ctrl';
};

export default function App() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const shortcutKey = useKeyboardShortcut();
  const [sourceDelimiter, setSourceDelimiter] = useState<Delimiter | 'auto'>('auto');
  const [targetDelimiter, setTargetDelimiter] = useState<Delimiter>('comma');
  const [quoteType, setQuoteType] = useState<'none' | 'single' | 'double'>('none');
  const [removeDuplicates, setRemoveDuplicates] = useState(false);
  const [sortOrder, setSortOrder] = useState<'none' | 'asc' | 'desc'>('none');
  const [trimItems, setTrimItems] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Presence State
  const [nickname, setNickname] = useState('');
  const [hasJoined, setHasJoined] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [onlineUsers, setOnlineUsers] = useState<ActiveUser[]>([]);
  const [showUserList, setShowUserList] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [hostKey, setHostKey] = useState('');
  const [showHostLogin, setShowHostLogin] = useState(false);

  useEffect(() => {
    socket = io();

    socket.on('user_count', (count: number) => {
      setOnlineCount(count);
    });

    socket.on('detailed_user_list', (users: ActiveUser[]) => {
      setOnlineUsers(users);
    });

    socket.on('auth_success', () => {
      setIsHost(true);
      setShowHostLogin(false);
    });

    socket.on('auth_error', (msg: string) => {
      alert(msg);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (nickname.trim()) {
      socket.emit('join', nickname.trim());
      setHasJoined(true);
      localStorage.setItem('praveen_pro_nickname', nickname.trim());
    }
  };

  const handleHostAuth = (e: React.FormEvent) => {
    e.preventDefault();
    socket.emit('authenticate_host', hostKey);
  };

  useEffect(() => {
    const savedName = localStorage.getItem('praveen_pro_nickname');
    if (savedName) {
      setNickname(savedName);
      socket.emit('join', savedName);
      setHasJoined(true);
    }
  }, []);

  const transform = useCallback(() => {
    if (!input.trim()) {
      setOutput('');
      return;
    }

    let items: string[] = [];

    // 1. Splitting logic
    if (sourceDelimiter === 'auto') {
      // Split by common delimiters
      items = input.split(/[\n,\t;|]/);
    } else {
      items = input.split(DELIMITER_MAP[sourceDelimiter]);
    }

    // 2. Cleaning & Trimming
    items = items
      .map(item => trimItems ? item.trim() : item)
      .filter(item => item.length > 0);

    // 3. Duplicate Removal
    if (removeDuplicates) {
      items = Array.from(new Set(items));
    }

    // 4. Sorting
    if (sortOrder === 'asc') {
      items.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    } else if (sortOrder === 'desc') {
      items.sort((a, b) => b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' }));
    }

    // 5. Quoting
    if (quoteType === 'single') {
      items = items.map(item => `'${item}'`);
    } else if (quoteType === 'double') {
      items = items.map(item => `"${item}"`);
    }

    // 6. Joining
    setOutput(items.join(DELIMITER_MAP[targetDelimiter]));
  }, [input, sourceDelimiter, targetDelimiter, quoteType, removeDuplicates, sortOrder, trimItems]);

  useEffect(() => {
    transform();
  }, [transform]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([output], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transformed-list.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setInput('');
    setOutput('');
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col items-center py-10 px-6 sm:py-16 selection:bg-cyan-200">
      {/* Decorative Ice Elements */}
      <div className="fixed inset-0 pointer-events-none opacity-40 overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-200 rounded-full blur-[100px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-200 rounded-full blur-[100px]" />
      </div>

      {/* Login / Nickname Modal */}
      <AnimatePresence>
        {!hasJoined && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-brand-ink/40 backdrop-blur-md p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md ice-glass border border-brand-border p-8 rounded-3xl shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 ice-gradient" />
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="w-16 h-16 ice-gradient rounded-2xl flex items-center justify-center text-white shadow-xl">
                  <UserIcon size={32} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-brand-ink mb-2">Welcome, Professional</h2>
                  <p className="text-brand-secondary text-sm">Please enter your name to access the crystalline workspace.</p>
                </div>
                <form onSubmit={handleJoin} className="w-full space-y-4">
                  <input 
                    type="text" 
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Enter your nickname..."
                    className="w-full p-4 ice-glass border border-brand-border rounded-xl text-center font-bold text-brand-ink focus:border-brand-accent focus:ring-4 focus:ring-brand-accent/20 outline-none transition-all"
                    autoFocus
                  />
                  <button 
                    type="submit"
                    disabled={!nickname.trim()}
                    className="w-full ice-gradient text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-cyan-500/40 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale disabled:hover:scale-100"
                  >
                    Enter Workspace
                  </button>
                </form>
                {!isHost && (
                  <button 
                    onClick={() => setShowHostLogin(true)}
                    className="text-[10px] font-bold text-brand-secondary/40 hover:text-brand-accent transition-colors uppercase tracking-widest"
                  >
                    Host Secret Access
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Host Login Modal */}
      <AnimatePresence>
        {showHostLogin && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-brand-ink/60 backdrop-blur-xl p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm ice-glass border border-brand-border p-8 rounded-3xl shadow-2xl"
            >
              <h3 className="text-xl font-black text-brand-ink mb-1">Host Verification</h3>
              <p className="text-xs text-brand-secondary mb-6">Enter the secret key to unlock user details.</p>
              <form onSubmit={handleHostAuth} className="space-y-4">
                <input 
                  type="password" 
                  value={hostKey}
                  onChange={(e) => setHostKey(e.target.value)}
                  placeholder="Host Security Key..."
                  className="w-full p-4 ice-glass border border-brand-border rounded-xl text-center font-bold text-brand-ink focus:border-brand-accent outline-none"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={() => setShowHostLogin(false)}
                    className="flex-1 py-3 font-bold text-sm text-brand-secondary hover:text-brand-ink"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 ice-gradient text-white font-bold py-3 rounded-xl shadow-lg"
                  >
                    Verify
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Section */}
      <header className="text-center mb-10 w-full max-w-4xl relative">
        <div className="absolute top-0 right-0 flex flex-col items-end gap-2">
          <button 
            onClick={() => isHost && setShowUserList(!showUserList)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full ice-glass border transition-all group ${isHost ? 'hover:border-brand-accent cursor-pointer' : 'cursor-default border-brand-border/30'}`}
          >
            <div className="relative">
              <Users size={14} className={`${isHost ? 'text-brand-secondary group-hover:text-brand-accent' : 'text-brand-secondary/40'}`} />
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full border-2 border-white animate-pulse" />
            </div>
            <span className="text-[11px] font-black text-brand-secondary group-hover:text-brand-ink uppercase tracking-wider">
              {onlineCount} Online
            </span>
          </button>

          <AnimatePresence>
            {isHost && showUserList && (
              <motion.div 
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute top-12 right-0 w-64 ice-glass border border-brand-border p-4 rounded-2xl shadow-xl z-50 overflow-hidden"
              >
                <div className="absolute top-0 left-0 w-full h-1 bg-brand-accent" />
                <div className="flex items-center gap-2 mb-4 pb-2 border-b border-brand-border/30">
                  <Globe size={14} className="text-brand-accent" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-brand-secondary">Host View: Live Session</span>
                </div>
                <div className="space-y-3 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                  {onlineUsers.length > 0 ? onlineUsers.map((user, idx) => (
                    <div key={idx} className="flex items-center justify-between group/user">
                      <div className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                        <div className="w-2 h-2 rounded-full bg-green-500 group-hover/user:animate-ping" />
                        {user.name} 
                        {user.name === nickname && <span className="text-[9px] text-brand-accent ml-1 italic">(You)</span>}
                      </div>
                      <span className="text-[9px] font-bold text-brand-secondary bg-brand-accent/5 px-1.5 py-0.5 rounded">
                        {new Date(user.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  )) : (
                    <div className="text-center py-4 text-[10px] text-brand-secondary italic">Waiting for attendees...</div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {!isHost && hasJoined && (
             <button 
               onClick={() => setShowHostLogin(true)}
               className="text-[8px] font-bold text-brand-secondary/30 hover:text-brand-accent transition-colors uppercase tracking-[0.2em] px-2"
             >
               Host Login
             </button>
          )}
        </div>
        <div className="flex items-center justify-center gap-2 mb-3">
          <motion.div 
            initial={{ rotate: -180, scale: 0 }}
            animate={{ rotate: 0, scale: 1 }}
            className="w-12 h-12 ice-gradient rounded-xl flex items-center justify-center text-white shadow-lg relative"
          >
            <span className="text-2xl font-black font-sans tracking-tighter">P</span>
            <div className="absolute -bottom-1 -right-1 bg-white rounded-md p-0.5 shadow-sm text-brand-accent">
              <ArrowRightLeft size={12} strokeWidth={3} />
            </div>
          </motion.div>
          <h1 className="text-4xl font-extrabold tracking-tight text-brand-ink">
            Praveen's Comma Separator <span className="text-brand-accent">Pro</span>
          </h1>
        </div>
        <p className="text-brand-secondary font-medium text-sm">Crystalline list transformation, fast & secure.</p>
      </header>

      {/* Main Workspace */}
      <main className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6 h-[400px] mb-6 relative">
        {/* Input Panel */}
        <div className="flex flex-col gap-3 group">
          <div className="flex justify-between items-center px-1">
            <div className="flex items-center gap-3">
              {/* Mac Traffic Lights */}
              <div className="flex gap-1.5 px-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F56] border border-[#E0443E]/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E] border border-[#DEA123]/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-[#1AAB29]/50" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.15em] text-brand-secondary flex items-center gap-1.5 opacity-60">
                <FileText size={10} className="text-brand-accent" /> Source
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="bg-brand-accent/5 border border-brand-border/40 text-brand-secondary/80 px-2 py-0.5 rounded-md text-[9px] font-bold">
                {input.split(/\n|,|\t|;|\|/).filter(x => x.trim()).length} Items
              </span>
              <button 
                onClick={handleClear} 
                className="text-brand-secondary/40 hover:text-red-500 transition-colors p-0.5"
                title={`Clear (${shortcutKey}+L)`}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Paste list here... (${shortcutKey}+V)`}
            className="w-full h-full ice-glass border border-brand-border rounded-2xl p-6 font-mono text-sm resize-none outline-none focus:border-brand-accent focus:ring-4 focus:ring-brand-accent/20 transition-all shadow-md text-brand-ink"
          />
        </div>

        {/* Output Panel */}
        <div className="flex flex-col gap-3 group">
          <div className="flex justify-between items-center px-1">
            <div className="flex items-center gap-3">
              {/* Mac Traffic Lights */}
              <div className="flex gap-1.5 px-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F56] border border-[#E0443E]/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E] border border-[#DEA123]/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-[#1AAB29]/50" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.15em] text-brand-secondary flex items-center gap-1.5 opacity-60">
                <Check size={10} className="text-brand-accent" /> Result
              </span>
            </div>
            <span className="bg-brand-accent/5 border border-brand-border/40 text-brand-secondary/80 px-2 py-0.5 rounded-md text-[9px] font-bold">
              {output.length} Chars
            </span>
          </div>
          <textarea
            value={output}
            readOnly
            placeholder={`Clean list... (${shortcutKey}+C)`}
            className="w-full h-full ice-glass border border-brand-border rounded-2xl p-6 font-mono text-sm resize-none outline-none text-brand-ink/90 transition-all shadow-md"
          />
        </div>
      </main>

      {/* Controls Bar */}
      <section className="w-full max-w-4xl ice-glass border border-brand-border rounded-2xl p-5 shadow-lg relative">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-10">
            {/* Target Delimiter */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-brand-secondary uppercase tracking-widest block opacity-70">Delimiter</label>
              <div className="flex items-center gap-5">
                {(['comma', 'semicolon', 'pipe', 'newline'] as Delimiter[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => setTargetDelimiter(d)}
                    className="flex items-center gap-2.5 group"
                  >
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${targetDelimiter === d ? 'bg-brand-accent border-brand-accent scale-110 shadow-sm' : 'bg-white border-brand-border group-hover:border-brand-accent'}`}>
                      {targetDelimiter === d && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                    </div>
                    <span className={`text-[13px] tracking-wide transition-colors ${targetDelimiter === d ? 'text-brand-ink font-bold' : 'text-brand-secondary hover:text-brand-ink'}`}>
                      {d === 'newline' ? 'N/L' : d.charAt(0).toUpperCase() + d.slice(1)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quoting */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-brand-secondary uppercase tracking-widest block opacity-70">Quoting</label>
              <div className="flex items-center gap-1.5 bg-brand-accent/5 p-1 rounded-xl border border-brand-border/50">
                {([
                  { id: 'none', label: 'None' },
                  { id: 'single', label: "' '" },
                  { id: 'double', label: '" "' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setQuoteType(opt.id)}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      quoteType === opt.id 
                        ? 'bg-white text-brand-accent shadow-md ring-1 ring-brand-accent/20' 
                        : 'text-brand-secondary hover:text-brand-ink hover:bg-white/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setShowAdvanced(!showAdvanced)}
              className={`p-2.5 rounded-xl border transition-all shadow-sm ${showAdvanced ? 'bg-brand-accent text-white border-brand-accent rotate-90 shadow-brand-accent/30' : 'bg-white border-brand-border text-brand-secondary hover:border-brand-accent hover:text-brand-accent'}`}
              title="Advanced Settings"
            >
              <Settings2 size={20} />
            </button>
            <button 
              onClick={handleCopy}
              className={`flex items-center gap-2 px-8 py-3 rounded-xl font-bold text-sm transition-all shadow-lg active:scale-95 ${
                copied 
                  ? 'bg-teal-500 text-white shadow-teal-500/30' 
                  : 'ice-gradient text-white hover:shadow-cyan-500/40 hover:scale-[1.02]'
              }`}
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? 'Frozen to Clip!' : 'Copy Results'}
            </button>
          </div>
        </div>

        {/* Advanced Options Popover-style */}
        <AnimatePresence>
          {showAdvanced && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="pt-8 mt-6 border-t border-brand-border/50 grid grid-cols-1 sm:grid-cols-3 gap-8 pb-2">
                <div className="space-y-4">
                  <label className="text-[10px] font-black text-brand-accent uppercase tracking-[0.2em] block">Processing</label>
                  <div className="flex flex-col gap-4">
                    <button onClick={() => setRemoveDuplicates(!removeDuplicates)} className="flex items-center gap-3 text-[13px] font-medium text-brand-secondary hover:text-brand-accent transition-colors">
                      <div className={`w-5 h-5 rounded-lg border-2 transition-all flex items-center justify-center ${removeDuplicates ? 'bg-brand-accent border-brand-accent shadow-sm' : 'bg-white border-brand-border'}`}>
                        {removeDuplicates && <Check size={12} className="text-white" />}
                      </div>
                      Remove Duplicates
                    </button>
                    <button onClick={() => setTrimItems(!trimItems)} className="flex items-center gap-3 text-[13px] font-medium text-brand-secondary hover:text-brand-accent transition-colors">
                      <div className={`w-5 h-5 rounded-lg border-2 transition-all flex items-center justify-center ${trimItems ? 'bg-brand-accent border-brand-accent shadow-sm' : 'bg-white border-brand-border'}`}>
                        {trimItems && <Check size={12} className="text-white" />}
                      </div>
                      Cleanup Whitespace
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black text-brand-accent uppercase tracking-[0.2em] block">Crystal Sorting</label>
                  <div className="flex gap-2">
                    {[
                      { id: 'none', label: 'None' },
                      { id: 'asc', label: 'A to Z' },
                      { id: 'desc', label: 'Z to A' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setSortOrder(opt.id as any)}
                        className={`flex-1 py-1.5 px-3 rounded-xl border-2 text-[11px] font-bold transition-all ${
                          sortOrder === opt.id 
                            ? 'bg-brand-accent/10 border-brand-accent text-brand-accent' 
                            : 'bg-white border-brand-border text-brand-secondary hover:border-brand-accent hover:text-brand-accent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black text-brand-accent uppercase tracking-[0.2em] block">Export & Meta</label>
                  <div className="flex flex-col gap-3">
                    <button onClick={handleDownload} className="text-[11px] font-extrabold text-brand-accent hover:text-brand-accent/80 flex items-center gap-2 group">
                      <div className="p-1.5 rounded-lg bg-brand-accent/10 group-hover:bg-brand-accent/20">
                        <Download size={12} />
                      </div>
                      Export to .txt
                    </button>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-teal-50 border border-teal-100">
                       <Check size={10} className="text-teal-600" />
                       <span className="text-[10px] text-teal-800 font-bold uppercase tracking-tighter">Verified Browser-Side</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Footer Info */}
      <footer className="mt-auto pt-16 w-full max-w-4xl text-center">
        <div className="inline-flex items-center gap-4 py-2 px-6 rounded-full glass-card border border-brand-border/30">
          <p className="text-[10px] text-brand-secondary font-bold tracking-widest uppercase">
            Praveen's ICE Edition v3.0 &bull; Ultra-Fast Processing &bull; 100% Client-Side
          </p>
        </div>
      </footer>
    </div>
  );
}
