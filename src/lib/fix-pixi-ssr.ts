
if (typeof window === 'undefined') {
  const globalAny = global as any;
  if (!globalAny.window) {
    globalAny.window = {
        console: console,
        addEventListener: () => {},
        removeEventListener: () => {},
        navigator: { userAgent: 'node' },
    };
  }
  if (!globalAny.navigator) {
     globalAny.navigator = { userAgent: 'node' };
  }
  if (!globalAny.document) {
      globalAny.document = {
          createElement: () => ({ getContext: () => {} }),
          location: { href: '' }
      };
  }
}
