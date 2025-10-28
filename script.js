// IndexedDB setup
const DB_NAME = 'EmployeeDB';
const DB_VERSION = 1;
const STORE_NAME = 'employees';
let db;

// Open IndexedDB connection
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };
        
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                const objectStore = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
                objectStore.createIndex('nik', 'nik', { unique: true });
                objectStore.createIndex('nama', 'nama', { unique: false });
                objectStore.createIndex('status', 'status', { unique: false });
            }
        };
    });
}

// Add employee to IndexedDB
function addEmployee(employee) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const objectStore = transaction.objectStore(STORE_NAME);
        const request = objectStore.add(employee);
        
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Get all employees from IndexedDB
function getAllEmployees() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const objectStore = transaction.objectStore(STORE_NAME);
        const request = objectStore.getAll();
        
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Update employee in IndexedDB
function updateEmployee(employee) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const objectStore = transaction.objectStore(STORE_NAME);
        const request = objectStore.put(employee);
        
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Delete employee from IndexedDB
function deleteEmployee(id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const objectStore = transaction.objectStore(STORE_NAME);
        const request = objectStore.delete(id);
        
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

// Delete all employees from IndexedDB
function deleteAllEmployees() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const objectStore = transaction.objectStore(STORE_NAME);
        const request = objectStore.clear();
        
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

// Validation functions
function validateNIK(nik) {
    const nikRegex = /^\d{16}$/;
    return nikRegex.test(nik);
}

function validateName(name) {
    const nameRegex = /^[a-zA-Z\s]+$/;
    return nameRegex.test(name) && name.trim().length >= 5 && name.trim().length <= 50;
}

function validatePhone(phone) {
    const phoneRegex = /^\d+$/;
    return phoneRegex.test(phone);
}

function validateLocation(longitude, latitude) {
    return longitude && latitude;
}

// Show toast notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast show ' + type;
    
    setTimeout(() => {
        toast.className = 'toast';
    }, 3000);
}

// Format number with commas
function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// DOM elements
const employeeForm = document.getElementById('employeeForm');
const employeeList = document.getElementById('employeeList');
const searchInput = document.getElementById('searchInput');
const filterStatus = document.getElementById('filterStatus');
const getLocationBtn = document.getElementById('getLocationBtn');
const deleteAllBtn = document.getElementById('deleteAllBtn');
const themeToggle = document.getElementById('themeToggle');
const offlineIndicator = document.getElementById('offlineIndicator');
const employeeCount = document.getElementById('employeeCount');

// Current employee being edited
let currentEditId = null;

// Initialize the application
async function init() {
    try {
        await openDB();
        loadEmployees();
        setupEventListeners();
        checkOnlineStatus();
        setupServiceWorker();
        loadThemePreference();
    } catch (error) {
        console.error('Error initializing app:', error);
        showToast('Terjadi kesalahan saat memuat aplikasi', 'error');
    }
}

// Set up event listeners
function setupEventListeners() {
    // Form submission
    employeeForm.addEventListener('submit', handleFormSubmit);
    
    // Reset form
    employeeForm.addEventListener('reset', () => {
        currentEditId = null;
        document.getElementById('lainnyaGroup').classList.add('hidden');
    });
    
    // Real-time validation
    document.getElementById('nik').addEventListener('input', validateNIKField);
    document.getElementById('nama').addEventListener('input', validateNameField);
    document.getElementById('telepon').addEventListener('input', validatePhoneField);
    
    // Pendidikan change event
    document.getElementById('pendidikan').addEventListener('change', toggleLainnyaField);
    
    // Get location button
    getLocationBtn.addEventListener('click', getLocation);
    
    // Delete all button
    deleteAllBtn.addEventListener('click', deleteAllEmployeesHandler);
    
    // Search and filter
    searchInput.addEventListener('input', loadEmployees);
    filterStatus.addEventListener('change', loadEmployees);
    
    // Theme toggle
    themeToggle.addEventListener('click', toggleTheme);
    
    // Online/offline events
    window.addEventListener('online', checkOnlineStatus);
    window.addEventListener('offline', checkOnlineStatus);
}

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();
    
    // Validate all fields
    const isNIKValid = validateNIKField();
    const isNameValid = validateNameField();
    const isPhoneValid = validatePhoneField();
    const isLocationValid = validateLocationField();
    const isStatusValid = validateSelectField('status', 'statusError');
    const isPendidikanValid = validateSelectField('pendidikan', 'pendidikanError');
    const isLainnyaValid = validateLainnyaField();
    
    if (!isNIKValid || !isNameValid || !isPhoneValid || !isLocationValid || 
        !isStatusValid || !isPendidikanValid || !isLainnyaValid) {
        showToast('Harap perbaiki kesalahan pada form', 'error');
        return;
    }
    
    // Get form data
    const formData = new FormData(employeeForm);
    const employee = {
        nik: formData.get('nik'),
        nama: formData.get('nama'),
        telepon: formData.get('telepon'),
        longitude: formData.get('longitude'),
        latitude: formData.get('latitude'),
        status: formData.get('status'),
        pendidikan: formData.get('pendidikan'),
        pendidikanLainnya: formData.get('pendidikanLainnya') || ''
    };
    
    try {
        if (currentEditId) {
            // Update existing employee
            employee.id = currentEditId;
            await updateEmployee(employee);
            showToast('Data karyawan berhasil diperbarui');
        } else {
            // Add new employee
            await addEmployee(employee);
            showToast('Data karyawan berhasil disimpan');
        }
        
        // Reset form and reload employees
        employeeForm.reset();
        document.getElementById('lainnyaGroup').classList.add('hidden');
        currentEditId = null;
        loadEmployees();
    } catch (error) {
        console.error('Error saving employee:', error);
        showToast('Terjadi kesalahan saat menyimpan data', 'error');
    }
}

