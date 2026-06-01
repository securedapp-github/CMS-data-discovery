const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const BACKEND_HOST = 'cms-datadiscovery-be.securedapp.io';

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.sql': 'text/plain'
};

const server = http.createServer((req, res) => {
  console.log(`${req.method} ${req.url}`);

  // 1. Handle Options request for CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*'
    });
    res.end();
    return;
  }

  // 2. Intercept Data Catalogue request and serve it locally for performance & reliability
  if (req.method === 'GET' && req.url === '/api/catalogue') {
    try {
      const mapper = require('./parsers/mapper');
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': '*'
      });
      res.end(JSON.stringify({ catalogue: mapper.FALLBACK_CATALOGUE }));
    } catch (err) {
      res.writeHead(500, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({ error: 'Failed to retrieve local data catalogue.' }));
    }
    return;
  }

  // 3. Intercept Data Discovery request and execute our robust local database parsers
  if (req.method === 'POST' && req.url === '/api/discovery') {
    let bodyData = '';
    req.on('data', chunk => {
      // Prevent Denial of Service (DoS) by limiting schema payload sizes to 10MB max
      if (bodyData.length + chunk.length > 10 * 1024 * 1024) {
        res.writeHead(413, { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({ error: 'Payload too large. Max schema size allowed is 10MB.' }));
        req.destroy();
        return;
      }
      bodyData += chunk;
    });

    req.on('end', () => {
      try {
        if (!bodyData) {
          res.writeHead(400, { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          });
          res.end(JSON.stringify({ error: 'Missing request body' }));
          return;
        }

        const payload = JSON.parse(bodyData);
        const { schemaRaw, dbType } = payload;

        if (!schemaRaw || !dbType) {
          res.writeHead(400, { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          });
          res.end(JSON.stringify({ error: 'Parameters schemaRaw and dbType are required' }));
          return;
        }

        // Load our dynamic parser coordinator
        const coordinator = require('./parsers/coordinator');
        const mappings = coordinator.runDiscovery(schemaRaw, dbType);

        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Methods': '*'
        });
        res.end(JSON.stringify({ mappings }));
      } catch (err) {
        console.error('Local discovery parsing error:', err.message);
        res.writeHead(500, { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({ error: `Internal parsing failed: ${err.message}` }));
      }
    });
    return;
  }

  // 4. Proxy other API requests to the external backend if any (Backward Compatibility)
  if (req.url.startsWith('/api/')) {
    let bodyData = '';
    req.on('data', chunk => {
      bodyData += chunk;
    });

    req.on('end', () => {
      const options = {
        hostname: BACKEND_HOST,
        port: 443,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          host: BACKEND_HOST,
        }
      };

      // Strip headers that could cause SSL/handshake or domain issues
      delete options.headers['origin'];
      delete options.headers['referer'];

      const proxyReq = https.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, {
          ...proxyRes.headers,
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Methods': '*'
        });
        proxyRes.pipe(res);
      });

      proxyReq.on('error', (e) => {
        console.error(`Proxy error: ${e.message}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Proxy failed to connect to backend API' }));
      });

      if (bodyData) {
        proxyReq.write(bodyData);
      }
      proxyReq.end();
    });
    return;
  }

  // 5. Serve static files with path traversal safeguards
  let filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);
  
  if (!filePath.startsWith(__dirname)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.statusCode = 404;
        res.end('File Not Found');
      } else {
        res.statusCode = 500;
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/`);
});
