const cds = require('@sap/cds');

// Keep CAP's standard bootstrap, but bind this unauthenticated demo to loopback.
module.exports = (options) => {
  const port = options.port ?? process.env.PORT ?? cds.env.server.port;
  return cds.server({ ...options, port: { host: '127.0.0.1', port } });
};
