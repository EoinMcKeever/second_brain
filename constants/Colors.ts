/**
 * Minimal & Spacious color palette for Second Brain app
 * Muted colors for a calm, user-friendly aesthetic
 */

export default {
  light: {
    // Base colors
    text: '#1F2937',           // Soft black (not pure black)
    background: '#FFFFFF',
    secondaryText: '#6B7280',  // Gray for less important text

    // Primary accent (muted blue)
    primary: '#6B8EC9',
    primaryLight: '#A7BFE8',
    tint: '#6B8EC9',

    // UI Elements
    cardBackground: '#F9FAFB',
    border: '#E5E7EB',
    placeholder: '#9CA3AF',
    tabIconDefault: '#9CA3AF',
    tabIconSelected: '#6B8EC9',

    // Semantic colors
    success: '#86BCAA',        // Soft green
    warning: '#E8C468',        // Soft yellow
    error: '#D97066',          // Soft red

    // Section/category colors (very subtle)
    goalAccent: '#B4A7D6',     // Lavender
    taskAccent: '#98C9D9',     // Sky blue
    routineAccent: '#D4A5A5',  // Dusty rose
    documentAccent: '#B8C9A1', // Sage
    ideaAccent: '#F4C7A6',     // Soft peach
  },
  dark: {
    // Base colors
    text: '#F3F4F6',
    background: '#111827',
    secondaryText: '#9CA3AF',

    // Primary accent
    primary: '#7C9DBF',
    primaryLight: '#9BB3D4',
    tint: '#7C9DBF',

    // UI Elements
    cardBackground: '#1F2937',
    border: '#374151',
    placeholder: '#6B7280',
    tabIconDefault: '#6B7280',
    tabIconSelected: '#7C9DBF',

    // Semantic colors
    success: '#6FA896',
    warning: '#D4B05A',
    error: '#C56258',

    // Section/category colors
    goalAccent: '#9A8FC2',
    taskAccent: '#84B5C5',
    routineAccent: '#C09191',
    documentAccent: '#A4B58D',
    ideaAccent: '#E0B392',
  },
};