// Validation functions for form fields
function validateNIKField() {
    const nik = document.getElementById('nik').value;
    const errorElement = document.getElementById('nikError');
    
    if (!nik) {
        showError(errorElement, 'NIK tidak boleh kosong');
        return false;
    }
    
    if (!validateNIK(nik)) {
        showError(errorElement, 'NIK harus 16 digit angka');
        return false;
    }
    
    showSuccess(document.getElementById('nik'), errorElement);
    return true;
}

function validateNameField() {
    const nama = document.getElementById('nama').value;
    const errorElement = document.getElementById('namaError');
    
    if (!nama) {
        showError(errorElement, 'Nama tidak boleh kosong');
        return false;
    }
    
    if (!validateName(nama)) {
        showError(errorElement, 'Nama harus 5-50 karakter dan hanya berisi huruf/spasi');
        return false;
    }
    
    showSuccess(document.getElementById('nama'), errorElement);
    return true;
}

function validatePhoneField() {
    const telepon = document.getElementById('telepon').value;
    const errorElement = document.getElementById('teleponError');
    
    if (!telepon) {
        showError(errorElement, 'Nomor telepon tidak boleh kosong');
        return false;
    }
    
    if (!validatePhone(telepon)) {
        showError(errorElement, 'Nomor telepon hanya boleh berisi angka');
        return false;
    }
    
    showSuccess(document.getElementById('telepon'), errorElement);
    return true;
}

function validateLocationField() {
    const longitude = document.getElementById('longitude').value;
    const latitude = document.getElementById('latitude').value;
    const errorElement = document.getElementById('lokasiError');
    
    // Allow manual input or geolocation
    if (!longitude || !latitude) {
        showError(errorElement, 'Silakan isi longitude dan latitude atau gunakan tombol "Ambil Lokasi"');
        return false;
    }
    
    // Validate if the inputs are valid numbers
    if (isNaN(parseFloat(longitude)) || isNaN(parseFloat(latitude))) {
        showError(errorElement, 'Longitude dan latitude harus berupa angka');
        return false;
    }
    
    showSuccess(null, errorElement);
    return true;
}

function validateSelectField(fieldId, errorId) {
    const field = document.getElementById(fieldId);
    const errorElement = document.getElementById(errorId);
    
    if (!field.value) {
        showError(errorElement, 'Harap pilih salah satu opsi');
        return false;
    }
    
    showSuccess(field, errorElement);
    return true;
}

function validateLainnyaField() {
    const pendidikan = document.getElementById('pendidikan').value;
    const lainnya = document.getElementById('pendidikanLainnya').value;
    const errorElement = document.getElementById('lainnyaError');
    
    if (pendidikan === 'Lainnya' && !lainnya.trim()) {
        showError(errorElement, 'Harap isi pendidikan lainnya');
        return false;
    }
    
    showSuccess(document.getElementById('pendidikanLainnya'), errorElement);
    return true;
}

