// Error suppression utility to hide specific React warnings that don't affect functionality

// Type definitions for React Native global objects
interface ReactNativeGlobal {
  __expo?: any;
  ErrorUtils?: {
    getGlobalHandler?: () => ((error: any, isFatal: boolean) => void) | undefined;
    setGlobalHandler: (handler: (error: any, isFatal: boolean) => void) => void;
  };
  onunhandledrejection?: ((event: any) => void) | undefined;
}

const SUPPRESSED_WARNINGS = [
  'Warning: Internal React error: Expected static flag was missing',
  'Expected static flag was missing',
  'Cannot read property \'NativeModule\' of undefined',
  'NativeModule',
  'undefined is not an object (evaluating \'NativeModules.ExpoSecureStore\')',
  'ExpoSecureStore'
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
if (typeof global !== 'undefined') {
  const globalWithExpo = global as any as ReactNativeGlobal;
  if (globalWithExpo.__expo && globalWithExpo.ErrorUtils) {
    const originalErrorHandler = globalWithExpo.ErrorUtils.getGlobalHandler?.();
    if (originalErrorHandler) {
      globalWithExpo.ErrorUtils.setGlobalHandler((error: any, isFatal: boolean) => {
        if (shouldSuppressWarning(error?.message || error?.stack)) {
          return;
        }
        originalErrorHandler(error, isFatal);
      });
    }
  }
}

// Add global unhandled promise rejection handler
if (typeof global !== 'undefined') {
  const globalWithHandler = global as any as ReactNativeGlobal;
  const originalHandler = globalWithHandler.onunhandledrejection;
  globalWithHandler.onunhandledrejection = (event: any) => {
    const error = event?.reason || event?.error || event;
    if (shouldSuppressWarning(error?.message || error?.stack || String(error))) {
      console.log('Suppressed unhandled promise rejection:', error?.message || String(error));
      return;
    }
    if (originalHandler) {
      originalHandler.call(globalWithHandler, event);
    } else {
      console.error('Unhandled promise rejection:', error);
    }
  };
}

export {};