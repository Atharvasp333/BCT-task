import { create } from 'zustand';

// Global UI + data state. Mutations live in actions.js.
export const useStore = create(() => ({
  tree: [],
  loaded: false,
  loading: false,
  refreshing: false,
  error: null,
  rateLimit: null, // { message, until } while Meta is throttling us (banner shown, silent refreshes paused)
  tokenError: null, // message when Meta rejects the access token (persistent banner)
  health: null,

  expanded: {}, // id -> true
  selected: null, // { type, id } | { type, mode: 'create', parentId, nonce }
  dirty: false,
  highlightId: null,
  drawerOpen: true,

  search: '',
  statusFilter: [],
  checked: { type: null, ids: [] },
  busy: false,

  confirm: null, // { title, message, confirmLabel, danger, checkbox, onConfirm }
  blocked: null, // { type, status, blocked: [{ id, name, issues }], validIds }
  bulkEdit: false,
  sessionImages: [], // images uploaded this session
}));