function showError(errorElement, message) {
    errorElement.textContent = message;
    const input = errorElement.previousElementSibling;
    if (input && input.tagName !== 'LABEL') {
        input.classList.remove('valid');
        input.classList.add('invalid');
    }
}

function showSuccess(input, errorElement) {
    errorElement.textContent = '';
    if (input) {
        input.classList.remove('invalid');
        input.classList.add('valid');
    }
}

// Toggle "Lainnya" field based on pendidikan selection
function toggleLainnyaField() {
    const pendidikan = document.getElementById('pendidikan').value;
    const lainnyaGroup = document.getElementById('lainnyaGroup');
    
    if (pendidikan === 'Lainnya') {
        lainnyaGroup.classList.remove('hidden');
        // Add animation
        lainnyaGroup.style.animation = 'fadeIn 0.3s ease-out';
    } else {
        lainnyaGroup.classList.add('hidden');
    }
}

// Get location using Geolocation API
function getLocation() {
    if (!navigator.geolocation) {
        showToast('Geolocation tidak didukung oleh browser Anda', 'error');
        return;
    }
    
    getLocationBtn.textContent = 'Mengambil lokasi...';
    getLocationBtn.disabled = true;
    
    navigator.geolocation.getCurrentPosition(
        (position) => {
            const longitude = position.coords.longitude;
            const latitude = position.coords.latitude;
            
            document.getElementById('longitude').value = longitude.toFixed(6);
            document.getElementById('latitude').value = latitude.toFixed(6);
            
            const locationDisplay = document.getElementById('locationDisplay');
            locationDisplay.textContent = `Longitude: ${longitude.toFixed(6)}, Latitude: ${latitude.toFixed(6)}`;
            locationDisplay.classList.add('show');
            
            getLocationBtn.textContent = 'Ambil Lokasi';
            getLocationBtn.disabled = false;
            
            // Clear location error if any
            document.getElementById('lokasiError').textContent = '';
            
            // Trigger validation
            validateLocationField();
        },
        (error) => {
            console.error('Error getting location:', error);
            let errorMessage = 'Gagal mengambil lokasi: ';
            switch(error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage += "Izin akses lokasi ditolak.";
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage += "Informasi lokasi tidak tersedia.";
                    break;
                case error.TIMEOUT:
                    errorMessage += "Waktu permintaan lokasi habis.";
                    break;
                default:
                    errorMessage += error.message;
                    break;
            }
            showToast(errorMessage, 'error');
            getLocationBtn.textContent = 'Ambil Lokasi';
            getLocationBtn.disabled = false;
        }
    );
}

// Load employees and display them
async function loadEmployees() {
    try {
        const employees = await getAllEmployees();
        const searchTerm = searchInput.value.toLowerCase();
        const statusFilter = filterStatus.value;
        
        // Filter employees based on search and filter
        const filteredEmployees = employees.filter(employee => {
            const matchesSearch = employee.nama.toLowerCase().includes(searchTerm);
            const matchesStatus = statusFilter ? employee.status === statusFilter : true;
            return matchesSearch && matchesStatus;
        });
        
        // Update employee count
        employeeCount.textContent = `${formatNumber(filteredEmployees.length)} karyawan`;
        
        // Display employees
        displayEmployees(filteredEmployees);
    } catch (error) {
        console.error('Error loading employees:', error);
        showToast('Terjadi kesalahan saat memuat data karyawan', 'error');
    }
}

// Display employees in the UI
function displayEmployees(employees) {
    employeeList.innerHTML = '';
    
    if (employees.length === 0) {
        employeeList.innerHTML = '<p class="no-data">Tidak ada data karyawan</p>';
        return;
    }
    
    employees.forEach(employee => {
        const employeeCard = document.createElement('div');
        employeeCard.className = 'employee-card';
        employeeCard.innerHTML = `
            <h3>${employee.nama}</h3>
            <div class="employee-info">
                <p><strong>NIK:</strong> ${employee.nik}</p>
                <p><strong>Telepon:</strong> ${employee.telepon}</p>
                <p><strong>Lokasi:</strong> ${employee.longitude}, ${employee.latitude}</p>
                <p><strong>Status:</strong> ${employee.status}</p>
                <p><strong>Pendidikan:</strong> ${employee.pendidikan}${employee.pendidikan === 'Lainnya' ? ` (${employee.pendidikanLainnya})` : ''}</p>
            </div>
            <div class="employee-actions">
                <button class="edit-btn" data-id="${employee.id}">Edit</button>
                <button class="delete-btn" data-id="${employee.id}">Hapus</button>
            </div>
        `;
        
        employeeList.appendChild(employeeCard);
    });
    
    // Add event listeners to edit and delete buttons
    document.querySelectorAll('.edit-btn').forEach(button => {
        button.addEventListener('click', (e) => editEmployee(parseInt(e.target.dataset.id)));
    });
    
    document.querySelectorAll('.delete-btn').forEach(button => {
        button.addEventListener('click', (e) => deleteEmployeeHandler(parseInt(e.target.dataset.id)));
    });
}

