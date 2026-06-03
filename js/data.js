/**
 * Data Management Layer for Event Buddy Finder
 * Handles LocalStorage persistence, mock seeding, and state mutations.
 */

const STORAGE_KEY_EVENTS = 'ebf_events';
const STORAGE_KEY_USER = 'ebf_user';

// Mock Seed Data
const SEED_EVENTS = [
  {
    id: "evt-1",
    title: "DevHack 2026 Hackathon",
    date: "2026-06-12",
    venue: "Campus Seminar Hall & Innovation Lab",
    category: "Technical",
    description: "The ultimate 24-hour campus hackathon! Bring your ideas, build prototypes, and pitch to industry experts. Free food, custom stickers, and cash prizes. Open to all majors!",
    attendees: [
      { name: "Alex Mercer", color: "#ec4899" },
      { name: "Sarah Chen", color: "#3b82f6" },
      { name: "Marcus Brody", color: "#10b981" }
    ]
  },
  {
    id: "evt-2",
    title: "Rhythm & Beats Music Fest",
    date: "2026-06-20",
    venue: "Open Air Theatre (OAT)",
    category: "Cultural",
    description: "Celebrate summer with live student performances, local indie bands, and a DJ dance floor to wrap up the night! Food trucks, mocktails, and visual installations included.",
    attendees: [
      { name: "Emma Watson", color: "#8b5cf6" },
      { name: "Alex Mercer", color: "#ec4899" },
      { name: "Chloe Bennett", color: "#f59e0b" },
      { name: "David Kim", color: "#06b6d4" }
    ]
  },
  {
    id: "evt-3",
    title: "Varsity Basketball Finals",
    date: "2026-06-08",
    venue: "Main Indoor Arena",
    category: "Sports",
    description: "The championship game between our campus Wolves and the visiting Titans. Come cheer for your team! Blue face paint and foam fingers will be distributed at the gate.",
    attendees: [
      { name: "Marcus Brody", color: "#10b981" },
      { name: "David Kim", color: "#06b6d4" }
    ]
  },
  {
    id: "evt-4",
    title: "Intro to Generative AI Workshop",
    date: "2026-06-15",
    venue: "CS Dept Lecture Hall 3",
    category: "Academic",
    description: "A hands-on coding workshop teaching you how to use Large Language Models (LLMs) and build simple AI-powered web tools. Bring your laptop and basic JS knowledge.",
    attendees: [
      { name: "Sarah Chen", color: "#3b82f6" },
      { name: "Emma Watson", color: "#8b5cf6" }
    ]
  },
  {
    id: "evt-5",
    title: "Campus Plant Swap & Eco Meetup",
    date: "2026-06-01", // Past event
    venue: "Student Plaza Lawn",
    category: "Other",
    description: "Bring a plant cutting, take a plant cutting! Meet fellow plant enthusiasts, share tips for low-light dorm plants, and grab a free biodegradable starter pot.",
    attendees: [
      { name: "Chloe Bennett", color: "#f59e0b" },
      { name: "Sarah Chen", color: "#3b82f6" }
    ]
  }
];

/**
 * Initializes and retrieves all events from LocalStorage.
 * Seeds data if localStorage is empty.
 * @returns {Array} List of events
 */
function getEvents() {
  const stored = localStorage.getItem(STORAGE_KEY_EVENTS);
  if (!stored) {
    localStorage.setItem(STORAGE_KEY_EVENTS, JSON.stringify(SEED_EVENTS));
    return SEED_EVENTS;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    console.error("Failed to parse events data from storage, resetting to seed...", e);
    localStorage.setItem(STORAGE_KEY_EVENTS, JSON.stringify(SEED_EVENTS));
    return SEED_EVENTS;
  }
}

/**
 * Persists events list to LocalStorage.
 * @param {Array} events - Complete list of events
 */
function saveEvents(events) {
  localStorage.setItem(STORAGE_KEY_EVENTS, JSON.stringify(events));
}

/**
 * Inserts a new event into the top of the events array.
 * @param {Object} eventData - Form input fields for event
 * @returns {Object} Newly created event object
 */
function addEvent(eventData) {
  const events = getEvents();
  const newEvent = {
    id: 'evt-' + Date.now(),
    title: eventData.title.trim(),
    date: eventData.date,
    venue: eventData.venue.trim(),
    category: eventData.category,
    description: eventData.description.trim(),
    attendees: [] // Starts with zero attendees
  };
  events.unshift(newEvent); // Add to the beginning of the list
  saveEvents(events);
  return newEvent;
}

/**
 * Registers or cancels RSVP for an event.
 * @param {string} eventId - Unique ID of target event
 * @param {Object} user - User profile object containing { name, color }
 * @returns {Object} Updated event object and rsvp status ('added' or 'removed')
 */
function toggleRSVP(eventId, user) {
  const events = getEvents();
  const eventIndex = events.findIndex(e => e.id === eventId);
  if (eventIndex === -1) return null;

  const event = events[eventIndex];
  const attendeeIndex = event.attendees.findIndex(a => a.name.toLowerCase().trim() === user.name.toLowerCase().trim());
  let status = '';

  if (attendeeIndex !== -1) {
    // User already RSVP'd, remove them
    event.attendees.splice(attendeeIndex, 1);
    status = 'removed';
  } else {
    // Add user RSVP
    event.attendees.push({
      name: user.name.trim(),
      color: user.color
    });
    status = 'added';
  }

  saveEvents(events);
  return { event, status };
}

/**
 * Retrieves the current logged-in user profile.
 * @returns {Object|null} User object { name, color } or null if guest
 */
function getCurrentUser() {
  const stored = localStorage.getItem(STORAGE_KEY_USER);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch (e) {
    return null;
  }
}

/**
 * Saves/Updates current user profile details.
 * @param {Object} user - User details { name, color }
 */
function saveCurrentUser(user) {
  localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
}

// Make functions globally accessible
window.EBFData = {
  getEvents,
  saveEvents,
  addEvent,
  toggleRSVP,
  getCurrentUser,
  saveCurrentUser
};
