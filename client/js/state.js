// Shared app state. Modules read and write these fields directly.
export const state = {
  mine: [],        // own pieces {id, abc, inst, swing, updated}
  cur: null,       // piece open in the player (a copy)
  dirty: false,    // editor has unsaved changes
  tune: null,      // abcjs visual object of the rendered score
};
