const fs = require('fs');
const path = require('path');

const filesToUpdate = [
    'src/pages/Upcoming.tsx',
    'src/pages/Projects.tsx',
    'src/pages/MyDay.tsx',
    'src/pages/Logbook.tsx',
    'src/pages/Focus.tsx',
    'src/pages/Analytics.tsx',
    'src/components/DailySummary.tsx',
    'src/components/AnalyticsPanel.tsx',
    'src/App.tsx'
];

for (const file of filesToUpdate) {
    const filePath = path.join(__dirname, file);
    if (!fs.existsSync(filePath)) continue;

    let content = fs.readFileSync(filePath, 'utf8');
    content = content.replace(
        /if \(t\.assignedTo\) return t\.assignedTo === firebaseUser\?\.uid;/g,
        'if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;'
    );
    fs.writeFileSync(filePath, content, 'utf8');
}

// Updating Team.tsx which has a slightly different pattern
const teamPath = path.join(__dirname, 'src/pages/Team.tsx');
if (fs.existsSync(teamPath)) {
    let teamContent = fs.readFileSync(teamPath, 'utf8');
    teamContent = teamContent.replace(
        /\(t\) => t\.assignedTo === uid && !t\.completed,/g,
        '(t) => (Array.isArray(t.assignedTo) ? t.assignedTo.includes(uid) : t.assignedTo === uid) && !t.completed,'
    );
    fs.writeFileSync(teamPath, teamContent, 'utf8');
}

console.log('Replaced all array compatibilities successfully');
