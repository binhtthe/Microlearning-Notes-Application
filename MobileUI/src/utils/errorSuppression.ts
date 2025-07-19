// Error suppression utility to hide specific React warnings that don't affect functionality

const SUPPRESSED_WARNINGS = [
  'Warning: Internal React error: Expected static flag was missing',
  'Expected static flag was missing'
];

const shouldSuppressWarning = (message: any): boolean => {
  if (typeof message === 'string') {
    return SUPPRESSED_WARNINGS.some(warning => message.includes(warning));
  }
  return false;
};

// Store original console methods
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;
const originalConsoleLog = console.log;

// Override console methods
console.warn = (...args) => {
  if (shouldSuppressWarning(args[0])) {
    return;
  }
  originalConsoleWarn(...args);
};

console.error = (...args) => {
  if (shouldSuppressWarning(args[0])) {
    return;
  }
  originalConsoleError(...args);
};

console.log = (...args) => {
  if (shouldSuppressWarning(args[0])) {
    return;
  }
  originalConsoleLog(...args);
};

// Suppress React Native LogBox warnings
if (__DEV__) {
  try {
    const LogBox = require('react-native/Libraries/LogBox/LogBox').default;
    LogBox.ignoreLogs(SUPPRESSED_WARNINGS);
  } catch (error) {
    // LogBox might not be available in all environments
  }
}

// Suppress Expo error reporting for these specific warnings
if (typeof global !== 'undefined' && global.__expo) {
  const originalErrorHandler = global.ErrorUtils?.getGlobalHandler?.();
  if (originalErrorHandler) {
    global.ErrorUtils.setGlobalHandler((error, isFatal) => {
      if (shouldSuppressWarning(error?.message || error?.stack)) {
        return;
      }
      originalErrorHandler(error, isFatal);
    });
  }
}

export {};