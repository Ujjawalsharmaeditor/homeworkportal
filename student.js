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
            pdfList.innerHTML = `<p class="text-center py-8 text-red-500">Failed to load homework: ${escapeHtml(error.message)}</p>`;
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

        if (filteredFiles.length === 0) {
            pdfList.innerHTML = `
                <div class="text-center py-8 text-gray-500 dark:text-gray-400">
                    <i class="fas fa-file-pdf text-4xl mb-2"></i>
                    <p>No homework files available yet</p>
                </div>
            `;
            return;
        }

        pdfList.innerHTML = filteredFiles.map(file => `
            <div class="pdf-card bg-white dark:bg-gray-700 rounded-md shadow-sm p-4 border-l-4 ${getSubjectBorder(file.subject)} transition hover:shadow-md">
                <div class="flex justify-between items-start">
                    <div class="flex-1 min-w-0">
                        <h3 class="text-lg font-medium text-gray-800 dark:text-white truncate">${escapeHtml(file.name)}</h3>
                        <div class="flex flex-wrap gap-2 mt-2 text-xs">
                            <span class="px-2 py-1 rounded-full ${getSubjectBg(file.subject)} text-white">
                                ${file.subject.toUpperCase()}
                            </span>
                            <span class="px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-600 text-gray-800 dark:text-gray-200">
                                <i class="far fa-calendar-alt mr-1"></i> Due: ${escapeHtml(file.due_date)}
                            </span>
                            <span class="px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-600 text-gray-800 dark:text-gray-200">
                                <i class="far fa-clock mr-1"></i> Posted: ${escapeHtml(file.upload_date)}
                            </span>
                        </div>
                    </div>
                    <div class="flex space-x-2 ml-4">
                        <a href="${file.file_url}" target="_blank" rel="noopener noreferrer" download="${escapeHtml(file.name)}"
                           class="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-md hover:bg-blue-200 dark:hover:bg-blue-800 transition">
                            <i class="fas fa-download"></i> Download
                        </a>
                    </div>
                </div>
            </div>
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
            math: 'border-blue-500',
            science: 'border-green-500',
            history: 'border-yellow-500',
            english: 'border-purple-500',
            other: 'border-gray-500'
        };
        return borders[subject] || 'border-gray-500';
    }

    function getSubjectBg(subject) {
        const bgs = {
            math: 'bg-blue-500',
            science: 'bg-green-500',
            history: 'bg-yellow-500',
            english: 'bg-purple-500',
            other: 'bg-gray-500'
        };
        return bgs[subject] || 'bg-gray-500';
    }

    function toggleTheme() {
        document.documentElement.classList.toggle('dark');
        localStorage.setItem('darkMode', document.documentElement.classList.contains('dark'));
    }
});