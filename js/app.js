/**
 * Event Buddy Finder Main Controller
 * Handles SPA navigation, form validation, events processing, modals, and dynamic rendering.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- STATE STATE STATE ---
  const state = {
    filters: {
      query: '',
      category: 'All',
      upcomingOnly: true
    },
    activeView: 'home',
    currentUser: null,
    pendingRSVPEventId: null // Stores event ID if user RSVPs before making profile
  };

  // --- DOM ELEMENT REFERENCES ---
  const dom = {
    // Navigation
    navLinks: document.querySelectorAll('.nav-link'),
    navLogo: document.getElementById('nav-logo'),
    menuToggle: document.getElementById('menu-toggle'),
    navLinksContainer: document.getElementById('nav-links'),
    heroExploreBtn: document.getElementById('hero-explore-btn'),
    heroCreateBtn: document.getElementById('hero-create-btn'),

    // Views
    views: document.querySelectorAll('.view-section'),
    
    // Profiles
    userProfileBadge: document.getElementById('user-profile-badge'),
    userAvatar: document.getElementById('user-avatar'),
    userNameText: document.getElementById('user-name-text'),

    // Modals
    identityModal: document.getElementById('identity-modal'),
    identityClose: document.getElementById('identity-close'),
    identityForm: document.getElementById('identity-form'),
    identityNameInput: document.getElementById('identity-name'),
    avatarColorSelector: document.getElementById('avatar-color-selector'),
    
    attendeesModal: document.getElementById('attendees-modal'),
    attendeesClose: document.getElementById('attendees-close'),
    modalAttendeesList: document.getElementById('modal-attendees-list'),

    // Feed / Search Filters
    searchBar: document.getElementById('search-bar'),
    upcomingFilter: document.getElementById('upcoming-filter'),
    categoryPills: document.querySelectorAll('.category-pill'),
    eventsFeedGrid: document.getElementById('events-feed-grid'),
    popularSidebarList: document.getElementById('popular-sidebar-list'),
    trendingGrid: document.getElementById('trending-grid'),

    // Forms
    addEventForm: document.getElementById('add-event-form'),
    formCancelBtn: document.getElementById('form-cancel-btn'),
    eventDateInput: document.getElementById('event-date'),

    // My RSVPs
    myRsvpsGrid: document.getElementById('my-rsvps-grid'),

    // Toast Container
    toastContainer: document.getElementById('toast-container')
  };

  // Set default min date in the add-event form to today
  if (dom.eventDateInput) {
    const today = new Date().toISOString().split('T')[0];
    dom.eventDateInput.min = today;
    dom.eventDateInput.value = today;
  }

  // --- INITIALIZATION ---
  function init() {
    // 1. Load active user
    state.currentUser = window.EBFData.getCurrentUser();
    updateUserProfileDisplay();

    // 2. Setup Navigation Routing
    window.addEventListener('hashchange', handleRouting);
    handleRouting(); // Initial routing pass on load

    // 3. Register Event Listeners
    setupEventListeners();

    // 4. Render initial lists
    refreshAllDataViews();
  }

  // --- TOAST NOTIFICATIONS ---
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-circle-check';
    if (type === 'info') iconClass = 'fa-circle-info';
    if (type === 'error') iconClass = 'fa-circle-exclamation';

    toast.innerHTML = `
      <i class="fa-solid ${iconClass}"></i>
      <span>${message}</span>
    `;

    dom.toastContainer.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 50);

    // Auto-remove toast
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // --- SPA ROUTING ---
  function handleRouting() {
    let hash = window.location.hash || '#home';
    const targetViewId = 'view-' + hash.replace('#', '');
    
    // Close mobile menu if open
    dom.navLinksContainer.classList.remove('active');
    
    // Check if target view exists
    const targetSection = document.getElementById(targetViewId);
    if (!targetSection) {
      // Fallback to home
      window.location.hash = '#home';
      return;
    }

    // Update active class on views
    dom.views.forEach(section => {
      section.classList.remove('active');
    });
    targetSection.classList.add('active');

    // Update active state in nav links
    dom.navLinks.forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('href') === hash) {
        link.classList.add('active');
      }
    });

    state.activeView = hash.replace('#', '');
    
    // Refresh content for the active view
    if (state.activeView === 'events') {
      applyFilters();
    } else if (state.activeView === 'my-rsvps') {
      renderMyRSVPsView();
    } else if (state.activeView === 'home') {
      renderHomeView();
    }

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // --- USER IDENTITY MANAGEMENT ---
  function updateUserProfileDisplay() {
    if (state.currentUser) {
      dom.userNameText.textContent = state.currentUser.name;
      dom.userAvatar.textContent = state.currentUser.name.charAt(0);
      dom.userAvatar.style.backgroundColor = state.currentUser.color;
    } else {
      dom.userNameText.textContent = "Sign In";
      dom.userAvatar.textContent = "?";
      dom.userAvatar.style.backgroundColor = "var(--text-muted)";
    }
  }

  function openIdentityModal() {
    if (state.currentUser) {
      dom.identityNameInput.value = state.currentUser.name;
      // Preselect color choice
      const colors = dom.avatarColorSelector.querySelectorAll('.color-option');
      colors.forEach(col => {
        col.classList.remove('selected');
        if (col.getAttribute('data-color') === state.currentUser.color) {
          col.classList.add('selected');
        }
      });
    } else {
      dom.identityNameInput.value = '';
    }
    dom.identityModal.classList.add('active');
  }

  function closeIdentityModal() {
    dom.identityModal.classList.remove('active');
    state.pendingRSVPEventId = null; // Clear if cancelled
  }

  // --- VIEW RENDERING HELPERS ---

  /**
   * Helper to format human readable dates
   */
  function formatFriendlyDate(dateStr) {
    const options = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };
    const dateObj = new Date(dateStr + 'T00:00:00'); // Prevent timezone shifts
    return dateObj.toLocaleDateString('en-US', options);
  }

  /**
   * Helper to extract Month and Day for the card badge
   */
  function getDateBadgeDetails(dateStr) {
    const dateObj = new Date(dateStr + 'T00:00:00');
    const month = dateObj.toLocaleDateString('en-US', { month: 'short' });
    const day = dateObj.toLocaleDateString('en-US', { day: '2-digit' });
    return { month, day };
  }

  /**
   * Generates initials avatar color
   */
  function createAvatarCircleHTML(attendee, sizeClass = '') {
    const initial = attendee.name.charAt(0).toUpperCase();
    return `<div class="stack-avatar ${sizeClass}" style="background-color: ${attendee.color || 'var(--primary)'}" title="${attendee.name}">${initial}</div>`;
  }

  /**
   * Render Event Card Component HTML
   */
  function createEventCardHTML(event, isMyRsvps = false) {
    const isJoined = state.currentUser && event.attendees.some(
      a => a.name.toLowerCase().trim() === state.currentUser.name.toLowerCase().trim()
    );
    const { month, day } = getDateBadgeDetails(event.date);
    
    // Top 3 attendee initials preview
    let avatarsHTML = '';
    const sliceCount = 3;
    const previewAttendees = event.attendees.slice(0, sliceCount);
    
    previewAttendees.forEach(att => {
      avatarsHTML += createAvatarCircleHTML(att);
    });

    const excessCount = event.attendees.length - sliceCount;
    const excessBadgeHTML = excessCount > 0 
      ? `<span class="attendee-count-badge" data-event-id="${event.id}">+${excessCount} more</span>` 
      : '';

    const btnClass = isJoined ? 'joined' : 'not-joined';
    const btnLabel = isJoined ? '<i class="fa-solid fa-square-check"></i> Joined' : '<i class="fa-solid fa-plus"></i> Join Event';

    return `
      <div class="event-card" data-id="${event.id}" data-category="${event.category}">
        <div class="card-header">
          <span class="category-tag" data-cat="${event.category}">${event.category}</span>
          <div class="event-date-badge">
            <span class="date-month">${month}</span>
            <span class="date-day">${day}</span>
          </div>
        </div>
        
        <div class="card-body">
          <h3 class="event-card-title">${event.title}</h3>
          
          <div class="event-meta">
            <div class="meta-item">
              <i class="fa-regular fa-clock"></i>
              <span>${formatFriendlyDate(event.date)}</span>
            </div>
            <div class="meta-item">
              <i class="fa-solid fa-location-dot"></i>
              <span>${event.venue}</span>
            </div>
          </div>
          
          <p class="event-desc">${event.description}</p>
        </div>
        
        <div class="card-footer">
          <div class="attendees-preview">
            <span class="attendees-label">Who's Going?</span>
            <div class="avatars-stack-wrapper">
              <div class="avatars-stack" data-event-id="${event.id}">
                ${event.attendees.length > 0 ? avatarsHTML : '<span style="font-size: 0.75rem; color: var(--text-muted); font-style: italic;">Be the first!</span>'}
              </div>
              ${excessBadgeHTML}
            </div>
          </div>
          
          <button class="btn btn-rsvp ${btnClass}" data-event-id="${event.id}">
            ${btnLabel}
          </button>
        </div>
      </div>
    `;
  }

  // --- CORE VIEW RENDERING ACTIONS ---

  function refreshAllDataViews() {
    renderHomeView();
    applyFilters();
    renderMyRSVPsView();
  }

  /**
   * Home view rendering (Trending + Sidebar info)
   */
  function renderHomeView() {
    const events = window.EBFData.getEvents();
    
    // Sort events by RSVP count descending to get trending
    const trending = [...events]
      .sort((a, b) => b.attendees.length - a.attendees.length)
      .slice(0, 3); // top 3

    if (!dom.trendingGrid) return;
    
    dom.trendingGrid.innerHTML = '';
    
    if (trending.length === 0) {
      dom.trendingGrid.innerHTML = `
        <div class="no-events-container">
          <i class="fa-solid fa-circle-question no-events-icon"></i>
          <h3>No events hosted yet</h3>
          <p>Be the pioneer of your campus and launch the first event!</p>
          <a href="#add-event" class="btn btn-primary">Create Event</a>
        </div>
      `;
      return;
    }

    trending.forEach(event => {
      dom.trendingGrid.innerHTML += createEventCardHTML(event);
    });

    bindCardInteractionListeners(dom.trendingGrid);
  }

  /**
   * My RSVPs View rendering
   */
  function renderMyRSVPsView() {
    if (!dom.myRsvpsGrid) return;
    
    dom.myRsvpsGrid.innerHTML = '';
    
    if (!state.currentUser) {
      dom.myRsvpsGrid.innerHTML = `
        <div class="no-events-container" style="grid-column: 1 / -1;">
          <i class="fa-solid fa-user-lock no-events-icon"></i>
          <h3>Sign in required</h3>
          <p>Please setup your name profile to view and join events.</p>
          <button class="btn btn-primary" id="my-rsvp-signin-btn">Create Profile</button>
        </div>
      `;
      
      const btn = document.getElementById('my-rsvp-signin-btn');
      if (btn) btn.addEventListener('click', openIdentityModal);
      return;
    }

    const events = window.EBFData.getEvents();
    const joinedEvents = events.filter(event => 
      event.attendees.some(a => a.name.toLowerCase().trim() === state.currentUser.name.toLowerCase().trim())
    );

    if (joinedEvents.length === 0) {
      dom.myRsvpsGrid.innerHTML = `
        <div class="no-events-container" style="grid-column: 1 / -1;">
          <i class="fa-solid fa-calendar-xmark no-events-icon"></i>
          <h3>No RSVPs registered</h3>
          <p>You haven't joined any events yet. Explore events and click "Join Event"!</p>
          <a href="#events" class="btn btn-primary">Explore Feed</a>
        </div>
      `;
      return;
    }

    joinedEvents.forEach(event => {
      dom.myRsvpsGrid.innerHTML += createEventCardHTML(event, true);
    });

    bindCardInteractionListeners(dom.myRsvpsGrid);
  }

  /**
   * Filter handling logic
   */
  function applyFilters() {
    if (!dom.eventsFeedGrid) return;

    const events = window.EBFData.getEvents();
    const todayStr = new Date().toISOString().split('T')[0];

    const filtered = events.filter(event => {
      // 1. Text Search matching title or description
      const queryMatch = !state.filters.query || 
        event.title.toLowerCase().includes(state.filters.query) || 
        event.description.toLowerCase().includes(state.filters.query);

      // 2. Category matching
      const categoryMatch = state.filters.category === 'All' || 
        event.category === state.filters.category;

      // 3. Upcoming filter
      const upcomingMatch = !state.filters.upcomingOnly || 
        event.date >= todayStr;

      return queryMatch && categoryMatch && upcomingMatch;
    });

    renderFeed(filtered);
    renderPopularSidebar(events);
  }

  /**
   * Render Search/Filtered Feed
   */
  function renderFeed(filteredEvents) {
    dom.eventsFeedGrid.innerHTML = '';

    if (filteredEvents.length === 0) {
      dom.eventsFeedGrid.innerHTML = `
        <div class="no-events-container">
          <i class="fa-solid fa-magnifying-glass-minus no-events-icon"></i>
          <h3>No events match your criteria</h3>
          <p>Try clearing filters or search parameters, or create a brand new event!</p>
          <button class="btn btn-secondary" id="clear-filters-btn">Reset All Filters</button>
        </div>
      `;
      
      const btn = document.getElementById('clear-filters-btn');
      if (btn) {
        btn.addEventListener('click', () => {
          dom.searchBar.value = '';
          state.filters.query = '';
          dom.upcomingFilter.checked = false;
          state.filters.upcomingOnly = false;
          
          dom.categoryPills.forEach(pill => pill.classList.remove('active'));
          const allPill = Array.from(dom.categoryPills).find(p => p.getAttribute('data-category') === 'All');
          if (allPill) allPill.classList.add('active');
          state.filters.category = 'All';

          applyFilters();
        });
      }
      return;
    }

    filteredEvents.forEach(event => {
      dom.eventsFeedGrid.innerHTML += createEventCardHTML(event);
    });

    bindCardInteractionListeners(dom.eventsFeedGrid);
  }

  /**
   * Render the sidebar list of trending events
   */
  function renderPopularSidebar(events) {
    if (!dom.popularSidebarList) return;

    dom.popularSidebarList.innerHTML = '';
    
    // Sort events by attendance descending and take top 5
    const popular = [...events]
      .sort((a, b) => b.attendees.length - a.attendees.length)
      .slice(0, 5);

    if (popular.length === 0) {
      dom.popularSidebarList.innerHTML = `
        <div style="font-size: 0.85rem; color: var(--text-muted); text-align: center; padding: 1rem 0;">
          No events created yet.
        </div>
      `;
      return;
    }

    popular.forEach((event, idx) => {
      const { month, day } = getDateBadgeDetails(event.date);
      const isFull = event.attendees.length >= 10 ? '🔥' : '';
      
      dom.popularSidebarList.innerHTML += `
        <div class="trending-item" data-id="${event.id}">
          <span class="trending-rank">${idx + 1}</span>
          <div class="trending-info">
            <h4 class="trending-item-title">${event.title}</h4>
            <div class="trending-item-meta">
              <span>${month} ${day} • ${event.category}</span>
              <span class="trending-rsvps"><i class="fa-solid fa-users"></i> ${event.attendees.length} going ${isFull}</span>
            </div>
          </div>
        </div>
      `;
    });

    // Add click handler to popular elements to jump to the details
    dom.popularSidebarList.querySelectorAll('.trending-item').forEach(item => {
      item.addEventListener('click', () => {
        const id = item.getAttribute('data-id');
        openAttendeesModal(id);
      });
    });
  }

  // --- COMPONENT INTERACTION BINDINGS ---

  function bindCardInteractionListeners(container) {
    // 1. RSVP Button Click
    container.querySelectorAll('.btn-rsvp').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const eventId = btn.getAttribute('data-event-id');
        handleRSVPAction(eventId);
      });
    });

    // 2. Click on Avatars Stack or Attendee badge to show Who's Going modal
    container.querySelectorAll('.avatars-stack, .attendee-count-badge').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const eventId = el.getAttribute('data-event-id');
        openAttendeesModal(eventId);
      });
    });
  }

  // --- BUSINESS LOGIC FUNCTIONS ---

  /**
   * Process RSVP toggle action
   */
  function handleRSVPAction(eventId) {
    if (!state.currentUser) {
      state.pendingRSVPEventId = eventId;
      openIdentityModal();
      return;
    }

    const result = window.EBFData.toggleRSVP(eventId, state.currentUser);
    if (!result) return;

    const { event, status } = result;

    if (status === 'added') {
      showToast(`Successfully RSVP'd to: "${event.title}"!`, 'success');
    } else {
      showToast(`Cancelled RSVP for: "${event.title}".`, 'info');
    }

    // Refresh UI to display new attendee lists and counters
    refreshAllDataViews();
  }

  /**
   * Show modal with user details of everyone attending
   */
  function openAttendeesModal(eventId) {
    const events = window.EBFData.getEvents();
    const event = events.find(e => e.id === eventId);
    if (!event) return;

    dom.modalAttendeesList.innerHTML = '';

    if (event.attendees.length === 0) {
      dom.modalAttendeesList.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 2rem 0;">
          <i class="fa-solid fa-user-clock" style="font-size: 2rem; margin-bottom: 0.75rem;"></i>
          <p>No one has RSVP'd to this event yet.</p>
        </div>
      `;
    } else {
      event.attendees.forEach(att => {
        const initial = att.name.charAt(0).toUpperCase();
        dom.modalAttendeesList.innerHTML += `
          <div class="attendee-item">
            <div class="attendee-item-avatar" style="background-color: ${att.color || 'var(--primary)'}">
              ${initial}
            </div>
            <span class="attendee-item-name">${att.name}</span>
          </div>
        `;
      });
    }

    dom.attendeesModal.classList.add('active');
  }

  function closeAttendeesModal() {
    dom.attendeesModal.classList.remove('active');
  }

  // --- BIND ALL EVENT LISTENERS ---
  function setupEventListeners() {
    // Mobile Navbar Hamburguer Toggle
    dom.menuToggle.addEventListener('click', () => {
      dom.navLinksContainer.classList.toggle('active');
    });

    // Profile Click to Edit Profile details
    dom.userProfileBadge.addEventListener('click', openIdentityModal);

    // Close Modals
    dom.identityClose.addEventListener('click', closeIdentityModal);
    dom.attendeesClose.addEventListener('click', closeAttendeesModal);
    
    // Close modals on clicking backdrop
    window.addEventListener('click', (e) => {
      if (e.target === dom.identityModal) closeIdentityModal();
      if (e.target === dom.attendeesModal) closeAttendeesModal();
    });

    // Color selector in Identity profile builder
    dom.avatarColorSelector.querySelectorAll('.color-option').forEach(opt => {
      opt.addEventListener('click', () => {
        dom.avatarColorSelector.querySelectorAll('.color-option').forEach(el => {
          el.classList.remove('selected');
        });
        opt.classList.add('selected');
      });
    });

    // Save Profile Form Submission
    dom.identityForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = dom.identityNameInput.value.trim();
      const selectedColorObj = dom.avatarColorSelector.querySelector('.color-option.selected');
      const color = selectedColorObj ? selectedColorObj.getAttribute('data-color') : '#8b5cf6';

      if (!name) return;

      const user = { name, color };
      window.EBFData.saveCurrentUser(user);
      state.currentUser = user;

      updateUserProfileDisplay();
      closeIdentityModal();
      showToast(`Welcome ${name}! Profile updated.`, 'success');

      // If user clicked RSVP and was prompted to register, complete the RSVP now!
      if (state.pendingRSVPEventId) {
        const id = state.pendingRSVPEventId;
        state.pendingRSVPEventId = null; // Reset
        handleRSVPAction(id);
      } else {
        refreshAllDataViews();
      }
    });

    // Form Navigation links/Cancel Actions
    dom.formCancelBtn.addEventListener('click', () => {
      dom.addEventForm.reset();
      window.location.hash = '#events';
    });

    // Add Event Form Submission
    dom.addEventForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const title = document.getElementById('event-title').value.trim();
      const date = document.getElementById('event-date').value;
      const category = document.getElementById('event-category').value;
      const venue = document.getElementById('event-venue').value.trim();
      const description = document.getElementById('event-description').value.trim();

      if (!title || !date || !category || !venue || !description) {
        showToast('Please fill out all required fields.', 'error');
        return;
      }

      // Add to data store
      const newEvent = window.EBFData.addEvent({ title, date, category, venue, description });
      
      showToast('Event created successfully!', 'success');
      
      // Reset form
      dom.addEventForm.reset();
      
      // Navigate to main events feed view
      window.location.hash = '#events';
    });

    // Search and Filter Listeners
    dom.searchBar.addEventListener('input', (e) => {
      state.filters.query = e.target.value.toLowerCase().trim();
      applyFilters();
    });

    dom.upcomingFilter.addEventListener('change', (e) => {
      state.filters.upcomingOnly = e.target.checked;
      applyFilters();
    });

    // Category pills switching
    dom.categoryPills.forEach(pill => {
      pill.addEventListener('click', () => {
        dom.categoryPills.forEach(el => el.classList.remove('active'));
        pill.classList.add('active');

        state.filters.category = pill.getAttribute('data-category');
        applyFilters();
      });
    });

    // Logo Click triggers navigation to Home
    dom.navLogo.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.hash = '#home';
    });

    // CTAs in Hero Banner
    dom.heroExploreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.hash = '#events';
    });
    
    dom.heroCreateBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.hash = '#add-event';
    });
  }

  // --- LAUNCH APPLICATION ---
  init();
});