// Edit employee
async function editEmployee(id) {
    try {
        const employees = await getAllEmployees();
        const employee = employees.find(emp => emp.id === id);
        
        if (employee) {
            // Fill form with employee data
            document.getElementById('nik').value = employee.nik;
            document.getElementById('nama').value = employee.nama;
            document.getElementById('telepon').value = employee.telepon;
            document.getElementById('longitude').value = employee.longitude;
            document.getElementById('latitude').value = employee.latitude;
            document.getElementById('status').value = employee.status;
            document.getElementById('pendidikan').value = employee.pendidikan;
            
            // Handle "Lainnya" field
            if (employee.pendidikan === 'Lainnya') {
                document.getElementById('lainnyaGroup').classList.remove('hidden');
                document.getElementById('pendidikanLainnya').value = employee.pendidikanLainnya;
            } else {
                document.getElementById('lainnyaGroup').classList.add('hidden');
            }
            
            // Show location display
            const locationDisplay = document.getElementById('locationDisplay');
            locationDisplay.textContent = `Longitude: ${employee.longitude}, Latitude: ${employee.latitude}`;
            locationDisplay.classList.add('show');
            
            // Set current edit ID
            currentEditId = id;
            
            // Scroll to form
            document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
            
            showToast('Mode edit aktif. Simpan untuk memperbarui data.');
        }
    } catch (error) {
        console.error('Error editing employee:', error);
        showToast('Terjadi kesalahan saat memuat data untuk diedit', 'error');
    }
}

// Delete employee handler
async function deleteEmployeeHandler(id) {
    if (confirm('Apakah Anda yakin ingin menghapus data karyawan ini?')) {
        try {
            // Add animation to card
            const card = document.querySelector(`.employee-card .delete-btn[data-id="${id}"]`).closest('.employee-card');
            card.classList.add('removing');
            
            // Wait for animation to complete
            setTimeout(async () => {
                await deleteEmployee(id);
                showToast('Data karyawan berhasil dihapus');
                loadEmployees();
            }, 300);
        } catch (error) {
            console.error('Error deleting employee:', error);
            showToast('Terjadi kesalahan saat menghapus data', 'error');
        }
    }
}

// Delete all employees handler
async function deleteAllEmployeesHandler() {
    if (confirm('Apakah Anda yakin ingin menghapus semua data karyawan? Tindakan ini tidak dapat dibatalkan.')) {
        try {
            await deleteAllEmployees();
            showToast('Semua data karyawan berhasil dihapus');
            loadEmployees();
        } catch (error) {
            console.error('Error deleting all employees:', error);
            showToast('Terjadi kesalahan saat menghapus semua data', 'error');
        }
    }
}

// Theme toggle
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    // Add animation
    document.body.style.transition = 'background-color 0.3s ease, color 0.3s ease';
}

// Load theme preference
function loadThemePreference() {
    const savedTheme = localStorage.getItem('theme') || 
        (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', savedTheme);
}

// Check online status
function checkOnlineStatus() {
    if (navigator.onLine) {
        offlineIndicator.classList.remove('show');
    } else {
        offlineIndicator.classList.add('show');
    }
}

// Setup service worker for PWA
function setupServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('service-worker.js')
                .then(registration => {
                    console.log('ServiceWorker registered with scope:', registration.scope);
                    
                    // Check for updates
                    registration.addEventListener('updatefound', () => {
                        const newWorker = registration.installing;
                        newWorker.addEventListener('statechange', () => {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                showToast('Aplikasi telah diperbarui. Muat ulang untuk melihat perubahan.', 'success');
                            }
                        });
                    });
                })
                .catch(error => {
                    console.log('ServiceWorker registration failed:', error);
                });
        });
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', init);