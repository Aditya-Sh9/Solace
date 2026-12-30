// Unit tests never touch the network. A test that needs an answer puts its own stand-in over this.
globalThis.fetch = () => Promise.reject(new Error('Unit tests have no network: stub fetch in the test.'))
