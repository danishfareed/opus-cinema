export const size = '9:16',
  fps = 24;

// WHO a woman who still lays the table for two. WANTS company. BUT the other chair is empty. SO she pours for them anyway.
export const shots = [
  {
    id: 'enter',
    dur: 4.4,
    does: 'She comes in against the window, in her coat, and sits down at a table with two cups',
  },
  { id: 'cup', dur: 3.2, does: 'Close on the table. She pushes one of the cups across to the empty chair' },
];
export const cues = { sit: 3.2, push: 5.2, there: 6.3 }; // stage.py and score.js both read these
