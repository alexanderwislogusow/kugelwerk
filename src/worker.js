import { generate } from './generator.js';
self.onmessage = (e) => self.postMessage(generate(e.data, undefined, (n) => self.postMessage({ stones: n })));
