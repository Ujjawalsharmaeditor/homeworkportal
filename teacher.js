document.addEventListener('DOMContentLoaded', async function() {
    const session = await auth.getSession();
    if (!session) {
        window.location.href = 'index.html';
        return;
    }

    if (localStorage.getItem('darkMode') === 'false') {
        document.documentElement.classList.remove('dark');
    } else {
        document.documentElement.classList.add('dark');
    }

    document.getElementById('teacher-name').textContent = session.user.email;

    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const subjectSelect = document.getElementById('subject');
    const dueDateInput = document.getElementById('due-date');
    const pdfList = document.getElementById('pdf-list');
    const fileCount = document.getElementById('file-count');
    const searchInput = document.getElementById('search-files');
    const filterSubject = document.getElementById('filter-subject');
    const logoutBtn = document.getElementById('logout-btn');
    const themeToggle = document.getElementById('theme-toggle');

    let uploadedFiles = [];
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

    setupEventListeners();
    await loadFiles();

    function setupEventListeners() {
        uploadZone.addEventListener('click', () => fileInput.click());
        uploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadZone.classList.add('active');
        });
        uploadZone.addEventListener('dragleave', () => {
            uploadZone.classList.remove('active');
        });
        uploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadZone.classList.remove('active');
            handleFiles(e.dataTransfer.files);
        });

        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                handleFiles(fileInput.files);
            }
        });

        searchInput.addEventListener('input', renderFileList);
        filterSubject.addEventListener('change', renderFileList);
        themeToggle.addEventListener('click', toggleTheme);

        logoutBtn.addEventListener('click', async () => {
            await auth.logout();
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
            showAlert(`Failed to load files: ${error.message}`, 'error');
            return;
        }

        uploadedFiles = data || [];
        renderFileList();
    }

    async function handleFiles(files) {
        const subject = subjectSelect.value;
        const dueDate = dueDateInput.value || 'No due date';

        for (const file of Array.from(files)) {
            if (file.type !== 'application/pdf') {
                showAlert('Only PDF files are allowed', 'error');
                continue;
            }

            if (file.size > MAX_FILE_SIZE) {
                showAlert(`File ${file.name} exceeds 10MB limit`, 'error');
                continue;
            }

            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
            const filePath = `${Date.now()}_${safeName}`;

            const { error: uploadError } = await sb.storage
                .from('homework-pdfs')
                .upload(filePath, file, { contentType: 'application/pdf' });

            if (uploadError) {
                showAlert(`Upload failed: ${uploadError.message}`, 'error');
                continue;
            }

            const { data: urlData } = sb.storage
                .from('homework-pdfs')
                .getPublicUrl(filePath);

            const { error: dbError } = await sb.from('homework').insert({
                name: file.name,
                subject,
                due_date: dueDate,
                upload_date: new Date().toLocaleDateString(),
                file_path: filePath,
                file_url: urlData.publicUrl
            });

            if (dbError) {
                showAlert(`Database error: ${dbError.message}`, 'error');
                continue;
            }

            showAlert(`${file.name} uploaded successfully`, 'success');
        }

        fileInput.value = '';
        await loadFiles();
    }

    function renderFileList() {
        const searchTerm = searchInput.value.toLowerCase();
        const subjectFilter = filterSubject.value;

        const filteredFiles = uploadedFiles.filter(file => {
            const matchesSearch = file.name.toLowerCase().includes(searchTerm) ||
                                  file.subject.toLowerCase().includes(searchTerm);
            const matchesSubject = subjectFilter === 'all' || file.subject === subjectFilter;
            return matchesSearch && matchesSubject;
        });

        fileCount.textContent = `${filteredFiles.length} ${filteredFiles.length === 1 ? 'file' : 'files'} uploaded`;

        if (filteredFiles.length === 0) {
            pdfList.innerHTML = `
                <div class="text-center py-12 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                    <i class="fas fa-folder-open text-4xl mb-3 opacity-50"></i>
                    <p class="font-medium text-sm">No homework files uploaded yet</p>
                </div>
            `;
            return;
        }

        pdfList.innerHTML = filteredFiles.map(file => `
            <article class="pdf-card bg-slate-50 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 border-l-4 ${getSubjectBorder(file.subject)} rounded-xl p-4 shadow-sm hover:shadow-md">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div class="flex-1 min-w-0">
                        <h3 class="text-sm sm:text-base font-semibold text-slate-900 dark:text-white break-words sm:truncate">${escapeHtml(file.name)}</h3>
                        <div class="flex flex-wrap items-center gap-2 mt-2 text-xs">
                            <span class="px-2.5 py-0.5 rounded-full font-semibold ${getSubjectBadge(file.subject)}">
                                ${escapeHtml(file.subject.toUpperCase())}
                            </span>
                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300">
                                <i class="far fa-calendar-alt"></i> ${escapeHtml(file.due_date)}
                            </span>
                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300">
                                <i class="far fa-clock"></i> ${escapeHtml(file.upload_date)}
                            </span>
                        </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <a href="${file.file_url}" target="_blank" rel="noopener noreferrer" download="${escapeHtml(file.name)}"
                           class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-500/15 hover:bg-blue-600 text-blue-700 dark:text-blue-300 hover:text-white text-xs font-semibold rounded-xl transition">
                            <i class="fas fa-download"></i>
                            <span class="sm:hidden">Download</span>
                        </a>
                        <button class="delete-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-xs font-semibold rounded-xl transition"
                                data-id="${file.id}" data-path="${escapeHtml(file.file_path)}">
                            <i class="fas fa-trash"></i>
                            <span class="sm:hidden">Delete</span>
                        </button>
                    </div>
                </div>
            </article>
        `).join('');

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const { id, path } = e.currentTarget.dataset;
                deleteFile(id, path);
            });
        });
    }

    async function deleteFile(id, filePath) {
        if (!confirm('Are you sure you want to delete this file?')) return;

        await sb.storage.from('homework-pdfs').remove([filePath]);
        const { error } = await sb.from('homework').delete().eq('id', id);

        if (error) {
            showAlert(`Delete failed: ${error.message}`, 'error');
            return;
        }

        showAlert('File deleted successfully', 'success');
        await loadFiles();
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function showAlert(message, type) {
        const alert = document.createElement('div');
        alert.className = `fixed top-4 right-4 left-4 sm:left-auto sm:max-w-sm px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white z-50 flex items-center gap-2.5 ${
            type === 'error' ? 'bg-red-600' : 'bg-emerald-600'
        }`;
        alert.innerHTML = `<i class="fas ${type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i><span>${message}</span>`;
        document.body.appendChild(alert);

        setTimeout(() => {
            alert.classList.add('opacity-0', 'transition-opacity', 'duration-300');
            setTimeout(() => alert.remove(), 300);
        }, 3200);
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
