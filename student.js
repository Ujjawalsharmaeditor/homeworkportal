document.addEventListener('DOMContentLoaded', async function() {
    if (localStorage.getItem('studentLoggedIn') !== 'true') {
        window.location.href = 'index.html';
        return;
    }

    if (localStorage.getItem('darkMode') === 'false') {
        document.documentElement.classList.remove('dark');
    } else {
        document.documentElement.classList.add('dark');
    }

    const pdfList = document.getElementById('pdf-list');
    const fileCount = document.getElementById('file-count');
    const searchInput = document.getElementById('search-files');
    const filterSubject = document.getElementById('filter-subject');
    const logoutBtn = document.getElementById('logout-btn');
    const themeToggle = document.getElementById('theme-toggle');

    let homeworkFiles = [];

    setupEventListeners();
    await loadFiles();

    function setupEventListeners() {
        searchInput.addEventListener('input', renderFileList);
        filterSubject.addEventListener('change', renderFileList);
        themeToggle.addEventListener('click', toggleTheme);

        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('studentLoggedIn');
            window.location.href = 'index.html';
        });
    }

    async function loadFiles() {
        const { data, error } = await sb
            .from('homework')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            fileCount.textContent = 'Error loading assignments';
            pdfList.innerHTML = `<p class="text-center py-8 text-red-500 text-sm">Failed to load homework: ${escapeHtml(error.message)}</p>`;
            return;
        }

        homeworkFiles = data || [];
        renderFileList();
    }

    function renderFileList() {
        const searchTerm = searchInput.value.toLowerCase();
        const subjectFilter = filterSubject.value;

        const filteredFiles = homeworkFiles.filter(file => {
            const matchesSearch = file.name.toLowerCase().includes(searchTerm) ||
                                  file.subject.toLowerCase().includes(searchTerm);
            const matchesSubject = subjectFilter === 'all' || file.subject === subjectFilter;
            return matchesSearch && matchesSubject;
        });

        fileCount.textContent = `${filteredFiles.length} ${filteredFiles.length === 1 ? 'assignment' : 'assignments'} available`;

        if (filteredFiles.length === 0) {
            pdfList.innerHTML = `
                <div class="text-center py-12 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                    <i class="fas fa-folder-open text-4xl mb-3 opacity-50"></i>
                    <p class="font-medium text-sm">No homework files found</p>
                    <p class="text-xs mt-1">Try changing your search or subject filter.</p>
                </div>
            `;
            return;
        }

        pdfList.innerHTML = filteredFiles.map(file => `
            <article class="pdf-card bg-slate-50 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 border-l-4 ${getSubjectBorder(file.subject)} rounded-xl p-4 shadow-sm hover:shadow-md">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div class="flex-1 min-w-0">
                        <h3 class="text-sm sm:text-base font-semibold text-slate-900 dark:text-white break-words sm:truncate">${escapeHtml(file.name)}</h3>
                        <div class="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                            <span class="px-2.5 py-0.5 rounded-full font-semibold ${getSubjectBadge(file.subject)}">
                                ${escapeHtml(file.subject.toUpperCase())}
                            </span>
                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300">
                                <i class="far fa-calendar-alt"></i> Due: ${escapeHtml(file.due_date)}
                            </span>
                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300">
                                <i class="far fa-clock"></i> Posted: ${escapeHtml(file.upload_date)}
                            </span>
                        </div>
                    </div>
                    <div class="shrink-0">
                        <a href="${file.file_url}" target="_blank" rel="noopener noreferrer" download="${escapeHtml(file.name)}"
                           class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium rounded-xl shadow-sm transition">
                            <i class="fas fa-download"></i>
                            <span>Download</span>
                        </a>
                    </div>
                </div>
            </article>
        `).join('');
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getSubjectBorder(subject) {
        const borders = {
            math: 'border-l-blue-500',
            science: 'border-l-emerald-500',
            history: 'border-l-amber-500',
            english: 'border-l-purple-500',
            other: 'border-l-slate-500'
        };
        return borders[subject] || 'border-l-slate-500';
    }

    function getSubjectBadge(subject) {
        const badges = {
            math: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
            science: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
            history: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
            english: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
            other: 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
        };
        return badges[subject] || 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
    }

    function toggleTheme() {
        document.documentElement.classList.toggle('dark');
        localStorage.setItem('darkMode', document.documentElement.classList.contains('dark'));
    }
});
