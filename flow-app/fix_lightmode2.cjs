const fs = require('fs');
const glob = require('glob');

const files = [
    'C:\\Users\\cloud\\OneDrive\\Escritorio\\PROJ\\P - FLOW\\flow-app\\src\\pages\\ProfilePage.tsx',
    'C:\\Users\\cloud\\OneDrive\\Escritorio\\PROJ\\P - FLOW\\flow-app\\src\\pages\\PreferencesPage.tsx',
    'C:\\Users\\cloud\\OneDrive\\Escritorio\\PROJ\\P - FLOW\\flow-app\\src\\pages\\Team.tsx',
    'C:\\Users\\cloud\\OneDrive\\Escritorio\\PROJ\\P - FLOW\\flow-app\\src\\components\\OnboardingModal.tsx',
    'C:\\Users\\cloud\\OneDrive\\Escritorio\\PROJ\\P - FLOW\\flow-app\\src\\components\\MagicModal.tsx'
];

files.forEach(path => {
    if (fs.existsSync(path)) {
        let content = fs.readFileSync(path, 'utf8');

        // General inputs / select standard
        content = content.replace(/bg-white\/5 border border-white\/10/g, 'bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10');
        content = content.replace(/bg-white\/5 text-slate-300 hover:bg-white\/10/g, 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10');
        content = content.replace(/bg-white\/5 hover:bg-white\/10 text-slate-300/g, 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300');
        content = content.replace(/bg-white\/5 text-slate-400 border border-white\/10 hover:bg-white\/10/g, 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10');

        // Text colors common in dark inputs
        content = content.replace(/text-white outline-none focus:border-([a-z]+)-\d+\/50/g, 'text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-$1-500/50');
        content = content.replace(/text-white outline-none focus:border-primary\/50/g, 'text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50');
        content = content.replace(/text-slate-200 focus:outline-none/g, 'text-slate-900 dark:text-slate-200 focus:outline-none');

        content = content.replace(/bg-white\/5 hover:bg-white\/10 rounded-xl font-semibold text-white/g, 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl font-semibold text-slate-900 dark:text-white');
        content = content.replace(/bg-white\/5 hover:bg-white\/10 transition-colors/g, 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors');

        fs.writeFileSync(path, content, 'utf8');
        console.log(`Processed ${path}`);
    }
});
