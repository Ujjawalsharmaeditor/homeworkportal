document.addEventListener('DOMContentLoaded', async function() {
    // Verify Supabase session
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

            // 1. Upload PDF to Supabase Storage
            const { error: uploadError } = await sb.storage
                .from('homework-pdfs')
                .upload(filePath, file, { contentType: 'application/pdf' });

            if (uploadError) {
                showAlert(`Upload failed: ${uploadError.message}`, 'error');
                continue;
            }

            // 2. Get public URL
            const { data: urlData } = sb.storage
                .from('homework-pdfs')
                .getPublicUrl(filePath);

            // 3. Save metadata to homework table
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

        if (filteredFiles.length === 0) {
            pdfList.innerHTML = `
                <div class="text-center py-8 text-gray-500 dark:text-gray-400">
                    <i class="fas fa-file-pdf text-4xl mb-2"></i>
                    <p>No homework files uploaded yet</p>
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
                                <i class="far fa-calendar-alt mr-1"></i> ${escapeHtml(file.due_date)}
                            </span>
                            <span class="px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-600 text-gray-800 dark:text-gray-200">
                                <i class="far fa-clock mr-1"></i> ${escapeHtml(file.upload_date)}
                            </span>
                        </div>
                    </div>
                    <div class="flex space-x-2 ml-4">
                        <a href="${file.file_url}" target="_blank" rel="noopener noreferrer" download="${escapeHtml(file.name)}"
                           class="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-md hover:bg-blue-200 dark:hover:bg-blue-800 transition">
                            <i class="fas fa-download"></i>
                        </a>
                        <button class="delete-btn px-3 py-1 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 rounded-md hover:bg-red-200 dark:hover:bg-red-800 transition"
                                data-id="${file.id}" data-path="${escapeHtml(file.file_path)}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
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

        // 1. Delete from Storage
        await sb.storage.from('homework-pdfs').remove([filePath]);

        // 2. Delete from Database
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
        alert.className = `fixed top-4 right-4 px-4 py-2 rounded-md shadow-md text-white z-50 ${
            type === 'error' ? 'bg-red-500' : 'bg-green-500'
        }`;
        alert.textContent = message;
        document.body.appendChild(alert);

        setTimeout(() => {
            alert.classList.add('opacity-0', 'transition-opacity', 'duration-300');
            setTimeout(() => alert.remove(), 300);
        }, 3000);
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