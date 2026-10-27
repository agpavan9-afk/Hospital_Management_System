function enforcePagePermissions(user) {
  if (!user) {
    window.location.href = '/index.html';
    return false;
  }

  const currentPath = window.location.pathname.split('/').pop() || 'dashboard.html';
  if (currentPath === 'index.html' || currentPath === '') return true;

  const roleAllowedPages = {
    admin: ['dashboard.html', 'patients.html', 'doctors.html', 'appointments.html', 'medical-records.html', 'pharmacy.html', 'billing.html', 'patient-portal.html'],
    receptionist: ['dashboard.html', 'patients.html', 'appointments.html', 'billing.html'],
    doctor: ['dashboard.html', 'patients.html', 'appointments.html', 'medical-records.html'],
    pharmacist: ['pharmacy.html'],
    patient: ['patient-portal.html']
  };

  const allowed = roleAllowedPages[user.role] || [];
  if (!allowed.includes(currentPath)) {
    const targetHome = user.role === 'patient' ? '/patient-portal.html' : (user.role === 'pharmacist' ? '/pharmacy.html' : '/dashboard.html');
    alert(`Access Restricted: Your role (${user.role.toUpperCase()}) does not have permission to view ${currentPath}. Redirecting to your assigned workspace.`);
    window.location.href = targetHome;
    return false;
  }
  return true;
}

function initSidebar() {
  const user = getUser();
  if (!user) {
    window.location.href = '/index.html';
    return;
  }

  if (!enforcePagePermissions(user)) return;

  const allNav = [
    { label: 'Dashboard', href: '/dashboard.html', icon: 'ri-dashboard-3-line', section: 'Overview' },
    { label: 'Patients', href: '/patients.html', icon: 'ri-user-heart-line', section: 'Clinical' },
    { label: 'Doctors', href: '/doctors.html', icon: 'ri-stethoscope-line', section: 'Clinical' },
    { label: 'Appointments', href: '/appointments.html', icon: 'ri-calendar-check-line', section: 'Clinical' },
    { label: 'Medical Records', href: '/medical-records.html', icon: 'ri-file-list-3-line', section: 'Clinical' },
    { label: 'Pharmacy', href: '/pharmacy.html', icon: 'ri-capsule-line', section: 'Operations' },
    { label: 'Billing', href: '/billing.html', icon: 'ri-wallet-3-line', section: 'Operations' },
    { label: 'Patient Portal', href: '/patient-portal.html', icon: 'ri-shield-cross-line', section: 'Patient Space' }
  ];

  const roleNav = {
    admin: allNav.filter(n => n.label !== 'Patient Portal'),
    receptionist: allNav.filter(n => ['Dashboard', 'Patients', 'Appointments', 'Billing'].includes(n.label)),
    doctor: allNav.filter(n => ['Dashboard', 'Patients', 'Appointments', 'Medical Records'].includes(n.label)),
    pharmacist: allNav.filter(n => ['Pharmacy'].includes(n.label)),
    patient: [{ label: 'My Health Portal', href: '/patient-portal.html', icon: 'ri-user-heart-line', section: 'Patient Care' }]
  };

  const navItems = roleNav[user.role] || [allNav[0]];
  const current = window.location.pathname.split('/').pop() || 'dashboard.html';

  let navHtml = '';
  let lastSection = '';

  navItems.forEach(n => {
    if (n.section && n.section !== lastSection) {
      navHtml += `<div class="nav-section-title">${n.section}</div>`;
      lastSection = n.section;
    }
    const isActive = current === n.href.replace('/', '') ? 'active' : '';
    navHtml += `
      <a href="${n.href}" class="${isActive}">
        <span class="nav-icon"><i class="${n.icon}"></i></span>
        <span class="nav-label">${n.label}</span>
      </a>`;
  });

  const initials = ((user.firstName?.[0] || '') + (user.lastName?.[0] || '')).toUpperCase() || 'U';

  const roleBadges = {
    admin: 'badge-role-admin',
    doctor: 'badge-role-doctor',
    receptionist: 'badge-role-receptionist',
    pharmacist: 'badge-role-pharmacist',
    patient: 'badge-role-patient'
  };

  const sidebarEl = document.getElementById('sidebar');
  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="sidebar-brand">
        <div class="brand-logo-container">
          <i class="ri-heart-pulse-fill"></i>
        </div>
        <div class="brand-text">
          <h2>CarePoint HMS</h2>
          <span class="brand-status"><span class="status-pulse-dot"></span> System Online</span>
        </div>
      </div>
      
      <nav class="sidebar-nav">
        ${navHtml}
      </nav>
      
      <div class="sidebar-footer">
        <div class="sidebar-user">
          <div class="user-avatar">${initials}</div>
          <div class="user-info">
            <div class="user-name">${user.firstName} ${user.lastName}</div>
            <div class="user-role-badge ${roleBadges[user.role] || ''}">${user.role}</div>
          </div>
        </div>
        <button class="btn-logout" id="logoutBtn" title="Sign out of system">
          <i class="ri-logout-box-r-line"></i> Sign Out
        </button>
      </div>`;

    document.getElementById('logoutBtn').addEventListener('click', logout);
  }

  // Inject Modern Topbar into Main Content if not existing
  const mainContent = document.querySelector('.main-content');
  if (mainContent && !document.getElementById('topNavbar')) {
    const topbar = document.createElement('header');
    topbar.id = 'topNavbar';
    topbar.className = 'top-nav-bar';
    topbar.innerHTML = `
      <div class="top-bar-left">
        <button class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Toggle Navigation">
          <i class="ri-menu-2-line"></i>
        </button>
        <div class="top-bar-title-wrap">
          <span class="topbar-hospital-pill"><i class="ri-hospital-line"></i> Main Medical Center</span>
          <span class="topbar-clock" id="liveClock">Loading time...</span>
        </div>
      </div>
      <div class="top-bar-right">
        <div class="system-status-indicator">
          <span class="status-pulse-dot"></span>
          <span>MongoDB Atlas Connected</span>
        </div>
        <div class="topbar-user-pill">
          <span class="topbar-avatar">${initials}</span>
          <div class="topbar-user-details">
            <span class="topbar-uname">${user.firstName} ${user.lastName}</span>
            <span class="topbar-urole">${user.role}</span>
          </div>
        </div>
      </div>
    `;
    mainContent.insertBefore(topbar, mainContent.firstChild);

    // Live clock update
    function updateClock() {
      const now = new Date();
      const options = { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' };
      const clockEl = document.getElementById('liveClock');
      if (clockEl) clockEl.textContent = now.toLocaleDateString('en-US', options);
    }
    updateClock();
    setInterval(updateClock, 1000);

    // Mobile menu toggle
    const mBtn = document.getElementById('mobileMenuBtn');
    if (mBtn && sidebarEl) {
      mBtn.addEventListener('click', () => {
        sidebarEl.classList.toggle('mobile-open');
      });
    }
  }
}
