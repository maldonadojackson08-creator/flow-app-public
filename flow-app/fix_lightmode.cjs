const fs = require('fs');

const path = 'C:\\Users\\cloud\\OneDrive\\Escritorio\\PROJ\\P - FLOW\\flow-app\\src\\components\\EditTaskModal.tsx';
let content = fs.readFileSync(path, 'utf8');

// Modal Backdrop and container
content = content.replace('className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"', 'className="fixed inset-0 bg-slate-900/30 dark:bg-black/60 backdrop-blur-xl z-[100]"');
content = content.replace('bg-surface-dark/80 shadow-[0_0_80px_rgba(19,91,236,0.15)] border border-white/10', 'bg-white/95 dark:bg-surface-dark/80 shadow-2xl dark:shadow-[0_0_80px_rgba(19,91,236,0.15)] border border-slate-200 dark:border-white/10');
content = content.replace('text-lg font-bold text-white', 'text-lg font-bold text-slate-900 dark:text-white');
content = content.replace('text-slate-400 hover:text-white transition-colors', 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors');

// Input and Select elements common classes
content = content.replace(/bg-white\/5 border border-white\/10 rounded-xl px-4 py-3 text-white text-sm/g, 'bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm');

// Different padding inputs (like subtasks/comments)
content = content.replace(/bg-white\/5 border border-white\/10 rounded-xl px-4 py-2\.5 text-white text-sm/g, 'bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-sm');

// Select wrapper specific fixes (focus states)
content = content.replace(/focus:border-primary\/50/g, 'focus:bg-white dark:focus:bg-white/5 focus:border-primary/50');
content = content.replace(/focus:border-blue-500\/50/g, 'focus:bg-white dark:focus:bg-white/5 focus:border-blue-500/50');
content = content.replace(/focus:border-emerald-500\/50/g, 'focus:bg-white dark:focus:bg-white/5 focus:border-emerald-500/50');
content = content.replace(/focus:border-purple-500\/50/g, 'focus:bg-white dark:focus:bg-white/5 focus:border-purple-500/50');
content = content.replace(/focus:border-rose-400\/50/g, 'focus:bg-white dark:focus:bg-white/5 focus:border-rose-400/50');

// Options in select dropdowns
content = content.replace(/className="bg-slate-800 text-slate-400"/g, 'className="bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400"');
content = content.replace(/className="bg-slate-800 text-slate-200"/g, 'className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200"');
content = content.replace(/className="bg-slate-800"/g, 'className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white"');

// Borders separators
content = content.replace(/border-t border-white\/5/g, 'border-t border-slate-200 dark:border-white/5');

// Priority buttons unselected state
content = content.replace(/bg-white\/5 text-slate-400 border-white\/10 hover:bg-white\/10/g, 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10');

// Subtask text color (text-slate-200 -> dark adaptive)
content = content.replace(/text-slate-200/g, 'text-slate-700 dark:text-slate-200');

// Comment panel colors
content = content.replace(/glass-panel border border-white\/5 text-slate-200/g, 'bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5 text-slate-800 dark:text-slate-200');

// Warning
content = content.replace(/<strong className="ml-1 text-white">/g, '<strong className="ml-1 text-slate-900 dark:text-white">');

fs.writeFileSync(path, content, 'utf8');
console.log('Done replacing classes');
