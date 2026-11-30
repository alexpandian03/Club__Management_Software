import '@testing-library/jest-dom';

// Standard in-memory Storage mock for consistent JSDOM testing
const createStorageMock = () => {
  let store = {};
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => {
      store[key] = String(value);
    }),
    removeItem: vi.fn((key) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    })
  };
};

Object.defineProperty(window, 'localStorage', {
  value: createStorageMock(),
  writable: true
});

Object.defineProperty(window, 'sessionStorage', {
  value: createStorageMock(),
  writable: true
});

globalThis.localStorage = window.localStorage;
globalThis.sessionStorage = window.sessionStorage;

// URL.createObjectURL and revokeObjectURL mock for JSDOM
if (!window.URL.createObjectURL) {
  window.URL.createObjectURL = vi.fn(() => 'blob:http://localhost/mock-blob-uuid');
}
if (!window.URL.revokeObjectURL) {
  window.URL.revokeObjectURL = vi.fn();
}

window.print = vi.fn();

afterEach(() => {
  vi.clearAllMocks();
});
